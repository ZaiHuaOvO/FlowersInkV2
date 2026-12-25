/**
 * 站点级 SEO 文件的生成逻辑：`sitemap.xml` 与 `rss.xml`。
 *
 * 刻意**不依赖任何 npm 包**，两个调用方共用这一份实现：
 *   1. 构建时 —— `generate-static-seo.mjs` 生成整套静态页时一并产出；
 *   2. 服务器定时 —— `generate-seo-files.mjs` 用裸 Node 每小时重跑，
 *      因为服务器上只有主站的部署产物、没有仓库的 node_modules。
 *
 * 改这里的输出格式会同时影响构建与线上定时任务，两边都会跟着变，这是有意的。
 */

export const SITE_ORIGIN = 'https://flowersink.com';
export const SITE_NAME = '花墨';
export const SITE_LANGUAGE = 'zh-CN';
export const SITE_IMAGE = 'https://api.flowersink.com/img/logo.png';

/** 站点描述：给 meta / 结构化数据等 SEO 场景用的品牌式短句 */
export const SITE_DESCRIPTION =
  '花墨，是再花挥洒笔墨的地方。不想贩卖焦虑，只想记录幸福，并写下一封又一封寄给世界的长信。';

/** RSS 频道描述：订阅列表里显示的简介，刻意比站点描述短、更像一句话 */
export const RSS_DESCRIPTION = '再花的个人博客：生活随笔、书影音与折腾记录。';

/** RSS 最多收录多少篇（保持订阅体积可控） */
export const RSS_ITEM_LIMIT = 50;

/**
 * 标签专属订阅。
 * slug 决定文件名 `rss-<slug>.xml`，tag 必须与博客标签完全一致（按逗号分隔后的单个 token 比对）。
 * 新增一个只含某标签的订阅，就在这里加一条。
 */
export const TAG_FEEDS = [
  {
    slug: 'haowu',
    tag: '好物',
    title: `${SITE_NAME} · 好物`,
    description: '再花用过、买过、真心觉得值得分享的东西。',
  },
  {
    slug: 'baozang',
    tag: '宝藏',
    title: `${SITE_NAME} · 宝藏`,
    description: '再花真心喜欢的书、歌、电影、动漫与游戏，分享给愿意看到的人。',
  },
];

/** 目录型路径统一补尾斜杠，与 nginx 实际服务地址保持一致 */
export function withTrailingSlash(urlPath) {
  if (urlPath === '/' || urlPath.includes('.') || urlPath.endsWith('/')) {
    return urlPath;
  }
  return `${urlPath}/`;
}

export function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/** 把 markdown 正文压成一行纯文本摘要，供 meta description / RSS / 卡片摘要使用 */
export function normalizeDescription(value) {
  return (
    String(value ?? '')
      // 代码块整段丢掉（里面常含 URL 与符号）
      .replace(/```[\s\S]*?```/g, ' ')
      // 图片整张丢掉，链接只留文字：必须在去掉 []() 之前处理，否则会漏出裸 URL
      .replace(/!\[[^\]]*]\([^)]*\)/g, ' ')
      .replace(/\[([^\]]*)]\([^)]*\)/g, '$1')
      .replace(/<[^>]+>/g, ' ')
      .replace(/^#{1,6}\s+/gm, '')
      .replace(/^\s*[-*+]\s+/gm, '')
      .replace(/^\s*>\s?/gm, '')
      .replace(/[*`~]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 160) || SITE_DESCRIPTION
  );
}

/** 博客的 tag 字段是逗号分隔的标签串，拆成 token 才能精确比对 */
export function parseBlogTags(blog) {
  return String(blog.tag ?? '')
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean);
}

export function buildRssXml(blogs, channel = {}) {
  const channelTitle = channel.title ?? SITE_NAME;
  const channelLink = channel.link ?? `${SITE_ORIGIN}/`;
  const channelDescription = channel.description ?? RSS_DESCRIPTION;

  const items = blogs
    .slice()
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, RSS_ITEM_LIMIT)
    .map((blog) => {
      const categories = parseBlogTags(blog)
        .map((tag) => `<category>${escapeXml(tag)}</category>`)
        .join('');
      const detailUrl = `${SITE_ORIGIN}${withTrailingSlash(`/blog/blog-detail/${blog.id}`)}`;
      return `  <item>\n    <title>${escapeXml(blog.title)}</title>\n    <link>${escapeXml(detailUrl)}</link>\n    <guid>${escapeXml(detailUrl)}</guid>\n${categories}    <description>${escapeXml(normalizeDescription(blog.description || blog.content))}</description>\n    <pubDate>${new Date(blog.date).toUTCString()}</pubDate>\n  </item>`;
    })
    .join('\n');

  // 标签订阅与主订阅共用同一套 guid 与摘要口径，同一篇文章不会被当成两篇
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0">\n<channel>\n  <title>${escapeXml(channelTitle)}</title>\n  <link>${escapeXml(channelLink)}</link>\n  <description>${escapeXml(channelDescription)}</description>\n  <language>${SITE_LANGUAGE}</language>\n  <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>\n  <image>\n    <url>${escapeXml(SITE_IMAGE)}</url>\n    <title>${escapeXml(channelTitle)}</title>\n    <link>${escapeXml(channelLink)}</link>\n  </image>\n${items}\n</channel>\n</rss>\n`;
}

/** 只保留含指定标签的文章（按标签 token 精确匹配） */
export function filterBlogsByTag(blogs, tagLabel) {
  return blogs.filter((blog) => parseBlogTags(blog).includes(tagLabel));
}

/** 只保留含指定标签的文章，没有匹配时输出一个合法的空频道 */
export function buildTagRssXml(blogs, feed) {
  return buildRssXml(filterBlogsByTag(blogs, feed.tag), {
    title: feed.title,
    link: `${SITE_ORIGIN}${withTrailingSlash('/blog/article')}`,
    description: feed.description,
  });
}

export function buildSitemapXml(blogs) {
  // 只收录自 canonical 的 HTML 页面：
  // - /welcome 已 301 到首页，收录它只会让 GSC 报「提交的网址未选为规范网址」
  // - rss.xml 是订阅源，不是网页，靠 <link rel="alternate"> 被发现即可
  const staticUrls = [
    { url: '/', changefreq: 'daily', priority: 1.0 },
    { url: '/blog/all', changefreq: 'weekly', priority: 0.8 },
    { url: '/blog/article', changefreq: 'weekly', priority: 0.8 },
    { url: '/link', changefreq: 'weekly', priority: 0.5 },
    { url: '/circle', changefreq: 'weekly', priority: 0.5 },
    { url: '/about', changefreq: 'monthly', priority: 0.5 },
    { url: '/book', changefreq: 'monthly', priority: 0.5 },
    { url: '/game', changefreq: 'monthly', priority: 0.5 },
    { url: '/equipment', changefreq: 'monthly', priority: 0.5 },
    { url: '/changelog', changefreq: 'monthly', priority: 0.3 },
    { url: '/life', changefreq: 'weekly', priority: 0.6 },
  ];

  const entries = [
    ...staticUrls.map(({ url, changefreq, priority }) => ({
      url,
      changefreq,
      priority,
      lastmod: null,
    })),
    ...blogs.map((blog) => ({
      url: `/blog/blog-detail/${blog.id}`,
      changefreq: 'weekly',
      priority: blog.star ? 0.9 : 0.7,
      lastmod: blog.date,
    })),
  ];

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries
    .map(
      ({ url, lastmod, changefreq, priority }) =>
        `  <url>\n    <loc>${escapeXml(SITE_ORIGIN + withTrailingSlash(url))}</loc>${lastmod ? `\n    <lastmod>${new Date(lastmod).toISOString()}</lastmod>` : ''}${changefreq ? `\n    <changefreq>${changefreq}</changefreq>` : ''}${priority !== undefined ? `\n    <priority>${priority}</priority>` : ''}\n  </url>`,
    )
    .join('\n')}\n</urlset>\n`;
}
