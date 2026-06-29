import { Play, Repeat, SkipBack } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Asset, ProjectPayload, Segment } from '../types/workbench';
import { formatSeconds, parseTimecode } from '../utils/time';

export function MediaPreview({
  selected,
  assets,
  data,
  playhead,
  onPlayhead,
}: {
  selected?: Segment;
  assets: Asset[];
  data: ProjectPayload;
  playhead: number;
  onPlayhead: (seconds: number) => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRefs = useRef<HTMLAudioElement[]>([]);
  const [selectedAudioIds, setSelectedAudioIds] = useState<string[]>([]);
  const [loopSegment, setLoopSegment] = useState(false);
  const currentAsset = selected ? assets.find((asset) => asset.segment_id === selected.segment_id && asset.is_current) : undefined;

  const audioAssets = useMemo(() => {
    const audioSegments = data.timeline.segments.filter((segment) => {
      const track = data.timeline.tracks.find((item) => item.track_id === segment.track_id);
      return track?.kind === 'audio';
    });
    return audioSegments
      .map((segment) => {
        const asset = assets.find((item) => item.segment_id === segment.segment_id && item.is_current);
        const track = data.timeline.tracks.find((item) => item.track_id === segment.track_id);
        return asset ? { segment, asset, trackLabel: track?.label || segment.track_id } : null;
      })
      .filter((item): item is { segment: Segment; asset: Asset; trackLabel: string } => Boolean(item));
  }, [assets, data.timeline.segments, data.timeline.tracks]);

  useEffect(() => {
    setSelectedAudioIds(audioAssets.map(({ asset }) => asset.asset_id));
  }, [audioAssets]);

  useEffect(() => {
    return () => stopCurrentAudio();
  }, []);

  const stopCurrentAudio = () => {
    audioRefs.current.forEach((audio) => {
      audio.pause();
      audio.currentTime = 0;
    });
    audioRefs.current = [];
  };

  const playFrom = (startAt: number) => {
    if (!selected || !currentAsset || !videoRef.current) return;
    onPlayhead(startAt);
    stopCurrentAudio();
    const videoStart = Math.max(0, startAt - parseTimecode(selected.timeline_start) + parseTimecode(selected.source_in || '00:00.0'));
    videoRef.current.currentTime = videoStart;
    videoRef.current.loop = false;
    videoRef.current.ontimeupdate = loopSegment
      ? () => {
          if (!selected || !videoRef.current) return;
          const segmentDuration = parseTimecode(selected.timeline_end) - parseTimecode(selected.timeline_start);
          if (videoRef.current.currentTime >= videoStart + segmentDuration) {
            void playFrom(startAt);
          }
        }
      : null;
    void videoRef.current.play();

    audioRefs.current = audioAssets
      .filter(({ asset }) => selectedAudioIds.includes(asset.asset_id))
      .map(({ segment, asset }) => {
        const audio = new Audio(`/api/media/${asset.asset_id}`);
        audio.currentTime = Math.max(0, startAt - parseTimecode(segment.timeline_start));
        audio.loop = loopSegment;
        void audio.play();
        return audio;
      });
  };

  const selectedStart = selected ? parseTimecode(selected.timeline_start) : 0;
  const sourceStart = selected ? parseTimecode(selected.source_in || '00:00.0') : 0;

  return (
    <section className="preview-strip" aria-label="媒体预览">
      <div className="preview-video">
        {currentAsset ? (
          <video ref={videoRef} controls src={`/api/media/${currentAsset.asset_id}`} />
        ) : (
          <div className="preview-empty"><Play size={24} />当前片段无可预览素材</div>
        )}
      </div>
      <div className="sync-panel">
        <h3>单视频 + 多音频对轴预览</h3>
        <p className="sync-note">视频素材按片段时间码进入，全片音频从同一播放点同步开始；这里不做多视频合成、绿幕或画中画渲染。</p>
        <div className="preview-actions">
          <button className="command" disabled={!currentAsset} onClick={() => playFrom(playhead)}>
            <Play size={16} /> 从播放头播放
          </button>
          <button disabled={!currentAsset || !selected} onClick={() => selected && playFrom(parseTimecode(selected.timeline_start))}>
            <SkipBack size={16} /> 从片段开头
          </button>
          <button className={loopSegment ? 'active-soft' : ''} disabled={!currentAsset} onClick={() => setLoopSegment((value) => !value)}>
            <Repeat size={16} /> 循环当前片段
          </button>
        </div>

        <div className="sync-relation">
          <span>全片播放起点：{formatSeconds(playhead)}</span>
          <span>视频：{selected ? `${selected.segment_id} 素材内部 ${formatSeconds(sourceStart)} 起` : '未选择片段'}</span>
          <span>片段开头：{selected ? formatSeconds(selectedStart) : '-'}</span>
        </div>

        <div className="audio-picker">
          <h4>参与预览的音轨</h4>
          {audioAssets.length ? (
            audioAssets.map(({ segment, asset, trackLabel }) => (
              <label key={asset.asset_id}>
                <input
                  type="checkbox"
                  checked={selectedAudioIds.includes(asset.asset_id)}
                  onChange={(event) => {
                    setSelectedAudioIds((current) =>
                      event.target.checked ? [...current, asset.asset_id] : current.filter((id) => id !== asset.asset_id),
                    );
                  }}
                />
                <span>{trackLabel} · {segment.segment_id} {segment.title}</span>
              </label>
            ))
          ) : (
            <p className="muted">暂无已上传音频素材。上传主音频或背景音乐后，可在这里选择参与对轴预览的音轨。</p>
          )}
        </div>
      </div>
    </section>
  );
}
