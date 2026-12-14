import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Inject, Injectable, PLATFORM_ID, computed, signal } from '@angular/core';

export type Theme = 'light' | 'dark';

/** 首屏初始化脚本（index.html）必须使用同一个 key，改这里要同步改那边。 */
export const THEME_STORAGE_KEY = 'fi-theme';

interface ThemeOrigin {
  x: number;
  y: number;
  radius: number;
}

interface ViewTransitionLike {
  finished: Promise<void>;
  skipTransition(): void;
}

type ViewTransitionDocument = Document & {
  startViewTransition?: (callback: () => void | Promise<void>) => ViewTransitionLike;
};

@Injectable({
  providedIn: 'root',
})
export class ThemeService {
  private readonly themeState = signal<Theme>('light');
  readonly theme = this.themeState.asReadonly();
  readonly isDark = computed(() => this.themeState() === 'dark');

  private transitionTimer?: ReturnType<typeof setTimeout>;
  private viewTransition?: ViewTransitionLike;

  constructor(
    @Inject(DOCUMENT) private readonly document: Document,
    @Inject(PLATFORM_ID) private readonly platformId: object,
  ) {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    // 首屏脚本已经把 data-theme 写到根节点；以它为准，避免脚本与服务的默认值打架
    const initial = this.resolveInitialTheme();
    this.themeState.set(initial);
    this.applyTheme(initial);
  }

  toggle(event?: MouseEvent): void {
    const theme = this.themeState() === 'dark' ? 'light' : 'dark';
    this.setTheme(theme, this.resolveOrigin(event));
  }

  setTheme(theme: Theme, origin?: ThemeOrigin): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    const root = this.document.documentElement;
    const unchanged =
      this.themeState() === theme && root.getAttribute('data-theme') === theme;
    if (unchanged) {
      this.applyTheme(theme);
      return;
    }
    this.transitionTo(theme, origin ?? this.resolveOrigin());
  }

  private transitionTo(theme: Theme, origin: ThemeOrigin): void {
    const apply = () => {
      this.themeState.set(theme);
      this.applyTheme(theme);
      this.persistTheme(theme);
    };

    const doc = this.document as ViewTransitionDocument;
    if (doc.startViewTransition && !this.prefersReducedMotion()) {
      this.applyOrigin(origin);
      const root = this.document.documentElement;
      root.classList.add('fi-theme-suppress-transitions');
      try {
        if (this.viewTransition) {
          this.viewTransition.skipTransition();
          this.viewTransition = undefined;
        }
        const transition = doc.startViewTransition(() => {
          apply();
          return this.nextPaint();
        });
        this.viewTransition = transition;
        transition.finished
          .catch(() => undefined)
          .finally(() => {
            if (this.viewTransition === transition) {
              this.viewTransition = undefined;
              root.classList.remove('fi-theme-suppress-transitions');
            }
          });
        return;
      } catch {
        root.classList.remove('fi-theme-suppress-transitions');
        // View Transitions 不可用时走下面的逐元素回退
      }
    }

    this.document.documentElement.classList.remove('fi-theme-suppress-transitions');
    this.startColorTransition();
    apply();
  }

  private resolveInitialTheme(): Theme {
    const attribute = this.document.documentElement.getAttribute('data-theme');
    if (attribute === 'dark' || attribute === 'light') {
      return attribute;
    }
    try {
      const stored = localStorage.getItem(THEME_STORAGE_KEY);
      if (stored === 'dark' || stored === 'light') {
        return stored;
      }
    } catch {
      // localStorage 不可用（隐私模式 / 禁用）时回退到明亮主题
    }
    return 'light';
  }

  private applyTheme(theme: Theme): void {
    const root = this.document.documentElement;
    root.setAttribute('data-theme', theme);
    this.updateThemeColor(theme);
  }

  private updateThemeColor(theme: Theme): void {
    const meta = this.document.querySelector('meta[name="theme-color"]');
    if (!meta) {
      return;
    }
    let pageBackground = '';
    try {
      pageBackground = getComputedStyle(this.document.documentElement)
        .getPropertyValue('--fi-bg-page')
        .trim();
    } catch {
      pageBackground = '';
    }
    meta.setAttribute(
      'content',
      pageBackground || (theme === 'dark' ? '#171513' : '#fff8f3'),
    );
  }

  private persistTheme(theme: Theme): void {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // 写入失败不影响本次切换，只是刷新后回到明亮主题
    }
  }

  private resolveOrigin(event?: MouseEvent): ThemeOrigin {
    const viewportWidth = window.innerWidth || this.document.documentElement.clientWidth || 0;
    const viewportHeight = window.innerHeight || this.document.documentElement.clientHeight || 0;
    let x = event?.clientX ?? 0;
    let y = event?.clientY ?? 0;
    const target = event?.currentTarget;

    // 键盘触发或脚本 .click() 时坐标为 0，改用按钮自身的中心点
    if ((!event || (x === 0 && y === 0)) && target instanceof HTMLElement) {
      const rect = target.getBoundingClientRect();
      x = rect.left + rect.width / 2;
      y = rect.top + rect.height / 2;
    }
    if (!event && !(target instanceof HTMLElement)) {
      x = viewportWidth - 44;
      y = 44;
    }

    const radius =
      Math.hypot(
        Math.max(x, viewportWidth - x),
        Math.max(y, viewportHeight - y),
      ) + 32;
    return { x, y, radius };
  }

  private applyOrigin(origin: ThemeOrigin): void {
    const root = this.document.documentElement;
    root.style.setProperty('--fi-theme-origin-x', `${Math.round(origin.x)}px`);
    root.style.setProperty('--fi-theme-origin-y', `${Math.round(origin.y)}px`);
    root.style.setProperty('--fi-theme-radius', `${Math.round(origin.radius)}px`);
  }

  private prefersReducedMotion(): boolean {
    try {
      return (
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      );
    } catch {
      return false;
    }
  }

  /**
   * View Transition 的快照要等 Angular 把新图标与新属性渲染完再拍；
   * 双 rAF 保证一帧完成，80ms 定时器兜底不可见标签页。
   */
  private nextPaint(): Promise<void> {
    return new Promise((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) {
          return;
        }
        settled = true;
        resolve();
      };
      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => requestAnimationFrame(finish));
      }
      setTimeout(finish, 80);
    });
  }

  /**
   * 回退路径：没有 View Transitions 时，给根节点加一个短命的过渡类。
   * 加类后强制一次样式计算，确保 transition-property 先于颜色变化生效。
   */
  private startColorTransition(): void {
    if (this.prefersReducedMotion()) {
      return;
    }
    const root = this.document.documentElement;
    clearTimeout(this.transitionTimer);
    root.classList.add('fi-theme-switching');
    void root.offsetHeight;
    this.transitionTimer = setTimeout(() => {
      root.classList.remove('fi-theme-switching');
    }, 320);
  }
}
