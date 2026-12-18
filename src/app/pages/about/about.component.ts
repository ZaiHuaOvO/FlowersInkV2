import {
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  AfterViewInit,
  OnDestroy,
  NgZone,
  PLATFORM_ID,
  ViewChild,
} from '@angular/core';
import { DatePipe, isPlatformBrowser } from '@angular/common';
import { Router } from '@angular/router';
import { MarkdownModule } from 'ngx-markdown';
import { NzFlexModule } from 'ng-zorro-antd/flex';
import { NzImageModule, NzImageService } from 'ng-zorro-antd/image';
import { NzModalModule, NzModalService } from 'ng-zorro-antd/modal';
import { NzSpinModule } from 'ng-zorro-antd/spin';
import { EditMessageComponent } from '../../components/about/edit-message/edit-message.component';
import {
  EditMessageDialogComponent,
  type MessageEditResult,
} from '../../components/about/edit-message-dialog/edit-message-dialog.component';
import { GithubContributionsComponent } from '../../components/about/github-contributions/github-contributions.component';
import { AboutService } from './about.service';
import type { MessageItem } from './message.model';
import { WindowService } from '../../services/window.service';
import { ExternalLinkService } from '../../services/external-link.service';
import { ensureMarkdownRuntimeLoaded } from '../../shared/utils/markdown-runtime-loader.util';
import {
  enhanceMarkdownComponents,
  openMarkdownImagePreview,
} from '../../shared/markdown-components/markdown-components';
import { FlErrorStateComponent } from '../../common_ui/fl_ui/fl-error-state/fl-error-state.component';

interface NavItem {
  id: string;
  label: string;
}

/** 纸张色调，色值落在 fi-tokens.css 的 --fi-note-paper-* */
type NotePaper = 'cream' | 'apricot' | 'blush' | 'oat' | 'sage';

/** 固定方式：图钉 / 胶带 / 回形针，一张便签只取一种 */
type NoteStyle = 'pin' | 'tape' | 'clip';

/** 便签的外观全部由留言 id 派生，保证同一条留言在任何时候都是同一个样子 */
interface NoteLook {
  paper: NotePaper;
  style: NoteStyle;
  tilt: string;
  offset: string;
  pinX: string;
  tapeAngle: string;
  delay: string;
}

interface WallNote {
  item: MessageItem;
  look: NoteLook;
}

/** 滚动高亮的判定线：标题顶边进到这条线以上就算「当前区块」 */
const ACTIVE_LINE = 120;

@Component({
  selector: 'flower-about',
  standalone: true,
  imports: [
    MarkdownModule,
    NzFlexModule,
    NzImageModule,
    NzModalModule,
    NzSpinModule,
    DatePipe,
    EditMessageComponent,
    GithubContributionsComponent,
    FlErrorStateComponent,
  ],
  templateUrl: './about.component.html',
  styleUrl: './about.component.css',
})
export class AboutComponent implements AfterViewInit, OnDestroy {
  private readonly destroyRef = inject(DestroyRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly router = inject(Router);
  private readonly nzImageService = inject(NzImageService);

  isMobile = signal<boolean>(false);

  /** 关于页正文（Markdown），整页内容都由后台编辑 */
  markdownContent = '';
  loadingMarkdown = true;
  loadError = false;
  markdownReady = false;
  /** 正文落地后才给容器加淡入类，避免和页面入场叠加 */
  contentRevealed = false;

  /** Prism / ClipboardJS 的加载 Promise，正文落地前要先 await 它 */
  private markdownRuntime?: Promise<void>;

  /** 左侧导航：完全由 markdown 渲染出的 h1/h2 派生，后台加一节就多一项 */
  navItems = signal<NavItem[]>([]);
  activeSection = signal<string>('');

  // ---- Message board state ----
  messages = signal<MessageItem[]>([]);
  loadingMessages = true;
  messagesRevealed = false;

  /** 刚提交、还在审核中的留言：本地乐观展示，带 2 分钟编辑窗口 */
  pendingMessage = signal<MessageItem | null>(null);
  private readonly editWindowMs = 2 * 60 * 1000;
  now = signal(Date.now());
  private editTimer?: ReturnType<typeof setInterval>;

  /** 便签墙的实际可用宽度，决定列数 */
  private wallWidth = signal(0);
  messageColumns = computed<WallNote[][]>(() => {
    const width = this.wallWidth();
    const pending = this.pendingMessage();
    const items = this.messages();
    if (!items.length && !pending) {
      return [];
    }

    const count = this.wallColumnCount(width);
    const scale = count === 1 ? 0.35 : 1;
    const columns = this.buildWall(items, width);
    if (!pending) {
      return columns;
    }

    const pendingNote: WallNote = {
      item: pending,
      look: this.buildLook(pending, 0, scale),
    };
    if (!columns.length) {
      return Array.from({ length: count }, (_, index) =>
        index === 0 ? [pendingNote] : [],
      );
    }
    return columns.map((column, index) =>
      index === 0 ? [pendingNote, ...column] : column,
    );
  });

  constructor(
    private window: WindowService,
    private about: AboutService,
    private zone: NgZone,
    private externalLink: ExternalLinkService,
    private modal: NzModalService,
  ) {
    this.window.bindIsMobile(this.destroyRef, (mobile) => {
      this.isMobile.set(mobile);
    });
    this.markdownRuntime = this.initMarkdownRuntime();
    this.loadAboutPage();
    this.loadMessages();
  }

  ngAfterViewInit(): void {
    this.observeWallWidth();
  }

  ngOnDestroy(): void {
    this.wallObserver?.disconnect();
    this.detachScrollSpy();
    this.stopEditTimer();
  }

  /* ---------- about content ---------- */

  /** 错误态里的「重新加载」 */
  retryLoadAbout(): void {
    this.loadAboutPage();
  }

  private loadAboutPage(): void {
    this.loadingMarkdown = true;
    this.loadError = false;
    this.contentRevealed = false;
    this.about.getAboutPage().subscribe({
      next: async (res: any) => {
        // 必须等运行时就绪再塞正文。clipboard 从 false 翻成 true 会让 ngx-markdown
        // 重渲染一遍，而重渲染会清掉已经搬进正文里的贡献图组件。
        await this.markdownRuntime;
        this.markdownContent = res?.data?.content ?? '';
        this.loadingMarkdown = false;
        this.contentRevealed = true;
      },
      error: () => {
        this.loadError = true;
        this.loadingMarkdown = false;
      },
    });
  }

  /**
   * Prism / ClipboardJS 只在这里补：关于页正文可能被写成带代码块的样式。
   * 与正文并发加载，只在内部消化失败，永不 reject。
   */
  private async initMarkdownRuntime(): Promise<void> {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    try {
      await ensureMarkdownRuntimeLoaded();
      this.markdownReady = true;
    } catch {
      this.markdownReady = false;
    }
  }

  /** markdown DOM 就绪：公共组件增强、派生导航、接管站内链接、把占位符换成组件、同步一次高亮 */
  onMarkdownReady(): void {
    const container = this.markdownContainer();
    if (container) {
      enhanceMarkdownComponents(container, {
        openImagePreview: (images, index) =>
          openMarkdownImagePreview(this.nzImageService, images, index),
      });
    }
    this.buildNav();
    this.bindLinks();
    this.mountContributions();
    this.updateActiveSection();
  }

  /**
   * 正文里单独一行 `@github-contributions` 会被换成贡献图组件。
   * 不写这一行时组件就留在正文之后（模板里的默认位置）。
   * 重渲染后占位符会重新出现，所以这个方法本身要幂等。
   */
  private mountContributions(): void {
    const container = this.markdownContainer();
    const widget = this.host.nativeElement.querySelector('.about-contributions');
    if (!container || !widget) {
      return;
    }

    const marker = Array.from(container.querySelectorAll('p')).find(
      (paragraph) => paragraph.textContent?.trim() === '@github-contributions'
    );

    marker?.replaceWith(widget);
  }

  /**
   * 导航项 = 正文里的一号标题（`#`）。
   * 二号标题及以下不进导航，「留言」等区块要有自己的导航项就得用 `#` 写。
   */
  private buildNav(): void {
    const container = this.markdownContainer();
    if (!container) {
      this.navItems.set([]);
      return;
    }

    const items: NavItem[] = [];
    container
      .querySelectorAll('h1:not(blockquote h1)')
      .forEach((node, index) => {
        const heading = node as HTMLElement;
        const id = `about-heading-${index}`;
        heading.id = id;
        items.push({ id, label: heading.textContent?.trim() ?? '' });
      });

    this.navItems.set(items);
  }

  /**
   * 正文里的链接：
   * - 站内路径（/game、/blog/all…）走 Router，保持单页跳转
   * - 站外链接新窗口打开
   * - mailto:/tel: 之类保持浏览器默认行为
   */
  private bindLinks(): void {
    const container = this.markdownContainer();
    if (!container) {
      return;
    }

    container.querySelectorAll('a[href]').forEach((node) => {
      const link = node as HTMLAnchorElement;
      const href = link.getAttribute('href') ?? '';
      if (href.startsWith('#')) {
        return;
      }

      if (href.startsWith('/')) {
        link.addEventListener('click', (event: MouseEvent) => {
          event.preventDefault();
          void this.router.navigateByUrl(href);
        });
        return;
      }

      if (/^https?:/i.test(href)) {
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
      }
    });
  }

  private markdownContainer(): HTMLElement | null {
    return this.host.nativeElement.querySelector('#currentAnchor');
  }

  /* ---------- scrollspy ---------- */

  private scrollHandler: (() => void) | null = null;

  private attachScrollSpy(): void {
    if (!isPlatformBrowser(this.platformId) || this.scrollHandler) {
      return;
    }
    const onScroll = () => this.updateActiveSection();
    window.addEventListener('scroll', onScroll, { passive: true });
    this.scrollHandler = () => window.removeEventListener('scroll', onScroll);
  }

  private detachScrollSpy(): void {
    this.scrollHandler?.();
    this.scrollHandler = null;
  }

  private updateActiveSection(): void {
    const items = this.navItems();
    if (!items.length) {
      return;
    }

    this.attachScrollSpy();

    // 每次现算位置：留言墙载入 / 窗口缩放都会改变正文高度，缓存 offsetTop 会失准
    let active = items[0].id;
    for (const item of items) {
      const el = document.getElementById(item.id);
      if (el && el.getBoundingClientRect().top <= ACTIVE_LINE) {
        active = item.id;
      }
    }
    this.activeSection.set(active);
  }

  scrollTo(id: string): void {
    // 第一项是 hero 标题，回到顶部才能连头像一起看到
    if (id === this.navItems()[0]?.id) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    document
      .getElementById(id)
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* ---------- sticky note wall ---------- */

  @ViewChild('wall') private wallRef?: ElementRef<HTMLElement>;
  private wallObserver: ResizeObserver | null = null;

  private observeWallWidth(): void {
    const el = this.wallRef?.nativeElement;
    if (!el) return;

    // 同步量一次，否则首帧会先按单列铺开、下一帧才跳成多列
    this.wallWidth.set(el.getBoundingClientRect().width);

    if (typeof ResizeObserver === 'undefined') return;
    this.wallObserver = new ResizeObserver(([entry]) => {
      const width = entry.contentRect.width;
      this.zone.run(() => this.wallWidth.set(width));
    });
    this.wallObserver.observe(el);
  }

  private wallColumnCount(width: number): number {
    if (width >= 740) return 3;
    if (width >= 470) return 2;
    return 1;
  }

  /** 轮转分配：第 i 条留言落到第 i 列，读起来就是「从新到旧、从左到右」 */
  private buildWall(items: MessageItem[], width: number): WallNote[][] {
    if (!items.length) return [];

    const count = this.wallColumnCount(width);
    // 单列（窄屏）时收敛倾斜与错位，避免一列里东倒西歪太晃眼
    const scale = count === 1 ? 0.35 : 1;
    const columns: WallNote[][] = Array.from({ length: count }, () => []);

    items.forEach((item, index) => {
      columns[index % count].push({ item, look: this.buildLook(item, index, scale) });
    });

    return columns;
  }

  private buildLook(item: MessageItem, index: number, scale: number): NoteLook {
    const random = this.noteRandom(item.id);
    // 样式单独一条随机流，避免「颜色深的恰好都是胶带」这类相关性
    const styleRandom = this.noteRandom(item.id ^ 0x5bf03635);
    const styleRoll = styleRandom();
    const tapeRoll = styleRandom();
    const paper = this.pickPaper(random());
    const tilt = (random() * 3.4 - 1.7) * scale;
    const offset = (random() * 7 - 3.5) * scale;
    const pinX = random() * 16 - 8;

    const style: NoteStyle =
      styleRoll < 0.42 ? 'pin' : styleRoll < 0.76 ? 'tape' : 'clip';

    return {
      paper,
      style,
      tilt: tilt.toFixed(2),
      offset: `${offset.toFixed(1)}px`,
      pinX: `${pinX.toFixed(1)}px`,
      tapeAngle: (tapeRoll * 4 - 2).toFixed(2),
      delay: `${Math.min(index * 22, 400)}ms`,
    };
  }

  /** 奶油 / 浅杏 / 淡粉橘 / 燕麦 / 灰绿，灰绿只做点缀 */
  private pickPaper(roll: number): NotePaper {
    if (roll < 0.28) return 'cream';
    if (roll < 0.52) return 'apricot';
    if (roll < 0.74) return 'blush';
    if (roll < 0.9) return 'oat';
    return 'sage';
  }

  /** mulberry32：同一个 id 永远得到同一串「随机」数 */
  private noteRandom(seed: number): () => number {
    let state = (Math.imul(seed, 0x9e3779b1) + 0x6d2b79f5) >>> 0;
    return () => {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---------- messages ---------- */

  /** 留言提交成功：挂到留言墙顶部做本地待审核展示，并启动编辑倒计时 */
  onMessageCreated(message: MessageItem): void {
    this.pendingMessage.set({ ...message, submittedAt: Date.now() });
    this.startEditTimer();
  }

  /** 编辑窗口剩余秒数（倒计时）；只对刚提交的留言、且窗口内非 0 */
  editSecondsLeft(item: MessageItem): number {
    if (!item.submittedAt) {
      return 0;
    }
    const msLeft = this.editWindowMs - (this.now() - item.submittedAt);
    return msLeft > 0 ? Math.ceil(msLeft / 1000) : 0;
  }

  openMessageEdit(item: MessageItem): void {
    if (!item.submittedAt) {
      return;
    }
    const modalRef = this.modal.create({
      nzTitle: '编辑留言',
      nzWidth: 560,
      nzMaskClosable: false,
      nzFooter: null,
      nzContent: EditMessageDialogComponent,
      nzData: { message: item },
    });
    modalRef.afterClose.subscribe((result: MessageEditResult | null) => {
      if (!result) {
        return;
      }
      const pending = this.pendingMessage();
      if (!pending || pending.id !== item.id) {
        return;
      }
      this.pendingMessage.set({
        ...pending,
        content: result.content,
        name: result.name,
        url: result.url,
      });
    });
  }

  private startEditTimer(): void {
    if (this.editTimer !== undefined) {
      return;
    }
    this.now.set(Date.now());
    this.editTimer = setInterval(() => {
      const now = Date.now();
      this.now.set(now);
      const pending = this.pendingMessage();
      if (pending?.submittedAt && now - pending.submittedAt >= this.editWindowMs) {
        this.stopEditTimer();
      }
    }, 1000);
  }

  private stopEditTimer(): void {
    if (this.editTimer !== undefined) {
      clearInterval(this.editTimer);
      this.editTimer = undefined;
    }
  }

  loadMessages(): void {
    this.loadingMessages = true;
    this.messagesRevealed = false;
    this.fetchMessages(1, []);
  }

  /** 留言墙不分页：按接口返回的 total 把剩余页一并取回 */
  private fetchMessages(page: number, collected: MessageItem[]): void {
    const pageSize = 100;
    this.about
      .getMessageList({ isApproved: true, page, pageSize })
      .subscribe((res: any) => {
        const list: MessageItem[] = res['data'].data ?? [];
        const total: number = res['data'].total ?? 0;
        const all = collected.concat(list);

        if (list.length && all.length < total) {
          this.fetchMessages(page + 1, all);
          return;
        }

        this.messages.set(all);
        this.loadingMessages = false;
        this.messagesRevealed = true;
      });
  }

  navigateToUrl(url: string): void {
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      url = `http://${url}`;
    }
    this.externalLink.open(url);
  }
}
