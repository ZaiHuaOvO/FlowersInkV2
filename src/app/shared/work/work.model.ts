/** 文章 Markdown 中作品展示围栏（fi-book / fi-work / fi-game）解析出的作品信息 */

export type WorkKind = 'book' | 'movie' | 'anime' | 'game';

export interface BookShowcaseData {
  kind: 'book';
  title: string;
  cover: string;
  author: string;
  originalTitle?: string;
  translator?: string;
  publisher?: string;
  year?: string;
}

export interface ScreenShowcaseData {
  kind: 'movie' | 'anime';
  type: 'movie' | 'anime';
  title: string;
  poster: string;
  originalTitle?: string;
  year?: string;
  director?: string;
  studio?: string;
  region?: string;
}

export interface GameShowcaseData {
  kind: 'game';
  title: string;
  cover: string;
  platform?: string;
  originalTitle?: string;
  developer?: string;
  publisher?: string;
  year?: string;
  genre?: string;
}

export type WorkShowcaseData =
  | BookShowcaseData
  | ScreenShowcaseData
  | GameShowcaseData;

/** 一个作品块渲染后的结果：合法作品数据，或原位展示的内容错误 */
export interface WorkBlockEntry {
  slotClass: string;
  data: WorkShowcaseData | null;
  error: string | null;
  warnings: string[];
}

export interface PreparedWorkMarkdown {
  markdown: string;
  entries: WorkBlockEntry[];
}

export interface WorkShowcaseMeta {
  label: string;
  value: string;
}

/** 共享展示骨架消费的归一化模型 */
export interface WorkShowcaseView {
  kind: WorkKind;
  badge?: string;
  title: string;
  subtitle?: string;
  primary?: string;
  primaryLabel?: string;
  meta: WorkShowcaseMeta[];
  mediaUrl: string;
  mediaShape: 'portrait' | 'landscape';
  mediaLabel: string;
}
