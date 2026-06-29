from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import assets, exports, project, segments, subtitles, timeline
from app.services.project_loader import ensure_project_dirs
from app.core.config import get_settings


app = FastAPI(title="视频工程工作台", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def startup() -> None:
    ensure_project_dirs(get_settings().project_root)


app.include_router(project.router, prefix="/api")
app.include_router(timeline.router, prefix="/api")
app.include_router(assets.router, prefix="/api")
app.include_router(segments.router, prefix="/api")
app.include_router(subtitles.router, prefix="/api")
app.include_router(exports.router, prefix="/api")
