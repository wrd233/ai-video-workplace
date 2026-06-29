# 开发说明

## 代码结构

```text
app/
  main.py
  api/
  core/
  models/
  services/
frontend/
  src/
example_project/
tests/
docs/
```

后端服务保持文件真相源，不引入数据库。前端通过 Vite dev server 代理 `/api` 到 FastAPI。

## 后端测试

```bash
python3 -m pytest -q
```

当前测试覆盖：

- 时间码解析
- YAML 读取和写回
- 片段状态修改
- 规范文件名生成
- 版本号自动递增
- ffprobe 结果解析函数
- 时长容忍规则
- 文件缺失时状态变为 `有问题`
- SRT 解析和导出
- Agent 上下文导出
- 剪映操作说明导出

## 前端手动验证

1. 启动后端：`uvicorn app.main:app --reload`
2. 启动前端：`cd frontend && npm run dev`
3. 打开 `http://127.0.0.1:5173`
4. 确认顶部状态总览显示 5 个示例片段
5. 确认多轨时间轴有视频轨、主音频轨和字幕轴
6. 点击 `S001`，右侧显示 Shot Card 和 Seedance Prompt
7. 修改状态为 `需重做`，刷新后状态仍保留
8. 上传一个测试视频，确认生成 `media/raw_uploads/` 和 `media/managed/` 文件
9. 对同一片段再次上传，确认版本递增
10. 点击重新校验全部素材
11. 导入一个 SRT，确认字幕轴出现字幕块
12. 导出 Agent 上下文包和剪映操作说明，确认文件存在

## 扩展方式

新增 API 时优先把业务逻辑放在 `app/services/`，API 层只做请求解析和错误转换。

新增工程字段时，先更新 `docs/file_schema.md`，再更新示例工程和前端类型。
