import { Play } from 'lucide-react';
import type { Asset, ProjectPayload, Segment } from '../types/workbench';
import { parseTimecode } from '../utils/time';

export function MediaPreview({
  selected,
  assets,
  data,
  playhead,
}: {
  selected?: Segment;
  assets: Asset[];
  data: ProjectPayload;
  playhead: number;
}) {
  const currentAsset = selected ? assets.find((asset) => asset.segment_id === selected.segment_id && asset.is_current) : undefined;
  const audioSegments = data.timeline.segments.filter((segment) => {
    const track = data.timeline.tracks.find((item) => item.track_id === segment.track_id);
    return track?.kind === 'audio';
  });
  const audioAssets = audioSegments
    .map((segment) => ({ segment, asset: assets.find((asset) => asset.segment_id === segment.segment_id && asset.is_current) }))
    .filter((item): item is { segment: Segment; asset: Asset } => Boolean(item.asset));

  return (
    <section className="preview-strip" aria-label="媒体预览">
      <div className="preview-video">
        {currentAsset ? (
          <video controls src={`/api/media/${currentAsset.asset_id}`} />
        ) : (
          <div className="preview-empty"><Play size={24} />当前片段无可预览素材</div>
        )}
      </div>
      <div className="sync-panel">
        <h3>单视频 + 多音频对轴预览</h3>
        <p>播放起点：全片 {playhead.toFixed(1)}s</p>
        {currentAsset ? (
          <button
            className="command"
            onClick={() => {
              const video = document.querySelector<HTMLVideoElement>('.preview-video video');
              if (!video || !selected) return;
              video.currentTime = Math.max(0, playhead - parseTimecode(selected.timeline_start));
              void video.play();
              audioAssets.forEach(({ segment, asset }) => {
                const audio = new Audio(`/api/media/${asset.asset_id}`);
                audio.currentTime = Math.max(0, playhead - parseTimecode(segment.timeline_start));
                void audio.play();
              });
            }}
          >
            <Play size={16} /> 从当前时间码同步播放
          </button>
        ) : null}
        <div className="audio-list">
          {audioAssets.length ? audioAssets.map(({ segment, asset }) => <span key={asset.asset_id}>{segment.segment_id} {segment.title}</span>) : <span>暂无已上传音频素材</span>}
        </div>
      </div>
    </section>
  );
}
