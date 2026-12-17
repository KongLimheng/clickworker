/**
 * Safe React renderer for the plain-text job descriptions posted by employers.
 * Supports paragraphs, "## heading"/short-colon headings, bullet lists and
 * **bold** spans without injecting raw HTML.
 */
import type { ReactNode } from 'react';

/** Renders **bold** segments inside one line as React nodes. */
function renderInline(line: string): ReactNode[] {
  return line
    .split(/(\*\*[^*]+\*\*)/g)
    .map((part, index) =>
      part.startsWith('**') && part.endsWith('**') && part.length > 4 ? (
        <strong key={index}>{part.slice(2, -2)}</strong>
      ) : (
        <span key={index}>{part}</span>
      ),
    );
}

type Block =
  | { kind: 'heading'; lines: string[] }
  | { kind: 'list'; lines: string[] }
  | { kind: 'paragraph'; lines: string[] };

/** Splits job description text into headings, bullet lists and paragraphs. */
function parseDescription(text: string): Block[] {
  const blocks: Block[] = [];
  let current: Block | null = null;
  const flush = () => {
    if (current && current.lines.length > 0) blocks.push(current);
    current = null;
  };
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) {
      flush();
      continue;
    }
    const bullet = line.match(/^(?:[-•]|\*(?!\*)|\d+[.)])\s+(.*)/);
    if (bullet) {
      if (!current || current.kind !== 'list') {
        flush();
        current = { kind: 'list', lines: [] };
      }
      current.lines.push(bullet[1] ?? '');
      continue;
    }
    const heading = line.match(/^#{1,3}\s+(.*)/) ?? (line.length < 60 ? line.match(/^(.*[:：])$/) : null);
    if (heading) {
      flush();
      blocks.push({ kind: 'heading', lines: [heading[1] ?? ''] });
      continue;
    }
    if (!current || current.kind !== 'paragraph') {
      flush();
      current = { kind: 'paragraph', lines: [] };
    }
    current.lines.push(line);
  }
  flush();
  return blocks;
}

/** Props for the job description renderer. */
export interface JobDescriptionProps {
  text: string;
}

/** Renders an employer job description with paragraph, heading and list styles. */
export function JobDescription({ text }: JobDescriptionProps) {
  const blocks = parseDescription(text);
  return (
    <>
      {blocks.map((block, index) => {
        if (block.kind === 'heading') {
          return (
            <h5 key={index} className="font-bold text-cwNavy mt-3 first:mt-0">
              {renderInline(block.lines[0] ?? '')}
            </h5>
          );
        }
        if (block.kind === 'list') {
          return (
            <ul key={index} className="list-disc pl-5 space-y-1">
              {block.lines.map((line, lineIndex) => (
                <li key={lineIndex}>{renderInline(line)}</li>
              ))}
            </ul>
          );
        }
        return (
          <p key={index}>
            {block.lines.map((line, lineIndex) => (
              <span key={lineIndex}>
                {lineIndex > 0 ? <br /> : null}
                {renderInline(line)}
              </span>
            ))}
          </p>
        );
      })}
    </>
  );
}
