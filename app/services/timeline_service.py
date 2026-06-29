from __future__ import annotations

from pathlib import Path
from typing import Any

from app.core.timecode import parse_timecode, segment_duration
from app.models.status import validate_status
from app.services.project_loader import load_timeline, save_timeline


class SegmentError(ValueError):
    pass


def get_segment(timeline: dict, segment_id: str) -> dict:
    for segment in timeline.get("segments", []):
        if segment.get("segment_id") == segment_id:
            return segment
    raise SegmentError(f"片段不存在：{segment_id}")


def get_track(timeline: dict, track_id: str | None) -> dict:
    for track in timeline.get("tracks", []):
        if track.get("track_id") == track_id:
            return track
    return {"track_id": track_id, "label": track_id or "未分配轨道", "kind": "unknown"}


def sorted_segments(timeline: dict) -> list[dict]:
    return sorted(timeline.get("segments", []), key=lambda item: parse_timecode(item.get("timeline_start", "00:00.0")))


def update_segment_status(project_root: Path, segment_id: str, status: str) -> dict:
    validate_status(status)
    timeline = load_timeline(project_root)
    segment = get_segment(timeline, segment_id)
    segment["status"] = status
    save_timeline(project_root, timeline)
    return segment


def update_segment_time(project_root: Path, segment_id: str, fields: dict[str, Any]) -> dict:
    allowed = {"timeline_start", "timeline_end", "source_in", "source_out"}
    timeline = load_timeline(project_root)
    segment = get_segment(timeline, segment_id)
    for key, value in fields.items():
        if key not in allowed:
            continue
        if value in ("", None):
            segment[key] = None
            continue
        parse_timecode(value)
        segment[key] = str(value)
    start = parse_timecode(segment.get("timeline_start"))
    end = parse_timecode(segment.get("timeline_end"))
    if end <= start:
        raise SegmentError("timeline_end 必须晚于 timeline_start")
    segment["duration_seconds"] = round(segment_duration(segment), 3)
    save_timeline(project_root, timeline)
    return segment
