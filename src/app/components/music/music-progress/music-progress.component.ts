import { Component, computed, inject, input } from '@angular/core';
import { MusicPlayerService } from '../../../services/music-player.service';
import {
  formatMusicDuration,
  formatMusicTime,
} from '../../../shared/music/music-block.util';

/**
 * 文章内播放器与悬浮播放器共用的进度条。
 * 负责原生 range 的拖动预览 / 提交以及时间显示，进度状态全部读取全局服务。
 */
@Component({
  selector: 'flower-music-progress',
  standalone: true,
  template: `
    <div class="fi-music-timeline">
      <input
        type="range"
        class="fi-music-range"
        min="0"
        step="1"
        [attr.max]="rangeMax()"
        [attr.value]="rangeValue()"
        [style.--fi-music-progress]="progressCss()"
        [style.--fi-music-buffered]="bufferedCss()"
        [disabled]="!canSeek()"
        [attr.aria-label]="ariaLabel()"
        [attr.aria-valuetext]="valueText()"
        (pointerdown)="onSeekStart()"
        (input)="onSeekInput($event)"
        (change)="onSeekChange($event)"
        (pointerup)="onSeekEnd()"
        (pointercancel)="onSeekEnd()"
        (blur)="onSeekEnd()"
      />
      <div class="fi-music-times" aria-hidden="true">
        <span class="fi-music-time">{{ currentText() }}</span>
        <span class="fi-music-time">{{ durationText() }}</span>
      </div>
    </div>
  `,
})
export class MusicProgressComponent {
  readonly label = input('');
  readonly active = input(true);
  readonly music = inject(MusicPlayerService);

  readonly canSeek = computed(() => this.active() && this.music.canSeek());
  readonly rangeMax = computed(() => {
    const duration = this.duration();
    return duration > 0 ? Math.floor(duration) : 1;
  });
  readonly rangeValue = computed(() => {
    const duration = this.duration();
    if (duration <= 0) {
      return 0;
    }
    return Math.min(Math.round(this.currentTime()), Math.floor(duration));
  });
  readonly progressCss = computed(() =>
    this.active() ? `${this.music.progressPercent().toFixed(2)}%` : '0%',
  );
  readonly bufferedCss = computed(() =>
    this.active() ? `${this.music.bufferedPercent().toFixed(2)}%` : '0%',
  );
  readonly currentText = computed(() => formatMusicTime(this.currentTime()));
  readonly durationText = computed(() =>
    formatMusicDuration(this.duration()),
  );
  readonly valueText = computed(
    () => `${this.currentText()} / ${this.durationText()}`,
  );
  readonly ariaLabel = computed(() =>
    this.label() ? `播放进度：${this.label()}` : '播放进度',
  );

  private readonly currentTime = computed(() =>
    this.active() ? this.music.currentTime() : 0,
  );
  private readonly duration = computed(() =>
    this.active() ? this.music.duration() : 0,
  );

  onSeekStart(): void {
    this.music.beginSeek();
  }

  onSeekInput(event: Event): void {
    const value = this.readValue(event);
    if (value !== null) {
      this.music.previewSeek(value);
    }
  }

  onSeekChange(event: Event): void {
    const value = this.readValue(event);
    this.music.commitSeek(value ?? undefined);
  }

  onSeekEnd(): void {
    if (this.music.isSeeking()) {
      this.music.commitSeek();
    }
  }

  private readValue(event: Event): number | null {
    const target = event.target as HTMLInputElement | null;
    const value = target?.valueAsNumber;
    return typeof value === 'number' && Number.isFinite(value) ? value : null;
  }
}
