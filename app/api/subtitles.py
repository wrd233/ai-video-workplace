from fastapi import APIRouter, File, UploadFile
from fastapi.responses import PlainTextResponse

from app.api.deps import friendly_error, project_root
from app.services.subtitle_service import export_srt, import_srt, load_subtitles

router = APIRouter(prefix="/subtitles")


@router.get("")
def get_subtitles() -> dict:
    try:
        return {"subtitles": load_subtitles(project_root())}
    except Exception as exc:
        raise friendly_error(exc) from exc


@router.post("/import")
async def post_import_srt(file: UploadFile = File(...)) -> dict:
    try:
        raw = await file.read()
        if not raw:
            raise ValueError("上传文件为空")
        content = raw.decode("utf-8-sig")
        return import_srt(project_root(), file.filename or "main.srt", content)
    except UnicodeDecodeError as exc:
        raise friendly_error(ValueError("SRT 文件必须是 UTF-8 文本")) from exc
    except Exception as exc:
        raise friendly_error(exc) from exc


@router.get("/export")
def get_export_srt() -> PlainTextResponse:
    try:
        path, content = export_srt(project_root())
        return PlainTextResponse(content, headers={"X-Export-Path": path, "Content-Disposition": "attachment; filename=exported_current.srt"})
    except Exception as exc:
        raise friendly_error(exc) from exc
