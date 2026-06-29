from __future__ import annotations

from pathlib import Path
import re

from app.core.paths import safe_join, sanitize_filename
from app.core.safe_write import atomic_write_text
from app.core.timecode import parse_timecode


class SubtitleError(ValueError):
    pass


SRT_TIME_RE = re.compile(
    r"(?P<start>\d{2}:\d{2}:\d{2},\d{3})\s+-->\s+(?P<end>\d{2}:\d{2}:\d{2},\d{3})"
)


def _srt_to_seconds(value: str) -> float:
    return parse_timecode(value.replace(",", "."))


def _seconds_to_srt(value: float) -> str:
    millis = round(value * 1000)
    hours = millis // 3_600_000
    millis %= 3_600_000
    minutes = millis // 60_000
    millis %= 60_000
    seconds = millis // 1000
    millis %= 1000
    return f"{hours:02d}:{minutes:02d}:{seconds:02d},{millis:03d}"


def parse_srt(content: str) -> list[dict]:
    blocks = re.split(r"\n\s*\n", content.strip())
    subtitles = []
    for block in blocks:
        lines = [line.rstrip() for line in block.splitlines() if line.strip()]
        if not lines:
            continue
        index = lines[0] if lines[0].isdigit() else str(len(subtitles) + 1)
        time_line_idx = 1 if lines[0].isdigit() and len(lines) > 1 else 0
        match = SRT_TIME_RE.search(lines[time_line_idx]) if len(lines) > time_line_idx else None
        if not match:
            raise SubtitleError("SRT 格式异常：找不到字幕时间行")
        text = "\n".join(lines[time_line_idx + 1 :])
        subtitles.append(
            {
                "index": int(index) if str(index).isdigit() else len(subtitles) + 1,
                "start": match.group("start"),
                "end": match.group("end"),
                "start_seconds": _srt_to_seconds(match.group("start")),
                "end_seconds": _srt_to_seconds(match.group("end")),
                "text": text,
            }
        )
    return subtitles


def render_srt(subtitles: list[dict]) -> str:
    parts = []
    for idx, item in enumerate(subtitles, start=1):
        start_seconds = item.get("start_seconds", _srt_to_seconds(item["start"]))
        end_seconds = item.get("end_seconds", _srt_to_seconds(item["end"]))
        parts.append(f"{idx}\n{_seconds_to_srt(float(start_seconds))} --> {_seconds_to_srt(float(end_seconds))}\n{item.get('text', '')}")
    return "\n\n".join(parts) + "\n"


def load_subtitles(project_root: Path) -> list[dict]:
    subtitle_dir = safe_join(project_root, "subtitles")
    if not subtitle_dir.exists():
        return []
    subtitles = []
    for path in sorted(subtitle_dir.glob("*.srt")):
        try:
            for item in parse_srt(path.read_text(encoding="utf-8-sig")):
                item["file"] = str(path.relative_to(project_root))
                subtitles.append(item)
        except SubtitleError:
            subtitles.append({"file": str(path.relative_to(project_root)), "error": "SRT 格式异常", "text": path.name})
    return subtitles


def import_srt(project_root: Path, filename: str, content: str) -> dict:
    parsed = parse_srt(content)
    safe_name = sanitize_filename(filename or "main.srt", fallback="main.srt")
    if not safe_name.lower().endswith(".srt"):
        safe_name = f"{safe_name}.srt"
    target = safe_join(project_root, Path("subtitles") / safe_name)
    atomic_write_text(target, render_srt(parsed))
    return {"path": str(target.relative_to(project_root)), "subtitles": parsed}


def export_srt(project_root: Path) -> tuple[str, str]:
    subtitles = load_subtitles(project_root)
    valid = [item for item in subtitles if not item.get("error")]
    content = render_srt(valid)
    target = safe_join(project_root, "subtitles/exported_current.srt")
    atomic_write_text(target, content)
    return str(target.relative_to(project_root)), content
