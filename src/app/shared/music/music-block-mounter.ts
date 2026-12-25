import {
  ApplicationRef,
  ComponentRef,
  EnvironmentInjector,
  createComponent,
} from '@angular/core';
import { MusicPlayerComponent } from '../../components/music/music-player/music-player.component';
import type { PreparedMusicMarkdown } from './music.model';

/**
 * 把 Markdown 解析出的音乐占位块挂载成真实 Angular 组件。
 * 文章正文 / 设计规范页重新渲染后再次调用 mount 即可，旧组件会先被销毁。
 */
export class MusicBlockMounter {
  private refs: ComponentRef<MusicPlayerComponent>[] = [];

  constructor(
    private readonly appRef: ApplicationRef,
    private readonly environmentInjector: EnvironmentInjector,
  ) {}

  mount(container: HTMLElement, prepared: PreparedMusicMarkdown): void {
    this.destroy();

    for (const entry of prepared.entries) {
      const slot = container.querySelector<HTMLElement>(
        `.fi-music-slot.${entry.slotClass}`,
      );
      if (!slot) {
        continue;
      }

      const componentRef = createComponent(MusicPlayerComponent, {
        environmentInjector: this.environmentInjector,
        hostElement: slot,
      });
      componentRef.setInput('track', entry.track);
      componentRef.setInput('errorMessage', entry.error);
      this.appRef.attachView(componentRef.hostView);
      componentRef.changeDetectorRef.detectChanges();
      this.refs.push(componentRef);
    }
  }

  destroy(): void {
    for (const componentRef of this.refs) {
      this.appRef.detachView(componentRef.hostView);
      componentRef.destroy();
    }
    this.refs = [];
  }
}
