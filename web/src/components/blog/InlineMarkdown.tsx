import * as React from 'react';
import Link from 'next/link';

const INLINE_TOKEN_SOURCE = '(\\[[^\\]]+\\]\\([^)\\s]+\\)|\\*\\*[^*]+\\*\\*|`[^`]+`)';

function isSafeInternalHref(href: string): boolean {
  return href.startsWith('/') && !href.startsWith('//');
}

function isSafeExternalHref(href: string): boolean {
  try {
    const parsed = new URL(href);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function renderInlineNodes(
  text: string,
  keyPrefix: string,
  allowLinks: boolean,
  depth: number
): React.ReactNode[] {
  if (!text || depth > 4) return [text];

  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let tokenIndex = 0;

  // Allocate a fresh RegExp per recursion frame so nested calls never reset
  // the outer loop's `lastIndex` (which causes an infinite loop & OOM).
  const tokenRe = new RegExp(INLINE_TOKEN_SOURCE, 'g');
  while ((match = tokenRe.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    const key = `${keyPrefix}-${tokenIndex}`;
    tokenIndex += 1;

    if (token.startsWith('`') && token.endsWith('`') && token.length >= 2) {
      const codeText = token.slice(1, -1);
      nodes.push(
        <code
          key={key}
          className="rounded bg-[#EFEBE2] px-1.5 py-0.5 font-mono text-[0.9em] text-[#151817]"
        >
          {codeText}
        </code>
      );
    } else if (token.startsWith('**') && token.endsWith('**') && token.length >= 4) {
      const boldInner = token.slice(2, -2);
      nodes.push(
        <strong key={key} className="font-semibold text-[#151817]">
          {renderInlineNodes(boldInner, `${key}-b`, allowLinks, depth + 1)}
        </strong>
      );
    } else if (token.startsWith('[')) {
      const linkMatch = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(token);
      if (linkMatch) {
        const [, rawLabel, rawHref] = linkMatch;
        const labelNodes = renderInlineNodes(rawLabel, `${key}-l`, false, depth + 1);
        const href = rawHref.trim();

        if (allowLinks && isSafeInternalHref(href)) {
          nodes.push(
            <Link
              key={key}
              href={href}
              className="font-semibold text-[#14533C] underline decoration-[#14533C]/40 underline-offset-4 transition-colors hover:text-[#0E3D2C] hover:decoration-[#14533C]"
            >
              {labelNodes}
            </Link>
          );
        } else if (allowLinks && isSafeExternalHref(href)) {
          nodes.push(
            <a
              key={key}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#14533C] underline decoration-[#14533C]/40 underline-offset-4 transition-colors hover:text-[#0E3D2C] hover:decoration-[#14533C]"
            >
              {labelNodes}
            </a>
          );
        } else {
          nodes.push(<React.Fragment key={key}>{labelNodes}</React.Fragment>);
        }
      } else {
        nodes.push(token);
      }
    } else {
      nodes.push(token);
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

export function stripInlineMarkdown(text: string): string {
  if (!text) return '';
  return text
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1');
}

export interface InlineMarkdownProps {
  text: string;
}

export function InlineMarkdown({ text }: InlineMarkdownProps) {
  return <>{renderInlineNodes(text, 'md', true, 0)}</>;
}
