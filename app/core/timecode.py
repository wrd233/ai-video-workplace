from __future__ import annotations

import re


class TimecodeError(ValueError):
    pass


def parse_timecode(value: str | int | float | None) -> float:
    if value is None:
        raise TimecodeError("时间码不能为空")
    if isinstance(value, (int, float)):
        if value < 0:
            raise TimecodeError("时间码不能为负数")
        return float(value)

    raw = str(value).strip()
    if not raw:
        raise TimecodeError("时间码不能为空")
    if re.fullmatch(r"\d+(\.\d+)?", raw):
        return float(raw)

    parts = raw.split(":")
    if len(parts) == 2:
        minutes, seconds = parts
        hours = "0"
    elif len(parts) == 3:
        hours, minutes, seconds = parts
    else:
        raise TimecodeError(f"无法解析时间码：{value}")

    try:
        h = int(hours)
        m = int(minutes)
        s = float(seconds)
    except ValueError as exc:
        raise TimecodeError(f"无法解析时间码：{value}") from exc
    if h < 0 or m < 0 or m >= 60 or s < 0 or s >= 60:
        raise TimecodeError(f"时间码超出有效范围：{value}")
    return h * 3600 + m * 60 + s


def format_timecode(seconds: float) -> str:
    if seconds < 0:
        raise TimecodeError("时间码不能为负数")
    whole = int(seconds)
    tenths = round((seconds - whole) * 10)
    if tenths == 10:
        whole += 1
        tenths = 0
    minutes = whole // 60
    secs = whole % 60
    return f"{minutes:02d}:{secs:02d}.{tenths}"


def segment_duration(segment: dict) -> float:
    return max(0.0, parse_timecode(segment["timeline_end"]) - parse_timecode(segment["timeline_start"]))
