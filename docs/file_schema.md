# 文件结构与 Schema

## project.yaml

`project.yaml` 描述项目基础信息、校验规则和路径约定。

```yaml
project:
  id: machine_dog_promo
  title: 机器狗宣传短片工程
  aspect_ratio: "9:16"
  target_width: 1080
  target_height: 1920
  target_fps: 30
  duration: "00:02:00.0"

validation:
  duration_tolerance:
    shorter_by_seconds: 1.0
    longer_by_seconds: 2.0
  expected_video_has_audio: false
```

## timeline.yaml

`tracks` 定义工程用途轨道，`segments` 定义片段。

片段状态只能是：

- `未上传`
- `可用`
- `有问题`
- `需重做`

片段必须有稳定编号，例如 `S001`。编号用于引用，不因插入片段而重排。

关键字段：

- `segment_id`
- `track_id`
- `title`
- `status`
- `timeline_start`
- `timeline_end`
- `source_in`
- `source_out`
- `shot_card_path`
- `prompt_path`

## assets_manifest.yaml

记录素材版本、当前素材、路径和最近校验结果。

```yaml
assets:
  - asset_id: A_S002_v01
    segment_id: S002
    version: 1
    is_current: true
    original_filename: seedance_export.mp4
    original_path: media/raw_uploads/seedance_export.mp4
    managed_filename: S002_AI角色绿幕_乘乘右下点头提问_v01.mp4
    managed_path: media/managed/S002_AI角色绿幕_乘乘右下点头提问_v01.mp4
    uploaded_at: "2026-06-29T15:30:12"
    check:
      checked_at: "2026-06-29T15:30:20"
      exists: true
      readable: true
      duration: 4.67
      width: 1080
      height: 1920
      fps: 30
      format: mov,mp4,m4a,3gp,3g2,mj2
      has_audio: false
      warnings: []
```

## shot_cards/*.md

自然语言片段说明。前端会读取并渲染 Markdown，同时提供复制按钮。

建议包含：

- 画面目标
- 构图要求
- 剪映使用说明
- 与音频或字幕的对齐提示

## prompts/seedance/*.md

Seedance 提示词。工作台只读取、展示、复制和导出，不调用大模型 API。

## subtitles/*.srt

标准 SRT 文件。前端会解析为字幕轴块，不在第一版中编辑字幕内容和时间码。
