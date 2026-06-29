from fastapi import APIRouter, HTTPException

from app.api.deps import friendly_error, project_root
from app.core.config import get_settings
from app.services.project_loader import load_manifest, load_project, load_timeline
from app.services.subtitle_service import load_subtitles
from app.services.summary_service import build_summary

router = APIRouter()


@router.get("/health")
def health() -> dict:
    settings = get_settings()
    return {
        "ok": True,
        "project_root": str(settings.project_root),
        "ffprobe_available": bool(settings.ffprobe_path),
        "ffprobe_path": settings.ffprobe_path,
    }


@router.get("/project")
def get_project() -> dict:
    try:
        root = project_root()
        project = load_project(root)
        timeline = load_timeline(root)
        manifest = load_manifest(root)
        return {
            "project_root": str(root),
            "project": project,
            "timeline": timeline,
            "assets": manifest.get("assets", []),
            "subtitles": load_subtitles(root),
            "summary": build_summary(timeline, manifest),
        }
    except Exception as exc:
        raise friendly_error(exc) from exc
