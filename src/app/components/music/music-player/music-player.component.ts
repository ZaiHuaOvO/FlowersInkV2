import { Component, computed, inject, input } from '@angular/core';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { MusicPlayerService } from '../../../services/music-player.service';
import type {
  MusicPlaybackStatus,
  MusicTrack,
} from '../../../shared/music/music.model';
import { MusicProgressComponent } from '../music-progress/music-progress.component';

/**
 * 文章正文内的专辑播放器（Listening Panel）。
 * 只展示歌曲并提交播放操作；播放状态、当前歌曲和进度都来自全局 MusicPlayerService，
 * 同一篇文章里出现多首歌时，所有播放器显示的状态自动同步。
 */
@Component({
  selector: 'flower-music-player',
  standalone: true,
  imports: [NzIconModule, MusicProgressComponent],
  template: `
    @if (errorMessage(); as error) {
      <div class="fi-music-player fi-music-player--error" role="note">
        <span
          class="fi-music-error-icon"
          nz-icon
          nzType="info-circle"
          nzTheme="outline"
          aria-hidden="true"
        ></span>
        <div class="fi-music-error-body">
          <div class="fi-music-error-title">音乐播放器内容有误</div>
          <div class="fi-music-error-text">{{ error }}</div>
        </div>
      </div>
    } @else if (track(); as item) {
      <div
        class="fi-music-player"
        [class.fi-music-player--active]="isCurrent()"
        role="group"
        [attr.aria-label]="'音乐播放器：' + item.title + '，' + item.artist"
        [attr.aria-busy]="isLoading()"
      >
        <div class="fi-music-sleeve">
          <img
            class="fi-music-cover fi-music-cover--hero"
            [src]="item.cover"
            alt=""
            loading="lazy"
            decoding="async"
          />
        </div>

        <div class="fi-music-body">
          <div class="fi-music-title">{{ item.title }}</div>
          <div class="fi-music-meta">
            <span class="fi-music-artist">{{ item.artist }}</span>
            @if (item.album) {
              <span class="fi-music-meta-sep" aria-hidden="true">·</span>
              <span class="fi-music-album">{{ item.album }}</span>
            }
          </div>

          @if (item.note) {
            <div class="fi-music-note">{{ item.note }}</div>
          }

          @if (showRuntimeError()) {
            <div class="fi-music-error" role="alert">
              <span
                class="fi-music-error-icon"
                nz-icon
                nzType="info-circle"
                nzTheme="outline"
                aria-hidden="true"
              ></span>
              <div class="fi-music-error-body">
                <span class="fi-music-error-title">播放失败</span>
                <span class="fi-music-error-text">{{ music.errorMessage() }}</span>
              </div>
            </div>
          }

          <div class="fi-music-controls">
            @if (hasAudio()) {
              <flower-music-progress
                [label]="item.title"
                [active]="isCurrent()"
              ></flower-music-progress>
            }

            <div class="fi-music-actions">
              @if (hasAudio()) {
                <button
                  type="button"
                  class="fi-music-round fi-music-round--lg"
                  (click)="onPlayClick()"
                  [attr.aria-label]="playAriaLabel()"
                >
                  @if (status() === 'loading') {
                    <span class="fi-music-spinner" aria-hidden="true"></span>
                  } @else if (status() === 'playing') {
                    <span
                      nz-icon
                      nzType="pause"
                      nzTheme="outline"
                      aria-hidden="true"
                    ></span>
                  } @else if (status() === 'ended' || status() === 'error') {
                    <span
                      nz-icon
                      nzType="reload"
                      nzTheme="outline"
                      aria-hidden="true"
                    ></span>
                  } @else {
                    <span
                      nz-icon
                      nzType="caret-right"
                      nzTheme="fill"
                      aria-hidden="true"
                    ></span>
                  }
                </button>
              }

              @if (
                item.platformUrl && (!hasAudio() || status() === 'error')
              ) {
                <a
                  class="fi-music-source"
                  [class.fi-music-source--primary]="!hasAudio()"
                  [href]="item.platformUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <span>前往音乐平台收听</span>
                  <span
                    nz-icon
                    nzType="right"
                    nzTheme="outline"
                    aria-hidden="true"
                  ></span>
                </a>
              }
            </div>
          </div>
        </div>
      </div>
    }
  `,
})
export class MusicPlayerComponent {
  readonly track = input<MusicTrack | null>(null);
  readonly errorMessage = input<string | null>(null);
  readonly music = inject(MusicPlayerService);

  readonly isCurrent = computed(() => {
    const item = this.track();
    return !!item && this.music.track()?.key === item.key;
  });
  readonly hasAudio = computed(() => !!this.track()?.audio);
  readonly status = computed<MusicPlaybackStatus>(() =>
    this.isCurrent() ? this.music.status() : 'idle',
  );
  readonly isLoading = computed(() => this.status() === 'loading');
  readonly showRuntimeError = computed(
    () => this.isCurrent() && this.status() === 'error',
  );

  readonly playAriaLabel = computed(() => {
    const title = this.track()?.title ?? '';
    switch (this.status()) {
      case 'loading':
        return `正在加载 ${title}，点击暂停`;
      case 'playing':
        return `暂停 ${title}`;
      case 'paused':
        return `继续播放 ${title}`;
      case 'ended':
        return `重新播放 ${title}`;
      case 'error':
        return `重试播放 ${title}`;
      default:
        return `播放 ${title}`;
    }
  });

  onPlayClick(): void {
    const item = this.track();
    if (item?.audio) {
      this.music.toggleTrack(item);
    }
  }
}
