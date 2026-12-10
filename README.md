<h1 align="center">花墨</h1>
<p align="center">
  <img src="https://img.shields.io/badge/angular-21.2.25-red">
  <img src="https://img.shields.io/badge/node_js-22.12.0-green">
  <img src="https://img.shields.io/badge/ng--zorro-21.3.1-blue">
  <img src="https://img.shields.io/badge/Author-%E5%86%8D%E8%8A%B1-pink">
</p>
<hr>

## 项目简介

本项目是基于 `Angular 21`（standalone）开发的个人博客主站，纯客户端构建，兼容手机端。

当前包含的模块：

- 首页：精选内容与公告
- 写作：博客归档、文章列表、详情、Markdown 渲染、表情评论、段落想法
- 点滴：时间轴与详情弹窗
- 见闻：书籍、游戏、装备
- 友链与友圈（好友 RSS 文章快照）
- 关于、赞赏、更新记录、设计规范
- 「再花的订阅」：站长私人阅读夹，站内不放任何入口
- 路由预取、图片懒加载、HTTP 缓存、静态 SEO 外壳

项目实现网址：[花墨](https://flowersink.com/)

设计规则见 [DESIGN.md](./DESIGN.md)，产品背景见 [PRODUCT.md](./PRODUCT.md)，开发约束见 [AGENTS.md](./AGENTS.md)。

## 使用

请确保 Node.js 环境为 `^20.19.0 || ^22.12.0 || >=24.0.0`（我使用的是 v22.12.0）。

在项目根目录执行 `npm install` 等待环境安装完成，然后执行 `npm run start` 启动开发服务器。

| 类别 | 命令 |
| --- | --- |
| 开发启动 | `npm run start` |
| 测试环境启动 | `npm run st` |
| 生产配置启动 | `npm run sp` |
| 构建 | `npm run build` |
| 生产构建 | `npm run build:prod` / `npm run build:fast` / `npm run build:full` |
| 测试环境构建 | `npm run build:test` |
| 监听构建 | `npm run watch` |
| 检查 | `npm run test` / `npm run lint:css` / `npm run visual` |
| 部署 | `npm run deploy` |

> 构建命令会先执行 `ng build`，再运行 `scripts/generate-static-seo.mjs` 生成静态 SEO 外壳。新增页面路由时记得同步该脚本，否则线上该页会回落到首页的外壳。

## 项目结构

```
src
├─assets------------------------【静态文件目录】
│  ├─fonts----------------------字体
│  ├─img------------------------公共图片
│  │  ├─QRCode------------------二维码
│  │  ├─about-------------------关于页图片
│  │  ├─comment-----------------评论用表情
│  │  ├─web---------------------站点公共图片（图标、备案图标、动图）
│  │  └─test--------------------废弃文件
│  ├─vendor---------------------运行时脚本（Prism、ClipboardJS）
│  ├─再花 / 方长 / 粉毛再花-----评论表情包
│  └─manifest.webmanifest-------PWA 清单
├─app
│  ├─pages----------------------【页面目录】
│  │  ├─welcome-----------------首页（announcement-card / announcement-detail）
│  │  ├─blog--------------------写作（归档 all / 写作 article / 详情 blog-detail）
│  │  ├─life--------------------点滴时间轴（heart / life-dialog）
│  │  ├─about-------------------关于
│  │  ├─link--------------------友链（列表 / 申请）
│  │  ├─circle------------------友圈
│  │  ├─world-------------------见闻（book / game / equipment）
│  │  ├─donate------------------赞赏
│  │  ├─changelog---------------更新记录
│  │  ├─design------------------设计规范展示页
│  │  ├─subscribe---------------再花的订阅
│  │  └─error-------------------404
│  ├─components-----------------【公共组件目录】
│  │  ├─website-----------------header / footer / back-top / nodata / me-card /
│  │  │                          simple-captcha / external-link-confirm /
│  │  │                          bookmark-prompt / svg
│  │  ├─blog--------------------blog-card / blog-title / ask-question
│  │  ├─world-------------------book-card / game-card / game-compact-card /
│  │  │                          game-recommend-badge / equipment-card
│  │  ├─about-------------------edit-message / github-contributions
│  │  ├─link--------------------link-card
│  │  └─life--------------------food-waterfall
│  ├─services-------------------api / http / comment / captcha / external-link /
│  │                            github / question / visitor-tracking /
│  │                            route-prefetch / api-limiter / window / general
│  ├─shared---------------------comment / idea / constants / utils
│  ├─common_ui------------------css / animations / fl_ui（fl-button、fl-card、fl-comment-* 等）
│  ├─ts-------------------------emoji 表情数据
│  ├─icons-provider.ts----------图标白名单
│  └─app.config.ts / app.routes.ts / app.component.*
├─environments------------------环境配置
├─docs/ai-----------------------设计体系治理与审计文档
├─types-------------------------全局类型声明
├─index.html / main.ts / styles.css / robots.txt
```

项目根目录的 `scripts/` 存放构建与维护脚本：静态 SEO 外壳生成、表情清单生成、视觉检查、部署等。

## 相关文档

- [DESIGN.md](./DESIGN.md)：设计规则单一入口
- [PRODUCT.md](./PRODUCT.md)：稳定的产品背景
- [AGENTS.md](./AGENTS.md)：开发约束与不要做什么
- [docs/AI_PROJECT_CONTEXT.md](/d:/FLOWERSINK/docs/AI_PROJECT_CONTEXT.md)：跨项目接口矩阵与字段约定

## 联系我

关于本项目、博客搭建有任何疑问可在 issue 提出，或在[花墨](https://flowersink.com/)底部找到我的联系方式。
