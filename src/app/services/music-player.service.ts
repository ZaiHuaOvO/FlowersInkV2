import { Injectable, computed, signal } from '@angular/core';
import type {
  MusicPlaybackStatus,
  MusicTrack,
} from '../shared/music/music.model';
import {
  clampNumber,
  musicPercent,
} from '../shared/music/music-block.util';

const DEFAULT_VOLUME = 0.5;
/** 缓冲条最多领先播放位置这么一小段，避免浏览器预读的大段缓冲让进度条突然跳远 */
const BUFFER_LOOKAHEAD_RATIO = 0.05;

/**
 * 全站唯一音乐播放状态源。
 *
 * 真正的 <audio> 只由根层级的 MusicPlayerHostComponent 创建一个，
 * 这里通过 attachAudio 接管它的媒体事件；文章内播放器与悬浮播放器
 * 都只读写这里的 signal，不各自保存播放状态。
 */
@Injectable({
  providedIn: 'root',
})
export class MusicPlayerService {
  private readonly trackState = signal<MusicTrack | null>(null);
  private readonly statusState = signal<MusicPlaybackStatus>('idle');
  private readonly currentTimeState = signal(0);
  private readonly durationState = signal(0);
  private readonly bufferedState = signal(0);
  private readonly seekingState = signal(false);
  private readonly errorState = signal('');
  private readonly expandedState = signal(false);
  private readonly minimizedState = signal(false);

  readonly track = this.trackState.asReadonly();
  readonly status = this.statusState.asReadonly();
  readonly currentTime = this.currentTimeState.asReadonly();
  readonly duration = this.durationState.asReadonly();
  readonly buffered = this.bufferedState.asReadonly();
  readonly isSeeking = this.seekingState.asReadonly();
  readonly errorMessage = this.errorState.asReadonly();
  readonly expanded = this.expandedState.asReadonly();
  readonly minimized = this.minimizedState.asReadonly();

  readonly hasTrack = computed(() => this.trackState() !== null);
  readonly isPlaying = computed(() => this.statusState() === 'playing');
  readonly isLoading = computed(() => this.statusState() === 'loading');
  readonly isEnded = computed(() => this.statusState() === 'ended');
  readonly hasError = computed(() => this.statusState() === 'error');
  readonly progressPercent = computed(() =>
    musicPercent(this.currentTimeState(), this.durationState()),
  );
  readonly bufferedPercent = computed(() => {
    const duration = this.durationState();
    const visibleEnd = Math.min(
      this.bufferedState(),
      this.currentTimeState() + duration * BUFFER_LOOKAHEAD_RATIO,
    );
    return musicPercent(visibleEnd, duration);
  });
  readonly canSeek = computed(() => {
    const status = this.statusState();
    return (
      this.trackState() !== null &&
      status !== 'idle' &&
      status !== 'error' &&
      this.durationState() > 0
    );
  });

  private audio: HTMLAudioElement | null = null;
  private cleanup: Array<() => void> = [];
  /** 每次发起 / 取消播放递增，用来丢弃过期的 play() Promise 拒绝 */
  private playToken = 0;

  attachAudio(audio: HTMLAudioElement): void {
    if (this.audio === audio) {
      return;
    }
    this.detachAudio();
    this.audio = audio;
    audio.preload = 'none';
    audio.volume = DEFAULT_VOLUME;

    const listen = <K extends keyof HTMLMediaElementEventMap>(
      type: K,
      handler: (event: HTMLMediaElementEventMap[K]) => void,
    ): void => {
      const listener = handler as EventListener;
      audio.addEventListener(type, listener);
      this.cleanup.push(() => audio.removeEventListener(type, listener));
    };

    listen('loadedmetadata', () => this.syncDuration());
    listen('durationchange', () => this.syncDuration());
    listen('progress', () => this.syncBuffered());

    listen('timeupdate', () => {
      if (!this.trackState() || this.seekingState()) {
        return;
      }
      this.currentTimeState.set(Math.max(0, audio.currentTime || 0));
    });

    listen('playing', () => {
      if (!this.trackState() || audio.paused) {
        return;
      }
      this.syncDuration();
      this.errorState.set('');
      this.statusState.set('playing');
    });

    listen('pause', () => {
      // 切歌、关闭时也会触发 pause；只把「正在播放被暂停」同步成 paused
      if (this.statusState() === 'playing') {
        this.statusState.set('paused');
      }
    });

    listen('waiting', () => {
      if (this.statusState() === 'playing') {
        this.statusState.set('loading');
      }
    });

    listen('ended', () => {
      if (!this.trackState()) {
        return;
      }
      const duration = this.readDuration();
      if (duration > 0) {
        this.durationState.set(duration);
      }
      this.currentTimeState.set(
        duration > 0 ? duration : Math.max(0, audio.currentTime || 0),
      );
      this.seekingState.set(false);
      this.statusState.set('ended');
    });

    listen('error', () => this.handleAudioError());
  }

  detachAudio(): void {
    if (!this.audio) {
      return;
    }
    this.cleanup.forEach((off) => off());
    this.cleanup = [];
    this.audio.pause();
    this.audio = null;
  }

  /** 文章内播放器点击：同一首歌切换播放 / 暂停，否则换源从头播放 */
  toggleTrack(track: MusicTrack): void {
    if (!track.audio) {
      return;
    }
    const current = this.trackState();
    if (current?.key === track.key) {
      this.togglePlayback();
      return;
    }
    this.playTrack(track);
  }

  /** 悬浮播放器点击：只控制当前歌曲 */
  togglePlayback(): void {
    const track = this.trackState();
    const audio = this.audio;
    if (!track || !audio) {
      return;
    }

    const status = this.statusState();
    if (status === 'playing' || status === 'loading') {
      this.playToken += 1;
      audio.pause();
      this.statusState.set('paused');
      return;
    }

    if (status === 'error') {
      this.retry();
      return;
    }

    if (status === 'ended') {
      this.currentTimeState.set(0);
      this.seekingState.set(false);
      try {
        audio.currentTime = 0;
      } catch {
        // 个别浏览器在媒体未就绪时会抛错，忽略即可
      }
    }

    this.errorState.set('');
    this.statusState.set('loading');
    const token = ++this.playToken;
    this.requestPlay(token);
  }

  /** 出错后重试当前歌曲 */
  retry(): void {
    const track = this.trackState();
    const audio = this.audio;
    if (!track?.audio || !audio) {
      return;
    }

    this.errorState.set('');
    this.currentTimeState.set(0);
    this.durationState.set(0);
    this.bufferedState.set(0);
    this.seekingState.set(false);
    this.statusState.set('loading');

    const token = ++this.playToken;
    audio.pause();
    audio.src = track.audio;
    audio.load();
    this.requestPlay(token);
  }

  beginSeek(): void {
    if (!this.canSeek()) {
      return;
    }
    this.seekingState.set(true);
  }

  previewSeek(value: number): void {
    if (!this.canSeek()) {
      return;
    }
    this.seekingState.set(true);
    this.currentTimeState.set(clampNumber(value, 0, this.durationState()));
  }

  /** 提交进度：不传 value 时提交当前预览位置 */
  commitSeek(value?: number): void {
    const audio = this.audio;
    if (!audio || !this.canSeek()) {
      this.seekingState.set(false);
      return;
    }

    const duration = this.durationState();
    const target = clampNumber(value ?? this.currentTimeState(), 0, duration);
    try {
      audio.currentTime = target;
    } catch {
      // 媒体尚未可寻址时忽略，保持 UI 位置不乱跳
    }
    this.currentTimeState.set(target);
    if (this.statusState() === 'ended' && target < duration) {
      this.statusState.set('paused');
    }
    this.seekingState.set(false);
  }

  setExpanded(value: boolean): void {
    const next = value && this.trackState() !== null;
    this.expandedState.set(next);
    if (next) {
      this.minimizedState.set(false);
    }
  }

  setMinimized(value: boolean): void {
    this.minimizedState.set(value && this.trackState() !== null);
  }

  /** 关闭：停止播放、释放音频源并清空当前歌曲；文章内播放器随之回到 idle */
  close(): void {
    this.playToken += 1;
    const audio = this.audio;

    this.trackState.set(null);
    this.statusState.set('idle');
    this.currentTimeState.set(0);
    this.durationState.set(0);
    this.bufferedState.set(0);
    this.seekingState.set(false);
    this.errorState.set('');
    this.expandedState.set(false);
    this.minimizedState.set(false);

    if (audio) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    }
  }

  private playTrack(track: MusicTrack): void {
    const audio = this.audio;
    if (!audio || !track.audio) {
      return;
    }

    this.trackState.set(track);
    this.statusState.set('loading');
    this.currentTimeState.set(0);
    this.durationState.set(0);
    this.bufferedState.set(0);
    this.seekingState.set(false);
    this.errorState.set('');
    this.expandedState.set(false);
    this.minimizedState.set(false);

    const token = ++this.playToken;
    audio.pause();
    audio.src = track.audio;
    audio.load();
    this.requestPlay(token);
  }

  private requestPlay(token: number): void {
    const audio = this.audio;
    if (!audio) {
      return;
    }

    let promise: Promise<void> | undefined;
    try {
      promise = audio.play();
    } catch (error) {
      this.handlePlayRejection(token, error);
      return;
    }

    if (promise && typeof promise.catch === 'function') {
      promise.catch((error: unknown) => this.handlePlayRejection(token, error));
    }
  }

  private handlePlayRejection(token: number, error: unknown): void {
    if (token !== this.playToken || !this.trackState()) {
      return;
    }
    const name =
      error instanceof DOMException
        ? error.name
        : (error as { name?: string } | null)?.name;
    if (name === 'AbortError') {
      return;
    }
    if (this.statusState() === 'error') {
      return;
    }

    this.statusState.set('error');
    this.errorState.set(
      name === 'NotAllowedError'
        ? '浏览器阻止了这次播放，请再点一次播放按钮。'
        : '音频暂时无法播放，请稍后重试或前往音乐来源。',
    );
  }

  private handleAudioError(): void {
    if (!this.trackState()) {
      return;
    }
    const error = this.audio?.error;
    // 1 = MEDIA_ERR_ABORTED：切歌 / 主动中断，不算错误
    if (!error || error.code === 1) {
      return;
    }

    const message =
      error.code === 2
        ? '音频加载失败，请检查网络后重试。'
        : error.code === 3
          ? '音频文件无法解码，请换一首或前往音乐来源。'
          : error.code === 4
            ? '音频地址无法播放，请确认文件格式与地址是否有效。'
            : '音频播放失败，请稍后重试。';

    this.seekingState.set(false);
    this.statusState.set('error');
    this.errorState.set(message);
  }

  private readDuration(): number {
    const duration = this.audio?.duration;
    return typeof duration === 'number' && Number.isFinite(duration) && duration > 0
      ? duration
      : 0;
  }

  private syncDuration(): void {
    if (!this.trackState()) {
      this.durationState.set(0);
      return;
    }
    this.durationState.set(this.readDuration());
    this.syncBuffered();
  }

  private syncBuffered(): void {
    const audio = this.audio;
    if (!audio || !this.trackState()) {
      this.bufferedState.set(0);
      return;
    }
    try {
      const ranges = audio.buffered;
      if (ranges.length === 0) {
        this.bufferedState.set(0);
        return;
      }
      const end = ranges.end(ranges.length - 1);
      this.bufferedState.set(Number.isFinite(end) && end > 0 ? end : 0);
    } catch {
      this.bufferedState.set(0);
    }
  }
}
