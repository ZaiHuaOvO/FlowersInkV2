import { Inject, Injectable, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

type PrefetchKey =
  | 'welcome.routes'
  | 'welcome.component'
  | 'blog.routes'
  | 'blog.all'
  | 'blog.article'
  | 'blog.detail'
  | 'book.component'
  | 'game.component'
  | 'equipment.component'
  | 'about.routes'
  | 'about.component'
  | 'link.routes'
  | 'link.component'
  | 'link.apply'
  | 'circle.component'
  | 'life.routes'
  | 'life.heart';

type IdleHandle = number;

@Injectable({
  providedIn: 'root',
})
export class RoutePrefetchService {
  private readonly isBrowser: boolean;
  private started = false;
  private running = false;
  private queue: PrefetchKey[] = [];
  private readonly loadingKeys = new Set<PrefetchKey>();
  private readonly loadedKeys = new Set<PrefetchKey>();

  private readonly preloaders: Record<PrefetchKey, () => Promise<unknown>> = {
    'welcome.routes': () => import('../pages/welcome/welcome.routes'),
    'welcome.component': () => import('../pages/welcome/welcome.component'),

    'blog.routes': () => import('../pages/blog/blog.routes'),
    'blog.all': () => import('../pages/blog/blog.component'),
    'blog.article': () => import('../pages/blog/article/article.component'),
    'blog.detail': () => import('../pages/blog/blog-detail/blog-detail.component'),

    'book.component': () => import('../pages/world/book/book.component'),
    'game.component': () => import('../pages/world/game/game.component'),
    'equipment.component': () => import('../pages/world/equipment/equipment.component'),

    'about.routes': () => import('../pages/about/about.routes'),
    'about.component': () => import('../pages/about/about.component'),

    'link.routes': () => import('../pages/link/link.routes'),
    'link.component': () => import('../pages/link/link.component'),
    'link.apply': () => import('../pages/link/link-apply.component'),
    'circle.component': () => import('../pages/circle/circle.component'),

    'life.routes': () => import('../pages/life/life.routes'),
    'life.heart': () => import('../pages/life/heart/heart.component'),
  };

  constructor(@Inject(PLATFORM_ID) platformId: object) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  startIdlePreload(): void {
    if (!this.isBrowser || this.started) {
      return;
    }

    this.started = true;

    // First wave: prioritize home + writing related pages.
    window.setTimeout(() => {
      this.enqueue(
        [
          'welcome.routes',
          'welcome.component',
          'blog.routes',
          'blog.all',
          'blog.article',
        ],
        false
      );
    }, 600);

    // Second wave: preload remaining pages in background.
    window.setTimeout(() => {
      this.enqueue(
        [
          'blog.detail',
          'book.component',
          'game.component',
          'equipment.component',
          'about.routes',
          'about.component',
          'link.routes',
          'link.component',
          'circle.component',
          'life.routes',
          'life.heart',
        ],
        false
      );
    }, 3200);
  }

  prefetchByUrl(url: string | undefined | null): void {
    if (!this.isBrowser || !url) {
      return;
    }

    const normalized = this.normalizeUrl(url);
    if (!normalized) {
      return;
    }

    const keys = this.resolveKeysByUrl(normalized);
    if (keys.length > 0) {
      this.enqueue(keys, true);
    }
  }

  private normalizeUrl(url: string): string {
    const trimmed = url.trim();
    if (!trimmed) {
      return '';
    }

    const withLeadingSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
    const withoutHash = withLeadingSlash.split('#')[0];
    return withoutHash.split('?')[0];
  }

  private resolveKeysByUrl(url: string): PrefetchKey[] {
    if (url.startsWith('/welcome')) {
      return ['welcome.routes', 'welcome.component'];
    }

    // /blog/essay 已改跳转写作页，预取同一份 chunk
    if (url.startsWith('/blog/article') || url.startsWith('/blog/essay')) {
      return ['blog.routes', 'blog.article'];
    }
    if (url.startsWith('/blog/all')) {
      return ['blog.routes', 'blog.all'];
    }
    if (url.startsWith('/blog/blog-detail')) {
      return ['blog.routes', 'blog.detail'];
    }
    if (url.startsWith('/blog')) {
      return ['blog.routes', 'blog.all', 'blog.article'];
    }

    if (url.startsWith('/equipment')) {
      return ['equipment.component'];
    }
    if (url.startsWith('/book')) {
      return ['book.component'];
    }
    if (url.startsWith('/game')) {
      return ['game.component'];
    }

    if (url.startsWith('/about')) {
      return ['about.routes', 'about.component'];
    }

    if (url.startsWith('/link/apply')) {
      return ['link.routes', 'link.apply'];
    }

    if (url.startsWith('/link')) {
      return ['link.routes', 'link.component'];
    }

    if (url.startsWith('/circle')) {
      return ['circle.component'];
    }

    if (url.startsWith('/life/heart')) {
      return ['life.routes', 'life.heart'];
    }

    return [];
  }

  private enqueue(keys: PrefetchKey[], toHead: boolean): void {
    for (const key of keys) {
      if (this.loadedKeys.has(key) || this.loadingKeys.has(key)) {
        continue;
      }
      if (this.queue.includes(key)) {
        continue;
      }
      if (toHead) {
        this.queue.unshift(key);
      } else {
        this.queue.push(key);
      }
    }

    this.processQueue();
  }

  private processQueue(): void {
    if (!this.isBrowser || this.running || this.queue.length === 0) {
      return;
    }

    this.running = true;
    const next = this.queue.shift() as PrefetchKey;
    this.scheduleIdle(() => {
      this.runOne(next).finally(() => {
        this.running = false;
        this.processQueue();
      });
    });
  }

  private async runOne(key: PrefetchKey): Promise<void> {
    if (this.loadedKeys.has(key) || this.loadingKeys.has(key)) {
      return;
    }

    const loader = this.preloaders[key];
    if (!loader) {
      return;
    }

    this.loadingKeys.add(key);
    try {
      await loader();
      this.loadedKeys.add(key);
    } catch {
      // Keep silent in production; prefetch failures should not affect navigation.
    } finally {
      this.loadingKeys.delete(key);
    }
  }

  private scheduleIdle(task: () => void): void {
    const idleApi = (
      window as Window & {
        requestIdleCallback?: (
          callback: () => void,
          options?: { timeout: number }
        ) => IdleHandle;
      }
    ).requestIdleCallback;

    if (typeof idleApi === 'function') {
      idleApi(task, { timeout: 1800 });
      return;
    }

    window.setTimeout(task, 180);
  }
}
