from __future__ import annotations

import io
import json
import re
from typing import Any

from sqlalchemy import delete, select
from sqlalchemy.orm import Session
from pptx import Presentation as PptxPresentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.oxml.ns import qn
from pptx.oxml.xmlchemy import OxmlElement
from pptx.util import Inches, Pt

from app.models.chapter import Chapter
from app.models.lesson_plan import LessonPlan
from app.models.presentation import Presentation, PresentationSlide
from app.models.textbook import Textbook
from app.schemas.lesson_plan import (
    PresentationRead,
    PresentationSlideRead,
    PresentationSummary,
    SlideInput,
)
from app.services.lesson_plan_service import LessonPlanError, selected_plan_or_404

INK = RGBColor(0x17, 0x20, 0x33)
MUTED = RGBColor(0x66, 0x70, 0x85)
NAVY = RGBColor(0x12, 0x3D, 0xB5)
BLUE = RGBColor(0x1F, 0x5E, 0xFF)
TEAL = RGBColor(0x08, 0x7A, 0x55)
AMBER = RGBColor(0xB7, 0x6E, 0x00)
PAPER = RGBColor(0xF5, 0xF7, 0xFB)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
LINE = RGBColor(0xD5, 0xDC, 0xE8)
SOFT_BLUE = RGBColor(0xEE, 0xF3, 0xFF)
SOFT_AMBER = RGBColor(0xFF, 0xF6, 0xE6)
SOFT_TEAL = RGBColor(0xEA, 0xF8, 0xF1)
DARK_CARD = RGBColor(0x1E, 0x2B, 0x4A)
FONT = "Microsoft YaHei"


def _truncate(text: object, limit: int) -> str:
    value = " ".join(str(text or "").split())
    if len(value) <= limit:
        return value
    return value[: limit - 1] + "…"


def _clean_bullets(items: list[object], limit: int = 5, width: int = 90) -> list[str]:
    result: list[str] = []
    for item in items:
        text = _truncate(item, width)
        if text and text not in result:
            result.append(text)
        if len(result) >= limit:
            break
    return result


def _citation_text(citation: dict[str, Any]) -> str:
    page = citation.get("page_no")
    chapter = citation.get("chapter") or "教材"
    quote = _truncate(citation.get("quote"), 70)
    if page is not None:
        return f"教材第 {page} 页 · {chapter}：{quote}"
    return f"{chapter}（段落/表格）：{quote}"


def build_slides(
    plan: LessonPlan, chapter: Chapter, textbook: Textbook
) -> list[dict[str, Any]]:
    try:
        content = json.loads(plan.content_json)
    except ValueError:
        content = {}
    objectives = content.get("objectives") or {}
    process = content.get("process") or []
    key_points = content.get("key_points") or []
    citations = content.get("citations") or []
    homework = content.get("homework") or {}
    source = content.get("source") or f"教材《{textbook.title}》· {chapter.title}"
    method = content.get("method_name") or "教学设计"

    def process_bullets(stage_index: int) -> list[str]:
        if not process:
            return []
        stage = process[min(stage_index, len(process) - 1)]
        return [
            f"教师：{stage.get('teacher', '')}",
            f"学生：{stage.get('student', '')}",
            f"设计意图：{stage.get('intent', '')}",
        ]

    lead_in = process[0] if process else {}
    activity = next(
        (
            stage
            for stage in process
            if any(word in str(stage.get("stage", "")) for word in ("探究", "合作", "任务", "活动"))
        ),
        process[min(3, len(process) - 1)] if process else {},
    )
    summary_stage = process[-1] if process else {}

    knowledge = _clean_bullets(objectives.get("knowledge") or [], limit=1, width=80)
    skills = _clean_bullets(objectives.get("skills") or [], limit=1, width=80)
    attitude = _clean_bullets(objectives.get("attitude") or [], limit=1, width=80)
    objective_bullets = [
        *(f"知识：{item}" for item in knowledge),
        *(f"能力：{item}" for item in skills),
        *(f"素养：{item}" for item in attitude),
    ]

    basic = _clean_bullets(homework.get("basic") or [], limit=2, width=78)
    extended = _clean_bullets(homework.get("extended") or [], limit=2, width=78)

    slides = [
        {
            "layout": "cover",
            "title": plan.title,
            "bullets": [
                chapter.title,
                f"{textbook.subject} · {textbook.edition} {textbook.volume}",
                f"{method} · {content.get('duration', '45分钟')}",
            ],
            "notes": content.get("summary", ""),
            "source": source,
        },
        {
            "layout": "agenda",
            "title": "目录",
            "bullets": ["学习目标", "情境导入", "新知建构", "课堂活动", "课堂小结", "分层作业", "来源与依据"],
            "notes": "用一页目录帮助学生建立课堂结构预期。",
            "source": "",
        },
        {
            "layout": "objectives",
            "title": "学习目标",
            "bullets": objective_bullets,
            "notes": "目标应可观察、可评价，避免空泛表述。",
            "source": source,
        },
        {
            "layout": "lead_in",
            "title": "情境导入",
            "bullets": [
                f"情境：{lead_in.get('teacher', '')}",
                f"学生：{lead_in.get('student', '')}",
                f"意图：{lead_in.get('intent', '')}",
            ],
            "notes": f"导入用时约 {lead_in.get('minutes', 5)} 分钟。",
            "source": source,
        },
        {
            "layout": "content",
            "title": "新知建构",
            "bullets": _clean_bullets(key_points, limit=4, width=88),
            "notes": "先让学生回到教材原文，再用问题引导学生概括。",
            "source": source,
        },
        {
            "layout": "activity",
            "title": "课堂活动",
            "bullets": [
                f"任务：{activity.get('stage', '合作探究')}",
                f"教师：{activity.get('teacher', '')}",
                f"学生：{activity.get('student', '')}",
                f"意图：{activity.get('intent', '')}",
            ],
            "notes": f"活动用时约 {activity.get('minutes', 10)} 分钟。",
            "source": source,
        },
        {
            "layout": "summary",
            "title": "课堂小结",
            "bullets": _clean_bullets(
                [*(content.get("blackboard") or []), f"收束：{summary_stage.get('teacher', '')}"],
                limit=4,
                width=76,
            ),
            "notes": "让学生用自己的话复述，而不是教师重复讲授。",
            "source": source,
        },
        {
            "layout": "homework",
            "title": "分层作业",
            "bullets": [
                *(f"基础：{item}" for item in basic),
                *(f"拓展：{item}" for item in extended),
            ],
            "notes": "基础题保底，拓展题鼓励迁移，不增加机械重复。",
            "source": source,
        },
        {
            "layout": "sources",
            "title": "来源与依据",
            "bullets": _clean_bullets(
                [_citation_text(citation) for citation in citations],
                limit=4,
                width=100,
            )
            or [source],
            "notes": "课件文字取自教材原文；本页保留引用出处，便于教师核查。",
            "source": "",
        },
    ]

    prepared: list[dict[str, Any]] = []
    for slide in slides:
        bullets = [item for item in slide["bullets"] if item]
        if not bullets and slide["layout"] != "cover":
            bullets = ["本页内容请结合教材原文讲解。"]
        prepared.append(
            {
                "layout": slide["layout"],
                "title": _truncate(slide["title"], 120),
                "bullets": bullets,
                "notes": _truncate(slide["notes"], 500),
                "source": _truncate(slide["source"], 300),
            }
        )
    return prepared


def _slide_read(slide: PresentationSlide) -> PresentationSlideRead:
    try:
        content = json.loads(slide.content_json)
    except ValueError:
        content = {}
    return PresentationSlideRead(
        id=slide.id,
        order_index=slide.order_index,
        layout=slide.layout,
        title=slide.title,
        bullets=list(content.get("bullets") or []),
        notes=content.get("notes") or "",
        source=content.get("source") or "",
    )


def presentation_read(
    db: Session, presentation: Presentation
) -> PresentationRead:
    slides = list(
        db.scalars(
            select(PresentationSlide)
            .where(PresentationSlide.presentation_id == presentation.id)
            .order_by(PresentationSlide.order_index.asc())
        )
    )
    return PresentationRead(
        id=presentation.id,
        textbook_id=presentation.textbook_id,
        chapter_id=presentation.chapter_id,
        lesson_plan_id=presentation.lesson_plan_id,
        title=presentation.title,
        theme=presentation.theme,
        status=presentation.status,
        created_at=presentation.created_at,
        updated_at=presentation.updated_at,
        slides=[_slide_read(slide) for slide in slides],
    )


def create_presentation(
    db: Session, plan_id: int, theme: str = "classroom-clean"
) -> PresentationRead:
    plan, _plan_set, chapter, textbook = selected_plan_or_404(db, plan_id)
    slides = build_slides(plan, chapter, textbook)
    presentation = Presentation(
        textbook_id=textbook.id,
        chapter_id=chapter.id,
        lesson_plan_id=plan.id,
        title=plan.title,
        theme=theme,
        status="ready",
    )
    db.add(presentation)
    db.flush()
    for index, slide in enumerate(slides, start=1):
        db.add(
            PresentationSlide(
                presentation_id=presentation.id,
                order_index=index,
                layout=slide["layout"],
                title=slide["title"],
                content_json=json.dumps(
                    {
                        "bullets": slide["bullets"],
                        "notes": slide["notes"],
                        "source": slide["source"],
                    },
                    ensure_ascii=False,
                ),
                notes=slide["notes"],
            )
        )
    db.commit()
    db.refresh(presentation)
    return presentation_read(db, presentation)


def list_presentations(db: Session, limit: int = 30) -> list[PresentationSummary]:
    presentations = list(
        db.scalars(
            select(Presentation)
            .order_by(Presentation.updated_at.desc(), Presentation.id.desc())
            .limit(limit)
        )
    )
    result: list[PresentationSummary] = []
    for presentation in presentations:
        textbook = db.get(Textbook, presentation.textbook_id)
        chapter = db.get(Chapter, presentation.chapter_id)
        slide_count = len(
            list(
                db.scalars(
                    select(PresentationSlide.id).where(
                        PresentationSlide.presentation_id == presentation.id
                    )
                )
            )
        )
        result.append(
            PresentationSummary(
                id=presentation.id,
                title=presentation.title,
                textbook_id=presentation.textbook_id,
                textbook_title=textbook.title if textbook else "",
                chapter_id=presentation.chapter_id,
                chapter_title=chapter.title if chapter else "",
                slide_count=slide_count,
                created_at=presentation.created_at,
                updated_at=presentation.updated_at,
            )
        )
    return result


def get_presentation(db: Session, presentation_id: int) -> PresentationRead:
    presentation = db.get(Presentation, presentation_id)
    if presentation is None:
        raise LessonPlanError(
            "PRESENTATION_NOT_FOUND", "课件不存在", status_code=404
        )
    return presentation_read(db, presentation)


def update_presentation(
    db: Session,
    presentation_id: int,
    *,
    title: str,
    theme: str,
    slides: list[SlideInput],
) -> PresentationRead:
    presentation = db.get(Presentation, presentation_id)
    if presentation is None:
        raise LessonPlanError(
            "PRESENTATION_NOT_FOUND", "课件不存在", status_code=404
        )
    presentation.title = title.strip()
    presentation.theme = theme
    db.execute(
        delete(PresentationSlide).where(
            PresentationSlide.presentation_id == presentation.id
        )
    )
    db.flush()
    for index, slide in enumerate(slides, start=1):
        db.add(
            PresentationSlide(
                presentation_id=presentation.id,
                order_index=index,
                layout=slide.layout,
                title=slide.title,
                content_json=json.dumps(
                    {
                        "bullets": slide.bullets,
                        "notes": slide.notes,
                        "source": slide.source,
                    },
                    ensure_ascii=False,
                ),
                notes=slide.notes,
            )
        )
    db.commit()
    db.refresh(presentation)
    return presentation_read(db, presentation)


def _set_run_font(
    run,
    size: int,
    *,
    bold: bool = False,
    color: RGBColor = INK,
    font: str = FONT,
) -> None:
    run.font.name = font
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.color.rgb = color
    r_pr = run._r.get_or_add_rPr()
    existing = r_pr.find(qn("a:ea"))
    if existing is not None:
        r_pr.remove(existing)
    east_asian = OxmlElement("a:ea")
    east_asian.set("typeface", font)
    r_pr.append(east_asian)


def _add_text(
    slide,
    left: float,
    top: float,
    width: float,
    height: float,
    text: str,
    *,
    size: int = 18,
    bold: bool = False,
    color: RGBColor = INK,
    align: PP_ALIGN = PP_ALIGN.LEFT,
    anchor: MSO_ANCHOR = MSO_ANCHOR.TOP,
    line_spacing: float = 1.15,
) -> Any:
    box = slide.shapes.add_textbox(
        Inches(left), Inches(top), Inches(width), Inches(height)
    )
    frame = box.text_frame
    frame.word_wrap = True
    frame.vertical_anchor = anchor
    frame.margin_left = 0
    frame.margin_right = 0
    frame.margin_top = 0
    frame.margin_bottom = 0
    paragraph = frame.paragraphs[0]
    paragraph.alignment = align
    paragraph.line_spacing = line_spacing
    run = paragraph.add_run()
    run.text = text
    _set_run_font(run, size, bold=bold, color=color)
    return box


def _add_bullets(
    slide,
    left: float,
    top: float,
    width: float,
    height: float,
    bullets: list[str],
    *,
    size: int = 18,
    color: RGBColor = INK,
    number: bool = False,
    gap: int = 10,
) -> None:
    box = slide.shapes.add_textbox(
        Inches(left), Inches(top), Inches(width), Inches(height)
    )
    frame = box.text_frame
    frame.word_wrap = True
    frame.margin_left = 0
    frame.margin_right = 0
    frame.margin_top = 0
    frame.margin_bottom = 0
    frame.clear()
    for index, item in enumerate(bullets):
        paragraph = frame.paragraphs[0] if index == 0 else frame.add_paragraph()
        paragraph.space_after = Pt(gap)
        paragraph.line_spacing = 1.25
        prefix = f"{index + 1:02d}   " if number else "•   "
        run = paragraph.add_run()
        run.text = prefix + item
        _set_run_font(run, size, color=color)


def _rect(
    slide,
    left: float,
    top: float,
    width: float,
    height: float,
    fill: RGBColor,
    *,
    line: RGBColor | None = None,
    rounded: bool = True,
):
    shape = slide.shapes.add_shape(
        MSO_SHAPE.ROUNDED_RECTANGLE if rounded else MSO_SHAPE.RECTANGLE,
        Inches(left),
        Inches(top),
        Inches(width),
        Inches(height),
    )
    shape.fill.solid()
    shape.fill.fore_color.rgb = fill
    if line is None:
        shape.line.fill.background()
    else:
        shape.line.color.rgb = line
    shape.shadow.inherit = False
    return shape


def _background(slide, color: RGBColor) -> None:
    background = slide.background
    background.fill.solid()
    background.fill.fore_color.rgb = color


def _header(slide, title: str, kicker: str = "TEACHING DESIGN") -> None:
    _background(slide, PAPER)
    _add_text(slide, 0.7, 0.42, 8.8, 0.3, kicker, size=9, bold=True, color=BLUE)
    _add_text(slide, 0.7, 0.72, 11.8, 0.7, title, size=30, bold=True, color=INK)
    _rect(slide, 0.7, 1.55, 1.0, 0.08, BLUE, rounded=False)


def _footer(slide, source: str, page_no: int) -> None:
    _rect(slide, 0.7, 7.04, 11.95, 0.01, LINE, rounded=False)
    if source:
        _add_text(slide, 0.7, 7.12, 10.8, 0.25, source, size=8, color=MUTED)
    _add_text(
        slide,
        12.0,
        7.12,
        0.65,
        0.25,
        f"{page_no:02d}",
        size=9,
        color=MUTED,
        align=PP_ALIGN.RIGHT,
    )


def _layout_cover(prs, slide_data: dict[str, Any], page_no: int) -> None:
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    _background(slide, RGBColor(0x10, 0x1A, 0x33))
    _rect(slide, 0, 0, 0.18, 7.5, BLUE, rounded=False)
    _add_text(slide, 0.9, 0.85, 11.6, 0.35, "TEACHING DESIGN · 课堂课件", size=10, bold=True, color=RGBColor(0xA9, 0xC2, 0xFF))
    _add_text(slide, 0.9, 1.7, 11.4, 1.8, slide_data["title"], size=40, bold=True, color=WHITE, line_spacing=1.1)
    _add_text(slide, 0.9, 3.7, 11.2, 0.6, " —— 以教材原文为依据的教学设计", size=18, color=RGBColor(0xC9, 0xD6, 0xF5))
    _rect(slide, 0.9, 4.65, 2.2, 0.08, RGBColor(0xFF, 0xB6, 0x48), rounded=False)
    meta = slide_data["bullets"]
    _add_bullets(slide, 0.9, 5.0, 11.2, 1.2, meta, size=13, color=RGBColor(0xD9, 0xE2, 0xF5), gap=6)
    _add_text(slide, 0.9, 6.85, 10.8, 0.25, slide_data.get("source", ""), size=8, color=RGBColor(0x8F, 0xA3, 0xC8))
    _add_text(slide, 12.0, 6.85, 0.7, 0.25, f"{page_no:02d}", size=9, color=RGBColor(0x8F, 0xA3, 0xC8), align=PP_ALIGN.RIGHT)


def _layout_agenda(prs, slide_data: dict[str, Any], page_no: int) -> None:
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    _header(slide, slide_data["title"], "AGENDA")
    bullets = slide_data["bullets"]
    for index, item in enumerate(bullets[:7]):
        column = index // 4
        row = index % 4
        left = 0.9 + column * 6.0
        top = 2.0 + row * 1.05
        _rect(slide, left, top, 0.62, 0.62, SOFT_BLUE)
        _add_text(slide, left + 0.12, top + 0.12, 0.4, 0.35, f"{index + 1:02d}", size=13, bold=True, color=NAVY)
        _add_text(slide, left + 0.85, top + 0.1, 4.8, 0.45, item, size=17, bold=True, color=INK)
    _footer(slide, slide_data.get("source", ""), page_no)


def _layout_objectives(prs, slide_data: dict[str, Any], page_no: int) -> None:
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    _header(slide, slide_data["title"], "LEARNING OBJECTIVES")
    bullets = slide_data["bullets"]
    colors = [SOFT_BLUE, SOFT_TEAL, SOFT_AMBER]
    accents = [BLUE, TEAL, AMBER]
    for index, item in enumerate(bullets[:3]):
        left = 0.8 + index * 4.1
        _rect(slide, left, 2.0, 3.75, 3.5, colors[index])
        _rect(slide, left, 2.0, 3.75, 0.08, accents[index], rounded=False)
        _add_text(slide, left + 0.28, 2.28, 3.1, 0.35, f"0{index + 1}", size=18, bold=True, color=accents[index])
        _add_text(slide, left + 0.28, 2.82, 3.15, 2.2, item, size=16, color=INK, line_spacing=1.35)
    _footer(slide, slide_data.get("source", ""), page_no)


def _layout_lead_in(prs, slide_data: dict[str, Any], page_no: int) -> None:
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    _header(slide, slide_data["title"], "LEAD-IN")
    bullets = slide_data["bullets"]
    question = bullets[0] if bullets else ""
    _rect(slide, 0.8, 1.95, 11.8, 1.2, SOFT_BLUE)
    _add_text(slide, 1.1, 2.2, 11.1, 0.7, question, size=19, bold=True, color=NAVY)
    _add_bullets(slide, 0.9, 3.55, 11.0, 2.5, bullets[1:], size=15, gap=14)
    _footer(slide, slide_data.get("source", ""), page_no)


def _layout_content(prs, slide_data: dict[str, Any], page_no: int) -> None:
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    _header(slide, slide_data["title"], "NEW KNOWLEDGE")
    bullets = slide_data["bullets"]
    for index, item in enumerate(bullets[:4]):
        top = 2.0 + index * 1.05
        _rect(slide, 0.8, top, 0.58, 0.58, SOFT_BLUE)
        _add_text(slide, 0.93, top + 0.12, 0.35, 0.3, f"{index + 1}", size=12, bold=True, color=NAVY)
        _add_text(slide, 1.65, top + 0.04, 10.7, 0.7, item, size=16, color=INK)
    _footer(slide, slide_data.get("source", ""), page_no)


def _layout_activity(prs, slide_data: dict[str, Any], page_no: int) -> None:
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    _header(slide, slide_data["title"], "CLASSROOM ACTIVITY")
    bullets = slide_data["bullets"]
    if bullets:
        _rect(slide, 0.8, 1.9, 11.8, 1.05, SOFT_AMBER)
        _add_text(slide, 1.1, 2.1, 11.2, 0.6, bullets[0], size=18, bold=True, color=AMBER)
    _add_bullets(slide, 0.9, 3.3, 11.1, 2.9, bullets[1:], size=15, gap=13)
    _footer(slide, slide_data.get("source", ""), page_no)


def _layout_summary(prs, slide_data: dict[str, Any], page_no: int) -> None:
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    _header(slide, slide_data["title"], "SUMMARY")
    bullets = slide_data["bullets"]
    for index, item in enumerate(bullets[:4]):
        column = index % 2
        row = index // 2
        left = 0.85 + column * 6.05
        top = 2.0 + row * 1.75
        _rect(slide, left, top, 5.55, 1.4, WHITE, line=LINE)
        _rect(slide, left, top, 0.08, 1.4, TEAL, rounded=False)
        _add_text(slide, left + 0.3, top + 0.22, 4.95, 0.9, item, size=14, color=INK, line_spacing=1.3)
    _footer(slide, slide_data.get("source", ""), page_no)


def _layout_homework(prs, slide_data: dict[str, Any], page_no: int) -> None:
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    _header(slide, slide_data["title"], "HOMEWORK")
    bullets = slide_data["bullets"]
    basic = [item[3:] for item in bullets if item.startswith("基础：")]
    extended = [item[3:] for item in bullets if item.startswith("拓展：")]
    if not basic:
        basic = bullets[:1]
    if not extended:
        extended = bullets[1:2]
    _rect(slide, 0.8, 1.95, 5.8, 3.9, SOFT_BLUE)
    _add_text(slide, 1.1, 2.2, 4.9, 0.4, "基础巩固", size=19, bold=True, color=NAVY)
    _add_bullets(slide, 1.1, 2.9, 4.9, 2.5, basic, size=15, gap=10)
    _rect(slide, 6.95, 1.95, 5.6, 3.9, SOFT_AMBER)
    _add_text(slide, 7.25, 2.2, 4.7, 0.4, "拓展迁移", size=19, bold=True, color=AMBER)
    _add_bullets(slide, 7.25, 2.9, 4.7, 2.5, extended, size=15, gap=10)
    _footer(slide, slide_data.get("source", ""), page_no)


def _layout_sources(prs, slide_data: dict[str, Any], page_no: int) -> None:
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    _header(slide, slide_data["title"], "SOURCES")
    _add_bullets(slide, 0.9, 2.0, 11.2, 4.6, slide_data["bullets"], size=13, color=INK, gap=12)
    _footer(slide, "", page_no)


_LAYOUTS = {
    "cover": _layout_cover,
    "agenda": _layout_agenda,
    "objectives": _layout_objectives,
    "lead_in": _layout_lead_in,
    "content": _layout_content,
    "activity": _layout_activity,
    "summary": _layout_summary,
    "homework": _layout_homework,
    "sources": _layout_sources,
}


def _add_notes(slide, notes: str) -> None:
    if notes:
        slide.notes_slide.notes_text_frame.text = notes


def build_pptx(presentation: Presentation, slides: list[PresentationSlide]) -> io.BytesIO:
    prs = PptxPresentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)

    for page_no, slide_row in enumerate(slides, start=1):
        try:
            content = json.loads(slide_row.content_json)
        except ValueError:
            content = {}
        data = {
            "title": slide_row.title,
            "bullets": list(content.get("bullets") or []),
            "notes": content.get("notes") or slide_row.notes or "",
            "source": content.get("source") or "",
            "layout": slide_row.layout,
        }
        renderer = _LAYOUTS.get(slide_row.layout, _layout_content)
        renderer(prs, data, page_no)
        _add_notes(prs.slides[-1], data["notes"])

    buffer = io.BytesIO()
    prs.save(buffer)
    buffer.seek(0)
    return buffer


def export_presentation(
    db: Session, presentation_id: int
) -> tuple[io.BytesIO, str]:
    presentation = db.get(Presentation, presentation_id)
    if presentation is None:
        raise LessonPlanError(
            "PRESENTATION_NOT_FOUND", "课件不存在", status_code=404
        )
    slides = list(
        db.scalars(
            select(PresentationSlide)
            .where(PresentationSlide.presentation_id == presentation.id)
            .order_by(PresentationSlide.order_index.asc())
        )
    )
    if not slides:
        raise LessonPlanError(
            "PRESENTATION_EMPTY", "课件没有页面，无法导出", status_code=422
        )
    filename = re.sub(r"[\\/:*?\"<>|]+", "_", presentation.title).strip() or "教学设计课件"
    return build_pptx(presentation, slides), f"{filename}.pptx"
