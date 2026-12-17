import { DatePipe, isPlatformBrowser } from '@angular/common';
import {
  AfterViewInit,
  Component,
  DestroyRef,
  ElementRef,
  Inject,
  OnDestroy,
  OnInit,
  PLATFORM_ID,
  ViewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { NzFlexModule } from 'ng-zorro-antd/flex';
import { NzSpinModule } from 'ng-zorro-antd/spin';
import { BlogCardComponent } from '../../../components/blog/blog-card/blog-card.component';
import { MeCardComponent } from '../../../components/website/me-card/me-card.component';
import { BlogService } from '../blog.service';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzTypographyModule } from 'ng-zorro-antd/typography';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { NzSelectModule } from 'ng-zorro-antd/select';
import { FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { NzDividerModule } from 'ng-zorro-antd/divider';
import { GeneralService } from '../../../services/general.service';
import { debounceTime, fromEvent } from 'rxjs';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { MarkdownModule } from 'ngx-markdown';
import { NzAnchorModule } from 'ng-zorro-antd/anchor';
import { NzAffixModule } from 'ng-zorro-antd/affix';
import { BlogTitleComponent } from '../../../components/blog/blog-title/blog-title.component';
import { SlowUp, QuickUp, PopoverIn, BubbleIn } from '../../../common_ui/animations/animation';
import { WindowService } from '../../../services/window.service';
import { FlCutoutAvatarComponent } from '../../../common_ui/fl_ui/fl-cutout-avatar/fl-cutout-avatar.component';
import { FlCommentBoardComponent } from '../../../common_ui/fl_ui/fl-comment-board/fl-comment-board.component';
import { CommentService } from '../../../services/comment.service';
import { articleCommentSource } from '../../../shared/comment/comment-source.factory';
import { getSafeTopInset } from '../../../shared/utils/safe-area.util';
import type { CommentSource } from '../../../shared/comment/comment.model';
import { NzMessageService } from 'ng-zorro-antd/message';
import { NzPopoverModule } from 'ng-zorro-antd/popover';
import { NzTooltipModule } from 'ng-zorro-antd/tooltip';
import { ensureMarkdownRuntimeLoaded } from '../../../shared/utils/markdown-runtime-loader.util';
import { deriveWebpVariants } from '../../../shared/utils/image-url.util';
import { NzImageModule, NzImageService } from 'ng-zorro-antd/image';
import { FlCardDirective } from '../../../common_ui/fl_ui/fl-card/fl-card.directive';
import { FlButtonComponent } from '../../../common_ui/fl_ui/fl-button/fl-button.component';
import { AskQuestionComponent } from '../../../components/blog/ask-question/ask-question.component';
import { isPinnedBlog } from '../../../shared/utils/blog-pinned.util';
import { NzModalModule, NzModalService } from 'ng-zorro-antd/modal';
import { VisitorTrackingService } from '../../../services/visitor-tracking.service';
import { IdeaService } from '../idea.service';
import { ExternalLinkService } from '../../../services/external-link.service';
import { FlIdeaPopoverComponent } from '../../../common_ui/fl_ui/fl-idea-popover/fl-idea-popover.component';
import { FlErrorStateComponent } from '../../../common_ui/fl_ui/fl-error-state/fl-error-state.component';
import type {
  Idea,
  IdeaAnchor,
  IdeaAnchorPayload,
  IdeaAxis,
  IdeaPlacement,
} from '../../../shared/idea/idea.model';
import {
  IDEA_COUNT_CLASS,
  IDEA_KEY_ATTRIBUTE,
  IDEA_MARK_ACTIVE_CLASS,
  IDEA_MARK_CLASS,
  IDEA_MARK_HOVER_CLASS,
  IDEA_SELECTION_MAX_LENGTH,
  applyIdeaMarks,
  buildAxis,
  clearIdeaMarks,
  nearestBlock,
  pointToGlobalOffset,
  selectionToAnchorPayload,
} from '../../../shared/idea/idea-anchor.util';

/**
 * 页内跳转后标题距视口顶部的距离（吸顶导航 48px + 余量）。
 * 需与 markdown-zaihua.css 的 scroll-margin-top、app.component.ts 的
 * ViewportScroller.setOffset 保持一致，否则目录/锚点/深链接三种入口落点会不一致。
 */
const ANCHOR_TOP_OFFSET = 96 + getSafeTopInset();

/** 图片后引用作为图注渲染时的文字上限，超过则保留为普通引用 */
const IMAGE_CAPTION_MAX_LENGTH = 100;

/** 引用里出现这些元素就不是简短图注，保留普通引用样式 */
const CAPTION_BLOCKED_SELECTOR = [
  'img',
  'video',
  'audio',
  'iframe',
  'svg',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'ul',
  'ol',
  'pre',
  'table',
  'blockquote',
  'hr',
  'details',
  'figure',
  'section',
  'div',
].join(',');

@Component({
  selector: 'flower-blog-detail',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    FormsModule,
    NzFlexModule,
    NzIconModule,
    NzTagModule,
    NzTypographyModule,
    NzDividerModule,
    MarkdownModule,
    NzAnchorModule,
    DatePipe,
    BlogTitleComponent,
    NzTooltipModule,
    NzPopoverModule,
    NzSpinModule,
    NzAffixModule,
    FlCardDirective,
    NzImageModule,
    RouterModule,
    FlButtonComponent,
    NzModalModule,
    FlCommentBoardComponent,
    FlCutoutAvatarComponent,
    FlIdeaPopoverComponent,
    FlErrorStateComponent,
  ],
  templateUrl: './blog-detail.component.html',
  styleUrl: './blog-detail.component.css',
  animations: [SlowUp, QuickUp, PopoverIn, BubbleIn],
})
export class BlogDetailComponent implements OnInit, AfterViewInit, OnDestroy {
  Id: any;
  data: any = {};
  page = 1;
  count = 0;
  tag = '';
  tagList: any[] = [];
  loading = true;
  loadError = false;
  /** 正文落地后才给容器加淡入类，避免内容「啪」地跳出来 */
  detailRevealed = false;
  markdownContent: string = '';
  anchors: Array<{
    children: Array<{ href: string; title: string }>;
    href: string;
    title: string;
  }> = [];
  currentAnchor: string | undefined;
  /** 目录跳转后标题停在离视口顶部多远——贴顶而不是居中，同时避开吸顶导航 */
  targetOffset: number = ANCHOR_TOP_OFFSET;
  isMobile: boolean = false;
  private isSyncing = false;
  markdownReady = false;
  private readonly destroyRef: DestroyRef;

  // ── 段落想法 ──
  /** 「关闭想法」开关状态，存在本地，下次进来沿用 */
  ideasEnabled = true;
  private ideaAnchors: IdeaAnchor[] = [];
  private axis: IdeaAxis | null = null;
  private ideasLoaded = false;
  private markdownDomReady = false;
  private static readonly IDEAS_ENABLED_KEY = 'fi_ideas_enabled';
  /** 浮窗正对着的那段文字会作为一条临时锚点塞进渲染，用这个负 id 标记它 */
  private static readonly PENDING_HIGHLIGHT_KEY = -1;
  /** 已经回写过后端的漂移锚点，避免同一次阅读里反复请求 */
  private readonly reportedDrift = new Set<number>();
  /** 当前浮窗对应的区间，渲染成高亮，让用户看清自己框选了什么 */
  private pendingHighlight: IdeaAnchor | null = null;

  /** 框选后浮现的「写想法」按钮 */
  writeButton = { visible: false, tooLong: false, left: 0, top: 0 };
  private pendingSelection: IdeaAnchorPayload | null = null;
  /** 当前选区落在哪个块上，浮窗跟随滚动时用它定位 */
  private selectionAnchorEl: Element | null = null;
  /** 选区自身的矩形快照：决定浮窗开在左边还是右边要用它，不能用整块 */
  private selectionRectRef: DOMRect | null = null;

  /** 浮窗：查看某段的想法 + 写想法 */
  popover: {
    anchor: IdeaAnchorPayload;
    /** 浮窗里展示的原文；合并后的想法单位会展示「A…C」整段 */
    quoteText: string;
    ideas: Idea[];
    hasPending: boolean;
    keyIds: number[];
    left: number;
    top: number;
    placement: IdeaPlacement;
    /** 是否默认展开写想法表单：框选入口展开，点虚线看想法不展开 */
    composing: boolean;
  } | null = null;
  /** 浮窗跟随滚动重定位时用的锚点元素 */
  private popoverAnchorEl: Element | null = null;
  /** 打开浮窗的那次点击会冒泡到 document，等它过去再允许「点外面关闭」 */
  private popoverReady = false;
  /** 气泡用 pointerdown 打开抽屉后，紧随的 click 冒泡要吞掉，否则会误关刚开的抽屉 */
  private suppressNextDocClick = false;
  private popoverRafId: number | null = null;
  private popoverScrollListener: (() => void) | null = null;

  /**
   * 「既带想法又是超链接」的文字被点击时弹出的二选一气泡：
   * 用户先选「查看想法」还是「打开链接」，避免掉进"点了就跳走、看不到想法"。
   */
  linkChoice = {
    visible: false,
    left: 0,
    top: 0,
    above: false,
    href: '',
    host: '',
    newTab: false,
  };
  /** 气泡背后那段想法的锚点 id 与点击信息，选「查看想法」时据此重新打开浮窗 */
  private linkChoiceKeys: number[] = [];
  private linkChoiceRect: DOMRect | null = null;
  private linkChoicePoint: { x: number; y: number } | null = null;

  @ViewChild('ideaLayer', { static: false })
  ideaLayerRef?: ElementRef<HTMLElement>;

  /** 阅读进度 0–100 */
  readingProgress = 0;
  private scrollListener: (() => void) | null = null;

  /** 相关文章 */
  relatedBlogs: any[] = [];
  relatedLoading = false;

  /** 文章点赞（逻辑与点滴一致：每天 9 点重置，每天只点一次） */
  blogLiked = false;
  blogLikeCount = 0;
  blogLikeAnimating = false;
  private readonly blogLikeStorageKey = 'fi_blog_likes';

  @ViewChild('editor', { static: true })
  editorRef!: ElementRef<HTMLTextAreaElement>;
  @ViewChild('viewer', { static: true }) viewerRef!: ElementRef<HTMLDivElement>;
  @ViewChild('tocContainer', { static: false }) tocContainerRef?: ElementRef<HTMLDivElement>;

  constructor(
    private blog: BlogService,
    private general: GeneralService,
    private activateInfo: ActivatedRoute,
    private router: Router,
    private el: ElementRef,
    @Inject(PLATFORM_ID) private platformId: object,
    private window: WindowService,
    private msg: NzMessageService,
    private title: Title,
    private nzImageService: NzImageService,
    private modal: NzModalService,
    private visitorTrackingService: VisitorTrackingService,
    private commentService: CommentService,
    private ideaService: IdeaService,
    private externalLink: ExternalLinkService,
    destroyRef: DestroyRef,
  ) {
    this.destroyRef = destroyRef;
    this.window.bindIsMobile(this.destroyRef, (isMobile) => {
      this.isMobile = isMobile;
      this.hideWriteButton();
    });
    this.restoreIdeasEnabled();
    this.bindIdeaInteractions();
  }

  ngOnInit() {
    this.initMarkdownRuntime();
    this.activateInfo.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params: any) => {
        this.Id = params.get('id');
        // id=0 是合法的置顶文章，只有缺省/空 id 才跳过加载
        if (
          this.Id !== null &&
          this.Id !== undefined &&
          this.Id !== '' &&
          isPlatformBrowser(this.platformId)
        ) {
          // 跳转到新文章时滚动到顶部
          window.scrollTo({ top: 0, behavior: 'instant' });
          this.getBlogDetail();
        }
      });
  }

  ngAfterViewInit(): void {
    this.bindReadingProgress();
  }

  ngOnDestroy(): void {
    this.scrollListener?.();
    this.popoverScrollListener?.();
    if (this.popoverRafId !== null) {
      cancelAnimationFrame(this.popoverRafId);
    }
  }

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

  private bindReadingProgress(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    const onScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      this.readingProgress = docHeight > 0 ? Math.min(Math.round((scrollTop / docHeight) * 100), 100) : 0;

      // 目录自动跟随
      if (this.tocScrollTimer) clearTimeout(this.tocScrollTimer);
      this.tocScrollTimer = setTimeout(() => this.scrollTocToActive(), 120);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    this.scrollListener = () => window.removeEventListener('scroll', onScroll);
  }

  /** 目录容器滚动到当前激活项 */
  private tocScrollTimer: ReturnType<typeof setTimeout> | null = null;
  private scrollTocToActive(): void {
    const container = this.tocContainerRef?.nativeElement;
    if (!container) return;

    const activeLink = container.querySelector('.ant-anchor-link-active') as HTMLElement | null;
    if (!activeLink) return;

    const containerRect = container.getBoundingClientRect();
    const activeRect = activeLink.getBoundingClientRect();
    const offsetTop = activeRect.top - containerRect.top;

    // 激活项超出可视区上方 30% 或下方 30% 时滚动
    const upper = container.clientHeight * 0.3;
    const lower = container.clientHeight * 0.7;

    if (offsetTop < upper || offsetTop > lower) {
      const scrollTarget = container.scrollTop + offsetTop - container.clientHeight * 0.35;
      container.scrollTo({ top: Math.max(0, scrollTarget), behavior: 'smooth' });
    }
  }

  getBlogDetail(): void {
    const fid = this.visitorTrackingService.getVisitorFid() || undefined;
    this.loading = true;
    this.loadError = false;
    this.detailRevealed = false;
    this.blog.getBlogDetail(this.Id, fid).subscribe({
      next: (res: any) => {
        this.data = res['data'];
        // 评论数据源依赖文章 id，等详情回来才能定；目标不变就只建一次
        this.commentSource = articleCommentSource(this.commentService, 'article', this.data.id);
        this.blogLikeCount = Number(this.data.likes ?? 0);
        this.restoreBlogLikeState();
        this.title.setTitle(`${this.data.title} | 花墨`);
        // 正文要换 DOM 了，先把想法标记与浮窗收干净，等 (ready) 再重画
        this.markdownDomReady = false;
        this.closePopover();
        this.closeLinkChoice();
        this.hideWriteButton();
        this.markdownContent = this.data.content;
        this.loading = false;
        this.detailRevealed = true;
        this.loadRelatedBlogs();
        this.loadIdeas();
      },
      error: (error: unknown) => {
        // 文章已被删除/从未存在：接口回 404，这不是「加载失败」，交给站内 404 页。
        // 这里保持 loading 不落地，跳转前只看到转圈，不会闪一屏空文章。
        if (this.isNotFound(error)) {
          this.router.navigate(['/404'], { replaceUrl: true });
          return;
        }
        this.loadError = true;
        this.loading = false;
      },
    });
  }

  private isNotFound(error: unknown): boolean {
    return (error as { status?: number } | null)?.status === 404;
  }

  private loadRelatedBlogs(): void {
    this.relatedLoading = true;
    this.blog.getRelatedBlogs(this.Id).subscribe({
      next: (res: any) => {
        const raw = res?.data;
        // 兼容两种后端返回格式: { data: { data: [...] } } 或 { data: [...] }
        this.relatedBlogs = (Array.isArray(raw) ? raw : raw?.data ?? []).slice(0, 4);
        this.relatedLoading = false;
      },
      error: () => {
        this.relatedLoading = false;
      },
    });
  }

  generateAnchors(): void {
    const headings = this.el.nativeElement.querySelectorAll(
      '#currentAnchor :where(h1, h2):not(blockquote h1):not(blockquote h2)'
    );
    this.anchors = [];

    let currentH1: {
      children: Array<{ href: string; title: string }>;
      href: string;
      title: string;
    } | null = null;

    headings.forEach((heading: HTMLElement, index: number) => {
      const id = `heading-${index}`;
      heading.id = id;
      const tagName = heading.tagName.toLowerCase();

      if (tagName === 'h1') {
        currentH1 = { href: `#${id}`, title: heading.innerText, children: [] };
        this.anchors.push(currentH1);
      } else if (tagName === 'h2') {
        const h2Anchor = { href: `#${id}`, title: heading.innerText };
        if (currentH1) {
          currentH1.children.push(h2Anchor);
        } else {
          this.anchors.push({ ...h2Anchor, children: [] });
        }
      }
    });

    this.enhanceImageCaptions();
    this.injectHeadingAnchors();
    this.wrapTables();
    this.bindExternalLinks();
    this.bindImagePreview();
    this.scrollToInitialHash();

    // markdown DOM 已就绪，可以和想法数据合流画出虚线了
    this.markdownDomReady = true;
    this.tryRenderIdeas();
  }

  /**
   * 给 h1-h3 注入可复制/跳转的 # 锚点，并给代码块注入语言标签（供 markdown-zaihua.css 展示）
   */
  private injectHeadingAnchors(): void {
    const container = this.el.nativeElement.querySelector('#currentAnchor');
    if (!container) return;

    // h3 补 id（目录不含 h3，但可作为页内锚点）
    container.querySelectorAll('h3:not([id])').forEach((heading: HTMLElement, index: number) => {
      heading.id = `heading-h3-${index}`;
    });

    container.querySelectorAll('h1, h2, h3').forEach((heading: HTMLElement) => {
      if (!heading.id || heading.querySelector('.heading-anchor')) return;
      const id = heading.id;
      heading.insertAdjacentHTML(
        'afterbegin',
        `<a class="heading-anchor" href="#${id}" aria-hidden="true"></a>`
      );
      heading
        .querySelector('.heading-anchor')
        ?.addEventListener('click', (event: Event) => {
          event.preventDefault();
          this.scrollToHeading(id, true);
        });
    });

    // 代码块语言标签：取 <code>/<pre> 上的 language-* 类
    container.querySelectorAll('pre').forEach((pre: HTMLElement) => {
      if (pre.dataset['lang']) return;
      const code = pre.querySelector('code');
      const langClass =
        (code && Array.from(code.classList).find((c) => c.startsWith('language-'))) ||
        Array.from(pre.classList).find((c) => c.startsWith('language-'));
      if (langClass) {
        pre.dataset['lang'] = langClass.replace('language-', '');
      }
    });
  }

  /**
   * 表格外层包一层横向滚动容器：宽表在正文列内滚动，窄表仍撑满。
   * 内容重新渲染后包装会消失，所以每次都做一次，已包过的不重复包。
   */
  private wrapTables(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    const container = this.el.nativeElement.querySelector('#currentAnchor');
    if (!container) return;

    container.querySelectorAll('table').forEach((node: HTMLTableElement) => {
      const table = node;
      if (!table.parentElement?.classList.contains('md-table-scroll')) {
        const wrap = document.createElement('div');
        wrap.className = 'md-table-scroll';
        table.parentNode?.insertBefore(wrap, table);
        wrap.appendChild(table);
      }

      // 按列数给一个最小宽度：手机上四列以上不再被压成多行小格
      const columns = table.querySelectorAll('thead th').length || 1;
      table.style.minWidth = `${columns * 110}px`;
    });
  }

  /**
   * 把「图片 + 紧跟的引用」改写成 figure/figcaption 图注。
   * 只在两者直接相邻、引用内容简单且文字不超过上限时转换；
   * 必须原样移动节点（不裁剪空白文本节点），否则想法锚点的全局字符轴会错位。
   */
  private enhanceImageCaptions(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    const container = this.el.nativeElement.querySelector(
      '#currentAnchor'
    ) as HTMLElement | null;
    if (!container) return;

    const paragraphs = Array.from(
      container.querySelectorAll<HTMLParagraphElement>('p')
    );
    for (const paragraph of paragraphs) {
      if (!paragraph.isConnected) continue;
      if (paragraph.closest('blockquote, figcaption, figure.md-figure')) continue;

      const img = this.trailingImageOf(paragraph);
      if (!img) continue;

      const next = paragraph.nextElementSibling;
      if (!next || next.tagName !== 'BLOCKQUOTE') continue;
      const blockquote = next as HTMLElement;
      if (blockquote.querySelector(CAPTION_BLOCKED_SELECTOR)) continue;

      const captionText = (blockquote.textContent ?? '').replace(/\s+/g, ' ').trim();
      if (!captionText || captionText.length > IMAGE_CAPTION_MAX_LENGTH) continue;

      const parent = paragraph.parentNode;
      if (!parent) continue;

      const figure = document.createElement('figure');
      figure.className = 'md-figure';
      const figcaption = document.createElement('figcaption');
      while (blockquote.firstChild) {
        figcaption.appendChild(blockquote.firstChild);
      }

      // 图片前还有文字行时保留原段落，只把图片移进 figure
      const hasOtherContent = Array.from(paragraph.childNodes).some(
        (node) => node !== img
      );
      if (hasOtherContent) {
        parent.insertBefore(figure, blockquote);
      } else {
        parent.insertBefore(figure, paragraph);
        paragraph.remove();
      }
      figure.appendChild(img);
      figure.appendChild(figcaption);
      blockquote.remove();
    }
  }

  /** 段落的最后有效节点若是唯一一张图片则返回它，否则返回 null */
  private trailingImageOf(
    paragraph: HTMLParagraphElement
  ): HTMLImageElement | null {
    const images = paragraph.querySelectorAll('img');
    if (images.length !== 1) return null;
    const img = images[0];
    if (img.parentElement !== paragraph) return null;

    let cursor = img.nextSibling;
    while (cursor) {
      if (cursor.nodeType === Node.ELEMENT_NODE) return null;
      if (cursor.textContent?.trim()) return null;
      cursor = cursor.nextSibling;
    }
    return img;
  }

  /**
   * 页内标题锚点跳转。
   * 页面带 <base href="/">，裸 "#id" 会被解析到站点根（点一下会跳到首页），
   * 所以这里接管点击、自己滚动，并把带路径的地址写回地址栏便于复制分享。
   */
  private scrollToHeading(id: string, updateUrl: boolean): void {
    if (!isPlatformBrowser(this.platformId)) return;
    const target = document.getElementById(id);
    if (!target) return;

    target.scrollIntoView({
      behavior: updateUrl ? 'smooth' : 'auto',
      block: 'start',
    });

    if (updateUrl) {
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${window.location.search}#${id}`
      );
    }
  }

  /** 用带 #片段 的链接打开文章时，等 markdown 渲染出标题后再滚过去 */
  /** 用带 #片段 的链接打开文章时，等 markdown 渲染出标题后再滚过去 */
  private scrollToInitialHash(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    const raw = window.location.hash.replace(/^#/, '');
    if (!raw) return;
    try {
      this.scrollToHeading(decodeURIComponent(raw), false);
    } catch {
      // 片段不是合法编码时忽略
    }
  }

  /** 让 markdown 中的链接在新标签页打开（页内锚点除外） */
  private bindExternalLinks(): void {
    const container = this.el.nativeElement.querySelector('#currentAnchor');
    if (!container) return;

    container.querySelectorAll('a[href]').forEach((link: HTMLAnchorElement) => {
      const href = link.getAttribute('href') || '';
      if (href.startsWith('#')) return;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    });
  }

  private bindImagePreview(): void {
    if (!isPlatformBrowser(this.platformId)) return;

    const container = this.el.nativeElement.querySelector('#currentAnchor');
    if (!container) return;

    const imgElements: HTMLImageElement[] = Array.from(
      container.querySelectorAll('img')
    );
    if (imgElements.length === 0) return;

    // 展示用 webp 变体（960px），缩放预览用 webp zoom 变体（1920px）。
    // webp 文件缺失时 onerror 回退到原压缩图，保证旧文章不破图。
    const nzImages = imgElements.map((img) => {
      const originalSrc = img.getAttribute('src') || '';
      const { display, zoom } = deriveWebpVariants(originalSrc);

      if (display && display !== originalSrc) {
        img.dataset['fiFallback'] = originalSrc;
        img.src = display;
        img.addEventListener(
          'error',
          () => {
            if (img.dataset['fiFallbacked']) return;
            img.dataset['fiFallbacked'] = '1';
            const fallback = img.dataset['fiFallback'];
            if (fallback && img.src !== fallback) {
              img.src = fallback;
            }
          },
          { once: true }
        );
      }
      if (!img.hasAttribute('loading')) {
        img.setAttribute('loading', 'lazy');
      }
      img.setAttribute('decoding', 'async');

      // 正文图片淡入。Markdown 是 innerHTML 注入的，FlImgFadeDirective 够不到，
      // 所以在这里手动加同名类（样式复用 fi-base.css 里那一套），处理方式与指令保持一致：
      // 一律先停住（缓存命中的也要淡入，否则回访时看不到任何动画）；
      // 缓存命中的直接开播；未加载完的等 decode() 落地再播，
      // 否则动画会在「还没画出来」的图上跑完，观感就是没有动画。
      const reveal = () => img.classList.add('fl-img-fade--loaded');
      img.classList.add('fl-img-fade');

      if (img.complete) {
        if (img.naturalWidth > 0 || img.getAttribute('src')) {
          reveal();
        }
      } else {
        const settle = () => {
          if (typeof img.decode === 'function') {
            img.decode().then(reveal, reveal);
            return;
          }
          reveal();
        };
        img.addEventListener('load', settle, { once: true });
        img.addEventListener('error', settle, { once: true });
      }

      return {
        src: zoom || originalSrc,
        alt: img.getAttribute('alt') || '',
      };
    });

    imgElements.forEach((img, index) => {
      img.style.cursor = 'pointer';
      img.addEventListener('click', () => {
        const vpScale = 1.2;
        const maxW = window.innerWidth * vpScale;
        const maxH = window.innerHeight * vpScale;
        const nw = img.naturalWidth || maxW;
        const nh = img.naturalHeight || maxH;
        const zoom = Math.min(maxW / nw, maxH / nh, 1);

        const ref = this.nzImageService.preview(nzImages, {
          nzZoom: Math.round(zoom * 100) / 100,
          nzRotate: 0,
        });
        ref.switchTo(index);
      });
    });
  }

  onBack(): void {
    if (!isPlatformBrowser(this.platformId)) return;

    const writingUrl = ['/blog/article'];
    if (!this.hasPreviousPage()) {
      void this.router.navigate(writingUrl, { replaceUrl: true });
      return;
    }

    // 手机端新标签页 / 内嵌浏览器里 history.length 和 referrer 可能不可靠：
    // 明明显示有上一页，history.back() 却是空操作。等一拍确认页面没动，就兜底去写作列表。
    const currentHref = window.location.href;
    let leftPage = false;
    const markLeft = () => {
      leftPage = true;
    };
    window.addEventListener('popstate', markLeft, { once: true });
    window.addEventListener('pagehide', markLeft, { once: true });
    history.back();
    window.setTimeout(() => {
      window.removeEventListener('popstate', markLeft);
      window.removeEventListener('pagehide', markLeft);
      if (!leftPage && window.location.href === currentHref) {
        void this.router.navigate(writingUrl, { replaceUrl: true });
      }
    }, 600);
  }

  /**
   * RSS / 外链直入时历史栈里没有上一页，go(-1) 会是空操作。
   * 相关文章走 routerLink，是 SPA 导航，靠 navigationId 自增识别；
   * 卡片链接走整页加载，Router 的 navigationId 会重置为 1，只能靠同源 referrer 认出来。
   */
  private hasPreviousPage(): boolean {
    if ((window.history.state?.navigationId ?? 0) > 1) {
      return true;
    }
    if (window.history.length <= 1) {
      return false;
    }
    try {
      return new URL(document.referrer).origin === window.location.origin;
    } catch {
      return false;
    }
  }

  // ==================== 段落想法 ====================

  /** 正文容器：markdown 渲染进 <markdown id="currentAnchor"> */
  private ideaContainer(): HTMLElement | null {
    return this.el.nativeElement.querySelector('#currentAnchor');
  }

  private restoreIdeasEnabled(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    try {
      const stored = localStorage.getItem(
        BlogDetailComponent.IDEAS_ENABLED_KEY,
      );
      if (stored !== null) {
        this.ideasEnabled = stored !== '0';
      }
    } catch {
      // 存储不可用时按默认（开启）处理
    }
  }

  /** 「关闭想法」：关掉后不画任何虚线、不出「写想法」按钮，正文恢复纯净 */
  toggleIdeas(): void {
    this.ideasEnabled = !this.ideasEnabled;
    try {
      localStorage.setItem(
        BlogDetailComponent.IDEAS_ENABLED_KEY,
        this.ideasEnabled ? '1' : '0',
      );
    } catch {
      // ignore
    }

    this.hideWriteButton();
    this.closeLinkChoice();
    this.closePopover();
    this.tryRenderIdeas();
  }

  /**
   * 点 meta 行的「N 想法」：滚到正文第一条想法。
   * 想法被关掉时先打开再定位；真的一条都没有就提示写下第一条。
   */
  onIdeaCountClick(): void {
    if (!this.ideasEnabled) {
      this.toggleIdeas();
    }
    const first = this.ideaContainer()?.querySelector(
      `mark.${IDEA_MARK_CLASS}`,
    );
    if (first) {
      first.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    this.msg.info('这篇文章还没有想法，选中一段文字，写下第一条吧');
  }

  /** 点 meta 行的「N 评论」：滚到评论区（#comment 的 scroll-margin-top 已在样式里避开固定头部） */
  onCommentCountClick(): void {
    const board = this.el.nativeElement.querySelector(
      '#comment',
    ) as HTMLElement | null;
    if (board) {
      board.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    this.msg.info('评论区还在赶来，稍等一下');
  }

  private loadIdeas(): void {
    this.ideasLoaded = false;
    this.ideaAnchors = [];
    // 换了文章就重新计算哪些锚点需要回写
    this.reportedDrift.clear();

    this.ideaService.listIdeas(this.Id).subscribe({
      next: (res: any) => {
        const anchors = res?.data?.anchors;
        this.ideaAnchors = Array.isArray(anchors) ? anchors : [];
        this.ideasLoaded = true;
        this.tryRenderIdeas();
      },
      error: () => {
        // 想法拉不到不该影响正文阅读，静默降级成「没有想法」
        this.ideaAnchors = [];
        this.ideasLoaded = true;
        this.tryRenderIdeas();
      },
    });
  }

  /**
   * 幂等的渲染入口。想法数据与 markdown DOM 是两个异步源，谁后到都调这里。
   * applyIdeaMarks 内部先清干净再画，所以切文章、重渲染都不会留下重复标记。
   */
  private tryRenderIdeas(): void {
    const container = this.ideaContainer();
    if (!container) return;

    if (!this.ideasEnabled || !this.markdownDomReady || !this.ideasLoaded) {
      clearIdeaMarks(container);
      this.axis = null;
      return;
    }

    // 浮窗正对着的那段一并画进去，渲染成高亮底
    const anchors = this.pendingHighlight
      ? [...this.ideaAnchors, this.pendingHighlight]
      : this.ideaAnchors;

    const rendered = applyIdeaMarks(container, anchors);
    this.axis = rendered.axis;
    this.restoreIdeaHover(container);
    this.refreshPopoverAnchorEl();
    this.reportDriftedAnchors(rendered.drifted);
  }

  /** 重绘会换掉 <mark> 节点，鼠标还停着的话把同组高亮补回去 */
  private restoreIdeaHover(container: Element): void {
    const hovered = container.querySelector(
      `mark[${IDEA_KEY_ATTRIBUTE}]:hover`,
    );
    const keys = hovered?.getAttribute(IDEA_KEY_ATTRIBUTE) ?? '';
    if (!keys) return;
    container
      .querySelectorAll(`mark[${IDEA_KEY_ATTRIBUTE}="${keys}"]`)
      .forEach((el) => el.classList.add(IDEA_MARK_HOVER_CLASS));
  }

  /**
   * 把「位置漂移过、已被自动救回」的锚点回写后端，让数据收敛；
   * 收敛之后下次打开就是精确命中，不必再每次重新推算。
   */
  private reportDriftedAnchors(drifted: IdeaAnchor[]): void {
    for (const anchor of drifted) {
      if (this.reportedDrift.has(anchor.id)) continue;
      this.reportedDrift.add(anchor.id);
      this.ideaService
        .realignAnchor(anchor.id, {
          startOffset: anchor.startOffset,
          endOffset: anchor.endOffset,
          anchorText: anchor.anchorText,
          prefix: anchor.prefix ?? '',
          suffix: anchor.suffix ?? '',
        })
        .subscribe({
          // 回写失败无所谓：下次打开会重新推算，不影响阅读
          error: () => this.reportedDrift.delete(anchor.id),
        });
    }
  }

  /** 把浮窗对应的区间标成「当前选中」，正文里会铺一层底色 */
  private setPendingHighlight(payload: IdeaAnchorPayload): void {
    this.pendingHighlight = {
      id: BlogDetailComponent.PENDING_HIGHLIGHT_KEY,
      startOffset: payload.startOffset,
      endOffset: payload.endOffset,
      anchorText: payload.anchorText,
      prefix: payload.prefix,
      suffix: payload.suffix,
      hasPending: false,
      ideas: [],
      active: true,
    };
  }

  /**
   * 画完虚线会重建 <mark> 节点，浮窗若挂在旧节点上要重新指到新节点。
   * 浮窗对应的那段永远是 active 那条，直接按类名找最省事。
   */
  private refreshPopoverAnchorEl(): void {
    if (!this.popover) return;

    const container = this.ideaContainer();
    if (!container) return;

    const next = container.querySelector(`mark.${IDEA_MARK_ACTIVE_CLASS}`);
    if (next) {
      this.popoverAnchorEl = next;
    }
  }

  // ---- 事件绑定 ----

  private bindIdeaInteractions(): void {
    if (!isPlatformBrowser(this.platformId)) return;

    // 虚线是渲染后动态插入的，用事件委托，重渲染后无需重新绑定
    fromEvent<MouseEvent>(this.el.nativeElement, 'click')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((event) => this.onContentClick(event));

    // 一段想法跨过 <strong>/<em>/<a> 时会被拆成多个 <mark>，
    // 悬停要让同一锚点的所有片段一起亮，不能只靠 CSS :hover
    fromEvent<PointerEvent>(this.el.nativeElement, 'pointerover')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((event) => this.syncIdeaHover(event, true));

    fromEvent<PointerEvent>(this.el.nativeElement, 'pointerout')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((event) => this.syncIdeaHover(event, false));

    fromEvent<MouseEvent>(document, 'click')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((event) => this.onDocumentClick(event));

    fromEvent<KeyboardEvent>(document, 'keydown')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((event) => {
        if (event.key === 'Escape') {
          this.closePopover();
          this.closeLinkChoice();
          this.hideWriteButton();
        }
      });

    // 桌面端：mouseup 后等选区落定再看；selectionchange 兜住 Shift+方向键这类无鼠标操作
    fromEvent<MouseEvent>(document, 'mouseup')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (this.isMobile) return;
        setTimeout(() => this.syncWriteButton(), 0);
      });

    // 移动端框选用 touchend 收尾（触屏没有 mouseup）
    fromEvent<TouchEvent>(document, 'touchend')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (!this.isMobile) return;
        setTimeout(() => this.syncWriteButton(), 0);
      });

    fromEvent(document, 'selectionchange')
      .pipe(debounceTime(180), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.syncWriteButton();
      });

    // 合并分组依赖当前行宽（同一段自动折行也算跨行），窗口尺寸变化后重新算一次
    fromEvent(window, 'resize')
      .pipe(debounceTime(200), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (this.ideasEnabled && this.ideaAnchors.length > 0) {
          this.tryRenderIdeas();
        }
      });

    this.bindPopoverReposition();
  }

  private bindPopoverReposition(): void {
    const onScroll = () => {
      // 二选一气泡贴在点击处，滚动后位置就不可信了，直接收起
      this.closeLinkChoice();
      if (!this.popover || this.popoverRafId !== null) return;
      this.popoverRafId = requestAnimationFrame(() => {
        this.popoverRafId = null;
        this.repositionPopover();
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    this.popoverScrollListener = () =>
      window.removeEventListener('scroll', onScroll);
  }

  private onContentClick(event: MouseEvent): void {
    const container = this.ideaContainer();
    if (!container) return;

    const target = event.target as Element | null;
    if (!target || !container.contains(target)) return;

    const mark = target.closest(`mark[${IDEA_KEY_ATTRIBUTE}]`);
    const link = target.closest('a[href]') as HTMLAnchorElement | null;
    const href = link?.getAttribute('href') ?? '';

    // 虚线画在超链接上时，整段（含数量角标）都先让用户选看想法还是打开链接。
    // 必须先 preventDefault，否则外链拦截器对虚线内的点击是放行的，
    // 浏览器会直接按默认行为跳走（角标尤其容易漏掉）
    if (
      mark &&
      link &&
      href &&
      !href.startsWith('#') &&
      this.isHttpLink(href) &&
      (link.contains(mark) || mark.contains(link))
    ) {
      event.preventDefault();
      this.openLinkChoice(mark, link, event);
      return;
    }

    // 角标不可点：鼠标移上去只显示「这段话一共有 X 个想法」，不打开浮窗
    if (target.closest(`.${IDEA_COUNT_CLASS}`)) return;

    if (mark) {
      event.preventDefault();
      this.openPopoverForMark(mark, event);
      return;
    }

    // 移动端不再「点任意段落就写想法」——那正是滑动时误触的根源；
    // 手机上写想法统一走「框选文字 → 写想法气泡」，点虚线才打开详情抽屉。
  }

  /**
   * 同一锚点的多个 <mark> 片段一起高亮 / 一起取消。
   * 片段是「想法跨过 <strong> 等行内元素」时被拆出来的，样式必须按锚点同步。
   */
  private syncIdeaHover(event: PointerEvent, entering: boolean): void {
    const container = this.ideaContainer();
    if (!container) return;

    const target = event.target as Element | null;
    const mark = target?.closest(`mark[${IDEA_KEY_ATTRIBUTE}]`);
    if (!mark || !container.contains(mark)) return;

    const keys = mark.getAttribute(IDEA_KEY_ATTRIBUTE) ?? '';
    if (!keys) return;

    if (entering) {
      this.clearIdeaHover(container);
      container
        .querySelectorAll(`mark[${IDEA_KEY_ATTRIBUTE}="${keys}"]`)
        .forEach((el) => el.classList.add(IDEA_MARK_HOVER_CLASS));
      return;
    }

    // 在同一锚点的片段之间移动（含移到数量角标上）不算离开
    const next = (event.relatedTarget as Element | null)?.closest?.(
      `mark[${IDEA_KEY_ATTRIBUTE}]`,
    );
    if (next && next.getAttribute(IDEA_KEY_ATTRIBUTE) === keys) return;
    this.clearIdeaHover(container);
  }

  private clearIdeaHover(container: Element): void {
    container
      .querySelectorAll(`.${IDEA_MARK_HOVER_CLASS}`)
      .forEach((el) => el.classList.remove(IDEA_MARK_HOVER_CLASS));
  }

  private onDocumentClick(event: MouseEvent): void {
    // 气泡 pointerdown 打开抽屉后紧随的那次 click，吞掉（见 suppressNextDocClick）
    if (this.suppressNextDocClick) {
      this.suppressNextDocClick = false;
      return;
    }

    const target = event.target as Element | null;
    if (
      target &&
      (target.closest('fl-idea-popover') ||
        target.closest(`mark[${IDEA_KEY_ATTRIBUTE}]`) ||
        target.closest('.idea-write-button') ||
        target.closest('.idea-link-choice') ||
        // ng-zorro 的浮层（表情面板等）挂在 body 下的 cdk-overlay-container 里，
        // 不在浮窗 DOM 内；不排除掉的话点一个表情就会把浮窗关掉
        target.closest('.cdk-overlay-container'))
    ) {
      return;
    }

    this.closeLinkChoice();

    // 打开浮窗的那次点击本身会冒泡到这里，等它过去再允许「点外面关闭」
    if (!this.popover || !this.popoverReady) return;

    this.closePopover();
  }

  // ---- 选区 →「写想法」按钮 ----

  private syncWriteButton(): void {
    if (!this.ideasEnabled) {
      this.hideWriteButton();
      return;
    }

    const container = this.ideaContainer();
    if (!container) {
      this.hideWriteButton();
      return;
    }

    const active = document.activeElement;
    if (
      active instanceof HTMLElement &&
      (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')
    ) {
      this.hideWriteButton();
      return;
    }

    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || selection.rangeCount === 0) {
      this.hideWriteButton();
      return;
    }

    const range = selection.getRangeAt(0);
    if (!container.contains(range.commonAncestorContainer)) {
      this.hideWriteButton();
      return;
    }

    const axis = this.axis ?? buildAxis(container);
    const payload = selectionToAnchorPayload(axis, range);
    const layer = this.ideaLayerRef?.nativeElement;
    const rect = this.selectionRect(range);
    if (!payload || !layer || !rect) {
      this.hideWriteButton();
      return;
    }

    const layerRect = layer.getBoundingClientRect();
    this.pendingSelection = payload;
    this.selectionAnchorEl = nearestBlock(range.startContainer, container);
    this.selectionRectRef = rect;
    this.writeButton = {
      visible: true,
      tooLong: payload.anchorText.length > IDEA_SELECTION_MAX_LENGTH,
      left: rect.left - layerRect.left + rect.width / 2,
      top: rect.top - layerRect.top,
    };
  }

  /** 跨节点的选区用 getBoundingClientRect 可能拿到空矩形，逐行 rect 更可靠 */
  private selectionRect(range: Range): DOMRect | null {
    const rects = range.getClientRects();
    if (rects.length > 0) {
      return rects[rects.length - 1];
    }
    const rect = range.getBoundingClientRect();
    return rect.width || rect.height ? rect : null;
  }

  private hideWriteButton(): void {
    if (!this.writeButton.visible) return;
    this.writeButton = { ...this.writeButton, visible: false };
    this.pendingSelection = null;
    this.selectionAnchorEl = null;
    this.selectionRectRef = null;
  }

  onWriteButtonClick(event?: PointerEvent): void {
    // pointerdown 先于「点击清空选区」触发，移动端靠它钉住选区；只响应主键
    if (event && event.button !== 0) return;
    const payload = this.pendingSelection;
    if (!payload) return;

    if (payload.anchorText.length > IDEA_SELECTION_MAX_LENGTH) {
      this.msg.info(
        `一次最多框选 ${IDEA_SELECTION_MAX_LENGTH} 字哦，挑短一点的一段吧`,
      );
      return;
    }

    // 先在本地拦一次：已经有人写过的区间，别让用户白写一段再被后端拒
    const existing = this.findOverlappingAnchor(payload);
    // 定位要用选区自己的矩形（hideWriteButton 会把它清掉，所以先取出来）
    const targetRect = this.selectionRectRef ?? undefined;
    const anchorEl = this.selectionAnchorEl;
    // pointerdown 之后浏览器还会派发一次 click 冒泡到 document，屏蔽掉，
    // 否则 onDocumentClick 会以为「点了外面」把刚开的抽屉关掉
    this.suppressNextDocClick = true;
    this.hideWriteButton();
    this.closeLinkChoice();
    window.getSelection()?.removeAllRanges();

    if (existing) {
      this.msg.info('这段文字已经有人写过想法啦，看看别人写了什么');
      this.openPopoverForAnchor(existing, anchorEl, targetRect);
      return;
    }

    this.openComposePopover(payload, anchorEl, targetRect);
  }

  private findOverlappingAnchor(payload: IdeaAnchorPayload): IdeaAnchor | null {
    return (
      this.ideaAnchors.find(
        (anchor) =>
          payload.startOffset < anchor.endOffset &&
          payload.endOffset > anchor.startOffset,
      ) ?? null
    );
  }

  // ---- 浮窗 ----

  /**
   * 打开「写想法」浮窗。
   *
   * `targetRect` 必须是**选中文字自身**的矩形而不是所在段落的矩形：
   * 段落占满整栏宽，左右两侧都没空间，浮窗就只能压在文字上；
   * 用选区的矩形才能判断右边放不放得下。
   */
  private openComposePopover(
    payload: IdeaAnchorPayload,
    anchorEl: Element | null,
    targetRect?: DOMRect,
  ): void {
    this.showPopover({
      anchor: payload,
      ideas: [],
      hasPending: false,
      keyIds: [],
      // 框选后点「写想法」进来的，直接摊开表单
      composing: true,
      ...this.placePopover(undefined, targetRect),
      anchorEl,
    });
  }

  private openPopoverForAnchor(
    anchor: IdeaAnchor,
    anchorEl: Element | null,
    targetRect?: DOMRect,
  ): void {
    this.showIdeaGroup(this.anchorGroup(anchor), {
      // 走到这里都是「本来就想写」的场景（选区撞上已有区间、移动端点段落）
      composing: true,
      anchorEl,
      targetRect,
      // 选区撞上的是哪条，新想法就写回哪条
      primaryAnchor: anchor,
    });
  }

  private openPopoverForMark(mark: Element, event?: MouseEvent): void {
    this.closeLinkChoice();
    this.showIdeaGroup(
      this.ideaAnchors.filter((anchor) =>
        this.parseIdeaKeys(mark).includes(anchor.id),
      ),
      {
        composing: false,
        anchorEl: mark,
        targetRect: mark.getBoundingClientRect(),
        point: event ? { x: event.clientX, y: event.clientY } : null,
      },
    );
  }

  private openPopoverForKeys(
    keys: number[],
    targetRect: DOMRect,
    point: { x: number; y: number } | null,
    anchorEl: Element | null,
  ): void {
    this.showIdeaGroup(
      this.ideaAnchors.filter((anchor) => keys.includes(anchor.id)),
      { composing: false, anchorEl, targetRect, point },
    );
  }

  private parseIdeaKeys(mark: Element): number[] {
    return (mark.getAttribute(IDEA_KEY_ATTRIBUTE) ?? '')
      .split(',')
      .map((value) => Number(value))
      .filter((value) => Number.isFinite(value));
  }

  /**
   * 找出一条虚线覆盖的整组锚点。
   * 相邻想法已经合并成一个内容单位，从选区撞上已有区间进来时，
   * 也应该看到整组想法，而不是只看到被选中的那一条。
   */
  private anchorGroup(anchor: IdeaAnchor): IdeaAnchor[] {
    const container = this.ideaContainer();
    if (!container) return [anchor];

    const marks = Array.from(
      container.querySelectorAll(`mark[${IDEA_KEY_ATTRIBUTE}]`),
    );
    for (const mark of marks) {
      const keys = this.parseIdeaKeys(mark);
      if (!keys.includes(anchor.id)) continue;
      return this.ideaAnchors
        .filter((item) => keys.includes(item.id))
        .sort((a, b) => a.startOffset - b.startOffset);
    }
    return [anchor];
  }

  /**
   * 展示一个想法单位。同一行相邻、间隔 ≤3 字的几条想法已经被虚线合并，
   * 点这条线上的任何位置都展示整组想法；写新想法时仍归到点击处那条锚点。
   */
  private showIdeaGroup(
    group: IdeaAnchor[],
    options: {
      composing: boolean;
      anchorEl: Element | null;
      targetRect?: DOMRect;
      point?: { x: number; y: number } | null;
      primaryAnchor?: IdeaAnchor;
    },
  ): void {
    if (group.length === 0) return;

    const sorted = [...group].sort((a, b) => a.startOffset - b.startOffset);
    let primary =
      sorted.find((anchor) => anchor.id === options.primaryAnchor?.id) ??
      sorted[0];
    if (sorted.length > 1 && options.point) {
      const offset = this.globalOffsetAtPoint(
        options.point.x,
        options.point.y,
      );
      if (offset !== null) {
        const hit = sorted.find(
          (anchor) =>
            anchor.startOffset <= offset && offset < anchor.endOffset,
        );
        if (hit) {
          primary = hit;
        }
      }
    }

    const merged = this.mergedAnchorPayload(sorted);
    this.showPopover({
      anchor: this.toAnchorPayload(primary),
      quoteText: merged.anchorText,
      highlightAnchor: merged,
      ideas: sorted.flatMap((anchor) => anchor.ideas),
      hasPending: sorted.some((anchor) => anchor.hasPending),
      keyIds: sorted.map((anchor) => anchor.id),
      composing: options.composing,
      ...this.placePopover(undefined, options.targetRect),
      anchorEl: options.anchorEl,
    });
  }

  /** 把一组相邻锚点合成「A…C」整段，用于浮窗原文与正文高亮 */
  private mergedAnchorPayload(group: IdeaAnchor[]): IdeaAnchorPayload {
    const start = Math.min(...group.map((anchor) => anchor.startOffset));
    const end = Math.max(...group.map((anchor) => anchor.endOffset));
    return {
      startOffset: start,
      endOffset: end,
      anchorText:
        this.axis?.text.slice(start, end) ??
        group.map((anchor) => anchor.anchorText).join(''),
      prefix: group[0].prefix ?? '',
      suffix: group[group.length - 1].suffix ?? '',
    };
  }

  // ---- 「看想法 / 打开链接」二选一气泡 ----

  /** 气泡高度估算：两项各 40px + 内边距，用于决定往上还是往下弹 */
  private static readonly LINK_CHOICE_HEIGHT = 96;

  private openLinkChoice(
    mark: Element,
    link: HTMLAnchorElement,
    event: MouseEvent,
  ): void {
    const layer = this.ideaLayerRef?.nativeElement;
    if (!layer) return;

    // 下面会关掉浮窗重绘虚线（<mark> 会被替换），元素信息必须提前取走
    const keys = (mark.getAttribute(IDEA_KEY_ATTRIBUTE) ?? '')
      .split(',')
      .map((value) => Number(value))
      .filter((value) => Number.isFinite(value));
    const rect = mark.getBoundingClientRect();
    const href = link.getAttribute('href') ?? '';
    if (!href) return;

    const external = this.externalLink.needsConfirm(href);
    const host = external ? this.linkHost(href) : '';

    this.hideWriteButton();
    this.closePopover();
    this.closeLinkChoice();

    const layerRect = layer.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    // 气泡自身宽约 240px、靠 translate(-50%) 居中，先把中心点收进能放得下的范围
    const halfWidth = Math.min(120, layerRect.width / 2);
    const centerX = rect.left - layerRect.left + rect.width / 2;
    const left = Math.min(
      Math.max(centerX, halfWidth + 8),
      Math.max(halfWidth + 8, layerRect.width - halfWidth - 8),
    );
    const above =
      rect.bottom + 10 + BlogDetailComponent.LINK_CHOICE_HEIGHT >
      viewportHeight - 8;

    this.linkChoiceKeys = keys;
    this.linkChoiceRect = rect;
    this.linkChoicePoint = { x: event.clientX, y: event.clientY };
    this.linkChoice = {
      visible: true,
      left,
      top: above
        ? rect.top - layerRect.top - 10
        : rect.bottom - layerRect.top + 10,
      above,
      href,
      host,
      newTab: link.target === '_blank',
    };
  }

  closeLinkChoice(): void {
    if (!this.linkChoice.visible) return;
    this.linkChoice = { ...this.linkChoice, visible: false };
    this.linkChoiceKeys = [];
    this.linkChoiceRect = null;
    this.linkChoicePoint = null;
  }

  onLinkChoiceIdeas(event: MouseEvent): void {
    event.preventDefault();
    event.stopPropagation();

    const keys = this.linkChoiceKeys;
    const rect = this.linkChoiceRect;
    const point = this.linkChoicePoint;
    this.closeLinkChoice();
    if (!rect || keys.length === 0) return;

    // 虚线是渲染出来的，重绘后原节点已失效，按 keys 重新找一段
    const mark =
      this.ideaContainer()?.querySelector(
        `mark[${IDEA_KEY_ATTRIBUTE}="${keys.join(',')}"]`,
      ) ?? null;
    this.openPopoverForKeys(keys, rect, point, mark);
  }

  onLinkChoiceLink(event: MouseEvent): void {
    event.preventDefault();
    event.stopPropagation();

    const { href, newTab } = this.linkChoice;
    this.closeLinkChoice();
    if (!href) return;

    // 站外链接统一回到全站外链出口，二次确认弹窗不会被这次选择绕过
    if (this.externalLink.needsConfirm(href)) {
      this.externalLink.open(href);
      return;
    }
    if (newTab) {
      window.open(href, '_blank', 'noopener,noreferrer');
      return;
    }
    window.location.assign(href);
  }

  private linkHost(href: string): string {
    try {
      return new URL(href, document.baseURI).hostname.replace(/^www\./, '');
    } catch {
      return '';
    }
  }

  /** 只对 http(s) 链接弹二选一；mailto:、javascript: 之类照旧直接看想法 */
  private isHttpLink(href: string): boolean {
    try {
      const { protocol } = new URL(href, document.baseURI);
      return protocol === 'http:' || protocol === 'https:';
    } catch {
      return false;
    }
  }

  /** 点击位置 → 正文文本轴上的全局偏移，用于把合并后的虚线点击解析到具体那条想法 */
  private globalOffsetAtPoint(x: number, y: number): number | null {
    const axis = this.axis;
    if (!axis) return null;

    let node: Node | null = null;
    let offset = 0;
    if (document.caretPositionFromPoint) {
      const pos = document.caretPositionFromPoint(x, y);
      if (pos) {
        node = pos.offsetNode;
        offset = pos.offset;
      }
    } else if ((document as any).caretRangeFromPoint) {
      const range = (document as any).caretRangeFromPoint(x, y);
      if (range) {
        node = range.startContainer;
        offset = range.startOffset;
      }
    }

    if (!node) return null;
    return pointToGlobalOffset(axis, node, offset);
  }

  private toAnchorPayload(anchor: IdeaAnchor): IdeaAnchorPayload {
    return {
      startOffset: anchor.startOffset,
      endOffset: anchor.endOffset,
      anchorText: anchor.anchorText,
      prefix: anchor.prefix ?? '',
      suffix: anchor.suffix ?? '',
    };
  }

  private showPopover(state: {
    anchor: IdeaAnchorPayload;
    quoteText?: string;
    highlightAnchor?: IdeaAnchorPayload;
    ideas: Idea[];
    hasPending: boolean;
    keyIds: number[];
    left: number;
    top: number;
    placement: IdeaPlacement;
    composing: boolean;
    anchorEl: Element | null;
  }): void {
    this.popoverAnchorEl = state.anchorEl;
    this.popover = {
      anchor: state.anchor,
      quoteText: state.quoteText ?? state.anchor.anchorText,
      ideas: state.ideas,
      hasPending: state.hasPending,
      keyIds: state.keyIds,
      left: state.left,
      top: state.top,
      placement: state.placement,
      // 移动端统一先进「详情」屏，再点「写想法」切到表单（两步）
      composing: this.isMobile ? false : state.composing,
    };
    this.popoverReady = false;
    // 高亮整组合并后的区间，而不是只高亮点击处那一条
    this.setPendingHighlight(state.highlightAnchor ?? state.anchor);
    this.tryRenderIdeas();
    setTimeout(() => {
      this.popoverReady = true;
    }, 0);
  }

  /**
   * 浮窗宽度：优先量实际渲染值；还没渲染时按 CSS 的 clamp 规则估算。
   * 两边必须一致 —— 早先按固定 320px 收拢，浮窗加宽后左侧就溢出到视口外了。
   */
  private popoverWidth(): number {
    const host = this.el.nativeElement.querySelector(
      'fl-idea-popover',
    ) as HTMLElement | null;
    const measured = host?.getBoundingClientRect().width ?? 0;
    if (measured > 0) {
      return measured;
    }
    const viewport = window.innerWidth;
    if (viewport <= 768) {
      return viewport - 24;
    }
    return Math.min(Math.max(340, viewport * 0.4), 620);
  }

  /** 浮窗高度未知时按 CSS 的 max-height 上限估一个，用于决定翻上还是翻下 */
  private popoverHeight(): number {
    const host = this.el.nativeElement.querySelector(
      'fl-idea-popover',
    ) as HTMLElement | null;
    const measured = host?.getBoundingClientRect().height ?? 0;
    if (measured > 0) {
      return measured;
    }
    return Math.min(520, window.innerHeight * 0.72);
  }

  /**
   * 位置换算 + 视口边界收拢。
   *
   * 优先级：右侧 → 左侧 → 上方 → 下方。开在右边是为了尽量不遮住被批注的文字，
   * 右边放不下就退到左边，两边都放不下才回到"上/下"压在文字上。
   *
   * left/top 给的是「贴边点」而不是左上角：具体往哪边铺开由 CSS 的
   * `translate`（按 data-placement）负责，所以这里要把 GAP 算进边界判断里。
   */
  private placePopover(
    position: { left: number; top: number } | undefined,
    targetRect: DOMRect | undefined,
  ): { left: number; top: number; placement: IdeaPlacement } {
    const layer = this.ideaLayerRef?.nativeElement;
    if (!layer) {
      // 兜底：跟 CSS 里的默认 translate 保持一致
      return { left: 0, top: 0, placement: 'above' };
    }

    // 与浮窗 CSS 里的 translate 偏移保持一致
    const GAP = 14;
    const margin = 8;
    const layerRect = layer.getBoundingClientRect();
    const width = this.popoverWidth();
    const height = this.popoverHeight();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    let left = position?.left ?? 0;
    let top = position?.top ?? 0;
    let placement: IdeaPlacement = 'right';

    if (targetRect) {
      const centerX =
        targetRect.left - layerRect.left + targetRect.width / 2;
      const centerY =
        targetRect.top - layerRect.top + targetRect.height / 2;

      const roomRight = viewportWidth - margin - targetRect.right;
      const roomLeft = targetRect.left - margin;
      const roomAbove = targetRect.top - margin;
      const roomBelow = viewportHeight - margin - targetRect.bottom;

      if (roomRight >= width + GAP) {
        placement = 'right';
      } else if (roomLeft >= width + GAP) {
        placement = 'left';
      } else if (roomAbove >= height + GAP) {
        placement = 'above';
      } else if (roomBelow >= height + GAP) {
        placement = 'below';
      } else {
        // 四条边都放不下（窄屏）：挑空间最大的一侧，后面再靠收拢兜底
        const best = Math.max(roomRight, roomLeft, roomAbove, roomBelow);
        if (best === roomRight) placement = 'right';
        else if (best === roomLeft) placement = 'left';
        else if (best === roomAbove) placement = 'above';
        else placement = 'below';
      }

      if (placement === 'right') {
        left = targetRect.right - layerRect.left;
        top = centerY;
      } else if (placement === 'left') {
        left = targetRect.left - layerRect.left;
        top = centerY;
      } else if (placement === 'below') {
        left = centerX;
        top = targetRect.bottom - layerRect.top;
      } else {
        left = centerX;
        top = targetRect.top - layerRect.top;
      }
    }

    // 按方向算出浮窗落在视口里的实际矩形，再整体推回可见范围
    const anchorX = layerRect.left + left;
    const anchorY = layerRect.top + top;
    const projectedLeft =
      placement === 'right'
        ? anchorX + GAP
        : placement === 'left'
          ? anchorX - GAP - width
          : anchorX - width / 2;
    const projectedTop =
      placement === 'below'
        ? anchorY + GAP
        : placement === 'above'
          ? anchorY - GAP - height
          : anchorY - height / 2;

    let shiftX = 0;
    if (projectedLeft < margin) {
      shiftX = margin - projectedLeft;
    } else if (projectedLeft + width > viewportWidth - margin) {
      shiftX = Math.max(
        viewportWidth - margin - (projectedLeft + width),
        margin - projectedLeft,
      );
    }

    let shiftY = 0;
    if (projectedTop < margin) {
      shiftY = margin - projectedTop;
    } else if (projectedTop + height > viewportHeight - margin) {
      shiftY = Math.max(
        viewportHeight - margin - (projectedTop + height),
        margin - projectedTop,
      );
    }

    return { left: left + shiftX, top: top + shiftY, placement };
  }

  closePopover(): void {
    if (!this.popover) return;
    this.popover = null;
    this.popoverAnchorEl = null;
    this.popoverReady = false;
    // 关掉浮窗就撤掉高亮，正文回到常态
    this.pendingHighlight = null;
    this.tryRenderIdeas();
  }

  private repositionPopover(): void {
    const popover = this.popover;
    if (!popover) return;

    const target = this.popoverAnchorEl;
    if (!target || !target.isConnected) {
      this.closePopover();
      return;
    }

    // 滚动时只跟着锚点走，不关闭：用户要的是浮窗一直悬在内容上。
    // 锚点滚出视口后，placePopover 的边界收拢会把浮窗拉回视口内继续显示。
    this.popover = {
      ...popover,
      ...this.placePopover(undefined, target.getBoundingClientRect()),
    };
  }

  /** 新建成功：把想法并进本地锚点，立刻画出「待审核」虚线 */
  onIdeaCreated(idea: Idea): void {
    const current = this.popover;
    if (!current) return;

    const anchorId = idea.anchorId ?? current.keyIds[0] ?? -1;
    const matched = this.ideaAnchors.find((anchor) => anchor.id === anchorId);

    if (matched) {
      if (!matched.ideas.some((item) => item.id === idea.id)) {
        matched.ideas = [...matched.ideas, idea];
        // 后端下发的 ideaCount/pendingCount 是本次提交前的值，本地把刚加的这条补上
        matched.ideaCount = (matched.ideaCount ?? matched.ideas.length - 1) + 1;
        if (!idea.isApproved) {
          matched.pendingCount = (matched.pendingCount ?? 0) + 1;
        }
      }
      matched.hasPending = true;
      // 提交后仍保持整组展示：新想法可能落在组内任意一条锚点上
      const groupKeys = [...current.keyIds];
      if (!groupKeys.includes(matched.id)) {
        groupKeys.push(matched.id);
      }
      const group = this.ideaAnchors
        .filter((anchor) => groupKeys.includes(anchor.id))
        .sort((a, b) => a.startOffset - b.startOffset);
      this.popover = {
        ...current,
        ideas: group.flatMap((anchor) => anchor.ideas),
        hasPending: group.some((anchor) => anchor.hasPending),
        keyIds: groupKeys,
      };
    } else {
      // 后端新开了一条区间线索：本地补一条，偏移与提交的 payload 一致
      const localAnchor: IdeaAnchor = {
        id: anchorId,
        startOffset: current.anchor.startOffset,
        endOffset: current.anchor.endOffset,
        anchorText: current.anchor.anchorText,
        prefix: current.anchor.prefix,
        suffix: current.anchor.suffix,
        hasPending: true,
        ideaCount: 1,
        pendingCount: idea.isApproved ? 0 : 1,
        ideas: [idea],
      };
      this.ideaAnchors = [...this.ideaAnchors, localAnchor];
      this.popover = {
        ...current,
        ideas: [idea],
        hasPending: true,
        keyIds: [anchorId],
      };
    }

    this.ideasLoaded = true;
    // 提交成功后由真实锚点（待审核淡虚线）接管，撤掉临时的选中高亮
    this.pendingHighlight = null;
    this.tryRenderIdeas();
  }

  onScroll(source: 'editor' | 'viewer'): void {
    if (this.isSyncing) return;
    this.isSyncing = true;

    const editor = this.editorRef.nativeElement;
    const viewer = this.viewerRef.nativeElement;
    const sourceElement = source === 'editor' ? editor : viewer;
    const targetElement = source === 'editor' ? viewer : editor;

    const scrollRatio =
      sourceElement.scrollTop /
      (sourceElement.scrollHeight - sourceElement.clientHeight);

    targetElement.scrollTop =
      scrollRatio * (targetElement.scrollHeight - targetElement.clientHeight);

    this.isSyncing = false;
  }

  /** 点赞 / 取消防连点：已赞则只播动画，不再请求接口 */
  toggleBlogLike(): void {
    if (this.blogLikeAnimating) return;

    this.triggerBlogLikeAnimation();

    if (this.blogLiked) {
      return;
    }

    const prevCount = this.blogLikeCount;
    this.blogLiked = true;
    this.blogLikeCount = prevCount + 1;
    this.saveBlogLikeState();

    this.blog.likeBlog(this.Id).subscribe({
      next: (res: any) => {
        const data = res?.data ?? res;
        this.blogLikeCount = Number(data?.likes ?? this.blogLikeCount);
      },
      error: () => {
        this.blogLiked = false;
        this.blogLikeCount = prevCount;
        this.saveBlogLikeState();
      },
    });
  }

  private triggerBlogLikeAnimation(): void {
    this.blogLikeAnimating = true;
    setTimeout(() => {
      this.blogLikeAnimating = false;
    }, 1000);
  }

  /** 从 localStorage 恢复今日已赞状态 */
  private restoreBlogLikeState(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    try {
      const stored = localStorage.getItem(this.blogLikeStorageKey);
      if (stored) {
        const data = JSON.parse(stored);
        const todayKey = this.getTodayKey();
        if (
          data.dateKey === todayKey &&
          Array.isArray(data.ids) &&
          data.ids.includes(Number(this.Id))
        ) {
          this.blogLiked = true;
        } else {
          localStorage.removeItem(this.blogLikeStorageKey);
        }
      }
    } catch {
      // ignore
    }
  }

  private saveBlogLikeState(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    try {
      const todayKey = this.getTodayKey();
      let ids: number[] = [];
      const stored = localStorage.getItem(this.blogLikeStorageKey);
      if (stored) {
        const data = JSON.parse(stored);
        if (data.dateKey === todayKey && Array.isArray(data.ids)) {
          ids = data.ids;
        }
      }
      const currentId = Number(this.Id);
      if (this.blogLiked && !ids.includes(currentId)) {
        ids.push(currentId);
      } else if (!this.blogLiked) {
        ids = ids.filter((id) => id !== currentId);
      }
      localStorage.setItem(
        this.blogLikeStorageKey,
        JSON.stringify({ dateKey: todayKey, ids }),
      );
    } catch {
      // ignore
    }
  }

  /** 北京时区每日 9 点分界：9 点前归为前一天 */
  private getTodayKey(): string {
    const now = new Date();
    const beijingOffsetMs = 8 * 60 * 60 * 1000;
    const beijingMs = now.getTime() + beijingOffsetMs;
    const beijingDate = new Date(beijingMs);
    if (beijingDate.getUTCHours() < 9) {
      beijingDate.setUTCDate(beijingDate.getUTCDate() - 1);
    }
    const y = beijingDate.getUTCFullYear();
    const m = String(beijingDate.getUTCMonth() + 1).padStart(2, '0');
    const d = String(beijingDate.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  /** 文章评论区的数据源（详情返回后按文章 id 建立） */
  commentSource?: CommentSource;

  /** 判断是否为置顶文章（模板调用） */
  isPinnedBlog(blog: any): boolean {
    return isPinnedBlog(blog);
  }

  /** 打开「匿名提问」弹窗（仅置顶文章有入口） */
  openAskModal(): void {
    this.modal.create({
      nzContent: AskQuestionComponent,
      nzTitle: '匿名提问',
      nzWidth: 'min(560px, 92vw)',
      nzFooter: null,
    });
  }
}
