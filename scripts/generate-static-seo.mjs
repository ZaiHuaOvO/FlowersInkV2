import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { marked } from 'marked';
import {
  SITE_ORIGIN,
  SITE_NAME,
  SITE_DESCRIPTION,
  SITE_IMAGE,
  SITE_LANGUAGE,
  buildRssXml,
  buildTagRssXml,
  buildSitemapXml,
  TAG_FEEDS,
  escapeXml,
  normalizeDescription,
  withTrailingSlash,
} from './seo-files.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');
const distRoot = path.join(projectRoot, 'dist', 'flowers-ink-v2', 'browser');
// 模板读取 Angular 构建产物（含 <script> 注入），而非源码模板（源码无 script 标签）
const templatePath = path.join(distRoot, 'index.html');
// 站点常量以及 sitemap / rss 的生成逻辑都在 seo-files.mjs 里：服务器上每小时重跑
// 的定时任务（scripts/generate-seo-files.mjs）调用的是同一份实现，两边不会走偏。
// 这里用别名接住原有名字，避免为了改名把整个文件都动一遍。
const siteOrigin = SITE_ORIGIN;
const apiOrigin = 'https://api.flowersink.com';
const siteName = SITE_NAME;
const siteDescription = SITE_DESCRIPTION;
const siteLanguage = SITE_LANGUAGE;
const defaultOgImage = SITE_IMAGE;
const friendLinkLimit = 8;
const useMockData = process.env.FLOWERSINK_STATIC_SEO_MOCK === '1';
const allowOptionalFailure = process.env.FLOWERSINK_STATIC_SEO_OPTIONAL === '1';
const changelogDataPath = path.join(
  projectRoot,
  'src',
  'app',
  'pages',
  'changelog',
  'changelog-data.json',
);

marked.setOptions({
  breaks: true,
  gfm: true,
});

/** 提取 markdown 正文第一张图片地址 */
function extractFirstImage(content) {
  const match = String(content ?? '').match(/!\[[^\]]*]\(([^)]+)\)/);
  return match ? match[1] : null;
}

/** 图片地址转绝对地址（相对路径补全到 API 域名） */
function toAbsoluteImageUrl(url) {
  const value = String(url ?? '').trim();
  if (!value) {
    return null;
  }
  if (/^https?:\/\//i.test(value)) {
    return value;
  }
  try {
    return new URL(value, apiOrigin).toString();
  } catch {
    return null;
  }
}

async function main() {
  await ensureDistExists();

  const template = await fs.readFile(templatePath, 'utf8');
  const data = await loadSiteData();

  const blogItems = data.blogs?.data?.data ?? [];
  const friendLinks = (data.links?.data?.data ?? []).filter(
    (item) => item?.name && item?.url,
  );
  const books = data.books?.data?.books ?? [];
  const games = data.games?.data?.games ?? [];
  const equipmentCategories = data.equipment?.data?.categories ?? [];
  const lifeItems = data.life?.data?.data ?? [];

  const sitemapXml = buildSitemapXml(blogItems);
  const rssXml = buildRssXml(blogItems);
  const changelogRecords = await loadChangelogRecords();

  await Promise.all([
    writeFileEnsured(path.join(distRoot, 'robots.txt'), buildRobotsTxt()),
    writeFileEnsured(path.join(distRoot, 'sitemap.xml'), sitemapXml),
    writeFileEnsured(path.join(distRoot, 'rss.xml'), rssXml),
    ...TAG_FEEDS.map((feed) =>
      writeFileEnsured(
        path.join(distRoot, `rss-${feed.slug}.xml`),
        buildTagRssXml(blogItems, feed),
      ),
    ),
    writeFileEnsured(
      path.join(distRoot, 'link', 'index.html'),
      renderLinkPage(template, friendLinks),
    ),
    writeFileEnsured(
      path.join(distRoot, 'link', 'apply', 'index.html'),
      renderLinkApplyPage(template),
    ),
    writeFileEnsured(
      path.join(distRoot, 'circle', 'index.html'),
      renderFriendCirclePage(template),
    ),
    writeFileEnsured(
      path.join(distRoot, 'welcome', 'index.html'),
      renderWelcomePage(template, blogItems, friendLinks, '/'),
    ),
    writeFileEnsured(
      path.join(distRoot, 'index.html'),
      renderWelcomePage(template, blogItems, friendLinks, '/'),
    ),
    writeFileEnsured(
      path.join(distRoot, 'blog', 'all', 'index.html'),
      renderBlogListPage(template, blogItems, friendLinks, {
        canonicalPath: '/blog/all',
        description: '花墨博客归档，按时间收录再花发布的全部文章。',
        title: `博客归档 | ${siteName}`,
        heading: '博客归档',
      }),
    ),
    writeFileEnsured(
      path.join(distRoot, 'blog', 'article', 'index.html'),
      renderBlogListPage(template, blogItems, friendLinks, {
        canonicalPath: '/blog/article',
        description: '花墨的写作列表，收录再花的全部文章，可按标签筛选与搜索。',
        title: `写作 | ${siteName}`,
        heading: '写作',
      }),
    ),
    writeFileEnsured(
      path.join(distRoot, 'blog', 'essay', 'index.html'),
      renderRedirectPage(template, {
        canonicalPath: '/blog/essay',
        toPath: '/blog/article',
        title: `随笔 | ${siteName}`,
      }),
    ),
    writeFileEnsured(
      path.join(distRoot, 'about', 'index.html'),
      renderAboutPage(template, friendLinks),
    ),
    writeFileEnsured(
      path.join(distRoot, 'book', 'index.html'),
      renderBookPage(template, books, friendLinks),
    ),
    writeFileEnsured(
      path.join(distRoot, 'game', 'index.html'),
      renderGamePage(template, games, friendLinks),
    ),
    writeFileEnsured(
      path.join(distRoot, 'equipment', 'index.html'),
      renderEquipmentPage(template, equipmentCategories, friendLinks),
    ),
    writeFileEnsured(
      path.join(distRoot, 'changelog', 'index.html'),
      renderChangelogPage(template, changelogRecords),
    ),
    writeFileEnsured(
      path.join(distRoot, 'life', 'index.html'),
      renderLifePage(template, lifeItems, friendLinks),
    ),
    writeFileEnsured(
      path.join(distRoot, 'design', 'index.html'),
      renderDesignPage(template),
    ),
    writeFileEnsured(
      path.join(distRoot, 'subscribe', 'index.html'),
      renderSubscribePage(template),
    ),
    writeFileEnsured(
      path.join(distRoot, 'donate', 'index.html'),
      renderDonatePage(template),
    ),
    writeFileEnsured(
      path.join(distRoot, '404', 'index.html'),
      renderNotFoundPage(template),
    ),
  ]);

  for (const blog of blogItems) {
    const filePath = path.join(
      distRoot,
      'blog',
      'blog-detail',
      String(blog.id),
      'index.html',
    );
    await writeFileEnsured(
      filePath,
      renderBlogDetailPage(template, blog, friendLinks),
    );
  }
}

async function ensureDistExists() {
  try {
    await fs.access(templatePath);
  } catch {
    throw new Error(`SEO 导出失败，未找到构建产物: ${templatePath}`);
  }
}

async function fetchJson(endpoint, params = {}) {
  const url = new URL(endpoint, apiOrigin);
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, String(value));
    }
  });

  const response = await fetch(url, {
    headers: {
      Accept: 'application/json',
      // CDN 的 Referer 白名单会拦掉不带 Referer 的请求，本方脚本必须自报来源
      Referer: siteOrigin,
    },
  });

  if (!response.ok) {
    throw new Error(`请求失败: ${url} ${response.status}`);
  }

  return response.json();
}

/** 列表类数据接口失败时降级为空数组，避免阻塞整站构建 */
async function fetchOptional(endpoint, params = {}) {
  try {
    return await fetchJson(endpoint, params);
  } catch (error) {
    console.warn(`[seo] 可选数据抓取失败（降级为空）: ${endpoint}`, error);
    return null;
  }
}

async function loadSiteData() {
  if (useMockData) {
    return buildMockData();
  }

  try {
    const [blogs, links, books, games, equipment, life] = await Promise.all([
      fetchJson('/blog', {
        includeCommentUsers: 'false',
        includeContent: 'true',
        limit: '999',
      }),
      fetchJson('/site/link', {
        isApproved: 'true',
        page: '1',
        pageSize: '100',
      }),
      fetchOptional('/world/book/list'),
      fetchOptional('/world/game/list'),
      fetchOptional('/equipment/list'),
      fetchOptional('/life', { limit: '100' }),
    ]);

    return { blogs, links, books, games, equipment, life };
  } catch (error) {
    if (!allowOptionalFailure) {
      throw error;
    }

    console.warn('[seo] 静态 SEO 数据抓取失败，已按可选模式降级。', error);
    return buildMockData();
  }
}

function buildRobotsTxt() {
  return [
    'User-agent: *',
    'Allow: /',
    '',
    `Sitemap: ${siteOrigin}/sitemap.xml`,
    '',
  ].join('\n');
}

function renderWelcomePage(template, blogs, friendLinks, canonicalPath) {
  const featuredBlogs = blogs.filter((item) => item?.star).slice(0, 8);
  const linksMarkup = renderFriendLinks(friendLinks.slice(0, friendLinkLimit));
  const blogListMarkup = featuredBlogs.length
    ? featuredBlogs.map((blog) => `
      <article class="fi-seo-card">
        <h2><a href="${withTrailingSlash(`/blog/blog-detail/${blog.id}`)}">${escapeHtml(blog.title)}</a></h2>
        <p>${escapeHtml(normalizeDescription(blog.description || blog.content))}</p>
        <p class="fi-seo-meta">${escapeHtml(blog.tag || '')}</p>
      </article>
    `).join('')
    : '<p>精选文章整理中。</p>';

  const body = `
    <main class="fi-seo-shell">
      <header class="fi-seo-header">
        <h1>${siteName}</h1>
        <p>${escapeHtml(siteDescription)}</p>
      </header>
      <section class="fi-seo-section">
        <h2>精选文章</h2>
        ${blogListMarkup}
      </section>
      <section class="fi-seo-section">
        <h2>友情链接</h2>
        ${linksMarkup}
        <p><a href="${withTrailingSlash('/link')}">查看更多友链</a></p>
      </section>
    </main>
  `;

  return injectSeoHtml(template, {
    // 首页标题就是站点名本身，不再挂「| 再花的博客」这类副标题：
    // 站点名要能被收录站点/分享卡片原样读成「花墨」，多一截后缀就会被当成站名的一部分。
    // 其余页面仍是「页面名 | 花墨」（见上面的 title: `... | ${siteName}`）。
    title: siteName,
    description: siteDescription,
    canonicalPath,
    ogType: 'website',
    body,
    extraHead: `
      <script type="application/ld+json">${JSON.stringify(buildWebSiteSchema())}</script>
      <script type="application/ld+json">${JSON.stringify(buildPersonSchema())}</script>
    `,
  });
}

function renderBlogListPage(template, blogs, friendLinks, options) {
  const blogListMarkup = blogs.length
    ? blogs
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .map((blog) => `
        <article class="fi-seo-card">
          <h2><a href="${withTrailingSlash(`/blog/blog-detail/${blog.id}`)}">${escapeHtml(blog.title)}</a></h2>
          <p>${escapeHtml(normalizeDescription(blog.description || blog.content))}</p>
          <p class="fi-seo-meta">${formatDate(blog.date)} · ${escapeHtml(blog.tag || '')}</p>
        </article>
      `).join('')
    : '<p>文章整理中。</p>';

  const body = `
    <main class="fi-seo-shell">
      <header class="fi-seo-header">
        <h1>${escapeHtml(options.heading)}</h1>
        <p>${escapeHtml(options.description)}</p>
      </header>
      <section class="fi-seo-section">
        ${blogListMarkup}
      </section>
      <aside class="fi-seo-side">
        <section class="fi-seo-section">
          <h2>友情链接</h2>
          ${renderFriendLinks(friendLinks.slice(0, friendLinkLimit))}
        </section>
      </aside>
    </main>
  `;

  return injectSeoHtml(template, {
    title: options.title,
    description: options.description,
    canonicalPath: options.canonicalPath,
    ogType: 'website',
    body,
  });
}

/** 已废弃路径的静态跳转页：canonical 指向新地址，用户与爬虫都直接落到新页 */
function renderRedirectPage(template, options) {
  const body = `
    <main class="fi-seo-shell">
      <header class="fi-seo-header">
        <h1>页面已迁移</h1>
        <p>该地址已并入写作页，正在跳转……</p>
      </header>
      <section class="fi-seo-section">
        <p><a href="${withTrailingSlash(options.toPath)}">若未自动跳转，请点击这里</a></p>
      </section>
    </main>
  `;

  return injectSeoHtml(template, {
    title: options.title,
    description: '页面已迁移到写作列表。',
    canonicalPath: options.toPath,
    ogType: 'website',
    body,
    extraHead: `<meta http-equiv="refresh" content="0; url=${withTrailingSlash(options.toPath)}">`,
  });
}

function renderLinkPage(template, friendLinks) {
  const body = `
    <main class="fi-seo-shell">
      <header class="fi-seo-header">
        <h1>友情链接</h1>
        <p>这里收录花墨已审核的朋友站点链接。</p>
      </header>
      <section class="fi-seo-section">
        <h2>已审核友链</h2>
        ${renderFriendLinks(friendLinks)}
      </section>
    </main>
  `;

  return injectSeoHtml(template, {
    title: `友情链接 | ${siteName}`,
    description: '花墨友情链接页面，展示已审核的个人博客与独立站点。',
    canonicalPath: '/link',
    ogType: 'website',
    body,
  });
}

function renderFriendCirclePage(template) {
  const body = `
    <main class="fi-seo-shell">
      <header class="fi-seo-header">
        <h1>友圈</h1>
        <p>是好朋友们的文章，爱看。</p>
      </header>
      <section class="fi-seo-section">
        <h2>好朋友们最近写的文章</h2>
        <p>这里收集花墨的友链博客最近写的文章：每个人展示最新的 5 篇，按发布时间排序。</p>
        <p><a href="${withTrailingSlash('/link')}">先去看看花墨的好朋友</a></p>
      </section>
    </main>
  `;

  return injectSeoHtml(template, {
    title: `友圈 | ${siteName}`,
    description: '花墨的友圈：好朋友们的文章，每个人展示最新的 5 篇，按发布时间排序。',
    canonicalPath: '/circle',
    ogType: 'website',
    body,
  });
}

function renderLinkApplyPage(template) {
  const body = `
    <main class="fi-seo-shell">
      <header class="fi-seo-header">
        <h1>申请友链</h1>
        <p>友链最终是双向的，交换前请先确认下面的规则。</p>
      </header>
      <section class="fi-seo-section">
        <h2>申请须知</h2>
        <ul>
          <li>友链是双向的，申请前请先把花墨加入你的友链。</li>
          <li>已经与花墨产生了一定的连接，先友后链。</li>
          <li>博客内容要是花墨感兴趣的，纯技术博客可能不太合适。</li>
          <li>建站一年以上，且有 24 篇以上的原创内容。</li>
          <li>不太喜欢 AI 绘画素材或 AI 生成文章占比过高的网站。</li>
          <li>站点启用 HTTPS、保持更新、视觉与交互良好，会让申请更容易通过。</li>
        </ul>
        <p><a href="${withTrailingSlash('/link')}">先去看看花墨的好朋友</a></p>
      </section>
    </main>
  `;

  return injectSeoHtml(template, {
    title: `申请友链 | ${siteName}`,
    description: '向花墨申请友情链接之前，先了解友链的申请规则与偏好。',
    canonicalPath: '/link/apply',
    ogType: 'website',
    body,
  });
}

function renderBlogDetailPage(template, blog, friendLinks) {
  const title = `${blog.title} | ${siteName}`;
  const description = normalizeDescription(blog.description || blog.content);
  const canonicalPath = `/blog/blog-detail/${blog.id}`;
  const articleHtml = marked.parse(blog.content || '');
  const ogImage =
    toAbsoluteImageUrl(extractFirstImage(blog.content)) || defaultOgImage;
  const schema = buildArticleSchema(blog, canonicalPath, description, ogImage);
  const breadcrumb = buildBreadcrumbSchema(blog, canonicalPath);

  const body = `
    <main class="fi-seo-shell fi-seo-article">
      <nav class="fi-seo-breadcrumb" aria-label="Breadcrumb">
        <a href="${withTrailingSlash('/welcome')}">首页</a>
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
      <aside class="fi-seo-side">
        <section class="fi-seo-section">
          <h2>友情链接</h2>
          ${renderFriendLinks(friendLinks.slice(0, friendLinkLimit))}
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
      <meta property="article:published_time" content="${new Date(blog.date).toISOString()}">
      <meta property="article:tag" content="${escapeHtmlAttr(blog.tag || '')}">
      <script type="application/ld+json">${JSON.stringify(schema)}</script>
      <script type="application/ld+json">${JSON.stringify(breadcrumb)}</script>
    `,
  });
}

function renderAboutPage(template, friendLinks) {
  const body = `
    <main class="fi-seo-shell">
      <header class="fi-seo-header">
        <h1>关于再花</h1>
        <p>一个想要变得有趣的灵魂，丐版全栈工程师。</p>
      </header>
      <section class="fi-seo-section">
        <h2>再花</h2>
        <p>这里是再花，一名定居成都的前端工程师。很宅、很爱打游戏、很爱写东西、喜欢和人聊天，也喜欢琢磨电子类的东西。英年早婚，日常含妻量很高，每天都在围着老婆转。</p>
        <p>初中的时候字写得极丑，被语文老师要求每天练字，后来慢慢喜欢上书写的感觉，练字帖练到高中毕业。「花墨」便由此得名——再花挥洒笔墨的地方。</p>
      </section>
      <section class="fi-seo-section">
        <h2>爱好</h2>
        <p><strong>游戏</strong>：每天都会进行的活动，生命的终极意义。<a href="${withTrailingSlash('/game')}">查看再花的游戏库</a></p>
        <p><strong>写作</strong>：希望读者能够得到帮助或快乐。<a href="${withTrailingSlash('/blog/all')}">前往文归档看看再花写了什么博客</a></p>
        <p><strong>摸鱼</strong>：工作只是获取劳动报酬，摸鱼才是在赚钱。<a href="${withTrailingSlash('/life')}">前往查看再花的日常</a></p>
      </section>
      <aside class="fi-seo-side">
        <section class="fi-seo-section">
          <h2>友情链接</h2>
          ${renderFriendLinks(friendLinks.slice(0, friendLinkLimit))}
        </section>
      </aside>
    </main>
  `;

  return injectSeoHtml(template, {
    title: `关于再花 | ${siteName}`,
    description:
      '关于再花的自我介绍：丐版全栈工程师，热爱游戏、写作与生活，记录在花墨。',
    canonicalPath: '/about',
    ogType: 'website',
    body,
    extraHead: `
      <script type="application/ld+json">${JSON.stringify(buildPersonSchema())}</script>
    `,
  });
}

function renderBookPage(template, books, friendLinks) {
  const listMarkup = books.length
    ? books.map((book) => {
      const cover = book?.img?.[0]?.url;
      const coverImg = cover
        ? `<img class="fi-seo-thumb fi-seo-thumb-book" loading="lazy" src="${escapeHtmlAttr(cover)}" alt="${escapeHtmlAttr(book.name)}封面" />`
        : '';
      const detailUrl = book?.content && String(book.content).startsWith('http')
        ? book.content
        : null;
      return `
        <article class="fi-seo-card fi-seo-item">
          ${coverImg}
          <div>
            <h2>${detailUrl ? `<a href="${escapeHtmlAttr(detailUrl)}">${escapeHtml(book.name)}</a>` : escapeHtml(book.name)}</h2>
            <p class="fi-seo-meta">${escapeHtml(book.author || '')}${book.readingTime ? ` · ${book.readingTime}h` : ''}${book.finishDate ? ` · ${escapeHtml(book.finishDate)}读完` : ''}</p>
          </div>
        </article>
      `;
    }).join('')
    : '<p>书籍整理中。</p>';

  const body = `
    <main class="fi-seo-shell">
      <header class="fi-seo-header">
        <h1>书籍</h1>
        <p>再花的阅读记录，读过的书都会整理在这里。</p>
      </header>
      <section class="fi-seo-section">
        ${listMarkup}
      </section>
      <aside class="fi-seo-side">
        <section class="fi-seo-section">
          <h2>友情链接</h2>
          ${renderFriendLinks(friendLinks.slice(0, friendLinkLimit))}
        </section>
      </aside>
    </main>
  `;

  return injectSeoHtml(template, {
    title: `书籍 | ${siteName}`,
    description: '再花的书籍阅读记录与书评汇总。',
    canonicalPath: '/book',
    ogType: 'website',
    body,
  });
}

function renderGamePage(template, games, friendLinks) {
  const listMarkup = games.length
    ? games.map((game) => {
      const cover = game?.imgFirst?.[0]?.url;
      const coverImg = cover
        ? `<img class="fi-seo-thumb fi-seo-thumb-game" loading="lazy" src="${escapeHtmlAttr(cover)}" alt="${escapeHtmlAttr(game.name)}封面" />`
        : '';
      return `
        <article class="fi-seo-card fi-seo-item">
          ${coverImg}
          <div>
            <h2>${escapeHtml(game.name)}</h2>
            <p>${escapeHtml(normalizeDescription(game.description || ''))}</p>
            <p class="fi-seo-meta">${escapeHtml(game.platform || '')}${game.time ? ` · ${game.time}h` : ''}${escapeHtml(game.gameType ? ` · ${game.gameType}` : '')}</p>
          </div>
        </article>
      `;
    }).join('')
    : '<p>游戏整理中。</p>';

  const body = `
    <main class="fi-seo-shell">
      <header class="fi-seo-header">
        <h1>游戏</h1>
        <p>再花的游戏库，玩过的游戏都记录在这里。</p>
      </header>
      <section class="fi-seo-section">
        ${listMarkup}
      </section>
      <aside class="fi-seo-side">
        <section class="fi-seo-section">
          <h2>友情链接</h2>
          ${renderFriendLinks(friendLinks.slice(0, friendLinkLimit))}
        </section>
      </aside>
    </main>
  `;

  return injectSeoHtml(template, {
    title: `游戏 | ${siteName}`,
    description: '再花的游戏库与游戏记录。',
    canonicalPath: '/game',
    ogType: 'website',
    body,
  });
}

function renderEquipmentPage(template, categories, friendLinks) {
  const listMarkup = categories.length
    ? categories.map((category) => `
        <section class="fi-seo-section">
          <h2>${escapeHtml(category.name)}</h2>
          ${(category.items ?? []).map((item) => `
            <article class="fi-seo-card">
              <h3>${escapeHtml(item.name)}</h3>
              <p>${escapeHtml(normalizeDescription(item.description || ''))}</p>
              <p class="fi-seo-meta">${item.purchaseDate ? `${escapeHtml(item.purchaseDate)}购入` : ''}${item.retired ? ' · 已退役' : ''}</p>
            </article>
          `).join('')}
        </section>
      `).join('')
    : '<p>装备整理中。</p>';

  const body = `
    <main class="fi-seo-shell">
      <header class="fi-seo-header">
        <h1>装备图鉴</h1>
        <p>再花的电子设备图鉴，差生文具多。</p>
      </header>
      <section class="fi-seo-section">
        ${listMarkup}
      </section>
      <aside class="fi-seo-side">
        <section class="fi-seo-section">
          <h2>友情链接</h2>
          ${renderFriendLinks(friendLinks.slice(0, friendLinkLimit))}
        </section>
      </aside>
    </main>
  `;

  return injectSeoHtml(template, {
    title: `装备 | ${siteName}`,
    description: '再花的电子设备图鉴。',
    canonicalPath: '/equipment',
    ogType: 'website',
    body,
  });
}

async function loadChangelogRecords() {
  try {
    const raw = await fs.readFile(changelogDataPath, 'utf8');
    return JSON.parse(raw)?.records ?? [];
  } catch (error) {
    console.warn('[seo] changelog-data.json 读取失败', error);
    return [];
  }
}

function renderChangelogPage(template, records, friendLinks) {
  const listMarkup = records.length
    ? records.slice(0, 50).map((record) => `
        <article class="fi-seo-card">
          <h3>${escapeHtml(record.desc || '')}</h3>
          <p class="fi-seo-meta">${escapeHtml(record.date || '')} · ${escapeHtml(record.type || '')}${record.important ? ' · 重要' : ''}</p>
        </article>
      `).join('')
    : '<p>更新记录整理中。</p>';

  const body = `
    <main class="fi-seo-shell">
      <header class="fi-seo-header">
        <h1>更新记录</h1>
        <p>花墨网站的开发与更新记录。</p>
      </header>
      <section class="fi-seo-section">
        ${listMarkup}
      </section>
    </main>
  `;

  return injectSeoHtml(template, {
    title: `更新记录 | ${siteName}`,
    description: '花墨网站的开发与更新记录。',
    canonicalPath: '/changelog',
    ogType: 'website',
    body,
  });
}

function renderLifePage(template, lifeItems, friendLinks) {
  const listMarkup = lifeItems.length
    ? lifeItems.map((item) => {
      const title = String(item?.title ?? '').trim();
      const excerpt = normalizeDescription(item?.content ?? '');
      const heading = title
        ? `<h3>${escapeHtml(title)}</h3>`
        : '';
      return `
        <article class="fi-seo-card">
          ${heading}
          <p>${escapeHtml(excerpt)}</p>
          <p class="fi-seo-meta">${formatDate(item?.date || item?.createDate)}${item?.source ? ` · 来自：${escapeHtml(item.source)}` : ''}</p>
        </article>
      `;
    }).join('')
    : '<p>点滴整理中。</p>';

  const body = `
    <main class="fi-seo-shell">
      <header class="fi-seo-header">
        <h1>再花的点滴</h1>
        <p>再花的日常碎碎念，记录生活里的点点滴滴。</p>
      </header>
      <section class="fi-seo-section">
        ${listMarkup}
      </section>
      <aside class="fi-seo-side">
        <section class="fi-seo-section">
          <h2>友情链接</h2>
          ${renderFriendLinks(friendLinks.slice(0, friendLinkLimit))}
        </section>
      </aside>
    </main>
  `;

  return injectSeoHtml(template, {
    title: `再花的点滴 | ${siteName}`,
    description: '再花的日常碎碎念，生活里的点点滴滴都记录在这里。',
    canonicalPath: '/life',
    ogType: 'website',
    body,
  });
}

function renderDesignPage(template) {
  // 工具页：页脚有入口、给真人访客看，但 noindex —— 不参与排名、也不写进 sitemap。
  // 漏掉这个外壳的话，线上 /design 会回落到根目录那份 index.html，
  // 也就是顶着首页的 canonical 和 meta（肉眼看不出来，但分享与抓取都会错）。
  const body = `
    <main class="fi-seo-shell">
      <header class="fi-seo-header">
        <h1>设计规范</h1>
        <p>花墨主站的视觉说明书：颜色、间距、圆角、阴影、排版、动效与公共组件，全部现场真实渲染。</p>
      </header>
      <section class="fi-seo-section">
        <h2>本页包含</h2>
        <ul>
          <li>色彩 token、间距与圆角标尺、阴影三档</li>
          <li>语义排版类，以及字号 / 字重 / 行高标尺与字体栈</li>
          <li>动效节奏，与全部 Angular 触发器（含可现场预览的备用动效）</li>
          <li>fl-button / fl-input / fl-card / fl-tag / fl-alert 等公共组件</li>
          <li>正文 Markdown 排版、评论区组成件、加载与空状态、卡片族</li>
          <li>无障碍基线与四层样式归属约定</li>
        </ul>
      </section>
    </main>
  `;

  return injectSeoHtml(template, {
    title: `设计规范 | ${siteName}`,
    description:
      '花墨主站的设计系统展示页：颜色、排版、动效与公共组件都在这儿真实渲染，供开发参考与浏览。',
    canonicalPath: '/design',
    ogType: 'website',
    robots: 'noindex,follow',
    body,
  });
}

function renderSubscribePage(template) {
  // 站长的私人订阅夹：路由公开存在，但导航、页脚都不放入口；noindex、不进 sitemap。
  // 没有这份外壳时，直接访问 /subscribe 会回落到首页那份 canonical / meta。
  const body = `
    <main class="fi-seo-shell">
      <header class="fi-seo-header">
        <h1>再花的订阅</h1>
        <p>再花的私人阅读夹：把喜欢的博客装进一台小收音机，按更新时间从新到旧排列。</p>
      </header>
      <section class="fi-seo-section">
        <h2>这是什么</h2>
        <ul>
          <li>站长自己维护的一组 RSS 订阅源</li>
          <li>文章由服务器定时抓取，页面只读快照</li>
          <li>这个页面没有站内入口，仅供知道地址的人参观</li>
        </ul>
      </section>
    </main>
  `;

  return injectSeoHtml(template, {
    title: `再花的订阅 | ${siteName}`,
    description: '再花的个人订阅夹：把喜欢的博客聚在这里，按更新时间从新到旧排列。',
    canonicalPath: '/subscribe',
    ogType: 'website',
    robots: 'noindex,follow',
    body,
  });
}

function renderDonatePage(template) {
  // 赞赏页：有独立路由但没有静态外壳，线上会回落到首页那份 canonical / meta。
  const body = `
    <main class="fi-seo-shell">
      <header class="fi-seo-header">
        <h1>关于赞赏</h1>
        <p>花墨是再花一个人写、一个人维护的站点。如果这里的内容帮到过你，可以请再花喝杯奶茶。</p>
      </header>
      <section class="fi-seo-section">
        <h2>赞赏方式</h2>
        <ul>
          <li>支付宝 / 微信收款码（页面上可直接查看大图）</li>
          <li>赞赏完全自愿，不影响任何内容的阅读</li>
        </ul>
      </section>
    </main>
  `;

  return injectSeoHtml(template, {
    title: `关于赞赏 | ${siteName}`,
    description: '支持花墨继续写下去：赞赏方式与用途说明。',
    canonicalPath: '/donate',
    ogType: 'website',
    body,
  });
}

function renderNotFoundPage(template) {
  // 文章下线后详情页会跳到 /404（路由由 ** 兜底）。没有这份外壳时，
  // 直接访问 /404 会回落到首页外壳，顶着首页的 canonical 被当成首页收录。
  const body = `
    <main class="fi-seo-shell">
      <header class="fi-seo-header">
        <h1>页面未找到</h1>
        <p>这个页面可能已经下线或被移走了，去别处逛逛吧。</p>
      </header>
      <section class="fi-seo-section">
        <h2>可以试试</h2>
        <ul>
          <li><a href="${withTrailingSlash('/')}">回到首页</a></li>
          <li><a href="${withTrailingSlash('/blog/article')}">看看写作列表</a></li>
        </ul>
      </section>
    </main>
  `;

  return injectSeoHtml(template, {
    title: `页面未找到 | ${siteName}`,
    description: '这个页面可能已经下线或被移走了。',
    canonicalPath: '/404',
    ogType: 'website',
    robots: 'noindex,follow',
    body,
  });
}

function injectSeoHtml(template, options) {  const canonicalUrl = new URL(
    withTrailingSlash(options.canonicalPath),
    siteOrigin,
  ).toString();
  const ogImage = options.ogImage || defaultOgImage;
  const bodyContent = options.body;
  let html = cleanupDefaultHeadTags(template);

  const head = `
    <title>${escapeHtml(options.title)}</title>
    <meta name="description" content="${escapeHtmlAttr(options.description)}">
    <meta name="robots" content="${escapeHtmlAttr(options.robots ?? 'index,follow')}">
    <meta property="og:site_name" content="${escapeHtmlAttr(siteName)}">
    <meta property="og:locale" content="${siteLanguage}">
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
    <link rel="alternate" type="application/rss+xml" title="${siteName}" href="${siteOrigin}/rss.xml">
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
    .fi-seo-breadcrumb{display:flex;gap:8px;flex-wrap:wrap;color:#6f604f}
    .fi-seo-side{display:flex;flex-direction:column;gap:16px}
    @media (min-width: 960px){.fi-seo-article{display:grid;grid-template-columns:minmax(0,1fr) 280px;align-items:start}}
  `;
}

function renderFriendLinks(friendLinks) {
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

function buildWebSiteSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: siteName,
    url: `${siteOrigin}/`,
    inLanguage: siteLanguage,
    description: siteDescription,
    publisher: {
      '@type': 'Person',
      name: '再花',
    },
  };
}

function buildPersonSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: '再花',
    url: `${siteOrigin}/about/`,
    jobTitle: '前端工程师',
    knowsAbout: ['前端开发', 'Angular', '随笔写作', '游戏'],
    sameAs: ['https://github.com/ZaiHuaOvO'],
  };
}

function buildArticleSchema(blog, canonicalPath, description, ogImage) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: blog.title,
    description,
    image: ogImage,
    inLanguage: siteLanguage,
    keywords: blog.tag || undefined,
    author: {
      '@type': 'Person',
      name: '再花',
    },
    publisher: {
      '@type': 'Person',
      name: '再花',
    },
    datePublished: new Date(blog.date).toISOString(),
    dateModified: new Date(blog.date).toISOString(),
    mainEntityOfPage: `${siteOrigin}${withTrailingSlash(canonicalPath)}`,
  };
}

function buildBreadcrumbSchema(blog, canonicalPath) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: '首页',
        item: `${siteOrigin}/`,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: '博客归档',
        item: `${siteOrigin}${withTrailingSlash('/blog/all')}`,
      },
      {
        '@type': 'ListItem',
        position: 3,
        name: blog.title,
        item: `${siteOrigin}${withTrailingSlash(canonicalPath)}`,
      },
    ],
  };
}

function buildMockData() {
  return {
    blogs: {
      data: {
        data: [
          {
            id: 1,
            title: '花墨 SEO 静态页示例',
            description: '用于离线验证构建链路的示例文章。',
            content: '# 花墨 SEO 静态页示例\n\n这是一篇用于本地构建验证的示例文章。',
            type: '文章',
            tag: '教程',
            star: true,
            date: '2026-05-26T00:00:00.000Z',
          },
        ],
      },
    },
    links: {
      data: {
        data: [
          {
            name: 'FlowersInk',
            url: siteOrigin,
            description: 'A personal blog by Zaihua',
          },
        ],
      },
    },
    books: null,
    games: null,
    equipment: null,
    life: null,
  };
}

function formatDate(value) {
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

async function writeFileEnsured(targetPath, content) {
  await fs.mkdir(path.dirname(targetPath), { recursive: true });
  await fs.writeFile(targetPath, content, 'utf8');
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeHtmlAttr(value) {
  return escapeHtml(value);
}

function removeTagAll(input, pattern) {
  return input.replace(pattern, '');
}

function cleanupDefaultHeadTags(input) {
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

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
