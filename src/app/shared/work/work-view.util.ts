import type {
  BookShowcaseData,
  GameShowcaseData,
  ScreenShowcaseData,
  WorkShowcaseMeta,
  WorkShowcaseView,
} from './work.model';
import { isSafeMediaUrl } from './work-block.util';

function text(value?: string): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

function meta(label: string, value?: string): WorkShowcaseMeta | null {
  const cleaned = text(value);
  return cleaned ? { label, value: cleaned } : null;
}

function compactMeta(
  items: Array<WorkShowcaseMeta | null>,
): WorkShowcaseMeta[] {
  return items.filter((item): item is WorkShowcaseMeta => item !== null);
}

function resolveMediaUrl(url: string): string {
  return isSafeMediaUrl(url) ? url.trim() : '';
}

export function buildBookView(data: BookShowcaseData): WorkShowcaseView {
  const title = data.title.trim();
  return {
    kind: 'book',
    title,
    subtitle: text(data.originalTitle),
    primary: text(data.author),
    meta: compactMeta([
      meta('译者', data.translator),
      meta('出版社', data.publisher),
      meta('出版年份', data.year),
    ]),
    mediaUrl: resolveMediaUrl(data.cover),
    mediaShape: 'portrait',
    mediaLabel: '封面',
  };
}

export function buildScreenView(data: ScreenShowcaseData): WorkShowcaseView {
  const title = data.title.trim();
  const isAnime = data.type === 'anime';
  return {
    kind: data.type,
    badge: isAnime ? '动漫' : '电影',
    title,
    subtitle: text(data.originalTitle),
    meta: compactMeta([
      meta('年份', data.year),
      meta(isAnime ? '监督' : '导演', data.director),
      meta(isAnime ? '动画制作' : '制作公司', data.studio),
      meta('地区', data.region),
    ]),
    mediaUrl: resolveMediaUrl(data.poster),
    mediaShape: 'portrait',
    mediaLabel: '海报',
  };
}

export function buildGameView(data: GameShowcaseData): WorkShowcaseView {
  const title = data.title.trim();
  const platform = text(data.platform);
  return {
    kind: 'game',
    title,
    subtitle: text(data.originalTitle),
    primary: platform,
    primaryLabel: platform ? '平台' : undefined,
    meta: compactMeta([
      meta('开发商', data.developer),
      meta('发行商', data.publisher),
      meta('年份', data.year),
      meta('类型', data.genre),
    ]),
    mediaUrl: resolveMediaUrl(data.cover),
    mediaShape: 'landscape',
    mediaLabel: '封面',
  };
}
