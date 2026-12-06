import {
  formatStudentPlainText,
  latexToUnicode,
  sanitizeAiStudentFormatting,
} from '@universal-ai-learning/shared';
import { Fragment } from 'react';
import { StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';

const BARE_LATEX_PATTERN =
  /\\(?:ce|pu|d?frac|t?frac|sqrt)\s*(?:\[[^\]]+\]\s*)?\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}(?:\s*\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\})?|\\(?:alpha|beta|gamma|delta|epsilon|varepsilon|zeta|eta|theta|vartheta|iota|kappa|lambda|mu|nu|xi|pi|rho|sigma|tau|upsilon|phi|varphi|chi|psi|omega|Gamma|Delta|Theta|Lambda|Sigma|Phi|Psi|Omega|times|div|cdot|pm|mp|leq|le|geq|ge|neq|ne|approx|equiv|propto|infty|partial|nabla|sum|prod|int|rightarrow|to|leftarrow|leftrightarrow|Rightarrow|implies|Leftrightarrow|iff|rightleftharpoons)\b(?:_\{?[^{}\s]+\}?|\^\{?[^{}\s]+\}?)*/g;

function cleanProseLine(line: string): string {
  let out = line.replace(BARE_LATEX_PATTERN, (expr) => latexToUnicode(expr));
  out = out.replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '$1');
  out = out.replace(/`([^`\n]+)`/g, '$1');
  return out;
}

function renderBoldSegments(line: string, keyPrefix: string) {
  const parts = line.split(/(\*\*[^*\n]+?\*\*|__[^_\n]+?__)/g);
  return parts.map((part, idx) => {
    if (
      (part.startsWith('**') && part.endsWith('**') && part.length > 4) ||
      (part.startsWith('__') && part.endsWith('__') && part.length > 4)
    ) {
      return (
        <Text key={`${keyPrefix}-b-${idx}`} style={styles.bold}>
          {part.slice(2, -2)}
        </Text>
      );
    }
    return <Fragment key={`${keyPrefix}-t-${idx}`}>{part}</Fragment>;
  });
}

export function StudentText({
  text,
  style,
  inline = false,
}: {
  text: string | null | undefined;
  style?: StyleProp<TextStyle>;
  inline?: boolean;
}) {
  if (!text) return null;

  if (inline) {
    return <Text style={style}>{formatStudentPlainText(text)}</Text>;
  }

  const sanitized = sanitizeAiStudentFormatting(text, {
    preserveLatexDelimiters: false,
    preserveCodeBlocks: true,
  });

  if (!sanitized) return null;

  const fenceRegex = /```([a-zA-Z0-9_+\-#]*)\s*\n?([\s\S]*?)```/g;
  const blocks: Array<{ kind: 'prose' | 'code'; lang?: string; content: string }> = [];
  let lastIdx = 0;
  let match: RegExpExecArray | null;

  while ((match = fenceRegex.exec(sanitized)) !== null) {
    if (match.index > lastIdx) {
      blocks.push({ kind: 'prose', content: sanitized.slice(lastIdx, match.index) });
    }
    blocks.push({
      kind: 'code',
      lang: match[1]?.trim() || 'Code',
      content: match[2].replace(/\n$/, ''),
    });
    lastIdx = match.index + match[0].length;
  }
  if (lastIdx < sanitized.length) {
    blocks.push({ kind: 'prose', content: sanitized.slice(lastIdx) });
  }

  if (blocks.length === 1 && blocks[0].kind === 'prose') {
    const rawLines = blocks[0].content.split('\n');
    if (rawLines.length === 1) {
      const cleaned = cleanProseLine(rawLines[0].replace(/^\s*#{1,6}\s+/, ''));
      return <Text style={style}>{renderBoldSegments(cleaned, 'single')}</Text>;
    }
  }

  return (
    <View style={styles.stack}>
      {blocks.map((block, bIdx) => {
        if (block.kind === 'code') {
          return (
            <View key={`code-${bIdx}`} style={styles.codeCard}>
              <Text style={styles.codeLang}>{block.lang}</Text>
              <Text style={styles.codeBody}>{block.content}</Text>
            </View>
          );
        }

        const lines = block.content
          .split('\n')
          .map((l) => l.trimEnd())
          .filter((l, idx, arr) => l.trim() !== '' || (idx > 0 && arr[idx - 1].trim() !== ''));

        return (
          <View key={`prose-${bIdx}`} style={styles.proseWrap}>
            {lines.map((rawLine, lIdx) => {
              const trimmed = rawLine.trim();
              if (!trimmed) return <View key={`sp-${lIdx}`} style={styles.spacer} />;
              if (/^[-*_]{3,}$/.test(trimmed)) return <View key={`hr-${lIdx}`} style={styles.rule} />;

              const headingMatch = /^(#{1,6})\s+(.+)$/.exec(trimmed);
              if (headingMatch) {
                const headingText = cleanProseLine(headingMatch[2]);
                return (
                  <Text key={`h-${lIdx}`} style={[style, styles.heading]}>
                    {renderBoldSegments(headingText, `h-${bIdx}-${lIdx}`)}
                  </Text>
                );
              }

              const normalizedLine = cleanProseLine(
                trimmed
                  .replace(/^[-*+]\s+/, '• ')
                  .replace(/^>\s?/, ''),
              );
              return (
                <Text key={`l-${lIdx}`} style={style}>
                  {renderBoldSegments(normalizedLine, `l-${bIdx}-${lIdx}`)}
                </Text>
              );
            })}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 6 },
  proseWrap: { gap: 4 },
  bold: { fontWeight: '700' },
  heading: { fontWeight: '800', marginTop: 4 },
  spacer: { height: 4 },
  rule: {
    height: 1,
    backgroundColor: 'rgba(197, 215, 255, 0.2)',
    marginVertical: 4,
  },
  codeCard: {
    borderRadius: 10,
    backgroundColor: '#020617',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.3)',
    padding: 10,
    marginVertical: 4,
    gap: 4,
  },
  codeLang: {
    color: '#93C5FD',
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  codeBody: {
    color: '#E2E8F0',
    fontSize: 12,
    fontFamily: 'monospace',
    lineHeight: 17,
  },
});
