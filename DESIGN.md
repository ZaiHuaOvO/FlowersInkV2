# 花墨主站 · 设计规范（DESIGN.md）

> 这是**唯一**的设计规则入口。动任何视觉相关代码之前先读这一份，再读要改的那个文件。
> 这里写「怎么用、什么时候用、什么不要做」；**具体的值一律以 CSS 里的 token 为准**，本文不复制数值，避免第二份会过期的数据表。
>
> 可视化版本：站内 `/design`。产品背景：`PRODUCT.md`。详细治理与流程：`src/docs/ai/design-system-governance.md`。
> 审计证据与例外登记：`src/docs/ai/design-system-audit.md`。

---

## 0. 可执行的硬规则

1. **颜色只用 `--fi-*` token**。页面 CSS 不写十六进制、不写 `rgb()`。确实需要一个临时色（第三方库限制、数据可视化）时，写进离它最近的共享层并说明原因。
2. **字号与字重只用 token 或语义类**。不要在页面里新造 `15px`、`11px` 这类值。
3. **间距、圆角、阴影优先 token**。布局结构尺寸（栅格、媒体查询、`calc()` 里的结构值）不受此限。
4. **先找再写**：`common_ui/css/` → `fl_ui/` → 页面现有实现。同一个视觉作用写第二遍就是错的。
5. **第二处复用必须回提**到 `fi-*.css` 或 `fl_ui/`，两个页面一起改引用。
6. **改公共 token / 组件 / 动画时，同一次改动里同步 `/design`**。新增 token 要同时加进 `pages/design/design-tokens.data.ts`（只加名字与用途）。
7. **`/design` 不许出现静态值**：颜色/间距/圆角一律 `var(--fi-*)`，组件一律 import 真实实现，页面私有 CSS 只写展示脚手架。
8. **状态要齐**：hover / focus-visible / active / disabled / loading / empty / error。缺状态比缺样式更严重。
9. **键盘与触屏同等对待**：可点元素必须是 `<button>`/`<a>`，或带 `role` + `tabindex` + Enter/Space 处理；移动端主操作触控目标 ≥ 44px。
10. **尊重 `prefers-reduced-motion`**：新增位移/循环动画不得绕过 `fi-base.css` 的兜底；Angular 触发器的减少动态在 `app.config.ts` 里处理。
11. **两套主题，只有两套**：明亮 / 暗色，默认明亮。主题由根元素 `data-theme="light|dark"` 驱动，颜色 token 在 `fi-tokens.css` 的两套根选择器里成对维护。页面里**不许**写 `[data-theme]` 私有覆盖，也不许建第二套主题类名。

---

## 1. 设计系统在哪里（四层）

| 层 | 位置 | 放什么 | 改它的代价 |
|---|---|---|---|
| Token | `src/app/common_ui/css/fi-tokens.css` | 颜色、字号、行高、字重、间距、圆角、阴影、控件高度、动效时长/曲线/抬升、安全区 | 改一处影响全站，必须在浏览器里逐页看 |
| Base | `fi-base.css` | reset、全局排版、`.fi-text-*` 语义类、utility、焦点环、reduced-motion 兜底、图片淡入 | 影响全站排版，风险中等 |
| Component | `fi-card/tag/form/alert/tabs/dots/timeline/layout/overrides/markdown-*.css`、`comment.css`、`fl_ui/*` | 跨页面复用的块与 ng-zorro 覆盖 | 影响使用它的每一页 |
| Feature | 各页面/组件自己的 `.component.css` | 只放页面独有的布局与业务表达 | 只影响自己 |

命名约定：`--fi-*` 是 token，`.fi-*` 是共享类，`fl*` 是 Angular 指令/组件，无前缀的是页面私有。

**样式引入顺序**：`src/styles.css` 第一行以 `@import ... layer(vendor)` 引入 ng-zorro 的预构建样式，其余全部是未分层样式。**未分层规则永远胜过分层规则**，所以覆盖不依赖加载顺序，也**不再需要用 `!important` 去压 ng-zorro**（细节见治理文档 §4）。

---

## 2. 颜色

- **品牌色只有一个**：`--fi-primary` 及其 hover / active / outline 三态。不要再引入第二种品牌色。
- **语义色成对使用**：`--fi-success/-warning/-danger/-info` 是**大色块/图标**色，各自的 `-bg` 是浅底。语义色**不能直接当正文色**（warning 压在自身浅底上只有 2.49:1）；提示框的正文由 `fi-alert.css` 用 `color-mix` 压暗后给出。
- **文字只从文字层取**：`--fi-text-heading` / `--fi-text-body` / `--fi-text-caption`（等价 `--fi-text-muted`）/ `--fi-text-inverse`。
- **表面三层**：页面底（`--fi-bg-page`）→ 容器/卡片（`--fi-surface` / `--fi-card-bg`）→ 浮层（`--fi-bg-elevated`）。三者当前同色，靠边框与阴影区分层级，**不要靠再加一层更深的背景**。
- **状态不能只靠颜色**：成功/失败/待审必须同时有文字或图标。
- 对比度底线：正文 ≥ 4.5:1，大字号 ≥ 3:1。占位符当前 3.18:1，是已知的、可接受的下限，不要再降低。

### 2.1 明亮与暗色

- 两套主题共用同一组 `--fi-*` 名，只在 `:root`（明亮）与 `:root[data-theme='dark']`（暗色）里给不同的值；`/design` 的 `[data-fi-preview-theme]` 容器复用同一组定义，只作用于预览块。任何页面/组件都通过 `var()` 取值，不感知当前主题。
- 暗色方向：暖石墨 / 深咖啡灰页面底 + 柔和羊皮纸文字 + 低饱和琥珀棕主色。比例约 70–80% 页面底、15–25% 表面层、少量品牌强调。
- 禁止纯 `#000000` 页面底与纯 `#FFFFFF` 正文色；暗色底用 `--fi-bg-page`，正文用 `--fi-text`。
- `--fi-text-inverse` 表示「压在品牌色/主色实底上的反白文字」，不是「浅色主题里的白字」。明亮下是奶油白，暗色下是深棕黑，暗色正文不要拿它当文字色。
- 图片、Logo、插画不跟随反色：素材自带的白底或深色线条在暗色下保持原样，必要时补容器底色（`--fi-surface`）；**禁止 `filter: invert()` 或整体反色**。
- 主题切换只改根元素属性并持久化到 `localStorage['fi-theme']`；首屏由 `index.html` 内联脚本在样式之前落属性，避免闪白 / 闪黑。
- `meta[name="theme-color"]` 跟随 `--fi-bg-page`；根部 `color-scheme` 由主题块声明，滚动条、表单控件与系统界面随主题走。
- 切换用 View Transitions 做整页圆形揭示：从开关位置展开新主题快照，`--fi-motion-reveal`（520ms）；不支持 View Transitions 时回退到 240ms 颜色过渡；`prefers-reduced-motion: reduce` 下瞬切。
- CDK / ng-zorro 浮层挂在 `body`，主题覆盖一律写在全局 `fi-overrides.css`，不要试图在组件封装里穿透。

---

## 3. 排版

- 字号阶梯只有六档（`xs/sm/md/lg/xl/2xl`）。桌面正文用 `md`，长文正文用 `lg`。
- 语义类优先：标题 `.fi-text-title-1/-2`，正文 `.fi-text-body`，说明 `.fi-text-caption`，强调 `.fi-text-strong`，链接 `.fi-text-link`，品牌色强调 `.fi-primary-text`。**不要为强调另写 font-weight/color**。
- 长文（Markdown 正文）自成一套，由 `markdown-zaihua.css` 统一负责：正文 16px / 行高 1.8，标题层级小于页面标题，作用域挂在 `#currentAnchor`。改它等于改所有文章，必须抽查代码块、表格、图片、引用四种元素。
- 中英文混排依赖自托管可变字体：Inter（西文）、Noto Sans SC（按用字切 14 片）、Noto Emoji。**不要加 Google Fonts 外链**。
- 移动端：正文阅读字号 16px（长文），元信息（时间、字数、来源）维持 `sm`=13px。

---

## 4. 间距、版式与表面

- 间距九档（4→52px）。卡片内部常用 `space-3/4`，卡片之间 `space-4/5`，分区之间 `space-6/7`，页面级 `space-7/8`。
- 页面容器：标准 `.fi-page`（`--fi-page-max`）/ 窄版 `.fi-page--narrow`（`--fi-page-max-narrow`）/ 双栏 `.fi-page-sidebar-layout`（侧栏 `clamp(304px, 24vw, 316px)`）/ 铺满外壳 `.fi-page--flush`（不限宽，只给外边距）。页面主列写 `min(var(--fi-page-max), 100%)`，**不要写 `min(70vw, …)`**——平板段会两侧空一大片。
- 视口高度：页面最外层同时挂 `.fi-screen`（`min-height: 100dvh − 48px`，带 `100vh` 兜底），不要每页自己写 `calc(100vh - 48px)`。
- 层叠：跨组件的那几层用 `--fi-z-float/--fi-z-sticky/--fi-z-scrim/--fi-z-popover/--fi-z-popover-raised/--fi-z-toast`；页面内部的 1~5 留在组件里。
- 圆角五档 + 两个历史例外（`--fi-input-radius`、`--fi-tag-radius`）。`--fi-radius-pill` 只给标签与圆形头像容器。
- 阴影三档：静态卡片 `soft`、默认层级 `shadow`、hover 抬升 `shadow-hover`。**不要同时叠边框 + 强阴影 + 抬升**，三者选一到二。
- 不是每段内容都要包卡片：内容分组用间距和标题，卡片只用于可点击的独立单元。

---

## 5. 组件与状态

| 组件 | 用法 | 状态 |
|---|---|---|
| `fl-button` | `variant` outline/solid/ghost × `size` sm/md/lg × `disabled` × `block`；可直接 `routerLink` | hover 抬升 `--fi-motion-lift`、active 归位、focus-visible 外环、disabled 0.58 透明 |
| `fl-input` / `nz-input` | 输入框、文本域、select 的统一样式 | hover / focus 环 / disabled / 错误态由 `fi-form.css` 给 |
| `fl-card` / `flCardHover` | 静态卡片 / 可悬浮卡片 | hover：抬升 2px + 阴影升级 + 底色变化 |
| `fl-tag` | soft（默认）/ outline / solid；`flTagInteractive` 才可交互 | hover 变色；只有可交互时才抬升 |
| `flTooltip` | 短文本即时提示；hover / focus 当帧显示 | 无延迟 / 无淡入；`pointer-events: none`；自动上下翻转并夹在视口内 |
| `fl-alert` | soft / outline / solid × 4 语义 | 标题用压暗语义色，正文统一 `--fi-text-body` |
| `fl-comment-*` | 评论区（内容 / 卡片 / 编辑器 / 看板） | 样式集中在 `comment.css`，三处渲染共用一套 |
| 时间轴 / 切换条 / 圆点 | `.fi-simple-timeline` / `.fi-tab-bar` / `.fi-dots` | 圆点跟随主色；切换条需可键盘操作 |

- 主题开关：页头桌面端与移动端导航都提供真实 `<button>`，44×44 热区，带 `aria-label` 与 `aria-pressed`；明亮显示月亮、暗色显示太阳，Enter / Space 可切换且无需刷新。移动端紧邻导航按钮，按钮本身不画边框，hover 只变底色与图标色。`/design` 的「主题」章节用真实 token 与组件并排展示两套主题。
- 触控目标：主操作按钮与输入框移动端 ≥ 44px；图标小按钮视觉可小，热区必须放大。
- 焦点环：全局 `:focus-visible` 给 `a/button/summary/[role=button]/[tabindex]` 与 ng-zorro 控件；自定义组件若 `outline: 0`，必须补 `box-shadow` 环。
- 加载：全站统一 `nz-spin` + 「死机」动图；页面级加载加 `[nzDelay]="600"`，避免一闪而过。
- 空状态：整页/整块用 `flower-nodata`；列表或侧栏内用 `.fi-empty-note`。
- 错误必须可区分于「没有数据」，并给重试入口——统一用 `flower-error-state`（`message` + `retry`），不要每页自己写。
- 即时提示：短文本统一用 `flTooltip`，交互基准来自评论区表情包的名字提示。移入 / 聚焦当帧出现，无延迟、无淡入淡出；浮层挂 `body`、`position: fixed`，不依附滚动容器；`pointer-events: none` 不遮挡指针；空间不足自动上下翻转并夹在视口内；滚动或尺寸变化时隐藏。`nz-tooltip` 只保留给需要富内容或复杂布局的浮层，普通文字提示不再新增。

---

## 6. 动效

- 三档时长（fast/normal/slow）+ 两条缓动：常规交互用 `--fi-ease-standard`，抽屉展开/收起与悬浮播放器这类尺寸连续形变用 `--fi-ease-drawer`。Angular 触发器在 `common_ui/animations/animation.ts` 里另存同一组常量（Web Animations API 不认 CSS 变量），`/design` 动效章节是两边的对照表。
- 入场：页面主体 20px 上浮 + 淡入；侧栏晚半拍。**不再加路由转场**（懒加载 + 页面自入场已是这套架构的正解）。
- 异步内容落地：数据到位那一刻才给容器加 `.fi-reveal-in`（`fi-base.css`），纯不透明度 320ms 淡入、不位移。加载中的骨架屏同样走 600ms 门槛，不许一进页面就闪一下再换掉。
- 不做：滚动揭示（会推迟已加载内容的可见时间）、无限环境动画（现有 4 个已足够）、纯装饰弹跳。
- 回弹曲线（`cubic-bezier(0.34,1.56,0.64,1)`）**只用于「弹出来」的语义**：想法气泡、点赞爆发。其余交互默认用 `--fi-ease-standard`，仅在抽屉展开/收起、悬浮播放器三态这类大尺寸连续形变中用 `--fi-ease-drawer`。
- 循环/位移动画必须被 `fi-base.css` 的 `prefers-reduced-motion` 覆盖；Angular 侧的减少动态由 `app.config.ts` 关闭。
- 主题切换是整页圆形揭示，不做逐元素颜色过渡；不要在单个组件里再加一套 `[data-theme]` 动画。

---

## 7. 响应式

- 四档断点，**只能硬编码**（`@media` 不接受 `var()`）：480 小屏手机 / 768 手机平板分界（与 `WindowService.isMobile` 对齐）/ 1024 过渡 / 1200 宽屏。
- 移动端用 `@media` 覆盖同一个类，**不要**再造一套 `.mobile-*` 前缀类（历史遗留的 `.mobile-nav-*`、`.mobile-tag-*` 属允许例外，新增不要跟随）。
- 安全区：`--fi-safe-top/right/bottom/left` 来自 `env(safe-area-inset-*)`，`index.html` 已开 `viewport-fit=cover`；固定定位的头部、回顶、底部提示必须计入安全区。
- 必测宽度：375 / 768 / 1024 / 1440。

---

## 8. 可访问性

- 所有可点元素可键盘到达、可 Enter/Space 触发、有可读名称（图标按钮补 `aria-label`）。
- 图片必须有 `alt`（纯装饰用 `alt=""`）；图片默认 `loading="lazy" decoding="async"`。
- 语义结构：页面唯一 `h1`，标题层级不跳级；导航用 `<nav>`，主内容用 `<main>`。
- 不用颜色单独传达状态；不把静态内容做成「看起来可点」。
- 触屏上不能只有 hover 才能发现的功能（代码块复制按钮、友链评价气泡都属此类，需提供触屏路径）。

---

## 9. 品牌例外（通用检测器会报，但**不要改**）

| 例外 | 原因 | 处理 |
|---|---|---|
| Inter 字体 | 有意选定并自托管（14 片中文按用字切分），换掉会重新引入外链与阻塞 | `overused-font` 忽略 |
| 明亮主题奶油底 `#fff8f3` | 品牌底色，不是模板化米色；暗色对应暖石墨 token，不是同一组值 | `cream-palette` 忽略 |
| 明亮主题棕金主色 `#8b5a2b` | 唯一品牌色；暗色对应低饱和琥珀棕 token | `ai-color-palette` 忽略 |
| 代码块 Prism 语法配色 | 代码块在两套主题下都保持深色代码面板，语法 token 色固定，不随主题改变 | 固定值例外，不检测 |
| 媒体黑色遮罩 / 投影 | 图片悬停遮罩与媒体元素上的黑色半透明阴影属于内容层效果，不参与主题 | 允许 `rgba(0,0,0,…)` |
| 永久图标（forever）品牌蓝 `#2594FF` | 品牌标识原色，不随主题反色 | 保留 |
| 主题启动常量 | `index.html` 首屏脚本与 `ThemeService` 需要样式加载前的 `theme-color` 兜底值 | 只允许这两处，不得扩散 |
| 引用块左侧粗描边 | Markdown 引用的经典表达（VitePress / Typora 取向），全站仅此一处语义 | `side-tab` 忽略 |
| 想法气泡回弹、点赞爆发 | 有明确的「弹出」语义，不是装饰 | `bounce-easing` 局部忽略 |
| Markdown 图片默认 70% 宽 | 文章排版决定，正文可显式覆盖 | 不处理 |
| 入场轻微上浮 20px | 2026-10-02 已拍板 | 不处理 |
| 表单占位符 3.2:1 | 再压深会与输入内容分不清；输入后即消失 | 保持 |
| 热力图月份刻度 9px | 对齐 11px 单元格，放大即错位；属图表刻度 | 保持 |
| 身份标签底色（`#c06078` 等） | 由 ERP 接口下发，管理员配色 | 主站不改色；在 ERP 侧限调色板 |

新增例外必须同时写进 `src/docs/ai/design-system-audit.md` 的例外表，并注明忽略方式。

---

## 10. 新增/修改 UI 的流程

1. 读本文 → 打开 `/design` 对应章节，确认有没有现成件。
2. 搜 `common_ui/css/`、`fl_ui/`、相邻页面。
3. 用现有 token / 语义类 / 组件写第一版。
4. 确实表达不了，才新增 token 或组件；同时补 `/design` 与 `design-tokens.data.ts`。
5. 状态补齐（hover/focus/active/disabled/loading/empty/error）。
6. 跑 `npm run lint:css`、`npm run build:prod`，在**明亮 / 暗色 × 375 / 768 / 1440** 各看一遍；涉及浮层时连同 modal / drawer / dropdown / tooltip 一起看。
7. 交付说明写清：复用了什么、新增了什么、为什么不能复用、验证了什么。

---

## 11. 文档地图

| 文档 | 职责 |
|---|---|
| `DESIGN.md`（本文） | 设计规则单一入口，开发者与 AI 必读 |
| `PRODUCT.md` | 稳定的产品事实，不含视觉规则 |
| `AGENTS.md` | Agent 行为约束、命令、跨项目约定 |
| `src/docs/ai/design-system-governance.md` | 分层职责、复用与回提流程、审查清单、变更顺序 |
| `src/docs/ai/design-system-audit.md` | 本次体检证据、检测器基线、例外登记 |
| `src/docs/ai/design-system-migration-plan.md` | 分阶段迁移批次与验收状态 |
| `/design` 页面 | 规则的可运行展示；改公共层必须同步 |
