# 视频工程工作台

本项目是“机器狗宣传短片”的剪映前置视频工程工作台。它读取本地工程目录中的 YAML、Markdown 和 SRT 文件，帮助管理片段、素材上传、版本命名、媒体校验、字幕轴、对轴预览、Agent 上下文导出和剪映人工操作说明导出。

它不生成剪映草稿，不直接操作剪映，不做多视频合成预览，不使用数据库。文件就是工程真相源。

## 功能列表

- 读取 `project.yaml`、`timeline.yaml`、`assets_manifest.yaml`
- 展示顶部状态总览和多轨工程时间轴
- 查看片段详情、Shot Card、Seedance Prompt
- 修改片段状态和时间字段，并写回 `timeline.yaml`
- 从具体片段上传素材，保留原始文件并生成规范命名工程文件
- 自动递增素材版本，写入 `assets_manifest.yaml`
- 使用 `ffprobe` 校验时长、格式、分辨率、帧率、音轨和文件缺失
- 一键重新校验全部素材
- 导入、展示、导出 SRT 字幕
- 单视频 + 多音频对轴预览
- 时间轴缩放、适合全片、聚焦当前片段
- 状态过滤和关键词搜索
- 字幕块点击跳转播放头，悬停查看完整字幕
- 导出 Agent 上下文包
- 导出包含全部片段的剪映人工操作说明

## 安装

```bash
cd /Users/wangrundong/work/机器狗宣传片/video-workbench
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cd frontend
npm install
```

需要本机安装 FFmpeg / `ffprobe`。如果没有 `ffprobe`，后端仍可启动，但媒体校验会提示依赖缺失。

## 启动

后端：

```bash
cd /Users/wangrundong/work/机器狗宣传片/video-workbench
source .venv/bin/activate
uvicorn app.main:app --reload
```

前端：

```bash
cd /Users/wangrundong/work/机器狗宣传片/video-workbench/frontend
npm run dev
```

浏览器访问：

```text
http://127.0.0.1:5173
```

也可以使用一键脚本：

```bash
./scripts/dev.sh
```

## 指定项目目录

默认读取：

```text
video-workbench/example_project
```

如需读取其他视频工程目录：

```bash
VIDEO_WORKBENCH_PROJECT_DIR=/path/to/machine-dog-video uvicorn app.main:app --reload
```

目标目录需要包含 `project.yaml`、`timeline.yaml` 和 `assets_manifest.yaml`。

## 上传素材

在前端点击一个片段，在右侧片段工作台上传文件。系统会：

1. 保存原始文件到 `media/raw_uploads/`
2. 生成规范命名文件到 `media/managed/`
3. 自动递增版本号，例如 `v01`、`v02`
4. 写入 `assets_manifest.yaml`
5. 调用 `ffprobe` 校验
6. 根据校验结果自动更新片段状态为 `可用` 或 `有问题`

规范命名格式：

```text
{segment_id}_{track_label}_{segment_title}_v{version}.{ext}
```

## SRT

前端工具栏可导入 `.srt` 文件，系统会解析并保存到 `subtitles/`。时间轴中的字幕轨会显示字幕块。

字幕轴用于对轴参考，不在前端编辑字幕文本或时间。悬停字幕块可查看完整文本，点击字幕块会把播放头移动到字幕开始时间。选中片段后，与片段时间重叠的字幕块会轻微高亮。

导出 SRT 使用工具栏的“导出 SRT”按钮，或访问：

```text
GET /api/subtitles/export
```

## 重新校验与导出

工具栏提供：

- `刷新`
- `重新校验全部素材`
- `导入 SRT`
- `导出 SRT`
- `Agent 上下文`
- `剪映说明`

工具栏按“项目 / 字幕 / 导出”分组，低频能力不会挤占片段工作区。

## 时间轴与对轴预览

时间轴支持：

- 缩小、放大、滑杆缩放和默认缩放
- `适合全片`
- `聚焦片段`
- 状态过滤：全部、未上传、可用、有问题、需重做
- 按片段编号、标题、轨道、说明和素材文件名搜索

缩放值会保存到浏览器 `localStorage`，下次打开会恢复。时间尺、片段块、字幕块、播放头和点击时间码都使用同一个缩放比例。

对轴预览支持：

- 从播放头播放
- 从当前片段开头播放
- 循环当前片段
- 选择参与预览的独立音轨

它仍然只做“一个视频 + 多音频”的节奏检查，不做多视频叠加、绿幕或画中画渲染。

导出路径：

```text
exports/agent_context/current_project_context.md
exports/edit_guides/jianying_guide.md
```

## 测试

```bash
cd /Users/wangrundong/work/机器狗宣传片/video-workbench
python3 -m pytest -q
```

前端手动验证清单见 [docs/development.md](/Users/wangrundong/work/机器狗宣传片/video-workbench/docs/development.md)。
