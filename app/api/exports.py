from fastapi import APIRouter

from app.api.deps import friendly_error, project_root
from app.services.export_service import export_agent_context, export_jianying_guide

router = APIRouter(prefix="/exports")


@router.post("/agent-context")
def post_agent_context() -> dict:
    try:
        return export_agent_context(project_root())
    except Exception as exc:
        raise friendly_error(exc) from exc


@router.post("/jianying-guide")
def post_jianying_guide() -> dict:
    try:
        return export_jianying_guide(project_root())
    except Exception as exc:
        raise friendly_error(exc) from exc
