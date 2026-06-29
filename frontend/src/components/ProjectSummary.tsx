import type { ProjectPayload, SegmentStatus } from '../types/workbench';

const statusOrder: SegmentStatus[] = ['未上传', '可用', '有问题', '需重做'];

export function ProjectSummary({ data }: { data: ProjectPayload }) {
  const counts = data.summary.counts;
  const suggestion = nextSuggestion(counts);
  return (
    <section className="summary-band" aria-label="项目状态总览">
      <div className="project-heading">
        <span className="label">工程</span>
        <strong>{data.project.project.title}</strong>
        <small>{data.project.project.aspect_ratio} · {data.project.project.target_fps}fps · {data.project.project.duration}</small>
      </div>
      <div className="summary-metrics">
        <Metric label="总片段" value={data.summary.total_segments} tone="total" />
        {statusOrder.map((status) => (
          <Metric key={status} label={status} value={counts[status] ?? 0} tone={status} />
        ))}
      </div>
      <p className="next-step">{suggestion}</p>
    </section>
  );
}

function Metric({ label, value, tone }: { label: string; value: number; tone: SegmentStatus | 'total' }) {
  return (
    <div className={`metric tone-${tone}`}>
      <strong>{value}</strong>
      <span>{label}</span>
    </div>
  );
}

function nextSuggestion(counts: Record<SegmentStatus, number>): string {
  if ((counts['有问题'] ?? 0) > 0) return `当前有 ${counts['有问题']} 个问题片段，建议先重新校验或替换素材。`;
  if ((counts['需重做'] ?? 0) > 0) return `当前有 ${counts['需重做']} 个需重做片段，建议先确认提示词和替换素材。`;
  if ((counts['未上传'] ?? 0) > 0) return `当前还有 ${counts['未上传']} 个未上传片段，建议先补齐素材。`;
  return '素材状态已清晰，可以进入剪映人工施工前的最终检查。';
}
