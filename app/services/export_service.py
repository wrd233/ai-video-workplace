from __future__ import annotations

from pathlib import Path
from datetime import datetime

from app.core.safe_write import atomic_write_text
from app.core.timecode import segment_duration
from app.services.asset_service import current_asset_for_segment
from app.services.project_loader import load_manifest, load_project, load_timeline, read_markdown
from app.services.timeline_service import get_track, sorted_segments


def _segment_asset_line(asset: dict | None) -> str:
    if not asset:
        return "未绑定素材"
    check = asset.get("check", {})
    warnings = "；".join(check.get("warnings") or []) or "无"
    return f"{asset.get('managed_path')}（v{asset.get('version'):02d}，校验警告：{warnings}）"


def export_agent_context(project_root: Path) -> dict:
    project = load_project(project_root)
    timeline = load_timeline(project_root)
    manifest = load_manifest(project_root)
    segments = sorted_segments(timeline)
    title = project.get("project", {}).get("title", "视频工程")
    lines = [
        f"# {title} Agent 上下文包",
        "",
        f"生成时间：{datetime.now().isoformat(timespec='seconds')}",
        "",
        "## 项目目标摘要",
        project.get("project", {}).get("description", "未填写项目描述。"),
        "",
        "## 当前轨道结构",
    ]
    for track in timeline.get("tracks", []):
        lines.append(f"- `{track.get('track_id')}`：{track.get('label')}（{track.get('kind')}）")
    lines += ["", "## 片段总览"]
    for segment in segments:
        asset = current_asset_for_segment(manifest, segment.get("segment_id"))
        lines.append(
            f"- {segment.get('segment_id')}｜{segment.get('title')}｜{segment.get('status')}｜"
            f"{segment.get('timeline_start')} - {segment.get('timeline_end')}｜{_segment_asset_line(asset)}"
        )
    for status, heading in [("未上传", "未上传片段"), ("有问题", "有问题片段"), ("需重做", "需重做片段"), ("可用", "当前可用素材")]:
        lines += ["", f"## {heading}"]
        items = [segment for segment in segments if segment.get("status") == status]
        if not items:
            lines.append("- 无")
        for segment in items:
            asset = current_asset_for_segment(manifest, segment.get("segment_id"))
            lines.append(f"- {segment.get('segment_id')} {segment.get('title')}：{_segment_asset_line(asset)}")
    lines += ["", "## Seedance 待生成提示词清单"]
    pending = [segment for segment in segments if segment.get("status") in ("未上传", "需重做")]
    if not pending:
        lines.append("- 无")
    for segment in pending:
        prompt = read_markdown(project_root, segment.get("prompt_path")).strip()
        lines.append(f"### {segment.get('segment_id')} {segment.get('title')}")
        lines.append(prompt or "未填写提示词。")
        lines.append("")
    lines += ["", "## 最近一次媒体校验结果"]
    for asset in manifest.get("assets", []):
        check = asset.get("check", {})
        lines.append(f"- {asset.get('asset_id')}：exists={check.get('exists')} readable={check.get('readable')} warnings={check.get('warnings') or []}")
    lines += ["", "## 建议下一步任务"]
    if pending:
        lines.append("- 优先补齐未上传或需重做片段的 Seedance / 实拍素材。")
    if any(segment.get("status") == "有问题" for segment in segments):
        lines.append("- 重新校验并处理有问题素材，重点看时长、分辨率和音轨警告。")
    if not pending and not any(segment.get("status") == "有问题" for segment in segments):
        lines.append("- 素材状态已清晰，可进入剪映人工施工。")
    target = project_root / "exports/agent_context/current_project_context.md"
    atomic_write_text(target, "\n".join(lines).rstrip() + "\n")
    return {"path": str(target.relative_to(project_root)), "content": "\n".join(lines)}


def export_jianying_guide(project_root: Path) -> dict:
    project = load_project(project_root)
    timeline = load_timeline(project_root)
    manifest = load_manifest(project_root)
    title = project.get("project", {}).get("title", "视频工程")
    lines = [
        f"# {title} 剪映人工操作说明",
        "",
        f"生成时间：{datetime.now().isoformat(timespec='seconds')}",
        "",
        "> 本说明包含全部片段，包括未上传、有问题和需重做片段。工作台不生成剪映草稿，不直接操作剪映。",
        "",
    ]
    for segment in sorted_segments(timeline):
        track = get_track(timeline, segment.get("track_id"))
        asset = current_asset_for_segment(manifest, segment.get("segment_id"))
        shot_card = read_markdown(project_root, segment.get("shot_card_path")).strip()
        lines += [
            f"## {segment.get('segment_id')} {segment.get('title')}",
            "",
            f"- 片段状态：{segment.get('status')}",
            f"- 素材文件路径：{asset.get('managed_path') if asset else '未绑定素材'}",
            f"- 时间轴位置：{segment.get('timeline_start')} - {segment.get('timeline_end')}（约 {segment_duration(segment):.1f} 秒）",
            f"- 建议工程轨道：{track.get('label')}",
            f"- 剪映中的图层关系：{segment.get('layer_hint', segment.get('usage_hint', '按工程轨道放置，进入剪映后人工调整层级。'))}",
            f"- 是否需要绿幕抠像：{'是' if '绿幕' in str(track.get('label')) or '绿幕' in str(segment.get('title')) else '否'}",
            f"- 是否需要画中画：{'是' if '画中画' in str(track.get('label')) or '画中画' in str(segment.get('title')) else '否'}",
            f"- 是否与音频/字幕对齐：{segment.get('sync_hint', '按全片主时间码与主音频、字幕轴对齐。')}",
            "",
            "自然语言使用说明：",
            "",
            shot_card or segment.get("usage_hint", "未填写片段说明。"),
            "",
        ]
    target = project_root / "exports/edit_guides/jianying_guide.md"
    atomic_write_text(target, "\n".join(lines).rstrip() + "\n")
    return {"path": str(target.relative_to(project_root)), "content": "\n".join(lines)}
