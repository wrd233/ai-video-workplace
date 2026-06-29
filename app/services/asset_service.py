from __future__ import annotations

from datetime import datetime
from pathlib import Path
import shutil
from typing import BinaryIO

from app.core.paths import safe_join, sanitize_filename, sanitize_label
from app.services.media_probe import apply_validation_rules, check_passed, probe_media
from app.services.project_loader import (
    ensure_project_dirs,
    load_manifest,
    load_project,
    load_timeline,
    save_manifest,
    save_timeline,
)
from app.services.timeline_service import get_segment, get_track


class AssetError(ValueError):
    pass


def current_asset_for_segment(manifest: dict, segment_id: str) -> dict | None:
    current = [asset for asset in manifest.get("assets", []) if asset.get("segment_id") == segment_id and asset.get("is_current")]
    return current[-1] if current else None


def assets_for_segment(manifest: dict, segment_id: str) -> list[dict]:
    return [asset for asset in manifest.get("assets", []) if asset.get("segment_id") == segment_id]


def next_version(manifest: dict, segment_id: str) -> int:
    versions = [int(asset.get("version") or 0) for asset in manifest.get("assets", []) if asset.get("segment_id") == segment_id]
    return max(versions or [0]) + 1


def managed_filename(segment: dict, track: dict, version: int, original_filename: str) -> str:
    ext = Path(original_filename).suffix.lower() or ".bin"
    segment_id = sanitize_label(segment.get("segment_id", "S000"), fallback="S000")
    track_label = sanitize_label(track.get("label", "轨道"), fallback="轨道")
    title = sanitize_label(segment.get("title", "片段"), fallback="片段")
    return f"{segment_id}_{track_label}_{title}_v{version:02d}{ext}"


def save_upload(
    project_root: Path,
    segment_id: str,
    original_filename: str,
    stream: BinaryIO,
    max_bytes: int | None = None,
) -> dict:
    if not original_filename:
        raise AssetError("上传文件名不能为空")
    ensure_project_dirs(project_root)
    timeline = load_timeline(project_root)
    project = load_project(project_root)
    manifest = load_manifest(project_root)
    segment = get_segment(timeline, segment_id)
    track = get_track(timeline, segment.get("track_id"))
    version = next_version(manifest, segment_id)

    clean_original = sanitize_filename(original_filename, fallback=f"{segment_id}_upload")
    raw_dir = safe_join(project_root, "media/raw_uploads")
    managed_dir = safe_join(project_root, "media/managed")
    raw_path = raw_dir / clean_original
    if raw_path.exists():
        raw_path = raw_dir / f"{raw_path.stem}_{datetime.now().strftime('%Y%m%d_%H%M%S')}{raw_path.suffix}"
    managed_name = managed_filename(segment, track, version, clean_original)
    managed_path = managed_dir / managed_name

    bytes_written = 0
    raw_dir.mkdir(parents=True, exist_ok=True)
    with raw_path.open("wb") as target:
        while True:
            chunk = stream.read(1024 * 1024)
            if not chunk:
                break
            bytes_written += len(chunk)
            if max_bytes and bytes_written > max_bytes:
                raise AssetError("上传文件超过允许大小")
            target.write(chunk)
    if bytes_written == 0:
        raw_path.unlink(missing_ok=True)
        raise AssetError("上传文件为空")

    managed_dir.mkdir(parents=True, exist_ok=True)
    shutil.copy2(raw_path, managed_path)
    check = apply_validation_rules(probe_media(managed_path), project, segment)

    for asset in manifest.get("assets", []):
        if asset.get("segment_id") == segment_id:
            asset["is_current"] = False
    asset_id = f"A_{segment_id}_v{version:02d}"
    asset = {
        "asset_id": asset_id,
        "segment_id": segment_id,
        "version": version,
        "is_current": True,
        "original_filename": clean_original,
        "original_path": str(raw_path.relative_to(project_root)),
        "managed_filename": managed_name,
        "managed_path": str(managed_path.relative_to(project_root)),
        "uploaded_at": datetime.now().isoformat(timespec="seconds"),
        "check": {"checked_at": datetime.now().isoformat(timespec="seconds"), **check},
    }
    manifest.setdefault("assets", []).append(asset)
    segment["status"] = "可用" if check_passed(check) else "有问题"
    save_manifest(project_root, manifest)
    save_timeline(project_root, timeline)
    return asset


def recheck_all_assets(project_root: Path) -> dict:
    project = load_project(project_root)
    timeline = load_timeline(project_root)
    manifest = load_manifest(project_root)
    updated = []
    now = datetime.now().isoformat(timespec="seconds")
    for asset in manifest.get("assets", []):
        segment = get_segment(timeline, asset.get("segment_id"))
        path = safe_join(project_root, asset.get("managed_path", ""))
        check = apply_validation_rules(probe_media(path), project, segment)
        asset["check"] = {"checked_at": now, **check}
        updated.append(asset.get("asset_id"))
        if asset.get("is_current"):
            segment["status"] = "可用" if check_passed(check) else "有问题"
    save_manifest(project_root, manifest)
    save_timeline(project_root, timeline)
    return {"updated_assets": updated, "assets": manifest.get("assets", [])}


def asset_path(project_root: Path, asset_id: str) -> Path:
    manifest = load_manifest(project_root)
    for asset in manifest.get("assets", []):
        if asset.get("asset_id") == asset_id:
            return safe_join(project_root, asset.get("managed_path", ""))
    raise AssetError(f"素材不存在：{asset_id}")
