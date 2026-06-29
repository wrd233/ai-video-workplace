from __future__ import annotations

from app.models.status import ALLOWED_STATUSES
from app.services.asset_service import current_asset_for_segment


def build_summary(timeline: dict, manifest: dict) -> dict:
    segments = timeline.get("segments", [])
    counts = {status: 0 for status in ALLOWED_STATUSES}
    missing_assets = []
    problem_assets = []
    for segment in segments:
        status = segment.get("status", "未上传")
        counts[status] = counts.get(status, 0) + 1
        asset = current_asset_for_segment(manifest, segment.get("segment_id"))
        if not asset:
            missing_assets.append({"segment_id": segment.get("segment_id"), "title": segment.get("title")})
            continue
        check = asset.get("check", {})
        if not check.get("exists") or check.get("warnings"):
            problem_assets.append(
                {
                    "segment_id": segment.get("segment_id"),
                    "title": segment.get("title"),
                    "asset_id": asset.get("asset_id"),
                    "warnings": check.get("warnings") or [],
                }
            )
    return {
        "total_segments": len(segments),
        "counts": counts,
        "missing_assets": missing_assets,
        "problem_assets": problem_assets,
    }
