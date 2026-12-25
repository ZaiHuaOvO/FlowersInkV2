import type {
  MusicBlockEntry,
  MusicTrack,
  PreparedMusicMarkdown,
} from './music.model';

let slotSequence = 0;

interface OpeningFence {
  char: '`' | '~';
  length: number;
  indent: number;
  music: boolean;
}

interface FenceState {
  char: '`' | '~';
  length: number;
  indent: number;
  music: boolean;
  musicLines: string[];
}

/**
 * 把 Markdown 中以 ```music-player 围栏写成的音乐块提取出来，
 * 原位替换成只有 class 的占位 div，由 MusicBlockMounter 挂载真实组件。
 *
 * 普通代码块里出现的 ```music-player 示例不会被误判；未闭合的音乐块
 * 也会原位渲染成错误提示，不影响整篇文章继续显示。
 */
export function prepareMusicMarkdown(source: string): PreparedMusicMarkdown {
  if (typeof source !== 'string' || !source) {
    return { markdown: source ?? '', entries: [] };
  }

  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const output: string[] = [];
  const entries: MusicBlockEntry[] = [];
  let fence: FenceState | null = null;

  const pushSlot = (content: string, forcedError?: string): void => {
    const slotClass = nextSlotClass();
    const parsed = forcedError
      ? { error: forcedError }
      : parseMusicPayload(content);
    entries.push({
      slotClass,
      track: 'track' in parsed ? parsed.track : null,
      error: 'error' in parsed ? parsed.error : null,
    });
    output.push('', `<div class="${slotClass} fi-music-slot"></div>`, '');
  };

  for (const line of lines) {
    if (fence) {
      if (isClosingFence(line, fence)) {
        if (fence.music) {
          pushSlot(fence.musicLines.join('\n'));
        } else {
          output.push(line);
        }
        fence = null;
        continue;
      }

      if (fence.music) {
        fence.musicLines.push(stripIndent(line, fence.indent));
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

    if (!opening.music) {
      output.push(line);
    }
    fence = {
      char: opening.char,
      length: opening.length,
      indent: opening.indent,
      music: opening.music,
      musicLines: [],
    };
  }

  if (fence?.music) {
    pushSlot(fence.musicLines.join('\n'), '音乐块没有正确闭合，请补上结束的围栏标记。');
  }

  if (entries.length === 0) {
    return { markdown: source, entries: [] };
  }

  return { markdown: output.join('\n'), entries };
}

function nextSlotClass(): string {
  slotSequence += 1;
  const random = Math.random().toString(36).slice(2, 7);
  return `fi-music-slot--${slotSequence.toString(36)}${random}`;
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
    music: info.trim().toLowerCase() === 'music-player',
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

type ParseResult = { track: MusicTrack } | { error: string };

function parseMusicPayload(raw: string): ParseResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { error: '音乐块里没有内容，需要填写 JSON 配置。' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return { error: '音乐块里的 JSON 格式有误，请检查引号、逗号和括号。' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { error: '音乐块的内容需要是一个 JSON 对象。' };
  }

  const data = parsed as Record<string, unknown>;
  const problems: string[] = [];

  const readText = (key: string): string => {
    const value = data[key];
    if (typeof value === 'string') {
      return value.trim();
    }
    if (value !== undefined && value !== null) {
      problems.push(`字段 ${key} 需要是文本。`);
    }
    return '';
  };

  const title = readText('title');
  const artist = readText('artist');
  const cover = readText('cover');
  const album = readText('album');
  const audio = readText('audio');
  const platformUrl = readText('platformUrl');
  const note = readText('note');

  if (!title) {
    problems.push('缺少必填字段 title（歌曲名称）。');
  }
  if (!artist) {
    problems.push('缺少必填字段 artist（歌手 / 艺术家）。');
  }
  if (!cover) {
    problems.push('缺少必填字段 cover（专辑封面地址）。');
  } else if (!isSafeMediaUrl(cover)) {
    problems.push('cover 不是有效的图片地址（仅支持 http/https 或站内相对路径）。');
  }

  if (audio && !isSafeMediaUrl(audio)) {
    problems.push('audio 不是有效的音频地址（仅支持 http/https 或站内相对路径）。');
  }
  if (platformUrl && !isHttpUrl(platformUrl)) {
    problems.push('platformUrl 不是有效的网页地址（需以 http:// 或 https:// 开头）。');
  }
  if (!audio && !platformUrl) {
    problems.push('至少需要填写 audio（直接播放）或 platformUrl（跳转音乐平台）之一。');
  }

  if (problems.length > 0) {
    return { error: problems.join(' ') };
  }

  return {
    track: {
      key: buildMusicTrackKey({ title, artist, audio, platformUrl }),
      title,
      artist,
      cover,
      album: album || undefined,
      audio: audio || undefined,
      platformUrl: platformUrl || undefined,
      note: note || undefined,
    },
  };
}

function buildMusicTrackKey(input: {
  title: string;
  artist: string;
  audio: string;
  platformUrl: string;
}): string {
  return [
    'music',
    encodeURIComponent(input.audio),
    encodeURIComponent(input.platformUrl),
    encodeURIComponent(input.title),
    encodeURIComponent(input.artist),
  ].join('|');
}

function isHttpUrl(raw: string): boolean {
  try {
    const url = new URL(raw);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function isSafeMediaUrl(raw: string): boolean {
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

/** 当前播放时间：未知或非法值回退到 0:00 */
export function formatMusicTime(value: number): string {
  if (!Number.isFinite(value) || value < 0) {
    return '0:00';
  }
  return formatClock(value);
}

/** 总时长：尚未获取、为 0 或非法时显示 --:--，绝不显示 NaN */
export function formatMusicDuration(value: number): string {
  if (!Number.isFinite(value) || value <= 0) {
    return '--:--';
  }
  return formatClock(value);
}

function formatClock(value: number): string {
  const total = Math.floor(value);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const pad = (n: number): string => String(n).padStart(2, '0');
  return hours > 0
    ? `${hours}:${pad(minutes)}:${pad(seconds)}`
    : `${minutes}:${pad(seconds)}`;
}

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return min;
  }
  return Math.min(Math.max(value, min), max);
}

export function musicPercent(value: number, total: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(total) || total <= 0) {
    return 0;
  }
  return clampNumber((value / total) * 100, 0, 100);
}
