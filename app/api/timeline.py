from __future__ import annotations

from pydantic import BaseModel
from fastapi import APIRouter

from app.api.deps import friendly_error, project_root
from app.services.project_loader import load_timeline
from app.services.timeline_service import update_segment_status, update_segment_time

router = APIRouter(prefix="/timeline")


class StatusPayload(BaseModel):
    status: str


class TimePayload(BaseModel):
    timeline_start: str | None = None
    timeline_end: str | None = None
    source_in: str | None = None
    source_out: str | None = None


@router.get("")
def get_timeline() -> dict:
    try:
        return load_timeline(project_root())
    except Exception as exc:
        raise friendly_error(exc) from exc


@router.post("/segments/{segment_id}/status")
def post_segment_status(segment_id: str, payload: StatusPayload) -> dict:
    try:
        return update_segment_status(project_root(), segment_id, payload.status)
    except Exception as exc:
        raise friendly_error(exc) from exc


@router.post("/segments/{segment_id}/time")
def post_segment_time(segment_id: str, payload: TimePayload) -> dict:
    try:
        fields = {key: value for key, value in payload.model_dump().items() if value is not None}
        return update_segment_time(project_root(), segment_id, fields)
    except Exception as exc:
        raise friendly_error(exc) from exc
