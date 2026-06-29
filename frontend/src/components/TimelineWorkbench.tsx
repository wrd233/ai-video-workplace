import type { Asset, ProjectPayload, Segment, SubtitleItem, Track } from '../types/workbench';
import { formatSeconds, parseTimecode } from '../utils/time';

const PIXELS_PER_SECOND = 28;

export function TimelineWorkbench({
  data,
  selectedId,
  playhead,
  onSelect,
  onPlayhead,
}: {
  data: ProjectPayload;
  selectedId?: string;
  playhead: number;
  onSelect: (segment: Segment) => void;
  onPlayhead: (seconds: number) => void;
}) {
  const duration = Math.max(...data.timeline.segments.map((segment) => parseTimecode(segment.timeline_end)), 30);
  const width = Math.ceil(duration * PIXELS_PER_SECOND);
  const ticks = Array.from({ length: Math.floor(duration * 2) + 1 }, (_, index) => index * 0.5);
  const assetsBySegment = new Map<string, Asset>();
  data.assets.filter((asset) => asset.is_current).forEach((asset) => assetsBySegment.set(asset.segment_id, asset));

  return (
    <section className="timeline-shell" aria-label="多轨时间轴">
      <div className="timeline-scroll">
        <div className="timeline-grid" style={{ width }}>
          <div className="ruler" onClick={(event) => onPlayhead(event.nativeEvent.offsetX / PIXELS_PER_SECOND)}>
            {ticks.map((tick) => (
              <span key={tick} className={tick % 1 === 0 ? 'tick major' : 'tick'} style={{ left: tick * PIXELS_PER_SECOND }}>
                {tick % 1 === 0 ? formatSeconds(tick) : ''}
              </span>
            ))}
            <i className="playhead" style={{ left: playhead * PIXELS_PER_SECOND }} />
          </div>
          {data.timeline.tracks.map((track) => (
            <TrackRow
              key={track.track_id}
              track={track}
              segments={data.timeline.segments.filter((segment) => segment.track_id === track.track_id)}
              selectedId={selectedId}
              onSelect={onSelect}
              onPlayhead={onPlayhead}
              subtitles={track.kind === 'subtitle' ? data.subtitles : []}
              assetsBySegment={assetsBySegment}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

function TrackRow({
  track,
  segments,
  selectedId,
  onSelect,
  onPlayhead,
  subtitles,
  assetsBySegment,
}: {
  track: Track;
  segments: Segment[];
  selectedId?: string;
  onSelect: (segment: Segment) => void;
  onPlayhead: (seconds: number) => void;
  subtitles: SubtitleItem[];
  assetsBySegment: Map<string, Asset>;
}) {
  return (
    <div className="track-row">
      <div className="track-label">
        <strong>{track.label}</strong>
        <small>{track.kind}</small>
      </div>
      <div className="track-lane" onClick={(event) => onPlayhead(event.nativeEvent.offsetX / PIXELS_PER_SECOND)}>
        {segments.map((segment) => {
          const start = parseTimecode(segment.timeline_start);
          const end = parseTimecode(segment.timeline_end);
          const asset = assetsBySegment.get(segment.segment_id);
          return (
            <button
              key={segment.segment_id}
              title={segment.summary || segment.title}
              className={`segment-block status-${segment.status} ${selectedId === segment.segment_id ? 'selected' : ''}`}
              style={{ left: start * PIXELS_PER_SECOND, width: Math.max((end - start) * PIXELS_PER_SECOND, 52) }}
              onClick={(event) => {
                event.stopPropagation();
                onPlayhead(start);
                onSelect(segment);
              }}
            >
              <span>{segment.segment_id}</span>
              <strong>{segment.title}</strong>
              <em>{asset ? `v${String(asset.version).padStart(2, '0')}` : segment.status}</em>
            </button>
          );
        })}
        {subtitles.map((subtitle) => (
          <div
            key={`${subtitle.file}-${subtitle.index}`}
            className="subtitle-block"
            title={subtitle.text}
            style={{
              left: subtitle.start_seconds * PIXELS_PER_SECOND,
              width: Math.max((subtitle.end_seconds - subtitle.start_seconds) * PIXELS_PER_SECOND, 44),
            }}
          >
            {subtitle.text}
          </div>
        ))}
      </div>
    </div>
  );
}
