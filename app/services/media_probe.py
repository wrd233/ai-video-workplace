from __future__ import annotations

from pathlib import Path
import json
import shutil
import subprocess
from typing import Any

from app.core.timecode import segment_duration


def ffprobe_available() -> bool:
    return shutil.which("ffprobe") is not None


def _ratio_to_float(value: str | None) -> float | None:
    if not value:
        return None
    if "/" not in value:
        try:
            return float(value)
        except ValueError:
            return None
    numerator, denominator = value.split("/", 1)
    try:
        denominator_float = float(denominator)
        if denominator_float == 0:
            return None
        return float(numerator) / denominator_float
    except ValueError:
        return None


def parse_ffprobe_output(payload: dict[str, Any]) -> dict:
    streams = payload.get("streams", [])
    fmt = payload.get("format", {})
    video_stream = next((stream for stream in streams if stream.get("codec_type") == "video"), {})
    audio_stream = next((stream for stream in streams if stream.get("codec_type") == "audio"), None)
    duration = fmt.get("duration") or video_stream.get("duration")
    fps = _ratio_to_float(video_stream.get("avg_frame_rate") or video_stream.get("r_frame_rate"))
    return {
        "duration": round(float(duration), 3) if duration not in (None, "N/A") else None,
        "width": video_stream.get("width"),
        "height": video_stream.get("height"),
        "fps": round(fps, 3) if fps else None,
        "format": fmt.get("format_name"),
        "has_audio": audio_stream is not None,
    }


def probe_media(path: Path) -> dict:
    result = {
        "exists": path.exists(),
        "readable": False,
        "duration": None,
        "width": None,
        "height": None,
        "fps": None,
        "format": None,
        "has_audio": False,
        "warnings": [],
    }
    if not result["exists"]:
        result["warnings"].append("素材文件缺失")
        return result
    if not ffprobe_available():
        result["warnings"].append("未找到 ffprobe，无法进行媒体校验")
        return result
    command = [
        "ffprobe",
        "-v",
        "error",
        "-show_entries",
        "format=format_name,duration:stream=codec_type,width,height,avg_frame_rate,r_frame_rate,duration",
        "-of",
        "json",
        str(path),
    ]
    try:
        completed = subprocess.run(command, check=True, capture_output=True, text=True, timeout=30)
        parsed = parse_ffprobe_output(json.loads(completed.stdout or "{}"))
        result.update(parsed)
        result["readable"] = True
    except (subprocess.CalledProcessError, subprocess.TimeoutExpired, json.JSONDecodeError, ValueError) as exc:
        result["warnings"].append(f"ffprobe 解析失败：{exc}")
    return result


def apply_validation_rules(check: dict, project: dict, segment: dict) -> dict:
    warnings = list(check.get("warnings") or [])
    validation = project.get("validation", {})
    tolerance = validation.get("duration_tolerance", {})
    shorter_by = float(tolerance.get("shorter_by_seconds", 1.0))
    longer_by = float(tolerance.get("longer_by_seconds", 2.0))
    if check.get("readable") and check.get("duration") is not None:
        expected = segment_duration(segment)
        actual = float(check["duration"])
        if actual < expected - shorter_by:
            warnings.append(f"素材时长比片段预期短 {round(expected - actual, 2)} 秒")
        if actual > expected + longer_by:
            warnings.append(f"素材时长比片段预期长 {round(actual - expected, 2)} 秒")
    if validation.get("expected_video_has_audio") is False and check.get("has_audio"):
        warnings.append("视频素材检测到音轨，当前工程默认视频无内嵌音频")
    target_width = project.get("project", {}).get("target_width")
    target_height = project.get("project", {}).get("target_height")
    if check.get("width") and target_width and int(check["width"]) != int(target_width):
        warnings.append(f"宽度 {check['width']} 与目标宽度 {target_width} 不一致")
    if check.get("height") and target_height and int(check["height"]) != int(target_height):
        warnings.append(f"高度 {check['height']} 与目标高度 {target_height} 不一致")
    check["warnings"] = warnings
    return check


def check_passed(check: dict) -> bool:
    return bool(check.get("exists") and check.get("readable") and not check.get("warnings"))
