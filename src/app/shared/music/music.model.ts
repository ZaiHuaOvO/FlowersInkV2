/** 文章 Markdown 中 `music-player` 代码块解析出的歌曲信息 */
export interface MusicTrack {
  /** 全局唯一标识：同一首歌在文章多处出现时靠它同步状态 */
  key: string;
  title: string;
  artist: string;
  album?: string;
  cover: string;
  audio?: string;
  platformUrl?: string;
  note?: string;
}

export type MusicPlaybackStatus =
  | 'idle'
  | 'loading'
  | 'playing'
  | 'paused'
  | 'ended'
  | 'error';

/** 一个音乐块渲染后的结果：合法歌曲，或原位展示的内容错误 */
export interface MusicBlockEntry {
  slotClass: string;
  track: MusicTrack | null;
  error: string | null;
}

export interface PreparedMusicMarkdown {
  markdown: string;
  entries: MusicBlockEntry[];
}
