import { markdownToHtml } from '../utils/markdown';

export function MarkdownViewer({ content }: { content: string }) {
  return <div className="markdown" dangerouslySetInnerHTML={{ __html: markdownToHtml(content || '未填写。') }} />;
}
