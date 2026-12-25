from __future__ import annotations

from typing import Any


def as_string_list(value: Any) -> list[str]:
    if value is None:
        return []
    if isinstance(value, list):
        return [str(item) for item in value if item is not None and str(item).strip()]
    if isinstance(value, dict):
        return [
            str(item)
            for item in value.values()
            if item is not None and str(item).strip()
        ]
    text = str(value).strip()
    if not text:
        return []
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    return lines or [text]


def normalize_plan_content(content: dict[str, Any] | None) -> dict[str, Any]:
    """兼容在线模型把数组字段返回成字符串的情况。"""
    data = dict(content or {})

    objectives = data.get("objectives")
    if not isinstance(objectives, dict):
        objectives = {}
    objectives = dict(objectives)
    for key in ("knowledge", "skills", "attitude"):
        objectives[key] = as_string_list(objectives.get(key))
    data["objectives"] = objectives

    for key in (
        "key_points",
        "difficulties",
        "materials",
        "blackboard",
        "assessment",
    ):
        data[key] = as_string_list(data.get(key))

    homework = data.get("homework")
    if isinstance(homework, str):
        homework = {"basic": homework, "extended": ""}
    if not isinstance(homework, dict):
        homework = {}
    data["homework"] = {
        "basic": as_string_list(homework.get("basic")),
        "extended": as_string_list(homework.get("extended")),
    }

    process = data.get("process")
    data["process"] = (
        [item for item in process if isinstance(item, dict)]
        if isinstance(process, list)
        else []
    )

    citations = data.get("citations")
    data["citations"] = (
        [item for item in citations if isinstance(item, dict)]
        if isinstance(citations, list)
        else []
    )

    videos = data.get("video_resources")
    data["video_resources"] = (
        [item for item in videos if isinstance(item, dict)]
        if isinstance(videos, list)
        else []
    )
    return data
