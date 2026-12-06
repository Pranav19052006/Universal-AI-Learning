const HTML_ENTITY_MAP: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  times: '×',
  divide: '÷',
  plusmn: '±',
  minus: '−',
  le: '≤',
  ge: '≥',
  ne: '≠',
  asymp: '≈',
  approx: '≈',
  deg: '°',
  rarr: '→',
  larr: '←',
  harr: '↔',
  rArr: '⇒',
  hArr: '⇔',
  infin: '∞',
  hellip: '…',
  mdash: '—',
  ndash: '–',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
  middot: '·',
  bull: '•',
  alpha: 'α',
  beta: 'β',
  gamma: 'γ',
  delta: 'δ',
  epsilon: 'ε',
  theta: 'θ',
  lambda: 'λ',
  mu: 'μ',
  pi: 'π',
  rho: 'ρ',
  sigma: 'σ',
  tau: 'τ',
  phi: 'φ',
  omega: 'ω',
  Delta: 'Δ',
  Sigma: 'Σ',
  Omega: 'Ω',
};

const LATEX_SYMBOL_MAP: Record<string, string> = {
  alpha: 'α',
  beta: 'β',
  gamma: 'γ',
  delta: 'δ',
  epsilon: 'ε',
  varepsilon: 'ε',
  zeta: 'ζ',
  eta: 'η',
  theta: 'θ',
  vartheta: 'θ',
  iota: 'ι',
  kappa: 'κ',
  lambda: 'λ',
  mu: 'μ',
  nu: 'ν',
  xi: 'ξ',
  pi: 'π',
  varpi: 'π',
  rho: 'ρ',
  varrho: 'ρ',
  sigma: 'σ',
  varsigma: 'ς',
  tau: 'τ',
  upsilon: 'υ',
  phi: 'φ',
  varphi: 'φ',
  chi: 'χ',
  psi: 'ψ',
  omega: 'ω',
  Gamma: 'Γ',
  Delta: 'Δ',
  Theta: 'Θ',
  Lambda: 'Λ',
  Xi: 'Ξ',
  Pi: 'Π',
  Sigma: 'Σ',
  Upsilon: 'Υ',
  Phi: 'Φ',
  Psi: 'Ψ',
  Omega: 'Ω',
  times: '×',
  div: '÷',
  cdot: '·',
  ast: '∗',
  star: '⋆',
  pm: '±',
  mp: '∓',
  leq: '≤',
  le: '≤',
  geq: '≥',
  ge: '≥',
  neq: '≠',
  ne: '≠',
  approx: '≈',
  simeq: '≃',
  cong: '≅',
  equiv: '≡',
  propto: '∝',
  sim: '~',
  infty: '∞',
  partial: '∂',
  nabla: '∇',
  sum: '∑',
  prod: '∏',
  int: '∫',
  iint: '∬',
  oint: '∮',
  rightarrow: '→',
  to: '→',
  leftarrow: '←',
  leftrightarrow: '↔',
  Rightarrow: '⇒',
  implies: '⇒',
  Leftarrow: '⇐',
  Leftrightarrow: '⇔',
  iff: '⇔',
  rightleftharpoons: '⇌',
  uparrow: '↑',
  downarrow: '↓',
  mapsto: '↦',
  in: '∈',
  notin: '∉',
  ni: '∋',
  subset: '⊂',
  subseteq: '⊆',
  supset: '⊃',
  supseteq: '⊇',
  cup: '∪',
  cap: '∩',
  setminus: '∖',
  emptyset: '∅',
  varnothing: '∅',
  forall: '∀',
  exists: '∃',
  nexists: '∄',
  neg: '¬',
  land: '∧',
  lor: '∨',
  therefore: '∴',
  because: '∵',
  angle: '∠',
  perp: '⊥',
  parallel: '∥',
  triangle: '△',
  degree: '°',
  circ: '°',
  prime: '′',
  dots: '…',
  ldots: '…',
  cdots: '⋯',
  vdots: '⋮',
  hbar: 'ℏ',
  ell: 'ℓ',
  Re: 'Re',
  Im: 'Im',
  aleph: 'ℵ',
  sin: 'sin',
  cos: 'cos',
  tan: 'tan',
  cot: 'cot',
  sec: 'sec',
  csc: 'csc',
  arcsin: 'arcsin',
  arccos: 'arccos',
  arctan: 'arctan',
  sinh: 'sinh',
  cosh: 'cosh',
  tanh: 'tanh',
  log: 'log',
  ln: 'ln',
  lg: 'lg',
  exp: 'exp',
  lim: 'lim',
  max: 'max',
  min: 'min',
  sup: 'sup',
  inf: 'inf',
  det: 'det',
  dim: 'dim',
  gcd: 'gcd',
  Pr: 'Pr',
};

const SUPERSCRIPT_MAP: Record<string, string> = {
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
  '+': '⁺',
  '-': '⁻',
  '=': '⁼',
  '(': '⁽',
  ')': '⁾',
  a: 'ᵃ',
  b: 'ᵇ',
  c: 'ᶜ',
  d: 'ᵈ',
  e: 'ᵉ',
  f: 'ᶠ',
  g: 'ᵍ',
  h: 'ʰ',
  i: 'ⁱ',
  j: 'ʲ',
  k: 'ᵏ',
  l: 'ˡ',
  m: 'ᵐ',
  n: 'ⁿ',
  o: 'ᵒ',
  p: 'ᵖ',
  r: 'ʳ',
  s: 'ˢ',
  t: 'ᵗ',
  u: 'ᵘ',
  v: 'ᵛ',
  w: 'ʷ',
  x: 'ˣ',
  y: 'ʸ',
  z: 'ᶻ',
};

const SUBSCRIPT_MAP: Record<string, string> = {
  '0': '₀',
  '1': '₁',
  '2': '₂',
  '3': '₃',
  '4': '₄',
  '5': '₅',
  '6': '₆',
  '7': '₇',
  '8': '₈',
  '9': '₉',
  '+': '₊',
  '-': '₋',
  '=': '₌',
  '(': '₍',
  ')': '₎',
  a: 'ₐ',
  e: 'ₑ',
  h: 'ₕ',
  i: 'ᵢ',
  j: 'ⱼ',
  k: 'ₖ',
  l: 'ₗ',
  m: 'ₘ',
  n: 'ₙ',
  o: 'ₒ',
  p: 'ₚ',
  r: 'ᵣ',
  s: 'ₛ',
  t: 'ₜ',
  u: 'ᵤ',
  v: 'ᵥ',
  x: 'ₓ',
};

const DOUBLE_ESCAPED_LATEX_CMDS =
  'frac|dfrac|tfrac|sqrt|ce|pu|times|div|cdot|pm|mp|alpha|beta|gamma|delta|epsilon|varepsilon|zeta|eta|theta|vartheta|iota|kappa|lambda|mu|nu|xi|pi|rho|sigma|tau|upsilon|phi|varphi|chi|psi|omega|Gamma|Delta|Theta|Lambda|Sigma|Phi|Psi|Omega|rightarrow|to|leftarrow|leftrightarrow|Rightarrow|implies|Leftrightarrow|iff|rightleftharpoons|vec|hat|bar|overline|underline|text|mathrm|mathbf|mathit|mathbb|mathcal|operatorname|left|right|sum|prod|int|lim|sin|cos|tan|log|ln|exp|leq|le|geq|ge|neq|ne|approx|equiv|propto|infty|partial|nabla|circ|degree|dots|ldots|cdots';

export interface SanitizeStudentTextOptions {
  preserveLatexDelimiters?: boolean;
  preserveCodeBlocks?: boolean;
}

function toSuperscript(raw: string): string {
  const cleaned = raw.trim();
  if (!cleaned) return '';
  if (cleaned === '\\circ' || cleaned === '°') return '°';
  if (cleaned === '\\prime' || cleaned === "'") return '′';
  let mapped = '';
  for (const ch of cleaned) {
    const sub = SUPERSCRIPT_MAP[ch];
    if (!sub) {
      return cleaned.length === 1 ? `^${cleaned}` : `^(${cleaned})`;
    }
    mapped += sub;
  }
  return mapped;
}

function toSubscript(raw: string): string {
  const cleaned = raw.trim();
  if (!cleaned) return '';
  let mapped = '';
  for (const ch of cleaned) {
    const sub = SUBSCRIPT_MAP[ch];
    if (!sub) {
      return cleaned.length === 1 ? `_${cleaned}` : `_(${cleaned})`;
    }
    mapped += sub;
  }
  return mapped;
}

export function decodeHtmlEntities(input: string): string {
  if (!input || !input.includes('&')) return input || '';
  return input.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (full, entity: string) => {
    if (entity.startsWith('#x') || entity.startsWith('#X')) {
      const code = Number.parseInt(entity.slice(2), 16);
      if (Number.isFinite(code) && code >= 32 && code <= 0x10ffff) {
        try {
          return String.fromCodePoint(code);
        } catch {
          return full;
        }
      }
      return full;
    }
    if (entity.startsWith('#')) {
      const code = Number.parseInt(entity.slice(1), 10);
      if (Number.isFinite(code) && code >= 32 && code <= 0x10ffff) {
        try {
          return String.fromCodePoint(code);
        } catch {
          return full;
        }
      }
      return full;
    }
    return HTML_ENTITY_MAP[entity] ?? full;
  });
}

function consumeBraced(str: string, openIndex: number): { content: string; endIndex: number } | null {
  if (str[openIndex] !== '{') return null;
  let depth = 0;
  for (let i = openIndex; i < str.length; i += 1) {
    const ch = str[i];
    if (ch === '\\') {
      i += 1;
      continue;
    }
    if (ch === '{') depth += 1;
    else if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        return {
          content: str.slice(openIndex + 1, i),
          endIndex: i,
        };
      }
    }
  }
  return null;
}

function replaceLatexCommandWithOneArg(
  input: string,
  commands: string[],
  transform: (arg: string, cmd: string) => string
): string {
  let current = input;
  const cmdPattern = new RegExp(`\\\\(${commands.join('|')})\\s*\\{`);
  for (let guard = 0; guard < 40; guard += 1) {
    const match = cmdPattern.exec(current);
    if (!match || match.index === undefined) break;
    const cmd = match[1];
    const openBraceIndex = match.index + match[0].length - 1;
    const parsed = consumeBraced(current, openBraceIndex);
    if (!parsed) break;
    const replacement = transform(parsed.content, cmd);
    current =
      current.slice(0, match.index) + replacement + current.slice(parsed.endIndex + 1);
  }
  return current;
}

function replaceLatexFractions(input: string): string {
  let current = input;
  const fracPattern = /\\(?:d|t|c)?frac\s*\{/;
  for (let guard = 0; guard < 40; guard += 1) {
    const match = fracPattern.exec(current);
    if (!match || match.index === undefined) break;
    const numOpen = match.index + match[0].length - 1;
    const numParsed = consumeBraced(current, numOpen);
    if (!numParsed) break;
    let cursor = numParsed.endIndex + 1;
    while (cursor < current.length && /\s/.test(current[cursor])) cursor += 1;
    if (current[cursor] !== '{') break;
    const denParsed = consumeBraced(current, cursor);
    if (!denParsed) break;
    const num = latexToUnicode(numParsed.content).trim();
    const den = latexToUnicode(denParsed.content).trim();
    const needsParensNum = /[+\-=,\s]/.test(num) && !(num.startsWith('(') && num.endsWith(')'));
    const needsParensDen = /[+\-=,\s*/]/.test(den) && !(den.startsWith('(') && den.endsWith(')'));
    const formattedNum = needsParensNum ? `(${num})` : num;
    const formattedDen = needsParensDen ? `(${den})` : den;
    current =
      current.slice(0, match.index) +
      `${formattedNum}/${formattedDen}` +
      current.slice(denParsed.endIndex + 1);
  }
  return current;
}

function replaceLatexSqrt(input: string): string {
  let current = input;
  const sqrtPattern = /\\sqrt(?:\[([^\]]+)\])?\s*\{/;
  for (let guard = 0; guard < 30; guard += 1) {
    const match = sqrtPattern.exec(current);
    if (!match || match.index === undefined) break;
    const rootOrder = match[1];
    const openBrace = match.index + match[0].length - 1;
    const parsed = consumeBraced(current, openBrace);
    if (!parsed) break;
    const inner = latexToUnicode(parsed.content).trim();
    const prefix = rootOrder ? `${toSuperscript(rootOrder)}√` : '√';
    const formatted =
      inner.length <= 2 && !/[+\-*/\s]/.test(inner) ? `${prefix}${inner}` : `${prefix}(${inner})`;
    current = current.slice(0, match.index) + formatted + current.slice(parsed.endIndex + 1);
  }
  return current;
}

function formatChemicalExpression(expr: string): string {
  let out = expr.trim();
  // Clean inner LaTeX formatting inside \ce{...}
  out = out.replace(/\\text\s*\{([^}]*)\}/g, '$1');
  out = out.replace(/\s*<=>\s*|\\rightleftharpoons/g, ' ⇌ ');
  out = out.replace(/\s*<->\s*/g, ' ↔ ');
  out = out.replace(/\s*->\s*/g, ' → ');
  out = out.replace(/\s*<-\s*/g, ' ← ');
  // Charges like ^{2+}, ^2+, ^+, ^-, ^{2-}
  out = out.replace(/\^\{([^}]+)\}/g, (_m, c: string) => toSuperscript(c));
  out = out.replace(/\^(\d*[+\-]|[+\-]|\d+)/g, (_m, c: string) => toSuperscript(c));
  // Explicit subscripts _{...}
  out = out.replace(/_\{([^}]+)\}/g, (_m, s: string) => toSubscript(s));
  out = out.replace(/_([A-Za-z0-9]+)/g, (_m, s: string) => toSubscript(s));
  // Implicit stoichiometry vs molecular formula subscripts: H2O -> H₂O, 2H2O -> 2H₂O
  out = out.replace(/([A-Za-z\)])(\d+)/g, (_m, prefix: string, digits: string) => {
    return prefix + toSubscript(digits);
  });
  out = out.replace(/\s{2,}/g, ' ').trim();
  return out;
}

export function latexToUnicode(input: string): string {
  if (!input) return '';
  let text = input.trim();

  // Strip enclosing math delimiters if present
  if (
    (text.startsWith('$$') && text.endsWith('$$')) ||
    (text.startsWith('\\[') && text.endsWith('\\]')) ||
    (text.startsWith('\\(') && text.endsWith('\\)'))
  ) {
    text = text.slice(2, -2).trim();
  } else if (text.startsWith('$') && text.endsWith('$') && text.length >= 2) {
    text = text.slice(1, -1).trim();
  }

  // Unescape literal escaped braces temporarily with sentinels
  text = text.replace(/\\\{/g, '__LBRACE__').replace(/\\\}/g, '__RBRACE__');
  text = text.replace(/\\\$/g, '$');

  // Chemistry \ce{...} and physical units \pu{...}
  text = replaceLatexCommandWithOneArg(text, ['ce'], (arg) => formatChemicalExpression(arg));
  text = replaceLatexCommandWithOneArg(text, ['pu'], (arg) => latexToUnicode(arg));

  // Unwrap text/font commands
  text = replaceLatexCommandWithOneArg(
    text,
    [
      'text',
      'textrm',
      'textsf',
      'textbf',
      'textit',
      'mathrm',
      'mathbf',
      'mathit',
      'mathsf',
      'mathbb',
      'mathcal',
      'mathfrak',
      'operatorname',
      'mbox',
      'boxed',
      'overline',
      'underline',
    ],
    (arg) => latexToUnicode(arg)
  );

  // Vector / hat / bar decorations
  text = replaceLatexCommandWithOneArg(text, ['vec', 'overrightarrow'], (arg) => {
    const clean = latexToUnicode(arg).trim();
    return clean;
  });
  text = replaceLatexCommandWithOneArg(text, ['hat'], (arg) => `${latexToUnicode(arg).trim()}̂`);
  text = replaceLatexCommandWithOneArg(text, ['bar'], (arg) => `${latexToUnicode(arg).trim()}̄`);

  // Fractions and roots
  text = replaceLatexFractions(text);
  text = replaceLatexSqrt(text);

  // Clean begin/end environments
  text = text.replace(/\\begin\{[^}]+\}/g, '').replace(/\\end\{[^}]+\}/g, '');
  text = text.replace(/\\\\/g, ', ').replace(/&/g, ' ');

  // Remove sizing/spacing macros
  text = text.replace(/\\(?:left|right|bigl|bigr|Bigl|Bigr|biggl|biggr|big|Big|bigg|Bigg)\b/g, '');
  text = text.replace(/\\(?:quad\b|qquad\b|,|;|!|:)/g, ' ');
  text = text.replace(/\\\|/g, '‖');

  // Replace standard LaTeX symbol & function names
  text = text.replace(/\\([a-zA-Z]+)/g, (full, cmd: string) => {
    if (cmd in LATEX_SYMBOL_MAP) return LATEX_SYMBOL_MAP[cmd];
    return cmd;
  });

  // Handle superscripts and subscripts
  for (let guard = 0; guard < 15; guard += 1) {
    const prev = text;
    text = text.replace(/\^\{([^{}]+)\}/g, (_m, exp: string) => toSuperscript(exp));
    text = text.replace(/_\{([^{}]+)\}/g, (_m, sub: string) => toSubscript(sub));
    text = text.replace(/\^([A-Za-z0-9+\-°′])/g, (_m, ch: string) => toSuperscript(ch));
    text = text.replace(/_([A-Za-z0-9+\-])/g, (_m, ch: string) => toSubscript(ch));
    if (text === prev) break;
  }

  // Remove remaining grouping braces
  text = text.replace(/[{}]/g, '');
  text = text.replace(/__LBRACE__/g, '{').replace(/__RBRACE__/g, '}');
  text = text.replace(/\\([%&#_])/g, '$1');
  text = text.replace(/\s{2,}/g, ' ').trim();
  return text;
}

function splitPreservingFencedCode(
  input: string,
  transformProse: (chunk: string) => string
): string {
  const fenceRegex = /(```[\s\S]*?```)/g;
  let lastIndex = 0;
  let out = '';
  let match: RegExpExecArray | null;
  while ((match = fenceRegex.exec(input)) !== null) {
    if (match.index > lastIndex) {
      out += transformProse(input.slice(lastIndex, match.index));
    }
    out += match[1];
    lastIndex = match.index + match[1].length;
  }
  if (lastIndex < input.length) {
    out += transformProse(input.slice(lastIndex));
  }
  return out;
}

function looksLikeMathSegment(inner: string): boolean {
  const trimmed = inner.trim();
  if (!trimmed) return false;
  // Reject currency ranges or prose wrapped between two prices like $100 and $200
  if (/^\d+(?:,\d{3})*(?:\.\d+)?\s+[a-zA-Z]/.test(trimmed)) {
    const hasMathOperator = /[=+\-*/^_\\<>(){}\[\]|±×÷≈≠≤≥∞∑∫√]|\\/.test(trimmed);
    if (!hasMathOperator) return false;
  }
  // Reject long plain-English sentence accidentally between two $ signs
  const words = trimmed.split(/\s+/);
  if (words.length > 5 && !/[=+\-*/^_\\<>(){}\[\]|±×÷≈≠≤≥∞∑∫√]/.test(trimmed)) {
    return false;
  }
  return true;
}

function sanitizeProseChunk(
  chunk: string,
  options: Required<SanitizeStudentTextOptions>
): string {
  let text = chunk;

  // Strip leaked internal model control / thinking tags
  text = text.replace(/<think>[\s\S]*?<\/think>/gi, '');
  text = text.replace(/<\/?think>/gi, '');
  text = text.replace(/<\|[a-zA-Z0-9_\-]+\|>/g, '');

  // Decode HTML entities cleanly
  text = decodeHtmlEntities(text);

  // Convert common accidental HTML tags from AI into Markdown/plain equivalents
  text = text.replace(/<br\s*\/?>/gi, '\n');
  text = text.replace(/<\/p>\s*<p[^>]*>/gi, '\n\n');
  text = text.replace(/<\/?(?:p|div|span|ul|ol|tbody|thead|table|tr)[^>]*>/gi, '\n');
  text = text.replace(/<li[^>]*>/gi, '\n- ');
  text = text.replace(/<\/li>/gi, '');
  text = text.replace(/<(?:strong|b)[^>]*>([\s\S]*?)<\/(?:strong|b)>/gi, '**$1**');
  text = text.replace(/<(?:em|i)[^>]*>([\s\S]*?)<\/(?:em|i)>/gi, '*$1*');
  text = text.replace(/<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/gi, '\n### $1\n');
  text = text.replace(/<sup[^>]*>([\s\S]*?)<\/sup>/gi, (_m, s: string) => toSuperscript(s));
  text = text.replace(/<sub[^>]*>([\s\S]*?)<\/sub>/gi, (_m, s: string) => toSubscript(s));

  // Unescape double-escaped newlines in serialized prose without touching LaTeX commands like \neq, \nu, \nabla
  text = text.replace(/(^|[^\\])\\n(?![a-z])/g, '$1\n');
  text = text.replace(/\\"/g, '"');

  // Fix double-escaped common LaTeX commands inside prose/math (e.g. \\frac -> \frac)
  text = text.replace(
    new RegExp(`\\\\\\\\(${DOUBLE_ESCAPED_LATEX_CMDS})\\b`, 'g'),
    '\\$1'
  );

  // Normalize \( ... \) and \[ ... \] to $ ... $ and $$ ... $$
  text = text.replace(/\\\[([\s\S]+?)\\\]/g, (_m, inner: string) => `\n$$\n${inner.trim()}\n$$\n`);
  text = text.replace(/\\\(([\s\S]+?)\\\)/g, (_m, inner: string) => `$${inner.trim()}$`);

  if (!options.preserveLatexDelimiters) {
    text = text.replace(/\$\$([\s\S]+?)\$\$/g, (_m, inner: string) => latexToUnicode(inner));
    text = text.replace(/\$([^$\n]+?)\$/g, (full, inner: string) => {
      if (!looksLikeMathSegment(inner)) return full;
      return latexToUnicode(inner);
    });
  }

  // Clean duplicate punctuation (preserve ellipsis ...)
  text = text.replace(/([^.])\.\.(?!\.)(?=\s|$)/g, '$1.');
  text = text.replace(/,,+/g, ',');
  text = text.replace(/;;+/g, ';');
  text = text.replace(/!!+/g, '!');
  text = text.replace(/\?\?+/g, '?');
  text = text.replace(/\n{3,}/g, '\n\n');

  return text;
}

export function sanitizeAiStudentFormatting(
  input: string | null | undefined,
  options?: SanitizeStudentTextOptions
): string {
  if (!input) return '';
  const opts: Required<SanitizeStudentTextOptions> = {
    preserveLatexDelimiters: options?.preserveLatexDelimiters ?? true,
    preserveCodeBlocks: options?.preserveCodeBlocks ?? true,
  };

  let text = String(input)
    .replace(/\r\n/g, '\n')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/<\/?think>/gi, '')
    .replace(/<\|[a-zA-Z0-9_\-]+\|>/g, '')
    .trim();

  // Unwrap accidental whole-response ```markdown ... ``` wrapper (even when inner code blocks exist)
  const lines = text.split('\n');
  if (
    lines.length >= 2 &&
    /^```(?:markdown|md|text)\s*$/i.test(lines[0].trim()) &&
    /^```\s*$/.test(lines[lines.length - 1].trim())
  ) {
    const innerLines = lines.slice(1, -1);
    const innerFenceCount = innerLines.filter((l) => /^```/.test(l.trim())).length;
    if (innerFenceCount % 2 === 0) {
      text = innerLines.join('\n').trim();
    }
  }

  if (!opts.preserveCodeBlocks) {
    return sanitizeProseChunk(text, opts).trim();
  }

  return splitPreservingFencedCode(text, (chunk) => sanitizeProseChunk(chunk, opts)).trim();
}

const BARE_LATEX_INLINE_PATTERN =
  /\\(?:ce|pu|d?frac|sqrt)\s*(?:\[[^\]]+\]\s*)?\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}(?:\s*\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\})?|\\(?:alpha|beta|gamma|delta|epsilon|varepsilon|zeta|eta|theta|vartheta|lambda|mu|nu|pi|rho|sigma|tau|phi|varphi|omega|Delta|Sigma|Omega|times|div|cdot|pm|mp|leq|le|geq|ge|neq|ne|approx|equiv|propto|infty|partial|nabla|sum|prod|int|rightarrow|to|leftarrow|leftrightarrow|Rightarrow|implies|Leftrightarrow|iff|rightleftharpoons|degree|circ|dots|ldots|cdots)\b/g;

function stripMarkdownChunkForPlainText(chunk: string): string {
  let out = chunk;

  // Convert bare LaTeX fragments not wrapped in $...$
  out = out.replace(BARE_LATEX_INLINE_PATTERN, (expr) => latexToUnicode(expr));

  // Unwrap markdown links [Label](url) -> Label
  out = out.replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '$1');

  // Remove ATX headings (#, ##, ###, ####) cleanly
  out = out.replace(/^\s{0,3}#{1,6}\s+(.+)$/gm, '$1');

  // Convert horizontal rules to blank lines
  out = out.replace(/^\s*[-*_]{3,}\s*$/gm, '');

  // Convert bullet list markers (- , * ) cleanly to bullet character
  out = out.replace(/^(\s*)[-*+]\s+/gm, '$1• ');

  // Convert blockquotes (> ) cleanly
  out = out.replace(/^\s*>\s?/gm, '');

  // Strip bold & italic markers carefully without damaging H_2O or multiplication a * b
  out = out.replace(/\*\*([^*\n]+?)\*\*/g, '$1');
  out = out.replace(/__([^_\n]+?)__/g, '$1');
  out = out.replace(/(^|[\s(>])\*([^*\s][^*\n]*?[^*\s]|[^*\s])\*(?=$|[\s.,;:!?)]|<)/gm, '$1$2');
  out = out.replace(/(^|[\s(>])_([^_\s][^_\n]*?[^_\s]|[^_\s])_(?=$|[\s.,;:!?)]|<)/gm, '$1$2');

  // Strip inline backticks around non-code student terms/formulas
  out = out.replace(/`([^`\n]+)`/g, '$1');

  // Convert simple markdown table divider rows and pipes into clean readable columns
  out = out.replace(/^\|?\s*:?-{3,}:?(?:\s*\|\s*:?-{3,}:?)+\s*\|?$/gm, '');
  out = out.replace(/^\|\s*(.+?)\s*\|$/gm, (_m, row: string) =>
    row
      .split(/\s*\|\s*/)
      .map((cell) => cell.trim())
      .join('  •  ')
  );

  out = out.replace(/[ \t]+\n/g, '\n');
  out = out.replace(/\n{3,}/g, '\n\n');
  return out.trim();
}

export function formatStudentPlainText(input: string | null | undefined): string {
  if (!input) return '';
  const sanitized = sanitizeAiStudentFormatting(input, {
    preserveLatexDelimiters: false,
    preserveCodeBlocks: true,
  });

  // Keep fenced code blocks readable without ``` noise unless clearly code
  return splitPreservingFencedCode(sanitized, (chunk) => stripMarkdownChunkForPlainText(chunk))
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function containsRawTechnicalSyntax(input: string | null | undefined): boolean {
  if (!input) return false;
  let hasIssue = false;
  splitPreservingFencedCode(input, (chunk) => {
    if (
      /\\(?:frac|dfrac|tfrac|ce|pu|sqrt|vec|hat|bar|alpha|beta|gamma|delta|epsilon|theta|lambda|mu|pi|sigma|omega|Delta|Sigma|Omega|rightarrow|leftrightarrow|rightleftharpoons|times|div|cdot|pm|leq|geq|neq|approx)\b/.test(
        chunk
      ) ||
      /\\\[|\\\]|\\\(|\\\)/.test(chunk) ||
      /\$\$[\s\S]+?\$\$/.test(chunk) ||
      /^\s{0,3}#{1,6}\s+/m.test(chunk) ||
      /\*\*[^*\n]+\*\*/.test(chunk) ||
      /&(?:amp|lt|gt|quot|nbsp|times|divide|rarr);/.test(chunk) ||
      /<\|[a-zA-Z0-9_\-]+\|>|<\/?think>/i.test(chunk)
    ) {
      hasIssue = true;
    }
    return chunk;
  });
  return hasIssue;
}

export function sanitizeUserFacingMessage(
  message: string | null | undefined,
  fallback = 'Something went wrong. Please try again in a moment.'
): string {
  if (!message) return fallback;
  let clean = decodeHtmlEntities(String(message)).trim();
  if (!clean) return fallback;

  // Strip stack traces or technical prefixes
  clean = clean.replace(/\s+at\s+[^\n]+(?:\n|$)[\s\S]*/g, '').trim();
  clean = clean.replace(/^(?:Error|TypeError|SyntaxError|ZodError|PrismaClient\w*):\s*/i, '').trim();

  // Map common technical/infrastructure phrases to calm student-friendly messages
  if (/ECONNREFUSED|ENOTFOUND|ETIMEDOUT|network error|failed to fetch|socket hang up/i.test(clean)) {
    return 'Unable to connect right now. Please check your internet connection or try again in a moment.';
  }
  if (/ER_|SQLSTATE|mysql|sequelize|prisma|duplicate entry|foreign key constraint|syntax error at or near/i.test(clean)) {
    return fallback;
  }
  if (/429|rate limit|too many requests|quota exceeded|resource_exhausted/i.test(clean)) {
    return 'The AI study assistant is busy right now. Please wait a moment and try again.';
  }
  if (/401|403|invalid api key|unauthorized|jwt malformed|token expired/i.test(clean) && !/please sign in|log in/i.test(clean)) {
    return 'Your session or service access needs attention. Please sign in again or check settings.';
  }
  if (/^\s*[\[{][\s\S]*[\]}]\s*$/.test(clean)) {
    return fallback;
  }

  clean = formatStudentPlainText(clean);
  if (!clean) return fallback;
  return clean;
}
