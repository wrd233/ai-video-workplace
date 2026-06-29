# 架构说明

## 前后端结构

后端是 FastAPI，入口为 `app/main.py`。API 分为 project、timeline、assets、segments、subtitles、exports。业务逻辑在 `app/services/`，基础工具在 `app/core/`。

前端是 React + Vite，入口为 `frontend/src/App.tsx`。主界面由状态总览、批量工具栏、多轨时间轴、媒体预览和右侧片段详情组成。

## 文件真相源

系统不使用数据库。结构化数据来自：

- `project.yaml`
- `timeline.yaml`
- `assets_manifest.yaml`

长文本来自：

- `shot_cards/*.md`
- `prompts/seedance/*.md`
- `review_notes.md`

字幕来自：

- `subtitles/*.srt`

所有写回都使用原子写入，减少 YAML 写入中断导致的文件损坏风险。

## 时间轴模型

系统使用统一的全片主时间码。片段字段：

- `timeline_start`
- `timeline_end`
- `source_in`
- `source_out`

前端以半秒级刻度显示工程时间轴，不支持拖拽改时间，不做帧级剪辑。

## 素材命名和版本管理

素材只能上传到具体片段。每次上传会生成新版本：

```text
A_{segment_id}_v{version}
```

规范命名：

```text
{segment_id}_{track_label}_{segment_title}_v{version}.{ext}
```

历史版本保留在 `assets_manifest.yaml` 中。一个片段只有一个 `is_current: true` 的当前素材。

## 媒体校验流程

上传或批量重新校验时调用 `ffprobe`，采集：

- 文件是否存在
- 是否可读取
- 时长
- 格式
- 分辨率
- 帧率
- 是否带音轨

项目配置中的时长容忍和 `expected_video_has_audio` 会转为 warning。当前素材校验通过则片段状态为 `可用`，否则为 `有问题`。文件缺失时不会改回 `未上传`，而是标记 `有问题`。

## 对轴预览边界

前端只支持一次选择一个视频片段，并从全片时间码起点同步播放一条或多条独立音频素材。它不做多视频叠加、不做绿幕抠像、不做画中画合成、不替代剪映预览。
