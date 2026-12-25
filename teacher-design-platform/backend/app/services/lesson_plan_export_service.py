from __future__ import annotations

import io
import json

from docx import Document
from docx.oxml.ns import qn
from docx.shared import Cm, Pt

from app.models.chapter import Chapter
from app.models.lesson_plan import LessonPlan, LessonPlanSet
from app.models.textbook import Textbook
from app.services.plan_content import normalize_plan_content


def _set_font(run, size: float = 10.5, bold: bool = False) -> None:
    run.font.name = "宋体"
    run.font.size = Pt(size)
    run.bold = bold
    run._element.get_or_add_rPr().rFonts.set(qn("w:eastAsia"), "宋体")


def _add_title(document: Document, text: str, size: float = 18) -> None:
    paragraph = document.add_paragraph()
    paragraph.alignment = 1
    run = paragraph.add_run(text)
    _set_font(run, size=size, bold=True)


def _add_heading(document: Document, text: str) -> None:
    paragraph = document.add_paragraph()
    paragraph.paragraph_format.space_before = Pt(10)
    paragraph.paragraph_format.space_after = Pt(4)
    run = paragraph.add_run(text)
    _set_font(run, size=13, bold=True)


def _add_paragraph(document: Document, text: object, bold: bool = False) -> None:
    paragraph = document.add_paragraph()
    run = paragraph.add_run(str(text or ""))
    _set_font(run, bold=bold)


def _add_bullets(document: Document, values: object) -> None:
    for value in values or []:
        _add_paragraph(document, f"• {value}")


def _add_plan_body(document: Document, plan: LessonPlan, content: dict) -> None:
    section_index = 0
    numerals = "一二三四五六七八九"

    def section(title: str) -> None:
        nonlocal section_index
        section_index += 1
        _add_heading(
            document,
            f"{numerals[section_index - 1] if section_index <= 9 else section_index}、{title}",
        )

    _add_title(document, plan.title, size=16)
    _add_paragraph(
        document,
        f"教学方法：{plan.method_name}    建议课时：{content.get('duration') or '45分钟'}",
    )
    _add_paragraph(document, plan.summary)

    section("学习目标")
    objectives = content.get("objectives") or {}
    _add_paragraph(document, "知识与技能", bold=True)
    _add_bullets(document, objectives.get("knowledge"))
    _add_bullets(document, objectives.get("skills"))
    _add_paragraph(document, "过程与素养", bold=True)
    _add_bullets(document, objectives.get("attitude"))

    section("教学重点与难点")
    _add_paragraph(document, "教学重点", bold=True)
    _add_bullets(document, content.get("key_points"))
    _add_paragraph(document, "教学难点", bold=True)
    _add_bullets(document, content.get("difficulties"))

    materials = content.get("materials") or []
    if materials:
        section("教学准备")
        _add_bullets(document, materials)

    section("教学过程")
    process = content.get("process") or []
    if process:
        table = document.add_table(rows=1, cols=5)
        table.style = "Table Grid"
        headers = ["环节", "时间", "教师活动", "学生活动", "设计意图"]
        for index, header in enumerate(headers):
            cell = table.rows[0].cells[index]
            cell.text = ""
            run = cell.paragraphs[0].add_run(header)
            _set_font(run, size=9, bold=True)
        for stage in process:
            cells = table.add_row().cells
            values = [
                stage.get("stage"),
                f"{stage.get('minutes', '')}′",
                stage.get("teacher"),
                stage.get("student"),
                stage.get("intent"),
            ]
            for index, value in enumerate(values):
                cells[index].text = ""
                run = cells[index].paragraphs[0].add_run(str(value or ""))
                _set_font(run, size=9)

    blackboard = content.get("blackboard") or []
    if blackboard:
        section("板书设计")
        _add_bullets(document, blackboard)

    homework = content.get("homework") or {}
    section("作业设计")
    _add_paragraph(document, "基础作业", bold=True)
    _add_bullets(document, homework.get("basic"))
    _add_paragraph(document, "拓展作业", bold=True)
    _add_bullets(document, homework.get("extended"))

    section("评价方式")
    _add_bullets(document, content.get("assessment"))

    videos = content.get("video_resources") or []
    section("视频资源")
    if videos:
        for video in videos:
            _add_paragraph(
                document,
                f"• {video.get('title')}  {video.get('url')}",
            )
    else:
        _add_paragraph(document, "本方案未引用视频资源，不生成虚假链接。")

    note = content.get("provider_note") or "本地教学策略模板生成"
    _add_paragraph(document, f"生成方式：{note}")


def export_lesson_plan_docx(
    plan: LessonPlan,
    textbook: Textbook,
    chapter: Chapter,
) -> bytes:
    document = Document()
    section = document.sections[0]
    section.top_margin = Cm(2)
    section.bottom_margin = Cm(2)
    section.left_margin = Cm(2.2)
    section.right_margin = Cm(2.2)

    style = document.styles["Normal"]
    style.font.name = "宋体"
    style.font.size = Pt(10.5)
    style.element.rPr.rFonts.set(qn("w:eastAsia"), "宋体")

    content = normalize_plan_content(json.loads(plan.content_json))
    _add_plan_body(document, plan, content)
    _add_paragraph(
        document,
        f"教材：{textbook.title}    章节：{chapter.title}",
    )

    buffer = io.BytesIO()
    document.save(buffer)
    return buffer.getvalue()


def export_lesson_plan_set_docx(
    plan_set: LessonPlanSet,
    textbook: Textbook,
    chapter: Chapter,
) -> bytes:
    document = Document()
    section = document.sections[0]
    section.top_margin = Cm(2)
    section.bottom_margin = Cm(2)
    section.left_margin = Cm(2.2)
    section.right_margin = Cm(2.2)
    style = document.styles["Normal"]
    style.font.name = "宋体"
    style.font.size = Pt(10.5)
    style.element.rPr.rFonts.set(qn("w:eastAsia"), "宋体")

    _add_title(document, f"{chapter.title} · 三套教学设计", size=18)
    _add_paragraph(document, f"教材：{textbook.title}")

    for index, plan in enumerate(plan_set.plans):
        if index:
            document.add_page_break()
        content = normalize_plan_content(json.loads(plan.content_json))
        _add_plan_body(document, plan, content)

    buffer = io.BytesIO()
    document.save(buffer)
    return buffer.getvalue()
