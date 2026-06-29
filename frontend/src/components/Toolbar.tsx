import { Download, FileText, RefreshCw, Upload } from 'lucide-react';
import { api } from '../api/client';

export function Toolbar({ onRefresh, onNotice }: { onRefresh: () => Promise<void>; onNotice: (message: string) => void }) {
  return (
    <div className="toolbar" aria-label="批量操作">
      <button
        onClick={async () => {
          await api.recheckAll();
          onNotice('已重新校验全部素材。');
          await onRefresh();
        }}
      >
        <RefreshCw size={16} /> 重新校验全部素材
      </button>
      <button
        onClick={async () => {
          const result = await api.exportAgent();
          onNotice(`已导出 ${result.path}`);
        }}
      >
        <FileText size={16} /> 导出 Agent 上下文包
      </button>
      <button
        onClick={async () => {
          const result = await api.exportJianying();
          onNotice(`已导出 ${result.path}`);
        }}
      >
        <FileText size={16} /> 导出剪映操作说明
      </button>
      <label className="toolbar-upload">
        <Upload size={16} /> 导入 SRT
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
        <Download size={16} /> 导出 SRT
      </a>
    </div>
  );
}
