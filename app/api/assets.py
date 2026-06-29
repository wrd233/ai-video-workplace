from fastapi import APIRouter, File, UploadFile
from fastapi.responses import FileResponse

from app.api.deps import friendly_error, project_root
from app.core.config import get_settings
from app.services.asset_service import asset_path, recheck_all_assets, save_upload
from app.services.project_loader import load_manifest

router = APIRouter()


@router.get("/assets")
def get_assets() -> dict:
    try:
        return load_manifest(project_root())
    except Exception as exc:
        raise friendly_error(exc) from exc


@router.post("/segments/{segment_id}/upload")
async def upload_segment_asset(segment_id: str, file: UploadFile = File(...)) -> dict:
    try:
        asset = save_upload(
            project_root(),
            segment_id,
            file.filename or "",
            file.file,
            max_bytes=get_settings().max_upload_bytes,
        )
        return {"asset": asset}
    except Exception as exc:
        raise friendly_error(exc) from exc


@router.post("/assets/recheck-all")
def post_recheck_all() -> dict:
    try:
        return recheck_all_assets(project_root())
    except Exception as exc:
        raise friendly_error(exc) from exc


@router.get("/media/{asset_id}")
def get_media(asset_id: str) -> FileResponse:
    try:
        path = asset_path(project_root(), asset_id)
        if not path.exists():
            raise ValueError("素材文件缺失")
        return FileResponse(path)
    except Exception as exc:
        raise friendly_error(exc) from exc
