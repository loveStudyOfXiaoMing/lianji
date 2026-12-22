import { Fragment, type ReactNode } from 'react';

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  // 只渲染粗体和行内代码，不解析 HTML，避免 AI 返回内容带来注入风险。
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).filter(Boolean);
  return tokens.map((token, index) => {
    const key = `${keyPrefix}-${index}`;
    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      return <strong key={key}>{token.slice(2, -2)}</strong>;
    }
    if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
      return <code key={key}>{token.slice(1, -1)}</code>;
    }
    return <Fragment key={key}>{token}</Fragment>;
  });
}

/** 为 DeepSeek 复盘准备的轻量 Markdown 渲染：标题、列表、粗体、行内代码与段落。 */
export function MarkdownLite({ content }: { content: string }) {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const blocks: ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  let paragraph: string[] = [];

  const flushList = () => {
    if (!list) return;
    const Tag = list.ordered ? 'ol' : 'ul';
    blocks.push(
      <Tag key={`list-${blocks.length}`} className="md-list">
        {list.items.map((item, index) => (
          <li key={index}>{renderInline(item, `li-${blocks.length}-${index}`)}</li>
        ))}
      </Tag>,
    );
    list = null;
  };

  const flushParagraph = () => {
    if (!paragraph.length) return;
    blocks.push(
      <p key={`p-${blocks.length}`}>
        {paragraph.map((line, index) => (
          <Fragment key={index}>
            {index > 0 && <br />}
            {renderInline(line, `p-${blocks.length}-${index}`)}
          </Fragment>
        ))}
      </p>,
    );
    paragraph = [];
  };

  const flushAll = () => {
    flushParagraph();
    flushList();
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushAll();
      continue;
    }
    const heading = /^(#{1,4})\s+(.*)$/.exec(line);
    if (heading) {
      flushAll();
      const level = heading[1].length;
      const text = heading[2].replace(/^#+\s*/, '');
      if (level <= 2) blocks.push(<h3 key={`h-${blocks.length}`}>{renderInline(text, `h-${blocks.length}`)}</h3>);
      else blocks.push(<h4 key={`h-${blocks.length}`}>{renderInline(text, `h-${blocks.length}`)}</h4>);
      continue;
    }
    const unordered = /^[-*•]\s+(.*)$/.exec(line);
    const ordered = /^\d+[.)、]\s*(.*)$/.exec(line);
    if (unordered || ordered) {
      flushParagraph();
      const isOrdered = !!ordered;
      if (!list || list.ordered !== isOrdered) {
        flushList();
        list = { ordered: isOrdered, items: [] };
      }
      list.items.push((unordered ? unordered[1] : ordered![1]).replace(/\*\*/g, '**'));
      continue;
    }
    if (line.startsWith('> ')) {
      flushAll();
      blocks.push(<blockquote key={`q-${blocks.length}`}>{renderInline(line.slice(2), `q-${blocks.length}`)}</blockquote>);
      continue;
    }
    flushList();
    paragraph.push(line);
  }
  flushAll();
  return <div className="markdown-lite">{blocks}</div>;
}
