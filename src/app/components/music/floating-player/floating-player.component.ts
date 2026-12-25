import {
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  Injector,
  ViewChild,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { MusicPlayerService } from '../../../services/music-player.service';
import { MusicProgressComponent } from '../music-progress/music-progress.component';

type FloatingPlacement = 'beside' | 'above';

/**
 * 全站悬浮迷你播放器：只在用户主动选歌后出现。
 * 三种形态：完整面板 → 横条 → 迷你圆角方块（外圈为播放进度）。
 * 首次播放与移出后自动收成方块，鼠标移入 / 触摸点击方块展开成横条；
 * 收起不改变播放状态，关闭则由服务停止音频并清空当前歌曲。
 */
@Component({
  selector: 'flower-floating-player',
  standalone: true,
  imports: [NzIconModule, MusicProgressComponent],
  template: `
    @if (music.track(); as item) {
      <div
        #floatingRoot
        class="fi-floating"
        [class.fi-floating--mini]="isMini()"
        [class.fi-floating--expanded]="music.expanded()"
        [class.fi-floating--above]="placement() === 'above'"
        [class.fi-floating--compact]="isCompactBar()"
        [class.fi-floating--dragged]="dragPos() !== null"
        [class.fi-floating--dragging]="dragging()"
        [class.fi-floating--pinned]="pinned()"
        [style.right.px]="dragPos()?.right ?? null"
        [style.bottom.px]="dragPos()?.bottom ?? null"
        [style.--fi-floating-bar-w]="barWidthPx()"
        [style.--fi-floating-panel-height]="panelHeightPx()"
        role="region"
        aria-label="花墨悬浮播放器"
        (keydown.escape)="onEscape($event)"
        (pointerenter)="onPointerEnter($event)"
        (pointerleave)="onPointerLeave($event)"
        (pointerdown)="onPointerDown()"
        (focusin)="onFocusIn()"
        (focusout)="onFocusOut()"
      >
        <div class="fi-floating__surface">
        <div
          class="fi-floating__bar-wrap"
          [class.fi-floating__bar-wrap--hidden]="!isBar()"
          [attr.inert]="isBar() ? null : ''"
          [attr.aria-hidden]="isBar() ? null : 'true'"
        >
          <div class="fi-floating__bar-clip">
            <div class="fi-floating__bar" (pointerdown)="onDragStart($event)">
              <img
                class="fi-music-cover fi-floating__cover"
                [src]="item.cover"
                alt=""
                loading="lazy"
                decoding="async"
                draggable="false"
              />
              <div class="fi-floating__info">
                <div class="fi-floating__title">{{ item.title }}</div>
                <div
                  class="fi-floating__sub"
                  [class.fi-floating__sub--error]="music.status() === 'error'"
                >
                  {{ collapsedSub() }}
                </div>
              </div>

              <button
                #barPlayBtn
                type="button"
                class="fi-music-round"
                (click)="music.togglePlayback()"
                [attr.aria-label]="playAriaLabel()"
              >
                @if (music.status() === 'loading') {
                  <span class="fi-music-spinner" aria-hidden="true"></span>
                } @else if (music.status() === 'playing') {
                  <span
                    nz-icon
                    nzType="pause"
                    nzTheme="outline"
                    aria-hidden="true"
                  ></span>
                } @else if (
                  music.status() === 'ended' || music.status() === 'error'
                ) {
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

              <button
                #expandBtn
                type="button"
                class="fi-music-iconbtn"
                aria-label="展开播放器"
                (click)="expand()"
              >
                <span
                  nz-icon
                  nzType="up"
                  nzTheme="outline"
                  aria-hidden="true"
                ></span>
              </button>
            </div>
          </div>
        </div>

        <div
          class="fi-floating__mini-wrap"
          [class.fi-floating__mini-wrap--shown]="isMini()"
          [attr.inert]="isMini() ? null : ''"
          [attr.aria-hidden]="isMini() ? null : 'true'"
        >
          <div class="fi-floating__mini-clip">
            <button
              type="button"
              class="fi-floating__mini"
              [attr.aria-label]="miniAriaLabel()"
              (click)="onMiniClick()"
            >
              <svg
                class="fi-floating__mini-ring"
                viewBox="0 0 75 75"
                aria-hidden="true"
                focusable="false"
              >
                <rect
                  class="fi-floating__mini-track"
                  x="2"
                  y="2"
                  width="71"
                  height="71"
                  rx="17"
                  fill="none"
                  stroke-width="3"
                  [attr.pathLength]="100"
                ></rect>
                <rect
                  class="fi-floating__mini-progress"
                  x="2"
                  y="2"
                  width="71"
                  height="71"
                  rx="17"
                  fill="none"
                  stroke-width="3"
                  stroke-linecap="round"
                  [attr.pathLength]="100"
                  [style.stroke-dashoffset]="miniRingOffset()"
                ></rect>
              </svg>
              <span class="fi-floating__mini-cover">
                <img
                  class="fi-music-cover"
                  [src]="item.cover"
                  alt=""
                  loading="lazy"
                  decoding="async"
                  draggable="false"
                />
              </span>
            </button>
          </div>
        </div>

        <div
          class="fi-floating__panel-wrap"
          [class.fi-floating__panel-wrap--shown]="music.expanded()"
          [attr.inert]="music.expanded() ? null : ''"
          [attr.aria-hidden]="music.expanded() ? null : 'true'"
        >
          <div class="fi-floating__panel-clip">
            <div class="fi-floating__panel">
              <div
                class="fi-floating__head"
                (pointerdown)="onDragStart($event)"
              >
                <button
                  type="button"
                  class="fi-music-iconbtn fi-floating__pin"
                  [class.fi-floating__pin--active]="pinned()"
                  [attr.aria-pressed]="pinned()"
                  [attr.aria-label]="
                    pinned() ? '取消固定播放器' : '固定播放器'
                  "
                  [attr.title]="pinned() ? '取消固定' : '固定显示'"
                  (click)="togglePin()"
                >
                  @if (pinned()) {
                    <span
                      nz-icon
                      nzType="pushpin"
                      nzTheme="fill"
                      aria-hidden="true"
                    ></span>
                  } @else {
                    <span
                      nz-icon
                      nzType="pushpin"
                      nzTheme="outline"
                      aria-hidden="true"
                    ></span>
                  }
                </button>
                <div class="fi-floating__head-actions">
                  <button
                    #collapseBtn
                    type="button"
                    class="fi-music-iconbtn"
                    aria-label="收起播放器"
                    aria-expanded="true"
                    (click)="collapse()"
                  >
                    <span
                      nz-icon
                      nzType="down"
                      nzTheme="outline"
                      aria-hidden="true"
                    ></span>
                  </button>
                  <button
                    type="button"
                    class="fi-music-iconbtn fi-music-iconbtn--close"
                    aria-label="关闭播放器"
                    (click)="closePlayer()"
                  >
                    <span
                      nz-icon
                      nzType="close"
                      nzTheme="outline"
                      aria-hidden="true"
                    ></span>
                  </button>
                </div>
              </div>

              <div class="fi-floating__stage">
                <div class="fi-music-sleeve fi-music-sleeve--float">
                  <img
                    class="fi-music-cover fi-music-cover--float"
                    [src]="item.cover"
                    alt=""
                    loading="lazy"
                    decoding="async"
                    draggable="false"
                  />
                </div>
              </div>

              <div class="fi-floating__meta">
                <div class="fi-floating__title fi-floating__title--full">
                  {{ item.title }}
                </div>
                <div class="fi-floating__artist">{{ item.artist }}</div>
                @if (item.album) {
                  <div class="fi-floating__album">{{ item.album }}</div>
                }
              </div>

              @if (music.status() === 'error') {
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
                    <span class="fi-music-error-text">{{
                      music.errorMessage()
                    }}</span>
                  </div>
                </div>
              }

              <flower-music-progress
                [label]="item.title"
              ></flower-music-progress>

              <div class="fi-floating__actions">
                <button
                  type="button"
                  class="fi-music-round fi-music-round--lg"
                  (click)="music.togglePlayback()"
                  [attr.aria-label]="playAriaLabel()"
                >
                  @if (music.status() === 'loading') {
                    <span class="fi-music-spinner" aria-hidden="true"></span>
                  } @else if (music.status() === 'playing') {
                    <span
                      nz-icon
                      nzType="pause"
                      nzTheme="outline"
                      aria-hidden="true"
                    ></span>
                  } @else if (
                    music.status() === 'ended' || music.status() === 'error'
                  ) {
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

                @if (item.platformUrl && music.status() === 'error') {
                  <a
                    class="fi-music-source"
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
        </div>

        <button
          type="button"
          class="fi-floating__close"
          aria-label="关闭播放器"
          [attr.tabindex]="music.expanded() ? -1 : 0"
          (click)="closePlayer()"
        >
          <span
            nz-icon
            nzType="close"
            nzTheme="outline"
            aria-hidden="true"
          ></span>
        </button>

        <span class="fi-music-sr" aria-live="polite" aria-atomic="true">{{
          liveMessage()
        }}</span>
      </div>
    }
  `,
})
export class FloatingPlayerComponent {
  readonly music = inject(MusicPlayerService);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);

  @ViewChild('expandBtn') private expandBtn?: ElementRef<HTMLButtonElement>;
  @ViewChild('barPlayBtn')
  private barPlayBtn?: ElementRef<HTMLButtonElement>;
  @ViewChild('collapseBtn') private collapseBtn?: ElementRef<HTMLButtonElement>;
  @ViewChild('floatingRoot')
  private floatingRoot?: ElementRef<HTMLElement>;

  /** 桌面端拖动后的位置（以视口右边与底边为锚，三态切换时右边缘保持不动）；为空时使用默认位置 */
  readonly dragPos = signal<{ right: number; bottom: number } | null>(null);
  readonly dragging = signal(false);
  /** 完整面板被固定时禁止自动收起，直到用户取消固定、手动收起或切歌 */
  readonly pinned = signal(false);
  /** 桌面端默认在回到顶部左侧；放不下时移到回到顶部上方，避开正文列 */
  readonly placement = signal<FloatingPlacement>('beside');
  readonly barWidth = signal(340);
  readonly barWidthPx = computed(() => `${this.barWidth()}px`);
  /** 完整面板展开后的实测高度，用于外框高度连续形变（不用 auto 直接跳变） */
  readonly panelHeightState = signal(503);
  readonly panelHeightPx = computed(() => `${this.panelHeightState()}px`);

  readonly isMini = computed(
    () => this.music.minimized() && !this.music.expanded(),
  );
  readonly isBar = computed(
    () => !this.music.expanded() && !this.music.minimized(),
  );
  readonly isCompactBar = computed(() => this.barWidth() < 300);

  private dragStart: {
    pointerId: number;
    offsetX: number;
    offsetY: number;
    width: number;
    height: number;
  } | null = null;
  private readonly dragMargin = 12;
  private readonly besideGap = 16;
  private readonly minBarWidth = 230;
  private readonly autoMinimizeDelay = 4000;
  /** 完整面板不能一步缩成方块（会露出被裁空的白色面板），先收成横条再缩方块 */
  private readonly stagedMinimizeDelay = 340;
  private minimizeTimer: number | null = null;
  private stageTwoTimer: number | null = null;
  private pointerInside = false;
  private lastTrackKey: string | null = null;
  private placementObserver: MutationObserver | null = null;
  private placementRaf: number | null = null;
  private panelObserver: ResizeObserver | null = null;

  readonly collapsedSub = computed(() => {
    if (this.music.status() === 'error') {
      return '播放失败，点击重试';
    }
    return this.music.track()?.artist ?? '';
  });

  readonly miniAriaLabel = computed(() => {
    const title = this.music.track()?.title ?? '';
    return title ? `展开播放器：${title}` : '展开播放器';
  });

  readonly miniRingOffset = computed(() =>
    (100 - this.music.progressPercent()).toFixed(2),
  );

  readonly playAriaLabel = computed(() => {
    const title = this.music.track()?.title ?? '';
    switch (this.music.status()) {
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

  readonly liveMessage = computed(() => {
    const title = this.music.track()?.title ?? '';
    if (!title) {
      return '';
    }
    switch (this.music.status()) {
      case 'loading':
        return `${title} 正在加载`;
      case 'playing':
        return `正在播放 ${title}`;
      case 'paused':
        return `已暂停 ${title}`;
      case 'ended':
        return `${title} 播放结束`;
      case 'error':
        return `${title} 播放失败`;
      default:
        return '';
    }
  });

  constructor() {
    effect(() => {
      const key = this.music.track()?.key ?? null;
      if (key === this.lastTrackKey) {
        return;
      }
      this.lastTrackKey = key;
      this.clearMinimizeTimer();
      this.clearStageTwoTimer();
      this.pointerInside = false;
      this.pinned.set(false);
      if (!key) {
        this.panelObserver?.disconnect();
        this.panelObserver = null;
        this.panelHeightState.set(503);
        return;
      }
      // 首次播放或切歌：先显示横条，无人操作一段时间后自动缩成迷你方块
      afterNextRender(
        () => {
          this.observePanel();
          this.updatePlacement();
          this.clampDraggedIntoView(true);
          this.scheduleAutoMinimize();
        },
        { injector: this.injector },
      );
    });

    afterNextRender(
      () => {
        this.setupPlacementObserver();
      },
      { injector: this.injector },
    );

    this.destroyRef.onDestroy(() => {
      this.clearMinimizeTimer();
      this.clearStageTwoTimer();
      if (
        this.placementRaf !== null &&
        typeof cancelAnimationFrame === 'function'
      ) {
        cancelAnimationFrame(this.placementRaf);
      }
      this.placementObserver?.disconnect();
      this.panelObserver?.disconnect();
    });
  }

  expand(): void {
    if (!this.music.hasTrack()) {
      return;
    }
    this.clearMinimizeTimer();
    this.clearStageTwoTimer();
    this.music.setMinimized(false);
    this.music.setExpanded(true);
    afterNextRender(
      () => {
        this.updatePlacement();
        this.clampDraggedIntoView(true);
        this.collapseBtn?.nativeElement.focus({ preventScroll: true });
      },
      { injector: this.injector },
    );
  }

  collapse(): void {
    this.clearMinimizeTimer();
    this.clearStageTwoTimer();
    this.pinned.set(false);
    this.music.setExpanded(false);
    this.music.setMinimized(false);
    afterNextRender(
      () => {
        this.updatePlacement();
        this.clampDraggedIntoView(true);
        this.expandBtn?.nativeElement.focus({ preventScroll: true });
        this.scheduleAutoMinimize();
      },
      { injector: this.injector },
    );
  }

  onMiniClick(): void {
    this.expandMiniToBar(true);
  }

  togglePin(): void {
    if (!this.music.hasTrack()) {
      return;
    }
    const next = !this.pinned();
    this.pinned.set(next);
    if (next) {
      this.clearMinimizeTimer();
      this.clearStageTwoTimer();
      return;
    }
    this.scheduleAutoMinimize();
  }

  closePlayer(): void {
    this.clearMinimizeTimer();
    this.clearStageTwoTimer();
    this.pointerInside = false;
    this.dragStart = null;
    this.dragging.set(false);
    this.pinned.set(false);
    this.dragPos.set(null);
    this.music.close();
  }

  onEscape(event: Event): void {
    if (!this.music.expanded()) {
      return;
    }
    event.stopPropagation();
    this.collapse();
  }

  onPointerEnter(event: PointerEvent): void {
    if (event.pointerType && event.pointerType !== 'mouse') {
      return;
    }
    this.pointerInside = true;
    this.clearMinimizeTimer();
    this.clearStageTwoTimer();
    if (this.isMini()) {
      this.expandMiniToBar(false);
    }
  }

  onPointerLeave(event: PointerEvent): void {
    if (event.pointerType && event.pointerType !== 'mouse') {
      return;
    }
    this.pointerInside = false;
    if (this.music.hasTrack() && !this.isMini()) {
      this.scheduleAutoMinimize();
    }
  }

  onPointerDown(): void {
    if (!this.isMobileViewport()) {
      return;
    }
    if (this.isMini() || this.music.expanded()) {
      return;
    }
    // 触摸端在横条上的每次操作都重新计时，闲下来一段时间后收成方块
    this.clearMinimizeTimer();
    this.scheduleAutoMinimize();
  }

  onFocusIn(): void {
    if (this.isMobileViewport()) {
      return;
    }
    this.clearMinimizeTimer();
  }

  onFocusOut(): void {
    if (this.isMobileViewport()) {
      return;
    }
    Promise.resolve().then(() => {
      if (this.music.hasTrack() && !this.isMini()) {
        this.scheduleAutoMinimize();
      }
    });
  }

  onDragStart(event: PointerEvent): void {
    if (event.button !== 0 || this.isMobileViewport()) {
      return;
    }
    const target = event.target as HTMLElement | null;
    if (target?.closest('button, a, input, textarea, select')) {
      return;
    }
    const root = this.floatingRoot?.nativeElement;
    if (!root) {
      return;
    }
    const rect = root.getBoundingClientRect();
    this.clearMinimizeTimer();
    this.dragStart = {
      pointerId: event.pointerId,
      offsetX: event.clientX - rect.left,
      offsetY: event.clientY - rect.top,
      width: rect.width,
      height: rect.height,
    };
    this.dragging.set(true);
    event.preventDefault();
  }

  onDragMove(event: PointerEvent): void {
    const start = this.dragStart;
    if (
      !start ||
      event.pointerId !== start.pointerId ||
      typeof document === 'undefined'
    ) {
      return;
    }
    const viewportWidth = this.layoutViewportWidth();
    const viewportHeight = document.documentElement.clientHeight;
    const minTop = this.dragTopInset();
    const maxLeft = Math.max(
      this.dragMargin,
      viewportWidth - start.width - this.dragMargin,
    );
    const maxTop = Math.max(
      minTop,
      viewportHeight - start.height - this.dragMargin,
    );
    const top = this.clampValue(
      event.clientY - start.offsetY,
      minTop,
      maxTop,
    );
    const left = this.clampValue(
      event.clientX - start.offsetX,
      this.dragMargin,
      maxLeft,
    );
    this.dragPos.set({
      right: viewportWidth - left - start.width,
      bottom: viewportHeight - top - start.height,
    });
    event.preventDefault();
  }

  onDragEnd(event: PointerEvent): void {
    const start = this.dragStart;
    if (!start || event.pointerId !== start.pointerId) {
      return;
    }
    this.dragStart = null;
    this.dragging.set(false);
    if (!this.pointerInside && !this.isMini()) {
      this.scheduleAutoMinimize();
    }
  }

  @HostListener('window:pointermove', ['$event'])
  onWindowPointerMove(event: PointerEvent): void {
    if (this.dragStart) {
      this.onDragMove(event);
    }
  }

  @HostListener('window:pointerup', ['$event'])
  onWindowPointerUp(event: PointerEvent): void {
    this.onDragEnd(event);
  }

  @HostListener('window:pointercancel', ['$event'])
  onWindowPointerCancel(event: PointerEvent): void {
    this.onDragEnd(event);
  }

  @HostListener('window:blur')
  onWindowBlur(): void {
    this.dragStart = null;
    this.dragging.set(false);
  }

  @HostListener('window:resize')
  onWindowResize(): void {
    this.updatePlacement();
    if (!this.dragPos()) {
      return;
    }
    if (this.isMobileViewport()) {
      this.dragPos.set(null);
      return;
    }
    this.clampDraggedIntoView(true);
  }

  private expandMiniToBar(focusBar: boolean): void {
    if (!this.isMini()) {
      return;
    }
    this.clearMinimizeTimer();
    this.clearStageTwoTimer();
    this.music.setMinimized(false);
    afterNextRender(
      () => {
        this.updatePlacement();
        this.clampDraggedIntoView(true);
        if (focusBar) {
          const target =
            this.barPlayBtn?.nativeElement ?? this.expandBtn?.nativeElement;
          target?.focus({ preventScroll: true });
        }
        if (this.isMobileViewport()) {
          this.scheduleAutoMinimize();
        }
      },
      { injector: this.injector },
    );
  }

  private minimize(): void {
    if (!this.music.hasTrack() || this.isMini() || this.pinned()) {
      return;
    }
    this.clearMinimizeTimer();
    if (this.music.expanded()) {
      const reduced =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.music.setExpanded(false);
      this.music.setMinimized(false);
      afterNextRender(
        () => {
          this.updatePlacement();
          this.clampDraggedIntoView(true);
        },
        { injector: this.injector },
      );
      if (reduced) {
        this.minimizeToMini();
        return;
      }
      this.clearStageTwoTimer();
      this.stageTwoTimer = window.setTimeout(() => {
        this.stageTwoTimer = null;
        if (
          this.music.hasTrack() &&
          !this.music.expanded() &&
          !this.isMini()
        ) {
          this.minimizeToMini();
        }
      }, this.stagedMinimizeDelay);
      return;
    }
    this.minimizeToMini();
  }

  private minimizeToMini(): void {
    if (!this.music.hasTrack() || this.isMini() || this.pinned()) {
      return;
    }
    this.clearMinimizeTimer();
    this.music.setMinimized(true);
    this.music.setExpanded(false);
    afterNextRender(
      () => {
        this.updatePlacement();
        this.clampDraggedIntoView(true);
      },
      { injector: this.injector },
    );
  }

  private clearStageTwoTimer(): void {
    if (this.stageTwoTimer !== null) {
      window.clearTimeout(this.stageTwoTimer);
      this.stageTwoTimer = null;
    }
  }

  private scheduleAutoMinimize(): void {
    this.clearMinimizeTimer();
    if (!this.music.hasTrack() || this.isMini() || this.pinned()) {
      return;
    }
    if (typeof window === 'undefined') {
      return;
    }
    if (this.isMobileViewport() && this.music.expanded()) {
      return;
    }
    this.minimizeTimer = window.setTimeout(() => {
      this.minimizeTimer = null;
      if (!this.music.hasTrack() || this.isMini()) {
        return;
      }
      if (this.isMobileViewport()) {
        if (this.music.expanded()) {
          return;
        }
      } else if (
        this.pointerInside ||
        this.dragging() ||
        this.hasKeyboardFocus()
      ) {
        return;
      }
      this.minimize();
    }, this.autoMinimizeDelay);
  }

  private clearMinimizeTimer(): void {
    if (this.minimizeTimer !== null) {
      window.clearTimeout(this.minimizeTimer);
      this.minimizeTimer = null;
    }
  }

  private hasKeyboardFocus(): boolean {
    if (typeof document === 'undefined') {
      return false;
    }
    const active = document.activeElement as HTMLElement | null;
    const root = this.floatingRoot?.nativeElement;
    if (!active || !root || !root.contains(active)) {
      return false;
    }
    try {
      return active.matches(':focus-visible');
    } catch {
      return false;
    }
  }

  private observePanel(): void {
    this.panelObserver?.disconnect();
    this.panelObserver = null;
    if (
      typeof ResizeObserver === 'undefined' ||
      typeof document === 'undefined'
    ) {
      return;
    }
    const root = this.floatingRoot?.nativeElement;
    const panel = root?.querySelector<HTMLElement>('.fi-floating__panel');
    if (!panel) {
      return;
    }
    const measure = () => {
      const height = panel.getBoundingClientRect().height;
      if (height > 0 && Math.abs(height - this.panelHeightState()) > 0.5) {
        this.panelHeightState.set(Math.round(height * 100) / 100);
      }
    };
    measure();
    this.panelObserver = new ResizeObserver(measure);
    this.panelObserver.observe(panel);
  }

  private setupPlacementObserver(): void {
    if (
      typeof MutationObserver === 'undefined' ||
      typeof document === 'undefined'
    ) {
      return;
    }
    this.placementObserver = new MutationObserver((records) => {
      const relevant = records.some(
        (record) => !this.isInsideMusicHost(record.target),
      );
      if (relevant) {
        this.schedulePlacementUpdate();
      }
    });
    this.placementObserver.observe(document.body, {
      childList: true,
      subtree: true,
    });
    if (document.fonts?.ready) {
      document.fonts.ready
        .then(() => this.schedulePlacementUpdate())
        .catch(() => undefined);
    }
  }

  private isInsideMusicHost(node: Node): boolean {
    const element = node instanceof Element ? node : node.parentElement;
    return !!element?.closest('flower-music-host');
  }

  private schedulePlacementUpdate(): void {
    if (this.placementRaf !== null) {
      return;
    }
    if (typeof requestAnimationFrame === 'undefined') {
      this.updatePlacement();
      return;
    }
    this.placementRaf = requestAnimationFrame(() => {
      this.placementRaf = null;
      this.updatePlacement();
    });
  }

  /**
   * 桌面端让播放器避开正文列（#currentAnchor）：
   * 默认落在回到顶部左侧；如果会压到正文，就整体移到回到顶部上方，
   * 横条宽度按正文右边缘到视口右边缘的剩余空间收缩。
   */
  private updatePlacement(): void {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }
    if (this.isMobileViewport()) {
      if (this.placement() !== 'beside') {
        this.placement.set('beside');
      }
      if (this.barWidth() !== 340) {
        this.barWidth.set(340);
      }
      return;
    }
    const viewportWidth = this.layoutViewportWidth();
    const article = document.querySelector<HTMLElement>('#currentAnchor');
    let exclusionRight = 0;
    if (article) {
      const rect = article.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        exclusionRight = rect.right;
      }
    }
    const backTop = document.querySelector<HTMLElement>('.back-top');
    let backTopRight = 96;
    let backTopWidth = 75;
    if (backTop) {
      const parsedRight = Number.parseFloat(
        getComputedStyle(backTop).insetInlineEnd,
      );
      if (Number.isFinite(parsedRight)) {
        backTopRight = parsedRight;
      }
      if (backTop.offsetWidth > 0) {
        backTopWidth = backTop.offsetWidth;
      }
    }
    const besideLeft =
      viewportWidth - backTopRight - backTopWidth - this.besideGap - 340;
    const besideFits = exclusionRight <= 0 || besideLeft >= exclusionRight + 8;
    if (besideFits) {
      if (this.placement() !== 'beside') {
        this.placement.set('beside');
      }
      if (this.barWidth() !== 340) {
        this.barWidth.set(340);
      }
      return;
    }
    const aboveRight = 12;
    const available = Math.floor(
      viewportWidth - aboveRight - exclusionRight - 12,
    );
    if (available < this.minBarWidth) {
      if (this.placement() !== 'beside') {
        this.placement.set('beside');
      }
      if (this.barWidth() !== 340) {
        this.barWidth.set(340);
      }
      return;
    }
    const width = Math.min(340, available);
    if (this.placement() !== 'above') {
      this.placement.set('above');
    }
    if (this.barWidth() !== width) {
      this.barWidth.set(width);
    }
  }

  private clampDraggedIntoView(useTargetSize = false): void {
    const pos = this.dragPos();
    const root = this.floatingRoot?.nativeElement;
    if (!pos || !root || typeof document === 'undefined') {
      return;
    }
    const rect = root.getBoundingClientRect();
    const target = useTargetSize ? this.targetRootSize(root) : null;
    const width = target?.width ?? rect.width;
    const height = target?.height ?? rect.height;
    const viewportWidth = this.layoutViewportWidth();
    const viewportHeight = document.documentElement.clientHeight;
    const minTop = this.dragTopInset();
    const maxLeft = Math.max(
      this.dragMargin,
      viewportWidth - width - this.dragMargin,
    );
    const maxBottom = Math.max(
      this.dragMargin,
      viewportHeight - height - minTop,
    );
    const left = this.clampValue(
      viewportWidth - pos.right - width,
      this.dragMargin,
      maxLeft,
    );
    const right = viewportWidth - left - width;
    const bottom = this.clampValue(
      pos.bottom,
      this.dragMargin,
      maxBottom,
    );
    if (right !== pos.right || bottom !== pos.bottom) {
      this.dragPos.set({ right, bottom });
    }
  }

  /** 状态过渡刚开始时根元素还是旧尺寸，用目标尺寸计算拖动后的边界 */
  private targetRootSize(root: HTMLElement): {
    width: number;
    height: number;
  } {
    const viewportWidth = this.layoutViewportWidth();
    const expanded = this.music.expanded();
    const mini = this.isMini();
    let width: number;
    if (expanded) {
      width = Math.min(380, viewportWidth - 40);
    } else if (mini) {
      width = 75;
    } else if (this.isMobileViewport()) {
      width = root.getBoundingClientRect().width;
    } else {
      width = Math.min(this.barWidth(), viewportWidth - 40);
    }
    const selector = expanded
      ? '.fi-floating__panel'
      : mini
        ? '.fi-floating__mini'
        : '.fi-floating__bar';
    const content = root.querySelector<HTMLElement>(selector);
    const fallbackHeight = expanded ? 503 : mini ? 75 : 68;
    const height = content?.offsetHeight || fallbackHeight;
    return { width, height };
  }

  private dragTopInset(): number {
    if (typeof document === 'undefined') {
      return this.dragMargin;
    }
    const header = document.querySelector<HTMLElement>('.app-header');
    if (!header) {
      return this.dragMargin;
    }
    const style = getComputedStyle(header);
    if (style.position !== 'fixed' && style.position !== 'sticky') {
      return this.dragMargin;
    }
    return Math.max(
      this.dragMargin,
      header.getBoundingClientRect().bottom + this.dragMargin,
    );
  }

  private isMobileViewport(): boolean {
    return (
      typeof window !== 'undefined' &&
      window.matchMedia('(max-width: 768px)').matches
    );
  }

  /** 固定定位的可用宽度（不含纵向滚动条），用回到顶部反推，避免 clientWidth 在不同环境下含滚动条 */
  private layoutViewportWidth(): number {
    if (typeof document === 'undefined') {
      return 0;
    }
    const backTop = document.querySelector<HTMLElement>('.back-top');
    if (backTop) {
      const inset = Number.parseFloat(
        getComputedStyle(backTop).insetInlineEnd,
      );
      const rect = backTop.getBoundingClientRect();
      if (Number.isFinite(inset) && rect.width > 0) {
        const width = rect.right + inset;
        if (width > 0) {
          return width;
        }
      }
    }
    return document.documentElement.clientWidth;
  }

  private clampValue(value: number, min: number, max: number): number {
    return Math.min(Math.max(value, min), max);
  }
}
