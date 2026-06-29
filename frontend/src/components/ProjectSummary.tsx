import { AlertTriangle, CheckCircle2, CircleDashed, RotateCcw } from 'lucide-react';
import type { ReactNode } from 'react';
import type { ProjectPayload } from '../types/workbench';

export function ProjectSummary({ data }: { data: ProjectPayload }) {
  const counts = data.summary.counts;
  return (
    <section className="summary-band" aria-label="项目状态总览">
      <div>
        <span className="label">工程</span>
        <strong>{data.project.project.title}</strong>
        <small>{data.project.project.aspect_ratio} · {data.project.project.target_fps}fps · {data.project.project.duration}</small>
      </div>
      <div className="summary-metrics">
        <Metric label="总片段" value={data.summary.total_segments} icon={<CircleDashed size={17} />} />
        <Metric label="未上传" value={counts['未上传'] ?? 0} />
        <Metric label="可用" value={counts['可用'] ?? 0} icon={<CheckCircle2 size={17} />} />
        <Metric label="有问题" value={counts['有问题'] ?? 0} icon={<AlertTriangle size={17} />} />
        <Metric label="需重做" value={counts['需重做'] ?? 0} icon={<RotateCcw size={17} />} />
      </div>
      <div className="summary-lists">
        <span>缺失 {data.summary.missing_assets.length}</span>
        <span>问题 {data.summary.problem_assets.length}</span>
      </div>
    </section>
  );
}

function Metric({ label, value, icon }: { label: string; value: number; icon?: ReactNode }) {
  return (
    <div className="metric">
      {icon}
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}
