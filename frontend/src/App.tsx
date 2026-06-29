import { useEffect, useState } from 'react';
import { api } from './api/client';
import { MediaPreview } from './components/MediaPreview';
import { ProjectSummary } from './components/ProjectSummary';
import { SegmentDetailPanel } from './components/SegmentDetailPanel';
import { TimelineWorkbench } from './components/TimelineWorkbench';
import { Toolbar } from './components/Toolbar';
import type { ProjectPayload, Segment, SegmentDetail } from './types/workbench';

export function App() {
  const [data, setData] = useState<ProjectPayload | null>(null);
  const [selected, setSelected] = useState<Segment | undefined>();
  const [detail, setDetail] = useState<SegmentDetail | null>(null);
  const [playhead, setPlayhead] = useState(0);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const refresh = async () => {
    const payload = await api.project();
    setData(payload);
    if (selected) {
      const updated = payload.timeline.segments.find((segment) => segment.segment_id === selected.segment_id);
      setSelected(updated);
      setDetail(await api.segmentDetail(selected.segment_id));
    }
  };

  useEffect(() => {
    refresh().catch((err: Error) => setError(err.message));
  }, []);

  const selectSegment = async (segment: Segment) => {
    setSelected(segment);
    setDetail(await api.segmentDetail(segment.segment_id));
  };

  if (error) {
    return <main className="fatal"><strong>启动失败</strong><span>{error}</span></main>;
  }
  if (!data) {
    return <main className="loading">正在读取视频工程...</main>;
  }

  return (
    <main className="app-shell">
      <ProjectSummary data={data} />
      <Toolbar onRefresh={refresh} onNotice={setNotice} />
      {notice ? <div className="notice">{notice}</div> : null}
      <div className="workspace">
        <div className="main-column">
          <TimelineWorkbench
            data={data}
            selectedId={selected?.segment_id}
            playhead={playhead}
            onSelect={(segment) => {
              selectSegment(segment).catch((err: Error) => setError(err.message));
            }}
            onPlayhead={setPlayhead}
          />
          <MediaPreview selected={selected} assets={data.assets} data={data} playhead={playhead} onPlayhead={setPlayhead} />
        </div>
        <SegmentDetailPanel
          segmentId={selected?.segment_id}
          detail={detail}
          onRefresh={refresh}
          onNotice={setNotice}
        />
      </div>
    </main>
  );
}
