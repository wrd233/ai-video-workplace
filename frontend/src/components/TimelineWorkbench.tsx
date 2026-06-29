import { Focus, Search, ZoomIn, ZoomOut } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Asset, ProjectPayload, Segment, SegmentStatus, SubtitleItem, Track } from '../types/workbench';
import { formatSeconds, parseTimecode } from '../utils/time';

const ZOOM_PRESETS = [8, 16, 28, 48, 80];
const DEFAULT_ZOOM = 28;
const TRACK_LABEL_WIDTH = 150;
const MIN_LANE_WIDTH = 720;
const ZOOM_STORAGE_KEY = 'video-workbench.timeline.zoom';
const FILTERS: Array<SegmentStatus | '全部'> = ['全部', '未上传', '可用', '有问题', '需重做'];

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
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [pixelsPerSecond, setPixelsPerSecond] = usePersistentZoom();
  const [statusFilter, setStatusFilter] = useState<SegmentStatus | '全部'>('全部');
  const [query, setQuery] = useState('');

  const duration = Math.max(...data.timeline.segments.map((segment) => parseTimecode(segment.timeline_end)), 30);
  const laneWidth = Math.max(Math.ceil(duration * pixelsPerSecond), MIN_LANE_WIDTH);
  const gridWidth = laneWidth + TRACK_LABEL_WIDTH;
  const assetsBySegment = useMemo(() => {
    const map = new Map<string, Asset>();
    data.assets.filter((asset) => asset.is_current).forEach((asset) => map.set(asset.segment_id, asset));
    return map;
  }, [data.assets]);

  const trackById = useMemo(() => {
    const map = new Map<string, Track>();
    data.timeline.tracks.forEach((track) => map.set(track.track_id, track));
    return map;
  }, [data.timeline.tracks]);

  const filteredSegments = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return data.timeline.segments.filter((segment) => {
      if (statusFilter !== '全部' && segment.status !== statusFilter) return false;
      if (!normalized) return true;
      const track = trackById.get(segment.track_id);
      const asset = assetsBySegment.get(segment.segment_id);
      const haystack = [
        segment.segment_id,
        segment.title,
        segment.summary,
        segment.usage_hint,
        track?.label,
        asset?.managed_filename,
        asset?.original_filename,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(normalized);
    });
  }, [assetsBySegment, data.timeline.segments, query, statusFilter, trackById]);

  const filteredIds = useMemo(() => new Set(filteredSegments.map((segment) => segment.segment_id)), [filteredSegments]);
  const selectedSegment = selectedId ? data.timeline.segments.find((segment) => segment.segment_id === selectedId) : undefined;

  const setZoomAndKeepFocus = (nextZoom: number) => {
    const next = clampZoom(nextZoom);
    setPixelsPerSecond(next);
    window.setTimeout(() => centerTime(playhead, next), 0);
  };

  const centerTime = (seconds: number, zoom = pixelsPerSecond) => {
    const container = scrollRef.current;
    if (!container) return;
    const target = TRACK_LABEL_WIDTH + seconds * zoom - container.clientWidth / 2;
    container.scrollTo({ left: Math.max(0, target), behavior: 'smooth' });
  };

  const focusSelected = () => {
    if (!selectedSegment) return;
    const start = parseTimecode(selectedSegment.timeline_start);
    const end = parseTimecode(selectedSegment.timeline_end);
    centerTime((start + end) / 2);
  };

  const fitAll = () => {
    const container = scrollRef.current;
    if (!container) {
      setPixelsPerSecond(8);
      return;
    }
    const available = Math.max(240, container.clientWidth - TRACK_LABEL_WIDTH - 24);
    const fitZoom = clampZoom(Math.floor(available / duration));
    setPixelsPerSecond(fitZoom);
    window.setTimeout(() => container.scrollTo({ left: 0, behavior: 'smooth' }), 0);
  };

  return (
    <section className="timeline-shell" aria-label="多轨时间轴">
      <div className="timeline-toolbar">
        <div className="timeline-tool-group" aria-label="时间轴缩放">
          <button title="缩小时间轴" onClick={() => setZoomAndKeepFocus(previousPreset(pixelsPerSecond))}>
            <ZoomOut size={15} /> 缩小
          </button>
          <label className="zoom-slider">
            <span>{pixelsPerSecond}px/s</span>
            <input
              type="range"
              min={ZOOM_PRESETS[0]}
              max={ZOOM_PRESETS[ZOOM_PRESETS.length - 1]}
              step={1}
              value={pixelsPerSecond}
              onChange={(event) => setZoomAndKeepFocus(Number(event.target.value))}
            />
          </label>
          <button title="放大时间轴" onClick={() => setZoomAndKeepFocus(nextPreset(pixelsPerSecond))}>
            <ZoomIn size={15} /> 放大
          </button>
          <button onClick={() => setZoomAndKeepFocus(DEFAULT_ZOOM)}>默认</button>
          <button onClick={fitAll}>适合全片</button>
          <button onClick={focusSelected} disabled={!selectedSegment}>
            <Focus size={15} /> 聚焦片段
          </button>
        </div>
        <div className="timeline-tool-group compact" aria-label="时间轴筛选">
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as SegmentStatus | '全部')}>
            {FILTERS.map((filter) => (
              <option key={filter} value={filter}>{filter}</option>
            ))}
          </select>
          <label className="timeline-search">
            <Search size={14} />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索片段、轨道、素材" />
          </label>
          {(query || statusFilter !== '全部') ? <button onClick={() => { setQuery(''); setStatusFilter('全部'); }}>清除</button> : null}
        </div>
      </div>
      <div className="timeline-result-line">
        显示 {filteredSegments.length} / {data.timeline.segments.length} 个片段
        {statusFilter !== '全部' ? ` · 状态：${statusFilter}` : ''}
        {query ? ` · 搜索：${query}` : ''}
      </div>
      <div className="timeline-scroll" ref={scrollRef}>
        <div className="timeline-grid" style={{ width: gridWidth }}>
          <TimelineRuler
            duration={duration}
            pixelsPerSecond={pixelsPerSecond}
            laneWidth={laneWidth}
            playhead={playhead}
            onPlayhead={onPlayhead}
          />
          {data.timeline.tracks.map((track) => {
            const trackSegments = data.timeline.segments.filter(
              (segment) => segment.track_id === track.track_id && filteredIds.has(segment.segment_id),
            );
            const allTrackSegments = data.timeline.segments.filter((segment) => segment.track_id === track.track_id);
            const problemCount = allTrackSegments.filter((segment) => segment.status === '有问题' || segment.status === '需重做').length;
            return (
              <TrackRow
                key={track.track_id}
                track={track}
                segments={trackSegments}
                allSegmentCount={allTrackSegments.length}
                problemCount={problemCount}
                selectedId={selectedId}
                selectedSegment={selectedSegment}
                onSelect={onSelect}
                onPlayhead={onPlayhead}
                subtitles={track.kind === 'subtitle' ? data.subtitles : []}
                assetsBySegment={assetsBySegment}
                pixelsPerSecond={pixelsPerSecond}
                laneWidth={laneWidth}
              />
            );
          })}
        </div>
      </div>
    </section>
  );
}

function TimelineRuler({
  duration,
  pixelsPerSecond,
  laneWidth,
  playhead,
  onPlayhead,
}: {
  duration: number;
  pixelsPerSecond: number;
  laneWidth: number;
  playhead: number;
  onPlayhead: (seconds: number) => void;
}) {
  const interval = tickInterval(pixelsPerSecond);
  const tickCount = Math.floor(duration / interval) + 1;
  const ticks = Array.from({ length: tickCount }, (_, index) => Number((index * interval).toFixed(3)));

  return (
    <div className="ruler-row">
      <div className="ruler-corner">全片时间码</div>
      <div className="ruler" style={{ width: laneWidth }} onClick={(event) => onPlayhead(event.nativeEvent.offsetX / pixelsPerSecond)}>
        {ticks.map((tick) => (
          <span key={tick} className="tick major" style={{ left: tick * pixelsPerSecond }}>
            {formatSeconds(tick)}
          </span>
        ))}
        <i className="playhead" style={{ left: playhead * pixelsPerSecond }} />
      </div>
    </div>
  );
}

function TrackRow({
  track,
  segments,
  allSegmentCount,
  problemCount,
  selectedId,
  selectedSegment,
  onSelect,
  onPlayhead,
  subtitles,
  assetsBySegment,
  pixelsPerSecond,
  laneWidth,
}: {
  track: Track;
  segments: Segment[];
  allSegmentCount: number;
  problemCount: number;
  selectedId?: string;
  selectedSegment?: Segment;
  onSelect: (segment: Segment) => void;
  onPlayhead: (seconds: number) => void;
  subtitles: SubtitleItem[];
  assetsBySegment: Map<string, Asset>;
  pixelsPerSecond: number;
  laneWidth: number;
}) {
  const selectedStart = selectedSegment ? parseTimecode(selectedSegment.timeline_start) : null;
  const selectedEnd = selectedSegment ? parseTimecode(selectedSegment.timeline_end) : null;
  const isSubtitleTrack = track.kind === 'subtitle';

  return (
    <div className={`track-row ${isSubtitleTrack ? 'subtitle-row' : ''}`}>
      <div className="track-label">
        <strong>{track.label}</strong>
        <small>{allSegmentCount}段{problemCount ? ` · ${problemCount}问题` : ''}</small>
      </div>
      <div
        className="track-lane"
        style={{ width: laneWidth }}
        onClick={(event) => onPlayhead(event.nativeEvent.offsetX / pixelsPerSecond)}
      >
        {segments.map((segment) => {
          const start = parseTimecode(segment.timeline_start);
          const end = parseTimecode(segment.timeline_end);
          const duration = Math.max(0, end - start);
          const asset = assetsBySegment.get(segment.segment_id);
          const blockWidth = Math.max(duration * pixelsPerSecond, 34);
          const narrow = blockWidth < 86;
          return (
            <button
              key={segment.segment_id}
              title={`${segment.segment_id}｜${segment.title}\n${segment.summary || ''}`}
              className={`segment-block status-${segment.status} ${selectedId === segment.segment_id ? 'selected' : ''} ${narrow ? 'narrow' : ''}`}
              style={{ left: start * pixelsPerSecond, width: blockWidth }}
              onClick={(event) => {
                event.stopPropagation();
                onPlayhead(start);
                onSelect(segment);
              }}
            >
              <span>{segment.segment_id}</span>
              {!narrow ? <strong>{segment.title}</strong> : null}
              <em>{asset ? `v${String(asset.version).padStart(2, '0')}` : segment.status}</em>
              {!narrow ? <small>{duration.toFixed(1)}s</small> : null}
            </button>
          );
        })}
        {subtitles.map((subtitle) => {
          const overlapsSelection =
            selectedStart !== null &&
            selectedEnd !== null &&
            subtitle.start_seconds < selectedEnd &&
            subtitle.end_seconds > selectedStart;
          return (
            <button
              key={`${subtitle.file}-${subtitle.index}`}
              className={`subtitle-block ${overlapsSelection ? 'related' : ''}`}
              title={subtitle.text}
              style={{
                left: subtitle.start_seconds * pixelsPerSecond,
                width: Math.max((subtitle.end_seconds - subtitle.start_seconds) * pixelsPerSecond, 36),
              }}
              onClick={(event) => {
                event.stopPropagation();
                onPlayhead(subtitle.start_seconds);
              }}
            >
              {subtitle.text}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function usePersistentZoom() {
  const [zoom, setZoom] = useState(() => {
    const stored = window.localStorage.getItem(ZOOM_STORAGE_KEY);
    const parsed = stored ? Number(stored) : DEFAULT_ZOOM;
    return Number.isFinite(parsed) ? clampZoom(parsed) : DEFAULT_ZOOM;
  });

  useEffect(() => {
    window.localStorage.setItem(ZOOM_STORAGE_KEY, String(zoom));
  }, [zoom]);

  return [zoom, setZoom] as const;
}

function clampZoom(value: number): number {
  return Math.min(ZOOM_PRESETS[ZOOM_PRESETS.length - 1], Math.max(ZOOM_PRESETS[0], Math.round(value)));
}

function nextPreset(current: number): number {
  return ZOOM_PRESETS.find((preset) => preset > current) ?? ZOOM_PRESETS[ZOOM_PRESETS.length - 1];
}

function previousPreset(current: number): number {
  return [...ZOOM_PRESETS].reverse().find((preset) => preset < current) ?? ZOOM_PRESETS[0];
}

function tickInterval(pixelsPerSecond: number): number {
  if (pixelsPerSecond >= 48) return 0.5;
  if (pixelsPerSecond >= 20) return 1;
  if (pixelsPerSecond >= 12) return 2;
  return 5;
}
