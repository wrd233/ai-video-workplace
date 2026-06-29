export type SegmentStatus = '未上传' | '可用' | '有问题' | '需重做';

export interface Track {
  track_id: string;
  label: string;
  kind: 'video' | 'audio' | 'subtitle' | string;
}

export interface Segment {
  segment_id: string;
  track_id: string;
  title: string;
  status: SegmentStatus;
  timeline_start: string;
  timeline_end: string;
  source_in?: string | null;
  source_out?: string | null;
  summary?: string;
  usage_hint?: string;
  layer_hint?: string;
  sync_hint?: string;
  shot_card_path?: string;
  prompt_path?: string;
}

export interface AssetCheck {
  checked_at?: string;
  exists: boolean;
  readable: boolean;
  duration?: number | null;
  width?: number | null;
  height?: number | null;
  fps?: number | null;
  format?: string | null;
  has_audio: boolean;
  warnings: string[];
}

export interface Asset {
  asset_id: string;
  segment_id: string;
  version: number;
  is_current: boolean;
  original_filename: string;
  original_path: string;
  managed_filename: string;
  managed_path: string;
  uploaded_at: string;
  check: AssetCheck;
}

export interface SubtitleItem {
  index: number;
  start: string;
  end: string;
  start_seconds: number;
  end_seconds: number;
  text: string;
  file?: string;
  error?: string;
}

export interface ProjectPayload {
  project_root: string;
  project: {
    project: {
      title: string;
      description?: string;
      duration: string;
      target_width?: number;
      target_height?: number;
      target_fps?: number;
      aspect_ratio?: string;
    };
  };
  timeline: {
    tracks: Track[];
    segments: Segment[];
  };
  assets: Asset[];
  subtitles: SubtitleItem[];
  summary: {
    total_segments: number;
    counts: Record<SegmentStatus, number>;
    missing_assets: Array<{ segment_id: string; title: string }>;
    problem_assets: Array<{ segment_id: string; title: string; asset_id: string; warnings: string[] }>;
  };
}

export interface SegmentDetail {
  segment: Segment;
  track: Track;
  current_asset: Asset | null;
  assets: Asset[];
  shot_card: string;
  prompt: string;
}
