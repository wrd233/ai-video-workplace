from pathlib import Path

from fastapi import HTTPException

from app.core.config import get_settings
from app.core.paths import PathPolicyError
from app.services.asset_service import AssetError
from app.services.project_loader import ProjectFileError
from app.services.subtitle_service import SubtitleError
from app.services.timeline_service import SegmentError


def project_root() -> Path:
    return get_settings().project_root


def friendly_error(exc: Exception) -> HTTPException:
    if isinstance(exc, (ProjectFileError, SegmentError, AssetError, SubtitleError, PathPolicyError, ValueError)):
        return HTTPException(status_code=400, detail=str(exc))
    return HTTPException(status_code=500, detail="服务处理失败，请查看后端日志")
