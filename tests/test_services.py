from __future__ import annotations

from io import BytesIO
from pathlib import Path

from app.core.timecode import format_timecode, parse_timecode
from app.services.asset_service import managed_filename, next_version, recheck_all_assets, save_upload
from app.services.export_service import export_agent_context, export_jianying_guide
from app.services.media_probe import apply_validation_rules, parse_ffprobe_output
from app.services.project_loader import load_manifest, load_timeline, save_manifest, save_timeline, write_yaml_file
from app.services.subtitle_service import export_srt, import_srt, parse_srt, render_srt
from app.services.timeline_service import update_segment_status


def make_project(root: Path) -> Path:
    for rel in [
        "shot_cards",
        "prompts/seedance",
        "subtitles",
        "media/raw_uploads",
        "media/managed",
        "exports/agent_context",
        "exports/edit_guides",
    ]:
        (root / rel).mkdir(parents=True, exist_ok=True)
    write_yaml_file(
        root / "project.yaml",
        {
            "project": {"id": "test", "title": "测试工程", "target_width": 1080, "target_height": 1920, "duration": "00:20.0"},
            "validation": {
                "duration_tolerance": {"shorter_by_seconds": 1.0, "longer_by_seconds": 2.0},
                "expected_video_has_audio": False,
            },
        },
    )
    write_yaml_file(
        root / "timeline.yaml",
        {
            "tracks": [{"track_id": "ai_main", "label": "AI生成主画面", "kind": "video"}],
            "segments": [
                {
                    "segment_id": "S001",
                    "track_id": "ai_main",
                    "title": "测试片段",
                    "status": "未上传",
                    "timeline_start": "00:00.0",
                    "timeline_end": "00:06.0",
                    "source_in": "00:00.0",
                    "source_out": None,
                    "shot_card_path": "shot_cards/S001.md",
                    "prompt_path": "prompts/seedance/S001.md",
                }
            ],
        },
    )
    write_yaml_file(root / "assets_manifest.yaml", {"assets": []})
    (root / "shot_cards/S001.md").write_text("# S001\n\n说明", encoding="utf-8")
    (root / "prompts/seedance/S001.md").write_text("# Prompt\n\n提示词", encoding="utf-8")
    return root


def test_timecode_parse_and_format() -> None:
    assert parse_timecode("00:10.5") == 10.5
    assert parse_timecode("01:02:03.5") == 3723.5
    assert format_timecode(65.5) == "01:05.5"


def test_yaml_read_write_and_status_update(tmp_path: Path) -> None:
    root = make_project(tmp_path)
    segment = update_segment_status(root, "S001", "需重做")
    assert segment["status"] == "需重做"
    assert load_timeline(root)["segments"][0]["status"] == "需重做"


def test_managed_filename_and_version_increment(tmp_path: Path) -> None:
    root = make_project(tmp_path)
    timeline = load_timeline(root)
    filename = managed_filename(timeline["segments"][0], timeline["tracks"][0], 1, "foo.mp4")
    assert filename == "S001_AI生成主画面_测试片段_v01.mp4"
    assert next_version(load_manifest(root), "S001") == 1
    save_upload(root, "S001", "foo.mp4", BytesIO(b"not a video"))
    save_upload(root, "S001", "foo.mp4", BytesIO(b"not a video again"))
    manifest = load_manifest(root)
    assert [asset["version"] for asset in manifest["assets"]] == [1, 2]
    assert manifest["assets"][0]["is_current"] is False
    assert manifest["assets"][1]["is_current"] is True


def test_ffprobe_parse_and_duration_rules(tmp_path: Path) -> None:
    root = make_project(tmp_path)
    payload = {
        "format": {"format_name": "mov,mp4", "duration": "3.5"},
        "streams": [
            {"codec_type": "video", "width": 720, "height": 1280, "avg_frame_rate": "30/1"},
            {"codec_type": "audio"},
        ],
    }
    parsed = parse_ffprobe_output(payload)
    timeline = load_timeline(root)
    check = apply_validation_rules({"exists": True, "readable": True, "warnings": [], **parsed}, load_manifest(root) | {"validation": {"duration_tolerance": {"shorter_by_seconds": 1, "longer_by_seconds": 2}, "expected_video_has_audio": False}, "project": {"target_width": 1080, "target_height": 1920}}, timeline["segments"][0])
    assert "视频素材检测到音轨" in "；".join(check["warnings"])
    assert any("短" in warning for warning in check["warnings"])


def test_file_missing_sets_problem_status(tmp_path: Path) -> None:
    root = make_project(tmp_path)
    save_manifest(
        root,
        {
            "assets": [
                {
                    "asset_id": "A_S001_v01",
                    "segment_id": "S001",
                    "version": 1,
                    "is_current": True,
                    "managed_path": "media/managed/missing.mp4",
                    "check": {},
                }
            ]
        },
    )
    result = recheck_all_assets(root)
    assert result["assets"][0]["check"]["exists"] is False
    assert load_timeline(root)["segments"][0]["status"] == "有问题"


def test_srt_parse_import_export(tmp_path: Path) -> None:
    root = make_project(tmp_path)
    content = "1\n00:00:00,000 --> 00:00:01,500\n你好\n"
    parsed = parse_srt(content)
    assert parsed[0]["text"] == "你好"
    assert "00:00:01,500" in render_srt(parsed)
    imported = import_srt(root, "main.srt", content)
    assert imported["path"] == "subtitles/main.srt"
    path, exported = export_srt(root)
    assert path == "subtitles/exported_current.srt"
    assert "你好" in exported


def test_exports_include_all_segments(tmp_path: Path) -> None:
    root = make_project(tmp_path)
    agent = export_agent_context(root)
    guide = export_jianying_guide(root)
    assert Path(root / agent["path"]).exists()
    assert Path(root / guide["path"]).exists()
    assert "未上传片段" in agent["content"]
    assert "S001 测试片段" in guide["content"]
