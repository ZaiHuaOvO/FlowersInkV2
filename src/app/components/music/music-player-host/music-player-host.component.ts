import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  ViewChild,
  inject,
} from '@angular/core';
import { MusicPlayerService } from '../../../services/music-player.service';
import { FloatingPlayerComponent } from '../floating-player/floating-player.component';

/**
 * 全局音乐宿主：位于 AppComponent 根层级，不随站内路由切换销毁。
 * 全站只有这里创建一个 <audio>，默认不加载任何音频（preload="none"）。
 */
@Component({
  selector: 'flower-music-host',
  standalone: true,
  imports: [FloatingPlayerComponent],
  template: `
    <audio
      #audio
      class="fi-music-audio"
      preload="none"
      playsinline
      hidden
      aria-hidden="true"
    ></audio>
    <flower-floating-player></flower-floating-player>
  `,
  styles: [
    `
      :host {
        display: contents;
      }

      .fi-music-audio {
        display: none;
      }
    `,
  ],
})
export class MusicPlayerHostComponent implements AfterViewInit, OnDestroy {
  private readonly music = inject(MusicPlayerService);

  @ViewChild('audio', { static: true })
  private audioRef!: ElementRef<HTMLAudioElement>;

  ngAfterViewInit(): void {
    this.music.attachAudio(this.audioRef.nativeElement);
  }

  ngOnDestroy(): void {
    this.music.detachAudio();
  }
}
