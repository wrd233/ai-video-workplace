from functools import lru_cache
from pathlib import Path
import os
import shutil


class Settings:
    def __init__(self) -> None:
        self.app_root = Path(__file__).resolve().parents[2]
        configured = os.environ.get("VIDEO_WORKBENCH_PROJECT_DIR")
        self.project_root = Path(configured).expanduser().resolve() if configured else (self.app_root / "example_project").resolve()
        self.max_upload_bytes = int(os.environ.get("VIDEO_WORKBENCH_MAX_UPLOAD_BYTES", str(2 * 1024 * 1024 * 1024)))
        self.ffprobe_path = shutil.which("ffprobe")


@lru_cache
def get_settings() -> Settings:
    return Settings()
