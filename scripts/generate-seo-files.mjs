#!/usr/bin/env node
/**
 * 服务器定时任务：维护站点级 SEO 文件，并给新发布的内容补静态 SEO 外壳。
 *
 * 做两件事：
 *   1. 每小时全量：重新生成 `sitemap.xml`、`rss.xml` 与标签订阅，
 *      同时给还缺外壳的文章 / 游戏 / 点滴补上静态页；
 *   2. `--shells-only`（建议每 5 分钟跑）：只检查并补缺失的详情页外壳，
 *      不重写 sitemap / rss —— 文章在 ERP 发布后不必等主站重新部署，
 *      也不必等整点，很快就有自己的 canonical / meta。
 *
 * 背景：主站是纯客户端 Angular，详情页的 title / canonical / 正文都靠构建时
 * 生成的 `browser/**\/index.html` 静态外壳。ERP 新发的文章在下次部署前没有外壳，
 * 会回落到首页那份 index.html（canonical 指向首页），Google 会把它当成首页重复页。
 *
 * 依赖只有 Node 内置模块 + 全局 fetch：
 *   - 生成逻辑与构建共用 `seo-files.mjs` / `seo-shell.mjs`；
 *   - 原始 HTML 模板：`--template` 或 `<out>/../seo-template.html`（部署时同步）；
 *   - markdown 渲染：同目录下随脚本同步的 `marked.esm.js`，缺了就退化成纯文本段落。
 *
 * 用法：
 *   node generate-seo-files.mjs --out /www/wwwroot/FlowersInkV2/browser
 *   node generate-seo-files.mjs --out /www/wwwroot/FlowersInkV2/browser --shells-only
 */

import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildRssXml,
  buildSitemapXml,
  buildTagRssXml,
  filterBlogsByTag,
  TAG_FEEDS,
  SITE_ORIGIN,
} from './seo-files.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const API_ORIGIN = process.env.FLOWERSINK_API_ORIGIN ?? 'https://api.flowersink.com';

/** 只查目录（不含正文），用于 5 分钟一次的补外壳检查，响应只有几十 KB */
const BLOG_META_QUERY = {
  includeCommentUsers: 'false',
  includeContent: 'false',
  limit: '999',
};

/** 接口拿到的文章数少于这个值就认为不对劲，宁可不写也不要覆盖成残缺内容 */
const MIN_EXPECTED_BLOGS = 10;

function parseArgs(argv) {
  const args = { outDir: null, templatePath: null, shellsOnly: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--out' && argv[i + 1]) {
      args.outDir = path.resolve(argv[i + 1]);
      i += 1;
    } else if (arg === '--template' && argv[i + 1]) {
      args.templatePath = path.resolve(argv[i + 1]);
      i += 1;
    } else if (arg === '--shells-only') {
      args.shellsOnly = true;
    }
  }
  if (!args.outDir) {
    // 服务器上的默认布局：脚本在 <项目>/scripts/，产物在 <项目>/browser/
    args.outDir = path.resolve(__dirname, '..', 'browser');
  }
  if (!args.templatePath) {
    args.templatePath = path.resolve(args.outDir, '..', 'seo-template.html');
  }
  return args;
}

/** 先写临时文件再改名，避免进程中途挂掉留下半截文件 */
async function writeAtomic(filePath, content) {
  const tmp = `${filePath}.tmp`;
  await fs.writeFile(tmp, content, 'utf8');
  await fs.rename(tmp, filePath);
}

async function writeShell(filePath, content) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await writeAtomic(filePath, content);
}

async function fetchJson(endpoint, params = {}) {
  const url = new URL(endpoint, API_ORIGIN);
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, String(value));
    }
  });

  // CDN 的 Referer 白名单会拦掉不带 Referer 的请求，本方脚本必须自报来源
  const response = await fetch(url, { headers: { Referer: SITE_ORIGIN } });
  if (!response.ok) {
    throw new Error(`拉取接口失败：HTTP ${response.status} ${url}`);
  }
  return response.json();
}

async function loadTemplate(templatePath) {
  try {
    return await fs.readFile(templatePath, 'utf8');
  } catch {
    throw new Error(`未找到 SEO 外壳模板：${templatePath}`);
  }
}

async function loadMarkdownRenderer() {
  try {
    const mod = await import('./marked.esm.js');
    const marked = mod.marked ?? mod.default ?? mod;
    if (marked && typeof marked.parse === 'function') {
      marked.setOptions?.({ breaks: true, gfm: true });
      try {
        const cjk = await import('./marked-cjk-friendly.mjs');
        const create = cjk.default ?? cjk;
        if (typeof create === 'function') marked.use(create());
      } catch {
        // 扩展没同步上来就沿用默认规则，外壳照样生成
      }
      return (content) => marked.parse(content || '');
    }
  } catch {
    // 没有 marked 也能生成可用的外壳，只是正文退化成纯文本段落
  }
  return null;
}

async function fetchFriendLinks() {
  try {
    const payload = await fetchJson('/site/link', {
      isApproved: 'true',
      page: '1',
      pageSize: '100',
    });
    return (payload?.data?.data ?? []).filter((item) => item?.name && item?.url);
  } catch (error) {
    console.warn(`[generate-seo-files] 友链拉取失败，外壳侧栏留空：${error.message}`);
    return [];
  }
}

function shellPath(outDir, kind, id) {
  return path.join(outDir, kind, String(id), 'index.html');
}

/** 返回缺少外壳的条目（按 id 去重） */
function findMissing(outDir, kind, items) {
  const missing = [];
  const seen = new Set();
  for (const item of items ?? []) {
    const id = item?.id;
    if (id === undefined || id === null || seen.has(id)) {
      continue;
    }
    seen.add(id);
    if (!existsSync(shellPath(outDir, kind, id))) {
      missing.push(item);
    }
  }
  return missing;
}

async function generateDetailShells({
  outDir,
  templatePath,
  blogs = [],
  games = [],
  lifeItems = [],
  fetchBlogDetail,
}) {
  const missingBlogs = findMissing(outDir, 'blog/blog-detail', blogs);
  const missingGames = findMissing(outDir, 'game', games);
  const missingLife = findMissing(outDir, 'life', lifeItems);

  const totalMissing = missingBlogs.length + missingGames.length + missingLife.length;
  if (totalMissing === 0) {
    return { blogs: 0, games: 0, life: 0 };
  }

  const [template, markdownToHtml, friendLinks] = await Promise.all([
    loadTemplate(templatePath),
    loadMarkdownRenderer(),
    fetchFriendLinks(),
  ]);
  // 延迟加载，避免脚本每次启动都去解析 seo-shell.mjs；只有真要写文件时才需要
  const shell = await import('./seo-shell.mjs');
  const renderMarkdown = markdownToHtml ?? shell.fallbackMarkdownToHtml;

  let blogCount = 0;
  for (const summary of missingBlogs) {
    let blog = summary;
    if (!summary.content && fetchBlogDetail) {
      blog = await fetchBlogDetail(summary.id);
    }
    if (!blog) {
      continue;
    }
    const html = shell.renderBlogDetailPage(template, blog, friendLinks, {
      markdownToHtml: renderMarkdown,
      relatedBlogs: shell.pickRelatedBlogs(blogs, blog),
    });
    await writeShell(shellPath(outDir, 'blog/blog-detail', blog.id), html);
    blogCount += 1;
  }

  let gameCount = 0;
  for (const game of missingGames) {
    await writeShell(
      shellPath(outDir, 'game', game.id),
      shell.renderGameDetailPage(template, game, friendLinks),
    );
    gameCount += 1;
  }

  let lifeCount = 0;
  for (const item of missingLife) {
    await writeShell(
      shellPath(outDir, 'life', item.id),
      shell.renderLifeDetailPage(template, item, friendLinks),
    );
    lifeCount += 1;
  }

  return { blogs: blogCount, games: gameCount, life: lifeCount };
}

function formatShellSummary(result) {
  const parts = [];
  if (result.blogs) parts.push(`文章 ${result.blogs} 篇`);
  if (result.games) parts.push(`游戏 ${result.games} 个`);
  if (result.life) parts.push(`点滴 ${result.life} 条`);
  return parts.join('、');
}

/** 每小时全量：重写 sitemap / rss，并补缺失的外壳 */
async function runFull(args, startedAt) {
  const { outDir, templatePath } = args;
  const payload = await fetchJson('/blog', {
    includeCommentUsers: 'false',
    includeContent: 'true',
    limit: '999',
  });
  const blogs = payload?.data?.data;

  if (!Array.isArray(blogs)) {
    throw new Error('文章列表返回结构不符合预期，未写入任何文件');
  }
  if (blogs.length < MIN_EXPECTED_BLOGS) {
    throw new Error(
      `只拿到 ${blogs.length} 篇文章（低于 ${MIN_EXPECTED_BLOGS} 篇），疑似接口异常，未写入任何文件`,
    );
  }

  await fs.mkdir(outDir, { recursive: true });
  await writeAtomic(path.join(outDir, 'rss.xml'), buildRssXml(blogs));
  await writeAtomic(path.join(outDir, 'sitemap.xml'), buildSitemapXml(blogs));

  // 标签订阅单独成文件；标签暂时没有文章时也照常写出一份空频道
  const tagFeedCounts = [];
  for (const feed of TAG_FEEDS) {
    await writeAtomic(
      path.join(outDir, `rss-${feed.slug}.xml`),
      buildTagRssXml(blogs, feed),
    );
    tagFeedCounts.push(
      `${feed.slug}=${filterBlogsByTag(blogs, feed.tag).length} 篇`,
    );
  }

  let shellResult = { blogs: 0, games: 0, life: 0 };
  try {
    const [gamesPayload, lifePayload] = await Promise.all([
      fetchJson('/world/game/list', { limit: '999' }).catch(() => null),
      fetchJson('/life', { limit: '999' }).catch(() => null),
    ]);
    shellResult = await generateDetailShells({
      outDir,
      templatePath,
      blogs,
      games: gamesPayload?.data?.games ?? [],
      lifeItems: lifePayload?.data?.data ?? [],
    });
  } catch (error) {
    console.warn(`[generate-seo-files] 静态外壳补生成失败：${error.message}`);
  }

  const shellSummary = formatShellSummary(shellResult);
  console.log(
    `[generate-seo-files] 已更新 ${outDir} 下的 rss.xml 与 sitemap.xml，` +
      `共 ${blogs.length} 篇文章，耗时 ${Date.now() - startedAt}ms` +
      (tagFeedCounts.length ? `（标签订阅：${tagFeedCounts.join('，')}）` : '') +
      (shellSummary ? `；补生成外壳：${shellSummary}` : ''),
  );
}

/** 每 5 分钟：只补缺失的详情页外壳，不动 sitemap / rss */
async function runShellsOnly(args) {
  const { outDir, templatePath } = args;
  const [blogsPayload, gamesPayload, lifePayload] = await Promise.all([
    fetchJson('/blog', BLOG_META_QUERY),
    fetchJson('/world/game/list', { limit: '999' }),
    fetchJson('/life', { limit: '999' }),
  ]);
  const blogs = blogsPayload?.data?.data;
  if (!Array.isArray(blogs)) {
    throw new Error('文章列表返回结构不符合预期，未写入任何文件');
  }

  const startedAt = Date.now();
  const shellResult = await generateDetailShells({
    outDir,
    templatePath,
    blogs,
    games: gamesPayload?.data?.games ?? [],
    lifeItems: lifePayload?.data?.data ?? [],
    fetchBlogDetail: async (id) => {
      const detail = await fetchJson(`/blog/detail/${id}`);
      return detail?.data ?? null;
    },
  });

  const shellSummary = formatShellSummary(shellResult);
  if (shellSummary) {
    console.log(
      `[generate-seo-files] 补生成静态外壳：${shellSummary}，耗时 ${Date.now() - startedAt}ms`,
    );
  }
}

async function main() {
  const startedAt = Date.now();
  const args = parseArgs(process.argv.slice(2));
  if (args.shellsOnly) {
    await runShellsOnly(args);
  } else {
    await runFull(args, startedAt);
  }
}

main().catch((error) => {
  console.error(`[generate-seo-files] ${error.message}`);
  process.exitCode = 1;
});
