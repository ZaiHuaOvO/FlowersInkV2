import type { NzImageService } from 'ng-zorro-antd/image';
import { previewImages } from '../utils/image-preview.util';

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

export interface MarkdownComponentOptions {
  /** 点击画廊中央图片时回调；startIndex 为当前展示图片下标 */
  openImagePreview?: (images: HTMLImageElement[], startIndex: number) => void;
}

/**
 * 公共同步组件增强：
 * - 照片说明：图片 / 图集 + 紧跟引用 → figure/figcaption
 * - 推荐卡片：logo 懒加载、加载失败移除自定义 logo 露出兜底
 * - 堆叠图片：≥4 张升级为可翻页堆叠，2–3 张交给 CSS 照片墙
 * - 模糊剧透：补齐键盘语义，点击/Enter/空格后常驻显示
 *
 * 样式见 common_ui/css/markdown-components.css；
 * Typora 主题只消费其中的纯 CSS 部分，不执行本文件。
 */
export function enhanceMarkdownComponents(
  container: HTMLElement,
  options: MarkdownComponentOptions = {}
): void {
  if (!container) return;
  enhanceImageCaptions(container);
  enhanceLinkCards(container);
  enhanceGalleries(container, options);
  enhanceSpoilers(container);
}

/**
 * 用 ng-zorro 图片预览打开 Markdown 图片。
 * 优先使用 bindImagePreview 记录的高清 zoom 地址（fiZoomSrc）。
 */
export function openMarkdownImagePreview(
  service: NzImageService,
  images: HTMLImageElement[],
  startIndex: number
): void {
  if (!images.length || startIndex < 0 || startIndex >= images.length) return;
  if (typeof window === 'undefined') return;

  const items = images.map((img) => ({
    src: img.dataset['fiZoomSrc'] || img.getAttribute('src') || '',
    alt: img.getAttribute('alt') || '',
  }));
  const target = images[startIndex];
  const vpScale = 1.2;
  const maxW = window.innerWidth * vpScale;
  const maxH = window.innerHeight * vpScale;
  const nw = target.naturalWidth || maxW;
  const nh = target.naturalHeight || maxH;
  const zoom = Math.min(maxW / nw, maxH / nh, 1);

  const ref = previewImages(service, items, {
    nzZoom: Math.round(zoom * 100) / 100,
    nzRotate: 0,
  });
  ref.switchTo(startIndex);
}

/**
 * 把「单图 / 图集 + 紧跟的引用」改写成 figure/figcaption 图注。
 * 只在两者直接相邻、引用内容简单且文字不超过上限时转换；
 * 必须原样移动节点（不裁剪空白文本节点），否则想法锚点的全局字符轴会错位。
 */
function enhanceImageCaptions(container: HTMLElement): void {
  const paragraphs = Array.from(
    container.querySelectorAll<HTMLParagraphElement>('p')
  );
  for (const paragraph of paragraphs) {
    if (!paragraph.isConnected) continue;
    if (paragraph.closest('blockquote, figcaption, figure.md-figure')) continue;

    const img = trailingImageOf(paragraph);
    if (!img) continue;

    const blockquote = captionBlockquoteAfter(paragraph);
    if (!blockquote) continue;

    const parent = paragraph.parentNode;
    if (!parent) continue;

    const { figure, figcaption } = buildCaptionFigure('md-figure', blockquote);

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
    figure.insertBefore(img, figcaption);
    blockquote.remove();
  }

  const galleries = Array.from(
    container.querySelectorAll<HTMLElement>('.fi-md-gallery')
  );
  for (const gallery of galleries) {
    if (!gallery.isConnected) continue;
    if (gallery.closest('blockquote, figcaption, figure.md-figure')) continue;
    if (directImagesOf(gallery).length < 2) continue;

    const blockquote = captionBlockquoteAfter(gallery);
    if (!blockquote) continue;

    const parent = gallery.parentNode;
    if (!parent) continue;

    const { figure, figcaption } = buildCaptionFigure(
      'md-figure md-figure--gallery',
      blockquote
    );
    parent.insertBefore(figure, gallery);
    figure.insertBefore(gallery, figcaption);
    blockquote.remove();
  }
}

/** 紧跟在元素后的引用块若是简短纯文字图注则返回它，否则返回 null */
function captionBlockquoteAfter(element: Element): HTMLElement | null {
  const next = element.nextElementSibling;
  if (!next || next.tagName !== 'BLOCKQUOTE') return null;
  const blockquote = next as HTMLElement;
  if (blockquote.querySelector(CAPTION_BLOCKED_SELECTOR)) return null;

  const captionText = (blockquote.textContent ?? '').replace(/\s+/g, ' ').trim();
  if (!captionText || captionText.length > IMAGE_CAPTION_MAX_LENGTH) return null;
  return blockquote;
}

function buildCaptionFigure(
  className: string,
  blockquote: HTMLElement
): { figure: HTMLElement; figcaption: HTMLElement } {
  const figure = document.createElement('figure');
  figure.className = className;
  const figcaption = document.createElement('figcaption');
  while (blockquote.firstChild) {
    figcaption.appendChild(blockquote.firstChild);
  }
  figure.appendChild(figcaption);
  return { figure, figcaption };
}

function directImagesOf(element: HTMLElement): HTMLImageElement[] {
  return Array.from(element.children).filter(
    (child): child is HTMLImageElement => child.tagName === 'IMG'
  );
}

/** 段落的最后有效节点若是唯一一张图片则返回它，否则返回 null */
function trailingImageOf(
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

function enhanceLinkCards(container: HTMLElement): void {
  container.querySelectorAll<HTMLAnchorElement>('a.fi-md-card').forEach((card) => {
    const img = card.querySelector<HTMLImageElement>('img');
    if (!img) return;
    if (!img.classList.contains('fi-md-card__logo')) {
      img.classList.add('fi-md-card__logo');
    }
    if (!img.hasAttribute('alt')) {
      img.setAttribute('alt', '');
    }
    if (!img.hasAttribute('loading')) {
      img.setAttribute('loading', 'lazy');
    }
    img.setAttribute('decoding', 'async');

    if (img.complete && img.naturalWidth === 0) {
      img.remove();
      return;
    }

    if (img.dataset['fiLogoBound']) return;
    img.dataset['fiLogoBound'] = '1';
    img.addEventListener(
      'error',
      () => {
        // 自定义 logo 失效时移除 img，CSS 的兜底标记自动接管
        img.remove();
      },
      { once: true }
    );
  });
}

function enhanceGalleries(
  container: HTMLElement,
  options: MarkdownComponentOptions
): void {
  const galleries = Array.from(
    container.querySelectorAll<HTMLElement>('.fi-md-gallery')
  );
  for (const gallery of galleries) {
    if (gallery.classList.contains('fi-md-gallery--stack')) continue;

    const imgs = directImagesOf(gallery);
    if (imgs.length < 4) continue;

    setupStackGallery(gallery, imgs, options);
  }
}

function setupStackGallery(
  gallery: HTMLElement,
  imgs: HTMLImageElement[],
  options: MarkdownComponentOptions
): void {
  const count = imgs.length;
  const alts = imgs.map(
    (img, index) => img.getAttribute('alt')?.trim() || `图片 ${index + 1}`
  );
  let active = 0;
  let suppressClick = false;
  let swipeStart: { x: number; y: number; pointerId: number } | null = null;

  gallery.classList.add('fi-md-gallery--stack');
  gallery.setAttribute('role', 'group');
  gallery.setAttribute('aria-roledescription', '图片轮播');
  gallery.setAttribute('aria-label', `图片组，共 ${count} 张`);

  const stage = document.createElement('div');
  stage.className = 'fi-md-gallery__stage';

  const buttons = imgs.map((img, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'fi-md-gallery__card';
    button.dataset['index'] = String(index);
    if (!img.hasAttribute('loading')) {
      img.setAttribute('loading', 'lazy');
    }
    img.setAttribute('decoding', 'async');
    img.draggable = false;
    button.appendChild(img);
    stage.appendChild(button);
    return button;
  });

  const meta = document.createElement('div');
  meta.className = 'fi-md-gallery__meta';

  const prevButton = document.createElement('button');
  prevButton.type = 'button';
  prevButton.className = 'fi-md-gallery__nav fi-md-gallery__nav--prev';
  prevButton.setAttribute('aria-label', '上一张图片');

  const nextButton = document.createElement('button');
  nextButton.type = 'button';
  nextButton.className = 'fi-md-gallery__nav fi-md-gallery__nav--next';
  nextButton.setAttribute('aria-label', '下一张图片');

  const counter = document.createElement('span');
  counter.className = 'fi-md-gallery__count';
  counter.setAttribute('aria-live', 'polite');
  counter.setAttribute('aria-atomic', 'true');

  meta.appendChild(prevButton);
  meta.appendChild(counter);
  meta.appendChild(nextButton);

  // 图片已移入按钮，清理画廊里残留的空白文本节点后装配新结构
  while (gallery.firstChild) {
    gallery.removeChild(gallery.firstChild);
  }
  gallery.appendChild(stage);
  gallery.appendChild(meta);

  const update = (): void => {
    buttons.forEach((button, index) => {
      let distance = (index - active + count) % count;
      if (distance > count / 2) distance -= count;
      const offset =
        Math.abs(distance) <= 2
          ? distance
          : Math.sign(distance) * 3;
      button.dataset['offset'] = String(offset);
      button.tabIndex = Math.abs(offset) <= 2 ? 0 : -1;
      if (offset === 0) {
        button.setAttribute('aria-current', 'true');
        button.setAttribute('aria-label', `查看大图：${alts[index]}`);
      } else {
        button.removeAttribute('aria-current');
        button.setAttribute('aria-label', `切换到：${alts[index]}`);
      }
    });
    counter.textContent = `${active + 1} / ${count}`;
  };

  const goTo = (index: number): void => {
    active = ((index % count) + count) % count;
    update();
  };

  buttons.forEach((button, index) => {
    button.addEventListener('click', () => {
      if (button.dataset['offset'] === '0') {
        options.openImagePreview?.(imgs, active);
        return;
      }
      goTo(index);
    });
  });

  prevButton.addEventListener('click', () => goTo(active - 1));
  nextButton.addEventListener('click', () => goTo(active + 1));

  gallery.addEventListener('keydown', (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      goTo(active - 1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      goTo(active + 1);
    }
  });

  stage.addEventListener('pointerdown', (event: PointerEvent) => {
    if (event.pointerType === 'mouse' || !event.isPrimary) return;
    swipeStart = { x: event.clientX, y: event.clientY, pointerId: event.pointerId };
  });

  stage.addEventListener('pointerup', (event: PointerEvent) => {
    if (!swipeStart || event.pointerId !== swipeStart.pointerId) return;
    const dx = event.clientX - swipeStart.x;
    const dy = event.clientY - swipeStart.y;
    swipeStart = null;
    if (Math.abs(dx) < 44 || Math.abs(dx) <= Math.abs(dy) * 1.2) return;
    suppressClick = true;
    window.setTimeout(() => {
      suppressClick = false;
    }, 60);
    goTo(active + (dx < 0 ? 1 : -1));
  });

  stage.addEventListener('pointercancel', () => {
    swipeStart = null;
  });

  // 滑动手势结束后浏览器还会补发一次 click，拦在捕获阶段避免误翻页/误放大
  stage.addEventListener(
    'click',
    (event: MouseEvent) => {
      if (!suppressClick) return;
      suppressClick = false;
      event.preventDefault();
      event.stopPropagation();
    },
    true
  );

  update();
}

function enhanceSpoilers(container: HTMLElement): void {
  container.querySelectorAll<HTMLElement>('.fi-md-spoiler').forEach((spoiler) => {
    if (spoiler.dataset['fiSpoilerBound']) return;
    spoiler.dataset['fiSpoilerBound'] = '1';
    if (!spoiler.hasAttribute('tabindex')) {
      spoiler.setAttribute('tabindex', '0');
    }
    spoiler.setAttribute('role', 'button');

    const reveal = (): void => {
      spoiler.classList.add('is-revealed');
    };
    spoiler.addEventListener('click', reveal);
    spoiler.addEventListener('keydown', (event: KeyboardEvent) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      reveal();
    });
  });
}
