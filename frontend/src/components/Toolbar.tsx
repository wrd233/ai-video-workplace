import { Download, FileText, RefreshCw, Upload } from 'lucide-react';
import { api } from '../api/client';

export function Toolbar({ onRefresh, onNotice }: { onRefresh: () => Promise<void>; onNotice: (message: string) => void }) {
  return (
    <div className="toolbar" aria-label="批量操作">
      <div className="toolbar-group">
        <span>项目</span>
        <button onClick={onRefresh}>
          <RefreshCw size={15} /> 刷新
        </button>
        <button
          onClick={async () => {
            await api.recheckAll();
            onNotice('已重新校验全部素材。');
            await onRefresh();
          }}
        >
          <RefreshCw size={15} /> 重新校验
        </button>
      </div>
      <div className="toolbar-group">
        <span>字幕</span>
        <label className="toolbar-upload">
          <Upload size={15} /> 导入 SRT
          <input
            type="file"
            accept=".srt"
            onChange={async (event) => {
              const file = event.target.files?.[0];
              if (file) {
                await api.importSrt(file);
                onNotice('已导入 SRT。');
                await onRefresh();
              }
            }}
          />
        </label>
        <a href="/api/subtitles/export" target="_blank" rel="noreferrer">
          <Download size={15} /> 导出 SRT
        </a>
      </div>
      <div className="toolbar-group">
        <span>导出</span>
        <button
          onClick={async () => {
            const result = await api.exportAgent();
            onNotice(`已导出 ${result.path}`);
          }}
        >
          <FileText size={15} /> Agent 上下文
        </button>
        <button
          onClick={async () => {
            const result = await api.exportJianying();
            onNotice(`已导出 ${result.path}`);
          }}
        >
          <FileText size={15} /> 剪映说明
        </button>
      </div>
    </div>
  );
}
