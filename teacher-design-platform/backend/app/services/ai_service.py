from __future__ import annotations

import json
import logging
import os
import re
from dataclasses import dataclass
from typing import Any

import httpx

from app.models.chapter import Chapter
from app.models.content_fragment import ContentFragment
from app.models.textbook import Textbook
from app.services.plan_content import normalize_plan_content


logger = logging.getLogger(__name__)


class AIGenerationError(Exception):
    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


@dataclass
class AIGenerationResult:
    plans: list[dict[str, Any]]
    provider: str
    model: str


def get_ai_status() -> dict[str, Any]:
    api_key, base_url, model = _api_config()
    fallback = _as_bool(os.getenv("AI_LOCAL_FALLBACK"), default=True)
    configured = bool(api_key)
    return {
        "configured": configured,
        "provider": "openai-compatible" if configured else "local",
        "model": model if configured else "local-pedagogy-v1",
        "fallback": fallback,
        "base_url": base_url if configured else None,
        "message": (
            "在线模型已配置"
            if configured
            else "未配置在线模型，当前使用本地教学策略模板生成"
        ),
    }


_METHODS = [
    {
        "key": "inquiry",
        "name": "探究式学习",
        "summary": "以核心问题驱动学生阅读教材、提出假设、合作探究并归纳结论。",
    },
    {
        "key": "task",
        "name": "任务驱动与合作学习",
        "summary": "把学习内容拆成可执行任务，通过小组合作、成果展示和评价完成知识建构。",
    },
    {
        "key": "context",
        "name": "情境教学与问题链",
        "summary": "从真实生活情境出发，用递进问题链连接教材知识与迁移应用。",
    },
]


def _as_bool(value: str | None, default: bool) -> bool:
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


def _sentences(fragments: list[ContentFragment]) -> list[str]:
    joined = "\n".join(fragment.text for fragment in fragments)
    pieces = re.split(r"[。！？；\n]+", joined)
    result: list[str] = []
    seen: set[str] = set()
    for piece in pieces:
        text = " ".join(piece.split()).strip(" ，,、")
        if 8 <= len(text) <= 110 and text not in seen:
            seen.add(text)
            result.append(text)
    return result


def _citations(
    fragments: list[ContentFragment], chapter: Chapter
) -> list[dict[str, Any]]:
    citations: list[dict[str, Any]] = []
    for fragment in fragments:
        text = fragment.text.strip()
        if not text or fragment.block_type == "heading":
            continue
        locator: dict[str, Any] = {}
        try:
            locator = json.loads(fragment.source_locator_json)
        except ValueError:
            locator = {}
        citations.append(
            {
                "fragment_id": fragment.id,
                "chapter": chapter.title,
                "page_no": fragment.page_no,
                "page_label": fragment.page_label,
                "locator": locator,
                "quote": text[:120],
            }
        )
        if len(citations) >= 4:
            break
    return citations


def _source_text(textbook: Textbook, chapter: Chapter, citations: list[dict[str, Any]]) -> str:
    page_values = [
        citation["page_no"]
        for citation in citations
        if citation.get("page_no") is not None
    ]
    if page_values:
        pages = "、".join(str(value) for value in sorted(set(page_values)))
        return f"教材《{textbook.title}》· {chapter.title} · 第 {pages} 页"
    return f"教材《{textbook.title}》· {chapter.title} · 段落/表格定位"


def _network_case(textbook: Textbook, chapter: Chapter) -> str:
    """Pick a familiar, web-typical case for the local teaching template."""
    subject = (textbook.subject or "").strip()
    title = chapter.title or ""
    if any(keyword in subject for keyword in ("信息", "计算机", "网络")):
        if any(keyword in title for keyword in ("编码", "二进制", "数制")):
            return "共享单车扫码开锁"
        if any(keyword in title for keyword in ("算法", "程序", "计算")):
            return "短视频推荐算法"
        if any(keyword in title for keyword in ("安全", "隐私")):
            return "钓鱼网站与个人信息保护"
        if any(keyword in title for keyword in ("人工智能", "智能")):
            return "智能语音助手"
        if any(keyword in title for keyword in ("网络", "协议", "互联网")):
            return "校园网访问网页"
        if any(keyword in title for keyword in ("数据", "信息", "数字化")):
            return "在线购物订单与物流信息"
        return "移动支付"
    subject_cases = {
        "数学": "外卖配送路线优化",
        "语文": "网络流行语与社交媒体表达",
        "英语": "社交媒体英文短视频",
        "物理": "手机无线充电",
        "化学": "网络食品检测报告",
        "生物": "网络上的基因检测广告",
        "历史": "数字博物馆",
        "地理": "在线地图导航",
        "道德与法治": "网络问政与个人信息保护",
        "科学": "在线科普实验视频",
        "体育": "智能运动手环",
        "音乐": "网络音乐推荐",
        "美术": "数字绘画平台",
    }
    for subject_key, case_name in subject_cases.items():
        if subject_key in subject:
            return case_name
    return "在线购物与移动支付"


def _process_for_method(
    method_key: str,
    chapter_title: str,
    key_points: list[str],
    case_name: str,
) -> list[dict[str, Any]]:
    point = key_points[0] if key_points else chapter_title
    if method_key == "inquiry":
        return [
            {
                "stage": "情境导入",
                "minutes": 5,
                "teacher": f"呈现网络典型案例“{case_name}”，引出“{chapter_title}”，提出核心问题。",
                "student": "观察案例，尝试用自己的语言描述问题。",
                "intent": "用网络典型案例激活已有经验，形成探究动机。",
            },
            {
                "stage": "提出问题",
                "minutes": 7,
                "teacher": f"围绕“{point}”提出 2—3 个递进问题，明确探究任务。",
                "student": "筛选问题，作出初步猜想。",
                "intent": "把教材内容转化为可探究的问题链。",
            },
            {
                "stage": "自主探究",
                "minutes": 12,
                "teacher": f"指导学生围绕“{case_name}”阅读教材原文，标记关键词和证据。",
                "student": "独立阅读、圈画、记录发现。",
                "intent": "保证学生与教材原文充分接触，并能联系案例证据。",
            },
            {
                "stage": "合作交流",
                "minutes": 10,
                "teacher": "组织小组交流，追问证据与结论之间的关系。",
                "student": "小组讨论、补充证据、形成共同结论。",
                "intent": "在交流中修正理解，学习表达与倾听。",
            },
            {
                "stage": "归纳建构",
                "minutes": 7,
                "teacher": "引导学生归纳概念、方法或规律，形成板书结构。",
                "student": "用自己的话复述并完成知识结构图。",
                "intent": "从具体探究走向结构化理解。",
            },
            {
                "stage": "当堂检测",
                "minutes": 4,
                "teacher": "出示基础题和一道变式题，收集反馈。",
                "student": "独立完成并说明理由。",
                "intent": "检验目标达成，暴露典型问题。",
            },
        ]
    if method_key == "task":
        return [
            {
                "stage": "任务发布",
                "minutes": 5,
                "teacher": f"发布“围绕网络典型案例‘{case_name}’，完成一份关于{chapter_title}的学习任务单”的总任务。",
                "student": "明确任务要求、成果形式和评价标准。",
                "intent": "用网络典型案例和任务统领整节课的学习活动。",
            },
            {
                "stage": "任务一：读懂教材",
                "minutes": 10,
                "teacher": "提供阅读支架，指导学生提取关键信息。",
                "student": "完成信息提取表，标注原文依据。",
                "intent": "建立任务与教材原文的对应关系。",
            },
            {
                "stage": "任务二：合作解决",
                "minutes": 12,
                "teacher": f"巡视小组，围绕“{case_name}”中的共性问题进行点拨。",
                "student": "分工合作，完成任务单中的解释与应用题。",
                "intent": "在合作中练习表达、分工和证据意识。",
            },
            {
                "stage": "成果展示",
                "minutes": 10,
                "teacher": "组织展示，使用评价量规进行同伴互评。",
                "student": "展示成果，回应质疑，记录改进点。",
                "intent": "让学习成果可见、可评价、可改进。",
            },
            {
                "stage": "评价反思",
                "minutes": 5,
                "teacher": "引导学生对照目标反思任务完成质量。",
                "student": "完成自评表，写下一条改进计划。",
                "intent": "形成任务—评价—改进的闭环。",
            },
            {
                "stage": "总结提升",
                "minutes": 3,
                "teacher": "归纳本课知识结构与任务方法。",
                "student": "整理笔记，完成课堂小结。",
                "intent": "把任务经验提升为可迁移的方法。",
            },
        ]
    return [
        {
            "stage": "生活情境",
            "minutes": 6,
            "teacher": f"呈现网络典型案例“{case_name}”，引出“{chapter_title}”，呈现关键矛盾或现象。",
            "student": "观察、描述，调动已有经验。",
            "intent": "让新知在网络典型案例中产生意义。",
        },
        {
            "stage": "问题链",
            "minutes": 9,
            "teacher": f"围绕“{point}”设计由浅入深的问题链。",
            "student": "逐个回答，暴露前概念和困惑。",
            "intent": "用问题链连接情境与教材概念。",
        },
        {
            "stage": "新知建构",
            "minutes": 12,
            "teacher": "结合教材原文讲解、示范，帮助学生形成概念。",
            "student": "对照原文，完成概念图和示例。",
            "intent": "在问题解决中建构新知。",
        },
        {
            "stage": "应用迁移",
            "minutes": 10,
            "teacher": "再提供一个网络案例，指导迁移应用。",
            "student": "独立完成迁移任务，说明依据。",
            "intent": "检验理解深度，促进迁移。",
        },
        {
            "stage": "总结提升",
            "minutes": 5,
            "teacher": "回扣问题链，梳理知识和方法。",
            "student": "用自己的话总结，完成板书补充。",
            "intent": "形成从情境到概念的完整闭环。",
        },
        {
            "stage": "作业布置",
            "minutes": 3,
            "teacher": "布置基础巩固与情境拓展作业。",
            "student": "记录作业要求，提出疑问。",
            "intent": "把课堂学习延伸到真实任务。",
        },
    ]


def _local_plan(
    textbook: Textbook,
    chapter: Chapter,
    fragments: list[ContentFragment],
    method: dict[str, str],
) -> dict[str, Any]:
    sentences = _sentences(fragments)
    key_points = sentences[:3] or [f"理解《{chapter.title}》的核心内容"]
    citations = _citations(fragments, chapter)
    source = _source_text(textbook, chapter, citations)
    case_name = _network_case(textbook, chapter)
    process = _process_for_method(
        method["key"], chapter.title, key_points, case_name
    )
    title = f"《{chapter.title}》{method['name']}教学设计"
    summary = (
        f"围绕《{chapter.title}》，采用{method['name']}，"
        f"以网络典型案例“{case_name}”为情境，组织 45 分钟课堂学习。"
    )
    return {
        "method_key": method["key"],
        "method_name": method["name"],
        "title": title,
        "summary": summary,
        "duration": "45分钟",
        "objectives": {
            "knowledge": [
                f"说出《{chapter.title}》中的核心概念和关键结论。",
                f"能结合教材原文解释：{key_points[0]}。",
            ],
            "skills": [
                f"能结合网络典型案例“{case_name}”提取关键信息，并用证据支持自己的表达。",
                "能在新的网络案例中迁移运用本课方法解决基础问题。",
            ],
            "attitude": [
                "愿意倾听同伴观点，主动修正自己的理解。",
                "感受学科知识与网络典型应用场景的联系。",
            ],
        },
        "key_points": key_points,
        "difficulties": [
            f"把“{key_points[0]}”迁移到新的问题情境。",
            "用完整的证据链表达思考过程。",
        ],
        "materials": [
            "教材原文",
            f"网络典型案例“{case_name}”材料",
            "学习任务单",
            "板书/课件",
            "当堂检测题",
        ],
        "process": process,
        "blackboard": [chapter.title, f"案例：{case_name}", *key_points],
        "homework": {
            "basic": [f"朗读并整理《{chapter.title}》的核心概念。", "完成教材配套基础练习。"],
            "extended": [
                "再找一个网络典型案例，说明它如何体现本课核心概念，并写出判断依据。"
            ],
        },
        "assessment": ["案例讨论参与度", "课堂提问与追问", "任务单完成质量", "当堂检测正确率"],
        "citations": citations,
        "video_resources": [],
        "source": source,
        "provider_note": "本地教学策略模板生成",
    }


def _local_plans(
    textbook: Textbook, chapter: Chapter, fragments: list[ContentFragment]
) -> list[dict[str, Any]]:
    return [
        _local_plan(textbook, chapter, fragments, method)
        for method in _METHODS
    ]


def _api_config() -> tuple[str | None, str, str]:
    key = (
        os.getenv("LLM_API_KEY")
        or os.getenv("OPENAI_API_KEY")
        or os.getenv("DEEPSEEK_API_KEY")
    )
    base_url = (
        os.getenv("LLM_BASE_URL")
        or os.getenv("OPENAI_BASE_URL")
        or "https://api.deepseek.com/v1"
    ).rstrip("/")
    model = os.getenv("LLM_MODEL") or "deepseek-chat"
    return (key.strip() if key else None), base_url, model


def _fragment_payload(fragments: list[ContentFragment]) -> list[dict[str, Any]]:
    payload = []
    for fragment in fragments[:20]:
        payload.append(
            {
                "fragment_id": fragment.id,
                "page_no": fragment.page_no,
                "text": fragment.text[:600],
                "locator": fragment.source_locator_json,
            }
        )
    return payload


def _strip_json_fence(content: str) -> str:
    content = content.strip()
    if content.startswith("```"):
        content = re.sub(r"^```(?:json)?\s*", "", content)
        content = re.sub(r"\s*```$", "", content)
    return content.strip()


def _call_live_model(
    textbook: Textbook,
    chapter: Chapter,
    fragments: list[ContentFragment],
    *,
    api_key: str,
    base_url: str,
    model: str,
) -> list[dict[str, Any]]:
    prompt = {
        "textbook": textbook.title,
        "subject": textbook.subject,
        "stage": textbook.stage,
        "chapter": chapter.title,
        "fragments": _fragment_payload(fragments),
    }
    system = (
        "你是中小学教学设计专家。只输出 JSON 对象，不要 Markdown。"
        '必须输出格式：{"plans":[三套教学设计]}。'
        "必须生成 3 套方法明显不同的教学设计，每套包含："
        "method_key(inquiry/task/context)、method_name、title、summary、"
        "objectives(knowledge/skills/attitude 三个字符串数组)、"
        "key_points、difficulties、materials、process(每项含 stage/minutes/teacher/student/intent)、"
        "blackboard、homework(basic/extended)、assessment、"
        "citations(每项含 fragment_id/quote)。"
        "所有列表字段必须输出 JSON 数组，不能输出成单个字符串。"
        "每套方案必须围绕一个明确的网络典型案例展开（如共享单车扫码、在线购物、移动支付、短视频推荐、远程医疗、在线地图等，按学科选择），"
        "summary 必须写出该案例名称，process 的导入或任务发布等环节必须围绕该案例展开，不能只写“生活情境”这类空泛表述。"
        "知识点和关键结论必须依据提供的教材片段，不能编造教材没有的事实；网络典型案例可以作为真实应用情境补充。"
    )
    body = {
        "model": model,
        "temperature": 0.6,
        "messages": [
            {"role": "system", "content": system},
            {
                "role": "user",
                "content": json.dumps(prompt, ensure_ascii=False),
            },
        ],
    }
    try:
        with httpx.Client(timeout=180.0) as client:
            response = client.post(
                f"{base_url}/chat/completions",
                headers={
                    "Authorization": f"Bearer {api_key}",
                    "Content-Type": "application/json",
                },
                json=body,
            )
            response.raise_for_status()
            content = response.json()["choices"][0]["message"]["content"]
    except Exception as exc:
        raise AIGenerationError(
            "AI_REQUEST_FAILED",
            f"在线模型调用失败：{exc}",
        ) from exc

    try:
        parsed = json.loads(_strip_json_fence(content))
        plans = None
        if isinstance(parsed, list):
            plans = parsed
        elif isinstance(parsed, dict):
            for key in (
                "plans",
                "designs",
                "lesson_plans",
                "lessonPlans",
                "教学方案",
                "教学设计",
            ):
                if isinstance(parsed.get(key), list):
                    plans = parsed[key]
                    break
            if plans is None:
                for value in parsed.values():
                    if (
                        isinstance(value, list)
                        and len(value) == 3
                        and all(
                            isinstance(item, dict) and item.get("method_name")
                            for item in value
                        )
                    ):
                        plans = value
                        break
        if not isinstance(plans, list) or len(plans) != 3:
            raise ValueError("教学设计不是 3 套")
        for plan in plans:
            if not isinstance(plan, dict) or not plan.get("method_name"):
                raise ValueError("教学设计字段不完整")
        return [normalize_plan_content(plan) for plan in plans]
    except Exception as exc:
        raise AIGenerationError(
            "AI_RESPONSE_INVALID",
            f"在线模型返回内容无法解析：{exc}",
        ) from exc


def generate_lesson_plans(
    textbook: Textbook,
    chapter: Chapter,
    fragments: list[ContentFragment],
) -> AIGenerationResult:
    api_key, base_url, model = _api_config()
    fallback = _as_bool(os.getenv("AI_LOCAL_FALLBACK"), default=True)

    if api_key:
        last_error: AIGenerationError | None = None
        for attempt in range(2):
            try:
                plans = _call_live_model(
                    textbook,
                    chapter,
                    fragments,
                    api_key=api_key,
                    base_url=base_url,
                    model=model,
                )
                return AIGenerationResult(
                    plans=plans,
                    provider="openai-compatible",
                    model=model,
                )
            except AIGenerationError as exc:
                last_error = exc
                logger.warning(
                    "online model attempt %s failed: %s",
                    attempt + 1,
                    exc.message,
                )
                if not fallback:
                    raise
        if last_error is not None:
            logger.warning("online model failed, falling back to local template: %s", last_error.message)

    if not fallback:
        raise AIGenerationError(
            "AI_NOT_CONFIGURED",
            "未配置在线模型，且本地回退已关闭",
        )

    return AIGenerationResult(
        plans=_local_plans(textbook, chapter, fragments),
        provider="local",
        model="local-pedagogy-v1",
    )
