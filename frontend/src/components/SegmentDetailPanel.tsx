import { Copy, Save, Upload } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../api/client';
import type { SegmentDetail, SegmentStatus } from '../types/workbench';
import { MarkdownViewer } from './MarkdownViewer';

const statuses: SegmentStatus[] = ['未上传', '可用', '有问题', '需重做'];

export function SegmentDetailPanel({
  segmentId,
  detail,
  onRefresh,
  onNotice,
}: {
  segmentId?: string;
  detail: SegmentDetail | null;
  onRefresh: () => Promise<void>;
  onNotice: (message: string) => void;
}) {
  const [fields, setFields] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (detail) {
      setFields({
        timeline_start: detail.segment.timeline_start,
        timeline_end: detail.segment.timeline_end,
        source_in: detail.segment.source_in || '',
        source_out: detail.segment.source_out || '',
      });
    }
  }, [detail]);

  if (!segmentId || !detail) {
    return <aside className="detail-panel empty">选择一个片段查看说明、素材、校验和上传入口。</aside>;
  }

  const uploadFile = async (file: File) => {
    setUploading(true);
    try {
      await api.upload(segmentId, file);
      onNotice('上传完成，已更新素材版本和校验结果。');
      await onRefresh();
    } finally {
      setUploading(false);
    }
  };

  return (
    <aside className="detail-panel">
      <header>
        <span className={`status-pill status-${detail.segment.status}`}>{detail.segment.status}</span>
        <h2>{detail.segment.segment_id} {detail.segment.title}</h2>
        <small>{detail.track.label}</small>
      </header>

      <section className="detail-section">
        <h3>时间位置</h3>
        <div className="time-form">
          {['timeline_start', 'timeline_end', 'source_in', 'source_out'].map((key) => (
            <label key={key}>
              <span>{key}</span>
              <input value={fields[key] ?? ''} onChange={(event) => setFields({ ...fields, [key]: event.target.value })} />
            </label>
          ))}
        </div>
        <button
          className="command"
          onClick={async () => {
            await api.setTime(segmentId, fields);
            await onRefresh();
          }}
        >
          <Save size={16} /> 保存时间
        </button>
      </section>

      <section className="detail-section">
        <h3>状态覆盖</h3>
        <div className="segmented">
          {statuses.map((status) => (
            <button
              key={status}
              className={status === detail.segment.status ? 'active' : ''}
              onClick={async () => {
                await api.setStatus(segmentId, status);
                await onRefresh();
              }}
            >
              {status}
            </button>
          ))}
        </div>
      </section>

      <section className="detail-section">
        <h3>素材上传</h3>
        <label
          className="dropzone"
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            const file = event.dataTransfer.files[0];
            if (file) void uploadFile(file);
          }}
        >
          <Upload size={18} />
          <span>{uploading ? '上传中...' : '点击或拖拽上传到当前片段'}</span>
          <input type="file" onChange={(event) => event.target.files?.[0] && void uploadFile(event.target.files[0])} />
        </label>
      </section>

      <section className="detail-section">
        <h3>当前素材</h3>
        {detail.current_asset ? (
          <div className="asset-readout">
            <strong>{detail.current_asset.managed_filename}</strong>
            <span>{detail.current_asset.managed_path}</span>
            <span>
              时长 {detail.current_asset.check.duration ?? '-'}s · {detail.current_asset.check.width ?? '-'}x{detail.current_asset.check.height ?? '-'} ·
              音轨 {detail.current_asset.check.has_audio ? '有' : '无'}
            </span>
            {(detail.current_asset.check.warnings || []).map((warning) => <em key={warning}>{warning}</em>)}
          </div>
        ) : (
          <p className="muted">当前片段还没有绑定素材。</p>
        )}
        <div className="versions">
          {detail.assets.map((asset) => (
            <span key={asset.asset_id}>{asset.is_current ? '当前' : '历史'} v{String(asset.version).padStart(2, '0')}</span>
          ))}
        </div>
      </section>

      <section className="detail-section">
        <h3>Shot Card</h3>
        <button className="icon-command" title="复制说明" onClick={() => navigator.clipboard.writeText(detail.shot_card)}><Copy size={15} />复制说明</button>
        <MarkdownViewer content={detail.shot_card} />
      </section>

      <section className="detail-section">
        <h3>Seedance Prompt</h3>
        <button className="icon-command" title="复制提示词" onClick={() => navigator.clipboard.writeText(detail.prompt)}><Copy size={15} />复制提示词</button>
        <MarkdownViewer content={detail.prompt} />
      </section>
    </aside>
  );
}
