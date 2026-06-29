from __future__ import annotations

from pathlib import Path
import re


UNSAFE_FILENAME_CHARS = re.compile(r'[\\/:*?"<>|\x00-\x1f]')


class PathPolicyError(ValueError):
    pass


def ensure_inside(base: Path, candidate: Path) -> Path:
    base_resolved = base.resolve()
    candidate_resolved = candidate.resolve()
    try:
        candidate_resolved.relative_to(base_resolved)
    except ValueError as exc:
        raise PathPolicyError("路径必须位于当前视频工程目录内") from exc
    return candidate_resolved


def safe_join(base: Path, relative_path: str | Path) -> Path:
    relative = Path(relative_path)
    if relative.is_absolute() or ".." in relative.parts:
        raise PathPolicyError("不允许使用绝对路径或路径穿越")
    return ensure_inside(base, base / relative)


def sanitize_filename(name: str, fallback: str = "upload") -> str:
    cleaned = UNSAFE_FILENAME_CHARS.sub("_", name).strip().strip(".")
    cleaned = re.sub(r"\s+", "_", cleaned)
    cleaned = re.sub(r"_+", "_", cleaned)
    return cleaned or fallback


def sanitize_label(text: str, fallback: str = "片段") -> str:
    text = sanitize_filename(text, fallback=fallback)
    text = text.replace(" ", "_")
    return text[:80] or fallback
