import { DatePipe, DOCUMENT, isPlatformBrowser } from '@angular/common';
import {
  Component,
  OnDestroy,
  OnInit,
  PLATFORM_ID,
  inject,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { NzFlexModule } from 'ng-zorro-antd/flex';
import { NzTypographyModule } from 'ng-zorro-antd/typography';
import { QuickUp, SlowUp } from '../../common_ui/animations/animation';
import { FlCardDirective } from '../../common_ui/fl_ui/fl-card/fl-card.directive';
import { FlErrorStateComponent } from '../../common_ui/fl_ui/fl-error-state/fl-error-state.component';
import { LinkService } from '../link/link.service';

interface FriendArticleItem {
  title: string;
  link: string;
  source: string;
  sourceUrl: string;
  publishDate: string;
  summary?: string;
  sourceAvatar?: string;
  sourceFavicon?: string;
}

interface FriendArticlePayload {
  data?: FriendArticleItem[];
  refreshing?: boolean;
}

/**
 * 「友圈」——好朋友们的文章。
 *
 * 数据是 API 的 RSS 快照：每个源只取最新 5 篇，合并后按发布时间倒序，
 * 请求路径上不抓外部 feed。页面只做展示与跳转，点击文章走全站外链确认。
 */
@Component({
  selector: 'flower-circle',
  standalone: true,
  imports: [
    DatePipe,
    RouterLink,
    NzFlexModule,
    NzTypographyModule,
    FlCardDirective,
    FlErrorStateComponent,
  ],
  templateUrl: './circle.component.html',
  styleUrls: ['../link/link-shared.css', './circle.component.css'],
  animations: [QuickUp, SlowUp],
})
export class CircleComponent implements OnInit, OnDestroy {
  private readonly document = inject(DOCUMENT);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly link = inject(LinkService);

  loading = true;
  loadError = false;
  /** 先等 600ms：加载够快时不要闪一下骨架又换成内容 */
  showSkeleton = false;
  /** 数据到位那一刻才开启列表淡入，页面首帧不加 */
  revealed = false;
  articles: FriendArticleItem[] = [];
  skeletonCards = [1, 2, 3, 4, 5];

  hoveredArticle: FriendArticleItem | null = null;
  focusedArticle: FriendArticleItem | null = null;

  private requestToken = 0;
  private skeletonTimer?: ReturnType<typeof setTimeout>;
  private emptyRetryTimer?: ReturnType<typeof setTimeout>;
  private emptyRetryCount = 0;

  get activeArticle(): FriendArticleItem | null {
    return this.hoveredArticle ?? this.focusedArticle;
  }

  ngOnInit(): void {
    this.load();
    this.injectJsonLd();

    if (isPlatformBrowser(this.platformId)) {
      const view = this.document.defaultView;
      // 点开文章去了新标签页再回来时，指针不会补发 mousemove / mouseleave，
      // 高亮会停在离开前那一条上，所以离开窗口或切回时都清一次。
      view?.addEventListener('blur', this.clearHover);
      view?.addEventListener('focus', this.clearHover);
      this.document.addEventListener('visibilitychange', this.onVisibilityChange);
      this.document.addEventListener('mouseout', this.onPointerLeaveWindow);
    }
  }

  ngOnDestroy(): void {
    // 还在路上的响应回来时不要再改已销毁组件的状态
    this.requestToken++;
    const view = this.document.defaultView;
    view?.removeEventListener('blur', this.clearHover);
    view?.removeEventListener('focus', this.clearHover);
    this.document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.document.removeEventListener('mouseout', this.onPointerLeaveWindow);
    this.clearTimer(this.skeletonTimer);
    this.clearTimer(this.emptyRetryTimer);
  }

  private readonly clearHover = (): void => {
    this.hoveredArticle = null;
  };

  private readonly onVisibilityChange = (): void => {
    if (this.document.hidden) {
      this.clearHover();
    }
  };

  private readonly onPointerLeaveWindow = (event: MouseEvent): void => {
    // relatedTarget 为空 = 指针直接移出了整个窗口
    if (!event.relatedTarget) {
      this.clearHover();
    }
  };

  onArticleEnter(article: FriendArticleItem): void {
    if (this.isHoverCapable()) {
      this.hoveredArticle = article;
    }
  }

  onArticleFocus(article: FriendArticleItem, event: FocusEvent): void {
    this.focusedArticle = this.isKeyboardFocus(event) ? article : null;
  }

  /**
   * 鼠标点出来的焦点不算「选中」——否则点完再挪开鼠标，
   * 焦点还留在链接上，那一格的高亮会一直挂着。
   */
  private isKeyboardFocus(event: FocusEvent): boolean {
    const target = event.target as HTMLElement | null;
    return target?.matches(':focus-visible') === true;
  }

  onListFocusOut(event: FocusEvent): void {
    const list = event.currentTarget as HTMLElement;
    const next = event.relatedTarget as Node | null;
    if (!next || !list.contains(next)) {
      this.focusedArticle = null;
    }
  }

  private isHoverCapable(): boolean {
    return (
      isPlatformBrowser(this.platformId) &&
      window.matchMedia?.('(hover: hover) and (pointer: fine)').matches === true
    );
  }

  reload(): void {
    this.emptyRetryCount = 0;
    this.load();
  }

  private load(): void {
    const token = ++this.requestToken;
    this.clearTimer(this.skeletonTimer);
    this.clearTimer(this.emptyRetryTimer);
    this.loading = true;
    this.loadError = false;
    this.showSkeleton = false;
    this.revealed = false;
    this.scheduleSkeleton();

    this.link.getFriendArticles().subscribe({
      next: (res: any) => {
        if (token !== this.requestToken) {
          return;
        }

        const payload = (res?.data ?? {}) as FriendArticlePayload;
        this.articles = payload.data ?? [];
        this.loading = false;
        this.showSkeleton = false;
        this.clearTimer(this.skeletonTimer);
        this.revealed = this.articles.length > 0;
        this.scheduleEmptyRetry(payload);
      },
      error: () => {
        if (token !== this.requestToken) {
          return;
        }
        this.loading = false;
        this.showSkeleton = false;
        this.clearTimer(this.skeletonTimer);
        this.loadError = true;
      },
    });
  }

  private scheduleSkeleton(): void {
    this.skeletonTimer = setTimeout(() => {
      if (this.loading && !this.articles.length) {
        this.showSkeleton = true;
      }
    }, 600);
  }

  /**
   * 快照为空且服务器正在抓取时，安静地再问几次。
   * 只请求自己的 API，不会打外部站点。
   */
  private scheduleEmptyRetry(payload: FriendArticlePayload): void {
    if (!payload.refreshing || this.articles.length || this.emptyRetryCount >= 3) {
      return;
    }

    this.emptyRetryCount += 1;
    this.clearTimer(this.emptyRetryTimer);
    this.emptyRetryTimer = setTimeout(() => {
      this.emptyRetryTimer = undefined;
      this.load();
    }, 8000);
  }

  private clearTimer(timer?: ReturnType<typeof setTimeout>): void {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }

  private injectJsonLd(): void {
    if (!isPlatformBrowser(this.platformId)) return;

    const jsonLd = {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: '友圈 | 花墨',
      description: '好朋友们的文章，每个人展示最新的 5 篇。',
      url: 'https://flowersink.com/circle',
    };

    const script = this.document.createElement('script');
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify(jsonLd);
    script.id = 'circle-jsonld';
    const existing = this.document.getElementById('circle-jsonld');
    if (existing) existing.remove();
    this.document.head.appendChild(script);
  }
}
