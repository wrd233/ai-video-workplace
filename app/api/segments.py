from fastapi import APIRouter

from app.api.deps import friendly_error, project_root
from app.services.asset_service import assets_for_segment, current_asset_for_segment
from app.services.project_loader import load_manifest, load_timeline, read_markdown
from app.services.timeline_service import get_segment, get_track

router = APIRouter(prefix="/segments")


@router.get("/{segment_id}/detail")
def get_segment_detail(segment_id: str) -> dict:
    try:
        root = project_root()
        timeline = load_timeline(root)
        manifest = load_manifest(root)
        segment = get_segment(timeline, segment_id)
        return {
            "segment": segment,
            "track": get_track(timeline, segment.get("track_id")),
            "current_asset": current_asset_for_segment(manifest, segment_id),
            "assets": assets_for_segment(manifest, segment_id),
            "shot_card": read_markdown(root, segment.get("shot_card_path")),
            "prompt": read_markdown(root, segment.get("prompt_path")),
        }
    except Exception as exc:
        raise friendly_error(exc) from exc
