import {
  ApplicationRef,
  ComponentRef,
  EnvironmentInjector,
  createComponent,
  isDevMode,
} from '@angular/core';
import { BookShowcaseComponent } from '../../components/work/book-showcase/book-showcase.component';
import { GameShowcaseComponent } from '../../components/work/game-showcase/game-showcase.component';
import { ScreenShowcaseComponent } from '../../components/work/screen-showcase/screen-showcase.component';
import { WorkShowcaseComponent } from '../../components/work/work-showcase/work-showcase.component';
import type { PreparedWorkMarkdown, WorkBlockEntry } from './work.model';

interface MountedWork {
  ref: ComponentRef<unknown>;
  element: HTMLElement;
}

/**
 * 把 Markdown 解析出的作品占位块挂载成真实 Angular 组件。
 * 文章正文 / 设计规范页重新渲染后再次调用 mount 即可，旧组件会先被销毁；
 * 挂载出的组件是占位 div 的子元素，销毁时只移除子元素、保留占位 div，
 * 所以同一份 DOM 上重复 mount 也能正常工作。
 */
export class WorkBlockMounter {
  private refs: MountedWork[] = [];
  private readonly loggedWarnings = new Set<string>();

  constructor(
    private readonly appRef: ApplicationRef,
    private readonly environmentInjector: EnvironmentInjector,
  ) {}

  mount(container: HTMLElement, prepared: PreparedWorkMarkdown): void {
    this.destroy();

    for (const entry of prepared.entries) {
      const slot = container.querySelector<HTMLElement>(
        `.fi-work-slot.${entry.slotClass}`,
      );
      if (!slot) {
        continue;
      }

      const componentRef = this.createComponentFor(entry);
      this.appRef.attachView(componentRef.hostView);
      componentRef.changeDetectorRef.detectChanges();
      const element = componentRef.location.nativeElement as HTMLElement;
      slot.appendChild(element);
      this.refs.push({ ref: componentRef, element });
      this.logWarnings(entry.warnings);
    }
  }

  destroy(): void {
    for (const { ref, element } of this.refs) {
      this.appRef.detachView(ref.hostView);
      ref.destroy();
      element.remove();
    }
    this.refs = [];
  }

  private createComponentFor(entry: WorkBlockEntry): ComponentRef<unknown> {
    if (entry.error || !entry.data) {
      const ref = createComponent(WorkShowcaseComponent, {
        environmentInjector: this.environmentInjector,
      });
      ref.setInput('errorMessage', entry.error ?? '作品块内容有误。');
      return ref;
    }

    const data = entry.data;
    if (data.kind === 'book') {
      const ref = createComponent(BookShowcaseComponent, {
        environmentInjector: this.environmentInjector,
      });
      ref.setInput('data', data);
      return ref;
    }
    if (data.kind === 'game') {
      const ref = createComponent(GameShowcaseComponent, {
        environmentInjector: this.environmentInjector,
      });
      ref.setInput('data', data);
      return ref;
    }
    const ref = createComponent(ScreenShowcaseComponent, {
      environmentInjector: this.environmentInjector,
    });
    ref.setInput('data', data);
    return ref;
  }

  private logWarnings(warnings: readonly string[]): void {
    if (!isDevMode()) {
      return;
    }
    for (const warning of warnings) {
      if (this.loggedWarnings.has(warning)) {
        continue;
      }
      this.loggedWarnings.add(warning);
      console.warn(`[fi-work] ${warning}`);
    }
  }
}
