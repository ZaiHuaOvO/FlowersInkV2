import type {
  BookShowcaseData,
  GameShowcaseData,
  PreparedWorkMarkdown,
  ScreenShowcaseData,
  WorkBlockEntry,
  WorkShowcaseData,
} from './work.model';

let slotSequence = 0;

type WorkFenceKind = 'book' | 'work' | 'game';

interface OpeningFence {
  char: '`' | '~';
  length: number;
  indent: number;
  block: WorkFenceKind | null;
}

interface FenceState {
  char: '`' | '~';
  length: number;
  indent: number;
  block: WorkFenceKind | null;
  blockLines: string[];
}

interface ParseResult {
  data: WorkShowcaseData | null;
  error: string | null;
  warnings: string[];
}

interface ParsedFields {
  values: Record<string, string>;
  problems: string[];
  warnings: string[];
}

const ALLOWED_KEYS: Record<WorkFenceKind, ReadonlySet<string>> = {
  book: new Set([
    'cover',
    'title',
    'author',
    'originaltitle',
    'translator',
    'publisher',
    'year',
  ]),
  work: new Set([
    'type',
    'poster',
    'title',
    'originaltitle',
    'year',
    'director',
    'studio',
    'region',
  ]),
  game: new Set([
    'cover',
    'title',
    'platform',
    'originaltitle',
    'developer',
    'publisher',
    'year',
    'genre',
  ]),
};

/**
 * 把 Markdown 中以 ```fi-book / ```fi-work / ```fi-game 围栏写成的作品块
 * 提取出来，原位替换成只有 class 的占位 div，由 WorkBlockMounter 挂载真实组件。
 *
 * 普通代码块里出现的同名围栏示例不会误判；未闭合或内容非法的作品块
 * 原位渲染成错误提示，不影响整篇文章继续显示。
 */
export function prepareWorkMarkdown(source: string): PreparedWorkMarkdown {
  if (typeof source !== 'string' || !source) {
    return { markdown: source ?? '', entries: [] };
  }

  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const output: string[] = [];
  const entries: WorkBlockEntry[] = [];
  let fence: FenceState | null = null;

  const pushSlot = (
    kind: WorkFenceKind,
    content: string,
    forcedError?: string,
  ): void => {
    const slotClass = nextSlotClass();
    const parsed: ParseResult = forcedError
      ? { data: null, error: forcedError, warnings: [] }
      : parseWorkBlock(kind, content);
    entries.push({
      slotClass,
      data: parsed.data,
      error: parsed.error,
      warnings: parsed.warnings,
    });
    output.push('', `<div class="${slotClass} fi-work-slot"></div>`, '');
  };

  for (const line of lines) {
    if (fence) {
      if (isClosingFence(line, fence)) {
        if (fence.block) {
          pushSlot(fence.block, fence.blockLines.join('\n'));
        } else {
          output.push(line);
        }
        fence = null;
        continue;
      }

      if (fence.block) {
        fence.blockLines.push(stripIndent(line, fence.indent));
      } else {
        output.push(line);
      }
      continue;
    }

    const opening = matchOpeningFence(line);
    if (!opening) {
      output.push(line);
      continue;
    }

    if (!opening.block) {
      output.push(line);
    }
    fence = {
      char: opening.char,
      length: opening.length,
      indent: opening.indent,
      block: opening.block,
      blockLines: [],
    };
  }

  if (fence?.block) {
    pushSlot(
      fence.block,
      fence.blockLines.join('\n'),
      '作品块没有正确闭合，请补上结束的围栏标记。',
    );
  }

  if (entries.length === 0) {
    return { markdown: source, entries: [] };
  }

  return { markdown: output.join('\n'), entries };
}

function nextSlotClass(): string {
  slotSequence += 1;
  const random = Math.random().toString(36).slice(2, 7);
  return `fi-work-slot--${slotSequence.toString(36)}${random}`;
}

function resolveFenceKind(info: string): WorkFenceKind | null {
  switch (info.trim().toLowerCase()) {
    case 'fi-book':
      return 'book';
    case 'fi-work':
      return 'work';
    case 'fi-game':
      return 'game';
    default:
      return null;
  }
}

function matchOpeningFence(line: string): OpeningFence | null {
  const match = /^( {0,3})(`{3,}|~{3,})(.*)$/.exec(line);
  if (!match) {
    return null;
  }
  const char = match[2][0] as '`' | '~';
  const info = match[3];
  // 反引号围栏的 info string 里不能再出现反引号
  if (char === '`' && info.includes('`')) {
    return null;
  }
  return {
    char,
    length: match[2].length,
    indent: match[1].length,
    block: resolveFenceKind(info),
  };
}

function isClosingFence(line: string, fence: FenceState): boolean {
  const match = /^ {0,3}(`{3,}|~{3,})[ \t]*$/.exec(line);
  return (
    !!match &&
    match[1][0] === fence.char &&
    match[1].length >= fence.length
  );
}

function stripIndent(line: string, indent: number): string {
  let index = 0;
  while (index < indent && line[index] === ' ') {
    index += 1;
  }
  return line.slice(index);
}

function parseKeyValues(
  kind: WorkFenceKind,
  raw: string,
  label: string,
): ParsedFields {
  const values: Record<string, string> = {};
  const problems: string[] = [];
  const warnings: string[] = [];
  const rawLines = raw.replace(/\r\n?/g, '\n').split('\n');

  rawLines.forEach((line, index) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      return;
    }

    const lineNo = index + 1;
    const colon = trimmed.indexOf(':');
    const rawKey = colon > 0 ? trimmed.slice(0, colon).trim() : '';
    if (colon <= 0 || !rawKey) {
      problems.push(
        `${label} 块第 ${lineNo} 行不是「字段名: 值」格式：${trimmed}`,
      );
      return;
    }

    const value = trimmed.slice(colon + 1).trim();
    const key = rawKey.toLowerCase();
    if (!ALLOWED_KEYS[kind].has(key)) {
      warnings.push(`${label} 块第 ${lineNo} 行未知字段 ${rawKey}，已忽略。`);
      return;
    }
    if (key in values) {
      warnings.push(
        `${label} 块第 ${lineNo} 行字段 ${rawKey} 重复填写，将采用最后一次的值。`,
      );
    }
    values[key] = value;
  });

  return { values, problems, warnings };
}

function parseWorkBlock(kind: WorkFenceKind, raw: string): ParseResult {
  const label = `fi-${kind}`;

  if (!raw.trim()) {
    return {
      data: null,
      error: `${label} 作品块里没有内容，需要按「字段名: 值」逐行填写。`,
      warnings: [],
    };
  }

  const { values, problems, warnings } = parseKeyValues(kind, raw, label);
  const read = (key: string): string => values[key] ?? '';
  const optional = (key: string): string | undefined => {
    const value = read(key);
    return value ? value : undefined;
  };

  if (kind === 'book') {
    return buildBook(read, optional, problems, warnings);
  }
  if (kind === 'work') {
    return buildScreen(read, optional, problems, warnings);
  }
  return buildGame(read, optional, problems, warnings);
}

function buildBook(
  read: (key: string) => string,
  optional: (key: string) => string | undefined,
  problems: string[],
  warnings: string[],
): ParseResult {
  const title = read('title');
  const cover = read('cover');
  const author = read('author');

  if (!title) {
    problems.push('缺少必填字段 title（书名）。');
  }
  if (!author) {
    problems.push('缺少必填字段 author（作者）。');
  }
  if (!cover) {
    problems.push('缺少必填字段 cover（封面地址）。');
  } else if (!isSafeMediaUrl(cover)) {
    problems.push('cover 不是有效的图片地址（仅支持 http/https 或站内相对路径）。');
  }

  if (problems.length > 0) {
    return { data: null, error: problems.join(' '), warnings };
  }

  const data: BookShowcaseData = { kind: 'book', title, cover, author };
  const originalTitle = optional('originaltitle');
  const translator = optional('translator');
  const publisher = optional('publisher');
  const year = optional('year');
  if (originalTitle) data.originalTitle = originalTitle;
  if (translator) data.translator = translator;
  if (publisher) data.publisher = publisher;
  if (year) data.year = year;
  return { data, error: null, warnings };
}

function buildScreen(
  read: (key: string) => string,
  optional: (key: string) => string | undefined,
  problems: string[],
  warnings: string[],
): ParseResult {
  const rawType = read('type').toLowerCase();
  const title = read('title');
  const poster = read('poster');

  let screenType: 'movie' | 'anime' | null = null;
  if (!rawType) {
    problems.push('缺少必填字段 type（movie 或 anime）。');
  } else if (rawType === 'movie' || rawType === 'anime') {
    screenType = rawType;
  } else {
    problems.push('type 只支持 movie 或 anime。');
  }
  if (!title) {
    problems.push('缺少必填字段 title（作品名称）。');
  }
  if (!poster) {
    problems.push('缺少必填字段 poster（海报地址）。');
  } else if (!isSafeMediaUrl(poster)) {
    problems.push('poster 不是有效的图片地址（仅支持 http/https 或站内相对路径）。');
  }

  if (problems.length > 0 || !screenType) {
    return { data: null, error: problems.join(' '), warnings };
  }

  const data: ScreenShowcaseData = {
    kind: screenType,
    type: screenType,
    title,
    poster,
  };
  const originalTitle = optional('originaltitle');
  const year = optional('year');
  const director = optional('director');
  const studio = optional('studio');
  const region = optional('region');
  if (originalTitle) data.originalTitle = originalTitle;
  if (year) data.year = year;
  if (director) data.director = director;
  if (studio) data.studio = studio;
  if (region) data.region = region;
  return { data, error: null, warnings };
}

function buildGame(
  read: (key: string) => string,
  optional: (key: string) => string | undefined,
  problems: string[],
  warnings: string[],
): ParseResult {
  const title = read('title');
  const cover = read('cover');

  if (!title) {
    problems.push('缺少必填字段 title（游戏名）。');
  }
  if (!cover) {
    problems.push('缺少必填字段 cover（封面地址）。');
  } else if (!isSafeMediaUrl(cover)) {
    problems.push('cover 不是有效的图片地址（仅支持 http/https 或站内相对路径）。');
  }

  if (problems.length > 0) {
    return { data: null, error: problems.join(' '), warnings };
  }

  const data: GameShowcaseData = { kind: 'game', title, cover };
  const platform = optional('platform');
  const originalTitle = optional('originaltitle');
  const developer = optional('developer');
  const publisher = optional('publisher');
  const year = optional('year');
  const genre = optional('genre');
  if (platform) data.platform = platform;
  if (originalTitle) data.originalTitle = originalTitle;
  if (developer) data.developer = developer;
  if (publisher) data.publisher = publisher;
  if (year) data.year = year;
  if (genre) data.genre = genre;
  return { data, error: null, warnings };
}

export function isHttpUrl(raw: string): boolean {
  try {
    const url = new URL(raw);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isSafeMediaUrl(raw: string): boolean {
  const value = raw.trim();
  if (!value || value.startsWith('//') || value.startsWith('#')) {
    return false;
  }
  if (/^https?:\/\//i.test(value)) {
    return isHttpUrl(value);
  }
  // 其它协议（javascript:、data:、file: 等）都不允许；只接受站内相对路径
  if (/^[a-z][a-z0-9+.-]*:/i.test(value)) {
    return false;
  }
  return !/[\u0000-\u001f\u007f]/.test(value);
}
