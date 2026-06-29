import type { ProjectPayload, SegmentDetail, SegmentStatus } from '../types/workbench';

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  if (!response.ok) {
    let message = response.statusText;
    try {
      const data = await response.json();
      message = data.detail || message;
    } catch {
      message = await response.text();
    }
    throw new Error(message);
  }
  return response.json() as Promise<T>;
}

export const api = {
  project: () => request<ProjectPayload>('/api/project'),
  segmentDetail: (segmentId: string) => request<SegmentDetail>(`/api/segments/${segmentId}/detail`),
  setStatus: (segmentId: string, status: SegmentStatus) =>
    request(`/api/timeline/segments/${segmentId}/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    }),
  setTime: (segmentId: string, body: Record<string, string | null>) =>
    request(`/api/timeline/segments/${segmentId}/time`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  upload: (segmentId: string, file: File) => {
    const form = new FormData();
    form.append('file', file);
    return request(`/api/segments/${segmentId}/upload`, { method: 'POST', body: form });
  },
  recheckAll: () => request('/api/assets/recheck-all', { method: 'POST' }),
  exportAgent: () => request<{ path: string; content: string }>('/api/exports/agent-context', { method: 'POST' }),
  exportJianying: () => request<{ path: string; content: string }>('/api/exports/jianying-guide', { method: 'POST' }),
  importSrt: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return request('/api/subtitles/import', { method: 'POST', body: form });
  },
};
