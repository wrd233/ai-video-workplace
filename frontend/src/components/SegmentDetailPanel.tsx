import { CheckCircle2, Copy, FileVideo, Save, Upload } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../api/client';
import type { Asset, SegmentDetail, SegmentStatus } from '../types/workbench';
import { formatSeconds, parseTimecode } from '../utils/time';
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
    return (
      <aside className="detail-panel empty">
        <strong>选择一个片段</strong>
        <span>这里会显示素材、说明、提示词、校验和上传入口。</span>
      </aside>
    );
  }

  const start = parseTimecode(detail.segment.timeline_start);
  const end = parseTimecode(detail.segment.timeline_end);
  const expectedDuration = Math.max(0, end - start);
  const nextVersion = Math.max(0, ...detail.assets.map((asset) => asset.version)) + 1;
  const uploadLabel = detail.current_asset ? `上传新版本 v${String(nextVersion).padStart(2, '0')}` : '上传当前片段素材';

  const uploadFile = async (file: File) => {
    setUploading(true);
    try {
      await api.upload(segmentId, file);
      onNotice('上传完成，已保留原文件并生成新版本工程素材。');
      await onRefresh();
    } finally {
      setUploading(false);
    }
  };

  return (
    <aside className="detail-panel">
      <header className="detail-hero">
        <div className="detail-title-row">
          <span className={`status-pill status-${detail.segment.status}`}>{detail.segment.status}</span>
          <h2>{detail.segment.segment_id}｜{detail.segment.title}</h2>
        </div>
        <p>{detail.track.label} · {detail.segment.timeline_start} - {detail.segment.timeline_end} · {expectedDuration.toFixed(1)}s</p>
      </header>

      <section className="detail-section compact-section">
        <h3>片段状态</h3>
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
        <div className="section-heading">
          <h3>当前素材</h3>
          {detail.current_asset ? <CopyButton value={detail.current_asset.managed_path} label="复制路径" /> : null}
        </div>
        <AssetReadout asset={detail.current_asset} expectedDuration={expectedDuration} />
      </section>

      <section className="detail-section">
        <h3>{uploadLabel}</h3>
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
          <span>{uploading ? '上传中...' : '把这个片段的素材拖到这里，系统会自动命名并校验。'}</span>
          <small>{previewManagedName(detail, nextVersion)}</small>
          <input type="file" onChange={(event) => event.target.files?.[0] && void uploadFile(event.target.files[0])} />
        </label>
        {detail.assets.length ? (
          <div className="versions">
            {detail.assets.map((asset) => (
              <span key={asset.asset_id}>{asset.is_current ? '当前' : '历史'} v{String(asset.version).padStart(2, '0')}</span>
            ))}
          </div>
        ) : null}
      </section>

      <section className="detail-section">
        <div className="section-heading">
          <h3>使用说明</h3>
          <CopyButton value={[detail.segment.summary, detail.segment.usage_hint, detail.shot_card].filter(Boolean).join('\n\n')} label="复制说明" />
        </div>
        <div className="natural-copy">
          {detail.segment.summary ? <p><strong>画面目标：</strong>{detail.segment.summary}</p> : null}
          {detail.segment.usage_hint ? <p><strong>剪映使用：</strong>{detail.segment.usage_hint}</p> : null}
          {detail.segment.layer_hint ? <p><strong>图层关系：</strong>{detail.segment.layer_hint}</p> : null}
          {detail.segment.sync_hint ? <p><strong>对齐提示：</strong>{detail.segment.sync_hint}</p> : null}
        </div>
        <details>
          <summary>展开 Shot Card</summary>
          <MarkdownViewer content={detail.shot_card} />
        </details>
      </section>

      <section className="detail-section">
        <div className="section-heading">
          <h3>Seedance 提示词</h3>
          <CopyButton value={detail.prompt} label="复制提示词" />
        </div>
        <details>
          <summary>{detail.prompt.trim() ? '展开提示词' : '暂无提示词'}</summary>
          <MarkdownViewer content={detail.prompt || '这个片段还没有提示词。'} />
        </details>
      </section>

      <section className="detail-section">
        <h3>校验信息</h3>
        <ValidationSummary asset={detail.current_asset} />
      </section>

      <details className="detail-section advanced-section">
        <summary>高级：时间字段</summary>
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
          <Save size={16} /> 保存时间字段
        </button>
      </details>
    </aside>
  );
}

function AssetReadout({ asset, expectedDuration }: { asset: Asset | null; expectedDuration: number }) {
  if (!asset) {
    return (
      <div className="asset-empty">
        <FileVideo size={18} />
        <span>这个片段还没有素材。把 Seedance 导出的视频或实拍片段拖到上传区，系统会自动生成工程文件名。</span>
      </div>
    );
  }
  const check = asset.check;
  const conclusion = check.exists && check.readable && !check.warnings.length ? '校验通过' : '需要处理';
  return (
    <div className="asset-readout">
      <strong>{asset.managed_filename}</strong>
      <span>{asset.managed_path}</span>
      <div className="asset-metrics">
        <span>素材 {check.duration ?? '-'}s / 预期 {expectedDuration.toFixed(1)}s</span>
        <span>{check.width ?? '-'}x{check.height ?? '-'}</span>
        <span>{check.fps ?? '-'}fps</span>
        <span>音轨 {check.has_audio ? '有' : '无'}</span>
      </div>
      <p className={conclusion === '校验通过' ? 'validation-ok' : 'validation-warn'}>
        <CheckCircle2 size={15} /> 校验结果：{conclusion}
      </p>
      {(check.warnings || []).map((warning) => <em key={warning}>{warning}</em>)}
    </div>
  );
}

function ValidationSummary({ asset }: { asset: Asset | null }) {
  if (!asset) {
    return <p className="muted">没有当前素材，上传后会显示校验结论。</p>;
  }
  const check = asset.check;
  return (
    <div className="validation-summary">
      <p>{check.exists && check.readable && !check.warnings.length ? '校验结果：可用。' : `校验结果：有问题。${check.warnings[0] ? `原因：${check.warnings[0]}` : ''}`}</p>
      <details>
        <summary>媒体细节</summary>
        <dl>
          <dt>container</dt><dd>{check.format || '-'}</dd>
          <dt>duration</dt><dd>{check.duration ?? '-'}</dd>
          <dt>size</dt><dd>{check.width ?? '-'} x {check.height ?? '-'}</dd>
          <dt>fps</dt><dd>{check.fps ?? '-'}</dd>
          <dt>has_audio</dt><dd>{check.has_audio ? 'true' : 'false'}</dd>
          <dt>checked_at</dt><dd>{check.checked_at || '-'}</dd>
        </dl>
      </details>
    </div>
  );
}

function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      className="icon-command"
      onClick={async () => {
        await navigator.clipboard.writeText(value);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1200);
      }}
    >
      <Copy size={14} /> {copied ? '已复制' : label}
    </button>
  );
}

function previewManagedName(detail: SegmentDetail, nextVersion: number): string {
  const extHint = detail.current_asset ? detail.current_asset.managed_filename.split('.').pop() || 'mp4' : 'ext';
  return `${detail.segment.segment_id}_${detail.track.label}_${detail.segment.title}_v${String(nextVersion).padStart(2, '0')}.${extHint}`;
}
