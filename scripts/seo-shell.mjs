/**
 * 静态 SEO 外壳的公共渲染逻辑（零 npm 依赖）。
 *
 * 两个调用方共用这一份实现：
 *   1. 构建时 —— `generate-static-seo.mjs` 生成整套静态页；
 *   2. 服务器定时 —— `generate-seo-files.mjs` 为新发布的文章 / 游戏 / 点滴
 *      补生成外壳（服务器上没有 node_modules，所以这里不能 import 任何包）。
 *
 * markdown 渲染由调用方注入 `markdownToHtml`（构建用 marked，服务器用随脚本
 * 同步的 marked.esm.js；都没有时退化成纯文本段落，外壳依然可用）。
 */

import {
  SITE_ORIGIN,
  SITE_NAME,
  SITE_DESCRIPTION,
  SITE_IMAGE,
  SITE_LANGUAGE,
  normalizeDescription,
  parseBlogTags,
  withTrailingSlash,
} from './seo-files.mjs';

export const API_ORIGIN = 'https://api.flowersink.com';
export const FRIEND_LINK_LIMIT = 8;
const RELATED_BLOG_LIMIT = 3;

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function escapeHtmlAttr(value) {
  return escapeHtml(value);
}

export function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '';
  }

  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function toIsoDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/** 提取 markdown 正文第一张图片地址 */
export function extractFirstImage(content) {
  const match = String(content ?? '').match(/!\[[^\]]*]\(([^)]+)\)/);
  return match ? match[1] : null;
}

/** 图片地址转绝对地址（相对路径补全到 API 域名） */
export function toAbsoluteImageUrl(url) {
  const value = String(url ?? '').trim();
  if (!value) {
    return null;
  }
  if (/^https?:\/\//i.test(value)) {
    return value;
  }
  try {
    return new URL(value, API_ORIGIN).toString();
  } catch {
    return null;
  }
}

/** 没有任何 markdown 渲染器时的兜底：按空行切段、转义 HTML */
export function fallbackMarkdownToHtml(markdown) {
  return String(markdown ?? '')
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => `<p>${escapeHtml(block).replace(/\n/g, '<br>')}</p>`)
    .join('\n');
}

export function renderFriendLinks(friendLinks) {
  if (!friendLinks.length) {
    return '<p>友情链接整理中。</p>';
  }

  return `
    <div class="fi-seo-link-list">
      ${friendLinks.map((link) => `
        <article class="fi-seo-link-item">
          <h3><a href="${escapeHtmlAttr(link.url)}" target="_blank" rel="noopener external">${escapeHtml(link.name)}</a></h3>
          <p>${escapeHtml(link.description || '')}</p>
        </article>
      `).join('')}
    </div>
  `;
}

export function pickRelatedBlogs(blogs, blog, limit = RELATED_BLOG_LIMIT) {
  const tags = parseBlogTags(blog);
  if (!tags.length) {
    return [];
  }
  const tagSet = new Set(tags);
  const pool = (blogs ?? [])
    .filter(
      (item) =>
        item && parseBlogTags(item).some((tag) => tagSet.has(tag)),
    )
    .sort(
      (a, b) =>
        new Date(b.date).getTime() - new Date(a.date).getTime() ||
        Number(b.id) - Number(a.id),
    );
  const fallback = () => pool.filter((item) => item.id !== blog.id).slice(0, limit);

  // 同标签文章不足 4 篇时保持原逻辑，不强行凑三篇
  if (pool.length < 4) {
    return fallback();
  }

  const currentIndex = pool.findIndex((item) => item.id === blog.id);
  if (currentIndex === -1) {
    return fallback();
  }

  // pool 按发布时间倒序，index 越小发布越晚，两侧都按距当前由近到远排列
  const newer = pool.slice(0, currentIndex).reverse();
  const older = pool.slice(currentIndex + 1);

  // 后发两篇 + 前发一篇；某一侧不够时从另一侧最近的文章补足
  const picked = [...newer.slice(0, 2), ...older.slice(0, 1)];
  if (picked.length < 3) {
    const rest = [...newer.slice(2), ...older.slice(1)];
    picked.push(...rest.slice(0, 3 - picked.length));
  }

  return picked.sort(
    (a, b) =>
      new Date(b.date).getTime() - new Date(a.date).getTime() ||
      Number(b.id) - Number(a.id),
  ).slice(0, limit);
}

function renderRelatedBlogs(relatedBlogs) {
  if (!relatedBlogs.length) {
    return '';
  }

  return `
    <section class="fi-seo-section fi-seo-related">
      <h2>相关文章</h2>
      <div class="fi-seo-link-list">
        ${relatedBlogs.map((blog) => {
          const summarySource =
            String(blog.description ?? '').trim() || String(blog.content ?? '').trim();
          const summary = summarySource ? normalizeDescription(summarySource) : '';
          return `
          <article class="fi-seo-link-item">
            <h3><a href="${withTrailingSlash(`/blog/blog-detail/${blog.id}`)}">${escapeHtml(blog.title)}</a></h3>
            ${summary ? `<p>${escapeHtml(summary)}</p>` : ''}
          </article>
        `;
        }).join('')}
      </div>
    </section>
  `;
}

export function buildWebSiteSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${SITE_ORIGIN}/#website`,
    name: SITE_NAME,
    url: `${SITE_ORIGIN}/`,
    inLanguage: SITE_LANGUAGE,
    description: SITE_DESCRIPTION,
    publisher: {
      '@type': 'Person',
      name: '再花',
    },
  };
}

export function buildPersonSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: '再花',
    url: `${SITE_ORIGIN}/about/`,
    jobTitle: '前端工程师',
    knowsAbout: ['前端开发', 'Angular', '随笔写作', '游戏'],
    sameAs: ['https://github.com/ZaiHuaOvO'],
  };
}

export function buildArticleSchema(blog, canonicalPath, description, ogImage) {
  const canonicalUrl = `${SITE_ORIGIN}${withTrailingSlash(canonicalPath)}`;
  const tags = parseBlogTags(blog);
  const published = toIsoDate(blog.date);
  const wordCount = Number(blog.wordCount);
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    '@id': `${canonicalUrl}#article`,
    url: canonicalUrl,
    headline: blog.title,
    description,
    image: [ogImage],
    inLanguage: SITE_LANGUAGE,
    keywords: tags.join(',') || undefined,
    articleSection: tags[0] || undefined,
    wordCount: Number.isFinite(wordCount) && wordCount > 0 ? wordCount : undefined,
    author: {
      '@type': 'Person',
      name: '再花',
      url: `${SITE_ORIGIN}/about/`,
    },
    publisher: {
      '@type': 'Person',
      name: '再花',
      url: `${SITE_ORIGIN}/about/`,
    },
    datePublished: published || undefined,
    dateModified: published || undefined,
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': canonicalUrl,
    },
    isPartOf: {
      '@type': 'WebSite',
      '@id': `${SITE_ORIGIN}/#website`,
      name: SITE_NAME,
      url: `${SITE_ORIGIN}/`,
    },
  };
}

export function buildBreadcrumbListSchema(items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

export function buildBreadcrumbSchema(blog, canonicalPath) {
  return buildBreadcrumbListSchema([
    { name: '首页', url: `${SITE_ORIGIN}/` },
    {
      name: '博客归档',
      url: `${SITE_ORIGIN}${withTrailingSlash('/blog/all')}`,
    },
    {
      name: blog.title,
      url: `${SITE_ORIGIN}${withTrailingSlash(canonicalPath)}`,
    },
  ]);
}

export function buildWebPageSchema({ name, description, canonicalPath, image }) {
  const url = `${SITE_ORIGIN}${withTrailingSlash(canonicalPath)}`;
  return {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    '@id': `${url}#webpage`,
    url,
    name,
    description,
    inLanguage: SITE_LANGUAGE,
    image: image || undefined,
    isPartOf: {
      '@type': 'WebSite',
      '@id': `${SITE_ORIGIN}/#website`,
      name: SITE_NAME,
      url: `${SITE_ORIGIN}/`,
    },
  };
}

export function renderBlogDetailPage(template, blog, friendLinks, options = {}) {
  const markdownToHtml = options.markdownToHtml ?? fallbackMarkdownToHtml;
  const relatedBlogs = options.relatedBlogs ?? [];
  const title = `${blog.title} | ${SITE_NAME}`;
  const description = normalizeDescription(blog.description || blog.content);
  const canonicalPath = `/blog/blog-detail/${blog.id}`;
  const articleHtml = markdownToHtml(blog.content || '');
  const ogImage =
    toAbsoluteImageUrl(extractFirstImage(blog.content)) || SITE_IMAGE;
  const schema = buildArticleSchema(blog, canonicalPath, description, ogImage);
  const breadcrumb = buildBreadcrumbSchema(blog, canonicalPath);
  const publishedIso = toIsoDate(blog.date);

  const body = `
    <main class="fi-seo-shell fi-seo-article">
      <nav class="fi-seo-breadcrumb" aria-label="Breadcrumb">
        <a href="${withTrailingSlash('/')}">首页</a>
        <span>/</span>
        <a href="${withTrailingSlash('/blog/all')}">博客归档</a>
        <span>/</span>
        <span>${escapeHtml(blog.title)}</span>
      </nav>
      <article>
        <header class="fi-seo-header">
          <h1>${escapeHtml(blog.title)}</h1>
          <p>${escapeHtml(description)}</p>
          <p class="fi-seo-meta">${escapeHtml(blog.tag || '')} · ${formatDate(blog.date)}</p>
        </header>
        <div class="fi-seo-markdown">
          ${articleHtml}
        </div>
      </article>
      ${renderRelatedBlogs(relatedBlogs)}
      <aside class="fi-seo-side">
        <section class="fi-seo-section">
          <h2>友情链接</h2>
          ${renderFriendLinks(friendLinks.slice(0, FRIEND_LINK_LIMIT))}
        </section>
      </aside>
    </main>
  `;

  return injectSeoHtml(template, {
    title,
    description,
    canonicalPath,
    ogType: 'article',
    ogImage,
    body,
    extraHead: `
      ${publishedIso ? `<meta property="article:published_time" content="${publishedIso}">` : ''}
      <meta property="article:tag" content="${escapeHtmlAttr(blog.tag || '')}">
      <script type="application/ld+json">${JSON.stringify(schema)}</script>
      <script type="application/ld+json">${JSON.stringify(breadcrumb)}</script>
    `,
  });
}

const GAME_PLAY_STATUS_TEXT = {
  playing: '正在游玩',
  till_now: '至今仍在游玩',
  abandoned: '已弃坑',
  completed: '已通关',
};

const GAME_RECOMMEND_TEXT = {
  recommended: '推荐',
  average: '一般',
  not_recommended: '不推荐',
};

const GAME_TYPE_TEXT = {
  single: '单机',
  online: '联机',
};

function gameMetaText(game) {
  const parts = [];
  const platform = String(game?.platform ?? '').trim();
  if (platform) {
    parts.push(platform);
  }
  const type = GAME_TYPE_TEXT[game?.gameType];
  if (type) {
    parts.push(type);
  }
  parts.push(GAME_PLAY_STATUS_TEXT[game?.playStatus] ?? '已通关');
  if (game?.time !== null && game?.time !== undefined && game?.time !== '') {
    parts.push(`${Number(game.time)} 小时`);
  }
  const recommend = GAME_RECOMMEND_TEXT[game?.recommend];
  if (recommend) {
    parts.push(recommend);
  }
  return parts.join(' · ');
}

export function renderGameDetailPage(template, game, friendLinks) {
  const name = String(game.name ?? '').trim() || '游戏';
  const rawDescription = String(game.description ?? '').trim();
  const description = rawDescription
    ? normalizeDescription(rawDescription)
    : `再花游戏库里的《${name}》：游玩平台、时长与个人评价。`;
  const canonicalPath = `/game/${game.id}`;
  const cover = toAbsoluteImageUrl(
    game?.imgFirst?.[0]?.url || game?.img?.[0]?.url,
  );
  const content = String(game.content ?? '').trim();
  const contentUrlMatch = content.match(/https?:\/\/\S+/);
  const contentUrl = contentUrlMatch ? contentUrlMatch[0] : '';
  const coverImg = cover
    ? `<img class="fi-seo-cover" loading="lazy" src="${escapeHtmlAttr(cover)}" alt="${escapeHtmlAttr(name)}封面" />`
    : '';
  const descriptionHtml = rawDescription
    ? `<div class="fi-seo-markdown"><p>${escapeHtml(rawDescription)}</p></div>`
    : '';
  const articleLink = contentUrl
    ? `<p><a href="${escapeHtmlAttr(contentUrl)}">查看《${escapeHtml(name)}》的完整文章</a></p>`
    : '';

  const body = `
    <main class="fi-seo-shell fi-seo-article">
      <nav class="fi-seo-breadcrumb" aria-label="Breadcrumb">
        <a href="${withTrailingSlash('/')}">首页</a>
        <span>/</span>
        <a href="${withTrailingSlash('/game')}">再花的游戏库</a>
        <span>/</span>
        <span>${escapeHtml(name)}</span>
      </nav>
      <article>
        <header class="fi-seo-header">
          <h1>${escapeHtml(name)}</h1>
          <p>${escapeHtml(description)}</p>
          <p class="fi-seo-meta">${escapeHtml(gameMetaText(game))}</p>
        </header>
        ${coverImg}
        ${descriptionHtml}
        ${articleLink}
      </article>
      <aside class="fi-seo-side">
        <section class="fi-seo-section">
          <h2>友情链接</h2>
          ${renderFriendLinks(friendLinks.slice(0, FRIEND_LINK_LIMIT))}
        </section>
      </aside>
    </main>
  `;

  const pageSchema = buildWebPageSchema({
    name,
    description,
    canonicalPath,
    image: cover || SITE_IMAGE,
  });
  const breadcrumb = buildBreadcrumbListSchema([
    { name: '首页', url: `${SITE_ORIGIN}/` },
    { name: '再花的游戏库', url: `${SITE_ORIGIN}${withTrailingSlash('/game')}` },
    { name, url: `${SITE_ORIGIN}${withTrailingSlash(canonicalPath)}` },
  ]);

  return injectSeoHtml(template, {
    title: `${name} | ${SITE_NAME}`,
    description,
    canonicalPath,
    ogType: 'website',
    ogImage: cover || SITE_IMAGE,
    body,
    extraHead: `
      <script type="application/ld+json">${JSON.stringify(pageSchema)}</script>
      <script type="application/ld+json">${JSON.stringify(breadcrumb)}</script>
    `,
  });
}

function normalizeLifeTags(tag) {
  if (Array.isArray(tag)) {
    return tag.map((item) => String(item ?? '').trim()).filter(Boolean);
  }
  return String(tag ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function lifeItemTitle(item) {
  const title = String(item?.title ?? '').trim();
  if (title) {
    return title;
  }
  return normalizeDescription(item?.content ?? '').slice(0, 24);
}

export function renderLifeDetailPage(template, item, friendLinks) {
  const pageTitle = lifeItemTitle(item) || '一条点滴';
  const content = String(item.content ?? '').trim();
  const description = normalizeDescription(content);
  const canonicalPath = `/life/${item.id}`;
  const tags = normalizeLifeTags(item.tag);
  const images = (Array.isArray(item.image) ? item.image : [])
    .map((image) => toAbsoluteImageUrl(image?.url))
    .filter(Boolean);
  const ogImage = images[0] || SITE_IMAGE;
  const dateValue = item.date || item.createDate;
  const imagesHtml = images.length
    ? `<div class="fi-seo-gallery">${images.map((url) => `<img loading="lazy" src="${escapeHtmlAttr(url)}" alt="${escapeHtmlAttr(pageTitle)}配图" />`).join('')}</div>`
    : '';
  const tagText = tags.join(' · ');

  const body = `
    <main class="fi-seo-shell">
      <nav class="fi-seo-breadcrumb" aria-label="Breadcrumb">
        <a href="${withTrailingSlash('/')}">首页</a>
        <span>/</span>
        <a href="${withTrailingSlash('/life')}">再花的点滴</a>
        <span>/</span>
        <span>${escapeHtml(pageTitle)}</span>
      </nav>
      <article>
        <header class="fi-seo-header">
          <h1>${escapeHtml(pageTitle)}</h1>
          <p class="fi-seo-meta">${tagText ? `${escapeHtml(tagText)} · ` : ''}${formatDate(dateValue)}</p>
        </header>
        <div class="fi-seo-markdown">
          ${content ? `<p>${escapeHtml(content).replace(/\n/g, '<br>')}</p>` : ''}
        </div>
        ${imagesHtml}
        <p><a href="${withTrailingSlash('/life')}">浏览再花的全部点滴</a></p>
      </article>
      <aside class="fi-seo-side">
        <section class="fi-seo-section">
          <h2>友情链接</h2>
          ${renderFriendLinks(friendLinks.slice(0, FRIEND_LINK_LIMIT))}
        </section>
      </aside>
    </main>
  `;

  const pageSchema = buildWebPageSchema({
    name: pageTitle,
    description,
    canonicalPath,
    image: ogImage,
  });
  const breadcrumb = buildBreadcrumbListSchema([
    { name: '首页', url: `${SITE_ORIGIN}/` },
    { name: '再花的点滴', url: `${SITE_ORIGIN}${withTrailingSlash('/life')}` },
    { name: pageTitle, url: `${SITE_ORIGIN}${withTrailingSlash(canonicalPath)}` },
  ]);
  const publishedIso = toIsoDate(dateValue);

  return injectSeoHtml(template, {
    title: `${pageTitle} | 再花的点滴 | ${SITE_NAME}`,
    description,
    canonicalPath,
    ogType: 'article',
    ogImage,
    body,
    extraHead: `
      ${publishedIso ? `<meta property="article:published_time" content="${publishedIso}">` : ''}
      <script type="application/ld+json">${JSON.stringify(pageSchema)}</script>
      <script type="application/ld+json">${JSON.stringify(breadcrumb)}</script>
    `,
  });
}

// 放在 app-root 内，Angular 接管时会连同静态壳一起被替换掉，不需要额外的清理代码
function buildBootHint() {
  return `
    <div class="fi-boot-hint" role="status">
      <span class="fi-boot-hint__spinner" aria-hidden="true"></span>
      <span class="fi-boot-hint__text">正在加载…</span>
    </div>
  `;
}

function buildStaticSeoStyle() {
  return `
    app-root{display:block}
    app-root a{color:#8b5a2b;text-decoration:none}
    app-root a:hover{text-decoration:underline}
    /* Angular 启动前藏起静态壳，用户只看到空白背景：用 visibility 而非 opacity，
       否则壳里的链接仍可点击、可 Tab 聚焦，也会被读屏软件读一遍 */
    .fi-seo-shell{visibility:hidden}
    /* 加载提示延迟出现：启动够快时（<600ms）用户根本看不到它，只有慢连接才给反馈；
       pointer-events:none 保证它不挡任何点击 */
    .fi-boot-hint{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;gap:var(--fi-space-2);pointer-events:none;opacity:0;color:var(--fi-text-muted);animation:fi-boot-hint-in .24s ease .6s forwards}
    .fi-boot-hint__spinner{width:18px;height:18px;border:2px solid var(--fi-primary-outline);border-top-color:var(--fi-primary);border-radius:50%;animation:fi-boot-spin .8s linear infinite}
    .fi-boot-hint__text{font-size:var(--fi-font-size-sm);letter-spacing:.02em}
    @keyframes fi-boot-hint-in{to{opacity:1}}
    @keyframes fi-boot-spin{to{transform:rotate(360deg)}}
    .fi-seo-shell{display:flex;flex-direction:column;gap:24px}
    .fi-seo-header h1{margin:0 0 12px;font-size:2rem;line-height:1.2;color:#5b3f20}
    .fi-seo-header p,.fi-seo-meta{margin:0;color:#6f604f;line-height:1.7}
    .fi-seo-section{display:flex;flex-direction:column;gap:12px}
    .fi-seo-section h2{margin:0;font-size:1.25rem;color:#5b3f20}
    .fi-seo-card,.fi-seo-link-item{padding:16px 18px;border:1px solid #e6d6c0;border-radius:16px;background:#fff}
    .fi-seo-card h2{margin:0 0 8px;font-size:1.15rem}
    .fi-seo-card h3{margin:0 0 8px;font-size:1.05rem}
    .fi-seo-card p{margin:0 0 8px;line-height:1.8}
    .fi-seo-item{display:flex;gap:14px;align-items:flex-start}
    .fi-seo-thumb{flex:0 0 auto;object-fit:cover;border-radius:8px}
    .fi-seo-thumb-book{width:64px;height:88px}
    .fi-seo-thumb-game{width:88px;height:64px}
    .fi-seo-link-list{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px}
    .fi-seo-link-item h3{margin:0 0 6px;font-size:1rem}
    .fi-seo-link-item p{margin:0;color:#6f604f;line-height:1.7}
    .fi-seo-article{gap:32px}
    .fi-seo-markdown{line-height:1.9}
    .fi-seo-markdown img{max-width:100%;height:auto}
    .fi-seo-markdown pre{overflow:auto;padding:16px;border-radius:12px;background:#f5efe5}
    .fi-seo-cover{display:block;max-width:100%;max-height:360px;border-radius:16px;object-fit:cover}
    .fi-seo-gallery{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px}
    .fi-seo-gallery img{display:block;width:100%;border-radius:12px;object-fit:cover}
    .fi-seo-breadcrumb{display:flex;gap:8px;flex-wrap:wrap;color:#6f604f}
    .fi-seo-side{display:flex;flex-direction:column;gap:16px}
    @media (min-width: 960px){.fi-seo-article{display:grid;grid-template-columns:minmax(0,1fr) 280px;align-items:start}}
  `;
}

export function injectSeoHtml(template, options) {
  const canonicalUrl = new URL(
    withTrailingSlash(options.canonicalPath),
    SITE_ORIGIN,
  ).toString();
  const ogImage = options.ogImage || SITE_IMAGE;
  const bodyContent = options.body;
  let html = cleanupDefaultHeadTags(template);

  const head = `
    <title>${escapeHtml(options.title)}</title>
    <meta name="description" content="${escapeHtmlAttr(options.description)}">
    <meta name="robots" content="${escapeHtmlAttr(options.robots ?? 'index,follow')}">
    <meta property="og:site_name" content="${escapeHtmlAttr(SITE_NAME)}">
    <meta property="og:locale" content="${SITE_LANGUAGE}">
    <meta property="og:title" content="${escapeHtmlAttr(options.title)}">
    <meta property="og:description" content="${escapeHtmlAttr(options.description)}">
    <meta property="og:url" content="${escapeHtmlAttr(canonicalUrl)}">
    <meta property="og:type" content="${escapeHtmlAttr(options.ogType)}">
    <meta property="og:image" content="${escapeHtmlAttr(ogImage)}">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="${escapeHtmlAttr(options.title)}">
    <meta name="twitter:description" content="${escapeHtmlAttr(options.description)}">
    <meta name="twitter:image" content="${escapeHtmlAttr(ogImage)}">
    <link rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}">
    <link rel="alternate" type="application/rss+xml" title="${SITE_NAME}" href="${SITE_ORIGIN}/rss.xml">
    ${options.extraHead ?? ''}
  `;

  html = html
    .replace(/<title>[\s\S]*?<\/title>/i, head)
    .replace(
      /<app-root>[\s\S]*?<\/app-root>/i,
      `<app-root>${bodyContent}${buildBootHint()}</app-root>`,
    );

  // noscript 兜底：禁用 JS 时 Angular 永远不会接管，静态壳必须自己可见，
  // 而加载提示要永久藏起来——否则它会一直显示「正在加载」却永远等不到结果
  html = html.replace(
    '</head>',
    `<style>${buildStaticSeoStyle()}</style>` +
      `<noscript><style>.fi-seo-shell{visibility:visible}.fi-boot-hint{display:none}</style></noscript></head>`,
  );

  return html;
}

function removeTagAll(input, pattern) {
  return input.replace(pattern, '');
}

export function cleanupDefaultHeadTags(input) {
  let html = input;
  html = removeTagAll(html, /<link rel="canonical"[^>]*>/gi);
  html = removeTagAll(html, /<meta property="og:title"[^>]*>/gi);
  html = removeTagAll(html, /<meta property="og:description"[^>]*>/gi);
  html = removeTagAll(html, /<meta property="og:image"[^>]*>/gi);
  html = removeTagAll(html, /<meta property="og:url"[^>]*>/gi);
  html = removeTagAll(html, /<meta property="og:type"[^>]*>/gi);
  html = removeTagAll(html, /<meta name="description"[^>]*>/gi);
  html = removeTagAll(html, /<meta name="keywords"[^>]*>/gi);
  html = removeTagAll(html, /<meta name="robots"[^>]*>/gi);
  return html;
}
