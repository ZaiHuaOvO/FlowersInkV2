import { isPlatformBrowser } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  PLATFORM_ID,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzImageModule, NzImageService } from 'ng-zorro-antd/image';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { FlImgFadeDirective } from '../../../common_ui/fl_ui/fl-img-fade/fl-img-fade.directive';
import { FlTagDirective } from '../../../common_ui/fl_ui/fl-tag/fl-tag.directive';
import { previewImages } from '../../../shared/utils/image-preview.util';
import { deriveWebpVariants } from '../../../shared/utils/image-url.util';
import type { WorkShowcaseView } from '../../../shared/work/work.model';
import { isSafeMediaUrl } from '../../../shared/work/work-block.util';

const PORTRAIT_FALLBACK_RATIO = 2 / 3;
const LANDSCAPE_FALLBACK_RATIO = 16 / 9;
const STACKED_MEDIA_QUERY = '(max-width: 640px)';

/**
 * 作品展示共享骨架：只消费归一化后的 WorkShowcaseView，
 * 书 / 影视 / 游戏三个薄组件负责把各自的字段映射进来。
 * 样式统一在 common_ui/css/fi-work-showcase.css（全局，因为会挂在 <markdown> 注入的 DOM 里）。
 */
@Component({
  selector: 'flower-work-showcase',
  standalone: true,
  host: { class: 'fi-work-showcase-host' },
  imports: [
    NzIconModule,
    NzImageModule,
    NzTagModule,
    FlImgFadeDirective,
    FlTagDirective,
  ],
  templateUrl: './work-showcase.component.html',
})
export class WorkShowcaseComponent {
  readonly showcase = input<WorkShowcaseView | null>(null);
  readonly errorMessage = input<string | null>(null);

  private readonly platformId = inject(PLATFORM_ID);
  private readonly nzImageService = inject(NzImageService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);
  private resizeObserver: ResizeObserver | null = null;
  private layoutTimer: ReturnType<typeof setTimeout> | null = null;

  readonly view = computed(() => this.showcase());
  readonly imageFailed = signal(false);
  readonly usingFallback = signal(false);
  private readonly naturalRatio = signal<number | null>(null);
  readonly stacked = signal(false);

  readonly frameRatio = computed(() => {
    const ratio = this.naturalRatio();
    if (ratio) {
      return ratio;
    }
    return this.view()?.mediaShape === 'landscape'
      ? LANDSCAPE_FALLBACK_RATIO
      : PORTRAIT_FALLBACK_RATIO;
  });

  readonly kindLabel = computed(() => {
    switch (this.view()?.kind) {
      case 'book':
        return '书籍';
      case 'movie':
        return '电影';
      case 'anime':
        return '动漫';
      case 'game':
        return '游戏';
      default:
        return '作品';
    }
  });

  readonly groupAriaLabel = computed(() => {
    const item = this.view();
    return item ? `${this.kindLabel()}《${item.title}》` : '作品展示';
  });

  readonly mediaSrc = computed(() => {
    const item = this.view();
    if (!item?.mediaUrl || !isSafeMediaUrl(item.mediaUrl)) {
      return '';
    }
    if (this.usingFallback()) {
      return item.mediaUrl;
    }
    const { display } = deriveWebpVariants(item.mediaUrl);
    return display || item.mediaUrl;
  });

  readonly previewSrc = computed(() => {
    const item = this.view();
    if (!item?.mediaUrl || !isSafeMediaUrl(item.mediaUrl)) {
      return '';
    }
    if (this.usingFallback()) {
      return item.mediaUrl;
    }
    const { zoom } = deriveWebpVariants(item.mediaUrl);
    return zoom || item.mediaUrl;
  });

  readonly hasMedia = computed(() => !!this.mediaSrc() && !this.imageFailed());

  readonly mediaAlt = computed(() => {
    const item = this.view();
    return item ? `《${item.title}》${item.mediaLabel}` : '';
  });

  readonly previewAriaLabel = computed(() => {
    const item = this.view();
    return item ? `查看《${item.title}》${item.mediaLabel}大图` : '查看大图';
  });

  readonly placeholderInitial = computed(() => {
    const title = this.view()?.title ?? '';
    return Array.from(title)[0] ?? '作';
  });

  readonly placeholderText = computed(() => {
    const item = this.view();
    return item ? `${item.mediaLabel}暂不可用` : '封面暂不可用';
  });

  constructor() {
    afterNextRender(() => {
      if (!isPlatformBrowser(this.platformId)) {
        return;
      }
      this.syncRatioFromImage();
      this.scheduleLayoutCheck();
      const hostElement = this.host.nativeElement;
      if (typeof ResizeObserver !== 'undefined') {
        this.resizeObserver = new ResizeObserver(() => this.scheduleLayoutCheck());
        this.resizeObserver.observe(hostElement);
      }
      window.addEventListener('resize', this.onWindowResize, { passive: true });
    });

    this.destroyRef.onDestroy(() => {
      this.resizeObserver?.disconnect();
      this.resizeObserver = null;
      if (isPlatformBrowser(this.platformId)) {
        window.removeEventListener('resize', this.onWindowResize);
      }
      if (this.layoutTimer !== null) {
        clearTimeout(this.layoutTimer);
        this.layoutTimer = null;
      }
    });
  }

  onImageLoad(event: Event): void {
    const image = event.target as HTMLImageElement | null;
    this.applyNaturalSize(image);
  }

  onImageError(): void {
    const item = this.view();
    if (!item?.mediaUrl) {
      this.failImage();
      return;
    }
    const { display } = deriveWebpVariants(item.mediaUrl);
    if (!this.usingFallback() && display && display !== item.mediaUrl) {
      this.usingFallback.set(true);
      return;
    }
    this.failImage();
  }

  openPreview(image: HTMLImageElement): void {
    const item = this.view();
    if (
      !item ||
      !item.mediaUrl ||
      this.imageFailed() ||
      !isPlatformBrowser(this.platformId)
    ) {
      return;
    }
    const maxWidth = window.innerWidth * 1.2;
    const maxHeight = window.innerHeight * 1.2;
    const naturalWidth = image.naturalWidth || maxWidth;
    const naturalHeight = image.naturalHeight || maxHeight;
    const zoom = Math.min(maxWidth / naturalWidth, maxHeight / naturalHeight, 1);
    previewImages(
      this.nzImageService,
      [{ src: this.previewSrc(), alt: this.mediaAlt() }],
      {
        nzZoom: Math.round(zoom * 100) / 100,
        nzRotate: 0,
      },
    );
  }

  private failImage(): void {
    this.imageFailed.set(true);
    this.naturalRatio.set(null);
    this.scheduleLayoutCheck();
  }

  private syncRatioFromImage(): void {
    const image = this.host.nativeElement.querySelector<HTMLImageElement>(
      'img.fi-work-cover',
    );
    if (!image || !image.complete) {
      return;
    }
    this.applyNaturalSize(image);
  }

  private applyNaturalSize(image: HTMLImageElement | null): void {
    if (!image?.naturalWidth || !image.naturalHeight) {
      return;
    }
    const ratio =
      Math.round((image.naturalWidth / image.naturalHeight) * 1000000) / 1000000;
    if (this.naturalRatio() === ratio) {
      return;
    }
    this.naturalRatio.set(ratio);
    this.scheduleLayoutCheck();
  }

  private readonly onWindowResize = (): void => {
    if (this.stacked()) {
      this.stacked.set(false);
    }
    this.scheduleLayoutCheck();
  };

  private scheduleLayoutCheck(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    if (this.layoutTimer !== null) {
      clearTimeout(this.layoutTimer);
    }
    // 等 Angular 完成本轮渲染与浏览器重排后再测量，避免拿旧尺寸误判
    this.layoutTimer = setTimeout(() => {
      this.layoutTimer = null;
      this.checkOverflow();
    }, 60);
  }

  private checkOverflow(): void {
    if (this.stacked() || window.matchMedia(STACKED_MEDIA_QUERY).matches) {
      return;
    }
    const root = this.host.nativeElement.querySelector<HTMLElement>(
      '.fi-work-showcase',
    );
    const frame = root?.querySelector<HTMLElement>('.fi-work-media-frame');
    const body = root?.querySelector<HTMLElement>('.fi-work-body');
    if (!root || !frame || !body) {
      return;
    }
    const frameHeight = frame.getBoundingClientRect().height;
    const bodyHeight = body.getBoundingClientRect().height;
    if (frameHeight > 0 && bodyHeight > frameHeight + 0.5) {
      this.stacked.set(true);
    }
  }
}
