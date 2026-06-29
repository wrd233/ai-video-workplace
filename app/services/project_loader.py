from __future__ import annotations

from pathlib import Path
from typing import Any

import yaml

from app.core.paths import safe_join
from app.core.safe_write import atomic_write_yaml


class ProjectFileError(ValueError):
    pass


def read_yaml_file(path: Path, default: Any | None = None) -> Any:
    if not path.exists():
        if default is not None:
            return default
        raise ProjectFileError(f"项目文件不存在：{path.name}")
    try:
        with path.open("r", encoding="utf-8") as handle:
            return yaml.safe_load(handle) or {}
    except yaml.YAMLError as exc:
        raise ProjectFileError(f"YAML 格式错误：{path.name}") from exc


def write_yaml_file(path: Path, data: Any) -> None:
    atomic_write_yaml(path, data)


def read_markdown(project_root: Path, relative_path: str | None) -> str:
    if not relative_path:
        return ""
    path = safe_join(project_root, relative_path)
    if not path.exists():
        return f"**文件缺失：** `{relative_path}`"
    return path.read_text(encoding="utf-8")


def load_project(project_root: Path) -> dict:
    return read_yaml_file(project_root / "project.yaml")


def load_timeline(project_root: Path) -> dict:
    data = read_yaml_file(project_root / "timeline.yaml")
    data.setdefault("tracks", [])
    data.setdefault("segments", [])
    return data


def save_timeline(project_root: Path, timeline: dict) -> None:
    write_yaml_file(project_root / "timeline.yaml", timeline)


def load_manifest(project_root: Path) -> dict:
    data = read_yaml_file(project_root / "assets_manifest.yaml", default={"assets": []})
    data.setdefault("assets", [])
    return data


def save_manifest(project_root: Path, manifest: dict) -> None:
    write_yaml_file(project_root / "assets_manifest.yaml", manifest)


def ensure_project_dirs(project_root: Path) -> None:
    for rel in [
        "shot_cards",
        "prompts/seedance",
        "subtitles",
        "media/raw_uploads",
        "media/managed",
        "media/processed",
        "media/proxies",
        "exports/agent_context",
        "exports/edit_guides",
        "exports/reports",
    ]:
        (project_root / rel).mkdir(parents=True, exist_ok=True)
