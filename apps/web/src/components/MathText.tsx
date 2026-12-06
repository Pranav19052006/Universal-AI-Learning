import {
  latexToUnicode,
  sanitizeAiStudentFormatting,
} from '@universal-ai-learning/shared';
import katex from 'katex';
import 'katex/contrib/mhchem';
import 'katex/dist/katex.min.css';
import { useMemo } from 'react';

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderKatexSafe(expr: string, displayMode: boolean): string {
  const cleaned = expr.trim();
  if (!cleaned) return '';
  try {
    return katex.renderToString(cleaned, {
      displayMode,
      throwOnError: true,
      strict: 'ignore',
      trust: false,
    });
  } catch {
    return `<span class="student-math-fallback">${escapeHtml(latexToUnicode(cleaned))}</span>`;
  }
}

function looksLikeMath(inner: string): boolean {
  const trimmed = inner.trim();
  if (!trimmed) return false;
  if (/^\d+(?:,\d{3})*(?:\.\d+)?\s+[a-zA-Z]/.test(trimmed)) {
    return /[=+\-*/^_\\<>(){}\[\]|±×÷≈≠≤≥∞∑∫√]|\\/.test(trimmed);
  }
  const words = trimmed.split(/\s+/);
  if (words.length > 5 && !/[=+\-*/^_\\<>(){}\[\]|±×÷≈≠≤≥∞∑∫√]/.test(trimmed)) {
    return false;
  }
  return true;
}

const BARE_LATEX_PATTERN =
  /\\(?:ce|pu|d?frac|t?frac|sqrt)\s*(?:\[[^\]]+\]\s*)?\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}(?:\s*\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\})?|\\(?:alpha|beta|gamma|delta|epsilon|varepsilon|zeta|eta|theta|vartheta|iota|kappa|lambda|mu|nu|xi|pi|rho|sigma|tau|upsilon|phi|varphi|chi|psi|omega|Gamma|Delta|Theta|Lambda|Sigma|Phi|Psi|Omega|times|div|cdot|pm|mp|leq|le|geq|ge|neq|ne|approx|equiv|propto|infty|partial|nabla|sum|prod|int|rightarrow|to|leftarrow|leftrightarrow|Rightarrow|implies|Leftrightarrow|iff|rightleftharpoons)\b(?:_\{?[^{}\s]+\}?|\^\{?[^{}\s]+\}?)*/g;

interface TokenStore {
  blocks: Array<{ type: 'display' | 'code'; html: string }>;
  inlines: string[];
}

function tokenizeInlineAndMath(raw: string, store: TokenStore): string {
  let out = raw;

  const pushInline = (html: string) => {
    const idx = store.inlines.length;
    store.inlines.push(html);
    return `\uE000INL${idx}\uE001`;
  };

  // Inline code first so backtick content never renders as math
  out = out.replace(/`([^`\n]+)`/g, (_m, code: string) =>
    pushInline(
      `<code class="px-1.5 py-0.5 rounded font-mono text-[0.88em] bg-blue-500/15 border border-current/15">${escapeHtml(
        code,
      )}</code>`,
    ),
  );

  // Display math $$...$$ inside non-code text
  out = out.replace(/\$\$([\s\S]+?)\$\$/g, (_m, expr: string) => {
    const html = `<span class="student-display-math block overflow-x-auto my-2 py-1 text-center">${renderKatexSafe(
      expr,
      true,
    )}</span>`;
    return pushInline(html);
  });

  // Inline math $...$
  out = out.replace(/\$([^$\n]+?)\$/g, (full, expr: string) => {
    if (!looksLikeMath(expr)) return full;
    return pushInline(renderKatexSafe(expr, false));
  });

  // Bare LaTeX outside $ delimiters (fallback safety net)
  out = out.replace(BARE_LATEX_PATTERN, (expr: string) =>
    pushInline(renderKatexSafe(expr, false)),
  );

  return out;
}

function restoreInlineTokens(htmlWithTokens: string, store: TokenStore): string {
  return htmlWithTokens.replace(/\uE000INL(\d+)\uE001/g, (_m, idStr: string) => {
    const idx = Number(idStr);
    return store.inlines[idx] ?? '';
  });
}

function renderInlineMarkdown(escapedLine: string, store: TokenStore): string {
  let text = escapeHtml(escapedLine);

  // Safe HTTP/HTTPS markdown links
  text = text.replace(
    /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
    (_m, label: string, url: string) =>
      `<a href="${url}" target="_blank" rel="noopener noreferrer" class="underline underline-offset-2 font-medium hover:opacity-80">${label}</a>`,
  );

  // Bold & italic
  text = text.replace(/\*\*([^*\n]+?)\*\*/g, '<strong class="font-semibold">$1</strong>');
  text = text.replace(/__([^_\n]+?)__/g, '<strong class="font-semibold">$1</strong>');
  text = text.replace(
    /(^|[\s(>])\*([^*\s][^*\n]*?[^*\s]|[^*\s])\*(?=$|[\s.,;:!?)]|&lt;)/g,
    '$1<em>$2</em>',
  );
  text = text.replace(
    /(^|[\s(>])_([^_\s][^_\n]*?[^_\s]|[^_\s])_(?=$|[\s.,;:!?)]|&lt;)/g,
    '$1<em>$2</em>',
  );

  return restoreInlineTokens(text, store);
}

function renderBlockMarkdownSegment(segment: string, store: TokenStore): string {
  const tokenized = tokenizeInlineAndMath(segment, store);
  const lines = tokenized.split('\n');
  const htmlParts: string[] = [];

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Horizontal rule
    if (/^[-*_]{3,}$/.test(trimmed)) {
      htmlParts.push('<hr class="my-3 border-current/15" />');
      i += 1;
      continue;
    }

    // ATX Headings (# .. ####)
    const headingMatch = /^(#{1,6})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = Math.min(4, headingMatch[1].length);
      const sizeClass =
        level === 1
          ? 'text-lg font-extrabold mt-3 mb-1.5'
          : level === 2
            ? 'text-base font-bold mt-2.5 mb-1'
            : 'text-sm font-bold mt-2 mb-1';
      htmlParts.push(
        `<h${level} class="${sizeClass}">${renderInlineMarkdown(headingMatch[2], store)}</h${level}>`,
      );
      i += 1;
      continue;
    }

    // Markdown Table (| col | col |)
    if (
      trimmed.startsWith('|') &&
      i + 1 < lines.length &&
      /^\|?\s*:?-{3,}:?(?:\s*\|\s*:?-{3,}:?)+\s*\|?$/.test(lines[i + 1].trim())
    ) {
      const parseRow = (rawRow: string) =>
        rawRow
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => renderInlineMarkdown(c.trim(), store));

      const headers = parseRow(trimmed);
      i += 2;
      const bodyRows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        bodyRows.push(parseRow(lines[i].trim()));
        i += 1;
      }
      const thead = `<thead><tr>${headers
        .map(
          (h) =>
            `<th class="px-2.5 py-1.5 text-left font-semibold border border-current/15 bg-blue-500/10">${h}</th>`,
        )
        .join('')}</tr></thead>`;
      const tbody = `<tbody>${bodyRows
        .map(
          (row) =>
            `<tr>${row
              .map(
                (cell) =>
                  `<td class="px-2.5 py-1.5 border border-current/15 align-top">${cell}</td>`,
              )
              .join('')}</tr>`,
        )
        .join('')}</tbody>`;
      htmlParts.push(
        `<div class="overflow-x-auto my-2"><table class="w-full text-xs sm:text-sm border-collapse">${thead}${tbody}</table></div>`,
      );
      continue;
    }

    // Blockquote (> ...)
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      htmlParts.push(
        `<blockquote class="border-l-2 border-blue-400/70 pl-3 my-2 opacity-90">${quoteLines
          .map((q) => renderInlineMarkdown(q, store))
          .join('<br />')}</blockquote>`,
      );
      continue;
    }

    // Unordered list (- , * , • )
    if (/^(?:[-*+]|•)\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^(?:[-*+]|•)\s+/.test(lines[i].trim())) {
        const content = lines[i].trim().replace(/^(?:[-*+]|•)\s+/, '');
        items.push(`<li>${renderInlineMarkdown(content, store)}</li>`);
        i += 1;
      }
      htmlParts.push(`<ul class="list-disc pl-5 space-y-1 my-1.5">${items.join('')}</ul>`);
      continue;
    }

    // Ordered list (1. , 2. )
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        const content = lines[i].trim().replace(/^\d+\.\s+/, '');
        items.push(`<li>${renderInlineMarkdown(content, store)}</li>`);
        i += 1;
      }
      htmlParts.push(`<ol class="list-decimal pl-5 space-y-1 my-1.5">${items.join('')}</ol>`);
      continue;
    }

    // Paragraph (collect consecutive plain lines until blank or structural line)
    const paraLines: string[] = [];
    while (i < lines.length) {
      const l = lines[i];
      const t = l.trim();
      if (
        !t ||
        /^(#{1,6}\s+|[-*_]{3,}$|(?:[-*+]|•)\s+|\d+\.\s+|>\s?|\|)/.test(t)
      ) {
        break;
      }
      paraLines.push(t);
      i += 1;
    }
    if (paraLines.length > 0) {
      htmlParts.push(
        `<p class="my-1.5 leading-relaxed">${paraLines
          .map((p) => renderInlineMarkdown(p, store))
          .join('<br />')}</p>`,
      );
    }
  }

  return htmlParts.join('');
}

function renderStudentHtml(rawText: string, inline: boolean): { html: string; isBlock: boolean } {
  const sanitized = sanitizeAiStudentFormatting(rawText, {
    preserveLatexDelimiters: true,
    preserveCodeBlocks: true,
  });

  if (!sanitized) return { html: '', isBlock: false };

  const store: TokenStore = { blocks: [], inlines: [] };

  if (inline) {
    // Single-line / option / heading / flip card friendly inline mode (valid inside <button>, <p>, <span>)
    const singleLine = sanitized.replace(/\n+/g, ' ').replace(/^\s*#{1,6}\s+/, '');
    const tokenized = tokenizeInlineAndMath(singleLine, store);
    return {
      html: renderInlineMarkdown(tokenized, store),
      isBlock: false,
    };
  }

  const hasBlockSyntax =
    sanitized.includes('```') ||
    /^\s*(?:#{1,6}\s+|(?:[-*+]|•)\s+|\d+\.\s+|>\s?|\|.+\|)/m.test(sanitized) ||
    sanitized.includes('\n\n') ||
    /\$\$[\s\S]+?\$\$/.test(sanitized);

  if (!hasBlockSyntax && !sanitized.includes('\n')) {
    const tokenized = tokenizeInlineAndMath(sanitized, store);
    return {
      html: renderInlineMarkdown(tokenized, store),
      isBlock: false,
    };
  }

  // Split by fenced code blocks so code stays crisp & readable
  const fenceRegex = /```([a-zA-Z0-9_+\-#]*)\s*\n?([\s\S]*?)```/g;
  const output: string[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = fenceRegex.exec(sanitized)) !== null) {
    if (match.index > lastIndex) {
      output.push(renderBlockMarkdownSegment(sanitized.slice(lastIndex, match.index), store));
    }
    const lang = match[1]?.trim() || 'code';
    const code = match[2].replace(/\n$/, '');
    output.push(
      `<div class="my-2.5 rounded-xl overflow-hidden border border-slate-700/70 bg-slate-950 text-slate-100 select-text">` +
        `<div class="px-3 py-1 text-[11px] font-semibold uppercase tracking-wide bg-slate-900 text-slate-300 border-b border-slate-800">${escapeHtml(
          lang,
        )}</div>` +
        `<pre class="p-3 overflow-x-auto text-xs leading-relaxed font-mono"><code>${escapeHtml(
          code,
        )}</code></pre>` +
        `</div>`,
    );
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < sanitized.length) {
    output.push(renderBlockMarkdownSegment(sanitized.slice(lastIndex), store));
  }

  return {
    html: output.join(''),
    isBlock: true,
  };
}

export function MathText({
  text,
  className = '',
  inline = false,
}: {
  text: string | null | undefined;
  className?: string;
  inline?: boolean;
}) {
  const { html, isBlock } = useMemo(() => renderStudentHtml(text ?? '', inline), [text, inline]);

  if (isBlock && !inline) {
    return (
      <div
        className={`student-formatted-text ${className}`.trim()}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }

  return (
    <span
      className={className}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
