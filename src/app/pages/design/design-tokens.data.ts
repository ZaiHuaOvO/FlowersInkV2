/**
 * 设计系统页的元数据 —— 只放「名字 + 用途」，不放值。
 *
 * 值一律由页面在运行时用 getComputedStyle 从 `:root` 读出来，
 * 色块与示例也一律用 `var(--fi-*)` 上色。
 * 这样改 `fi-tokens.css` 时本页会**自动跟着变**，不需要来回同步；
 * 新增 token 也只需要往下面的数组里加一行。
 *
 * 维护约定见 `FlowersInkV2/AGENTS.md` 的「前端复用治理规则」第 9~11 条。
 */

export type TokenKind =
  | 'color'
  | 'shadow'
  | 'length'
  | 'radius'
  | 'fontSize'
  | 'fontWeight'
  | 'motion';

export interface DesignToken {
  /** CSS 变量名，含 `--` 前缀 */
  name: string;
  /** 一句话说明「什么时候用它」 */
  usage: string;
  kind: TokenKind;
}

export interface DesignTokenGroup {
  id: string;
  title: string;
  desc: string;
  tokens: DesignToken[];
}

/* ------------------------------------------------------------------
   分组色板
   ------------------------------------------------------------------ */

export const COLOR_GROUPS: DesignTokenGroup[] = [
  {
    id: 'color-brand',
    title: '品牌色',
    desc: '全站唯一的主色及其三态。除主色外不要再引入第二种品牌色。',
    tokens: [
      { name: '--fi-primary', usage: '主色：链接、标题高亮、选中态、强调', kind: 'color' },
      { name: '--fi-primary-hover', usage: '主色 hover', kind: 'color' },
      { name: '--fi-primary-active', usage: '主色按下', kind: 'color' },
      { name: '--fi-primary-outline', usage: '主色外发光：focus 环、选中底色', kind: 'color' },
      { name: '--fi-brand-gradient', usage: '品牌渐变：站长徽标、头像兜底', kind: 'color' },
      { name: '--fi-admin-comment-bg', usage: '站长评论的暖色高亮', kind: 'color' },
      { name: '--fi-highlight-bg', usage: '标题高亮下划线', kind: 'color' },
      { name: '--fi-list-highlight-bg', usage: '推荐 / 置顶列表的渐变高亮', kind: 'color' },
    ],
  },
  {
    id: 'color-semantic',
    title: '语义色',
    desc: '每个语义色都成对出现：前景色 + 浅底色。底色用于提示框、标签。',
    tokens: [
      { name: '--fi-success', usage: '成功 · 前景', kind: 'color' },
      { name: '--fi-success-bg', usage: '成功 · 底色', kind: 'color' },
      { name: '--fi-warning', usage: '警告 · 前景', kind: 'color' },
      { name: '--fi-warning-bg', usage: '警告 · 底色', kind: 'color' },
      { name: '--fi-danger', usage: '错误 · 前景', kind: 'color' },
      { name: '--fi-danger-bg', usage: '错误 · 底色', kind: 'color' },
      { name: '--fi-info', usage: '信息 · 前景', kind: 'color' },
      { name: '--fi-info-bg', usage: '信息 · 底色', kind: 'color' },
    ],
  },
  {
    id: 'color-text',
    title: '文字层级',
    desc: '正文与说明文字只从这里取色。语义排版类 `.fi-text-*` 已经在内部引用了它们。',
    tokens: [
      { name: '--fi-text-heading', usage: '标题文字', kind: 'color' },
      { name: '--fi-text-body', usage: '正文字色', kind: 'color' },
      { name: '--fi-text-caption', usage: '次要 / 说明文字', kind: 'color' },
      { name: '--fi-text-inverse', usage: '品牌实底上的反色文字', kind: 'color' },
      { name: '--fi-text', usage: '默认文字色（等价 body）', kind: 'color' },
      { name: '--fi-text-muted', usage: '弱化文字（等价 caption）', kind: 'color' },
    ],
  },
  {
    id: 'color-surface',
    title: '背景与表面',
    desc: '页面底色 → 卡片 → 悬浮态，三层递进。',
    tokens: [
      { name: '--fi-bg-page', usage: '页面底色', kind: 'color' },
      { name: '--fi-bg-soft', usage: '次级页面 / 侧栏底色', kind: 'color' },
      { name: '--fi-bg-container', usage: '容器底色', kind: 'color' },
      { name: '--fi-bg-elevated', usage: '浮起表面（弹层）', kind: 'color' },
      { name: '--fi-header-bg', usage: '固定顶栏底色', kind: 'color' },
      { name: '--fi-surface', usage: '卡片 / 按钮默认底色', kind: 'color' },
      { name: '--fi-surface-soft', usage: 'hover 底色', kind: 'color' },
      { name: '--fi-card-bg', usage: '卡片默认底色', kind: 'color' },
      { name: '--fi-card-bg-hover', usage: '卡片 hover 底色', kind: 'color' },
    ],
  },
  {
    id: 'color-note-paper',
    title: '留言墙纸张',
    desc: '关于页留言便签的五种纸色，按留言 id 稳定分配。低饱和暖色，灰绿只做点缀。',
    tokens: [
      { name: '--fi-note-paper-cream', usage: '奶油米黄纸（主色）', kind: 'color' },
      { name: '--fi-note-paper-apricot', usage: '浅杏纸', kind: 'color' },
      { name: '--fi-note-paper-blush', usage: '淡粉橘纸', kind: 'color' },
      { name: '--fi-note-paper-oat', usage: '浅燕麦纸', kind: 'color' },
      { name: '--fi-note-paper-sage', usage: '灰绿纸（点缀）', kind: 'color' },
      { name: '--fi-note-highlight', usage: '便签顶部高光', kind: 'color' },
    ],
  },
  {
    id: 'color-browser',
    title: '浏览器表面与浮层',
    desc: '遮罩、文本选中、深色小提示片，以及覆盖在图片上的常量色。',
    tokens: [
      { name: '--fi-mask', usage: '弹窗 / 抽屉遮罩', kind: 'color' },
      { name: '--fi-mask-soft', usage: '页面内底部弹层遮罩', kind: 'color' },
      { name: '--fi-image-hover-mask', usage: '图片悬停遮罩', kind: 'color' },
      { name: '--fi-text-on-media', usage: '图片 / 固定深色徽标上的白字', kind: 'color' },
      { name: '--fi-selection-bg', usage: '文本选中底色', kind: 'color' },
      { name: '--fi-selection-text', usage: '文本选中文字色', kind: 'color' },
      { name: '--fi-tip-bg', usage: '深色小提示片底色', kind: 'color' },
      { name: '--fi-tip-fg', usage: '深色小提示片文字', kind: 'color' },
    ],
  },
  {
    id: 'color-border',
    title: '边框',
    desc: '两档。`--fi-border` 偏冷、用于中性分隔；`--fi-border-strong` 偏暖、用于强调描边。',
    tokens: [
      { name: '--fi-border', usage: '默认描边 / 分隔线', kind: 'color' },
      { name: '--fi-border-strong', usage: '强调描边（hover、时间轴线）', kind: 'color' },
    ],
  },
  {
    id: 'color-code',
    title: '代码块',
    desc: '正文与评论共用一套深色底，改这两组值两处一起变。',
    tokens: [
      { name: '--fi-code-bg', usage: '代码块底色', kind: 'color' },
      { name: '--fi-code-bg-top', usage: '代码块顶部渐变起点', kind: 'color' },
      { name: '--fi-code-fg', usage: '代码文字色', kind: 'color' },
      { name: '--fi-code-border', usage: '代码块描边', kind: 'color' },
      { name: '--fi-code-lang', usage: '代码块语言标签', kind: 'color' },
      { name: '--fi-code-button-bg', usage: '复制按钮底色', kind: 'color' },
      { name: '--fi-code-button-bg-hover', usage: '复制按钮 hover 底色', kind: 'color' },
      { name: '--fi-code-button-border', usage: '复制按钮描边', kind: 'color' },
      { name: '--fi-code-button-border-hover', usage: '复制按钮 hover 描边', kind: 'color' },
      { name: '--fi-code-button-fg', usage: '复制按钮文字', kind: 'color' },
    ],
  },
  {
    id: 'color-state',
    title: '状态角标与可视化',
    desc: '阅读状态、游戏分类、待审核徽标与提交热力图色阶。',
    tokens: [
      { name: '--fi-badge-gold', usage: '金棕角标（白字）', kind: 'color' },
      { name: '--fi-badge-gold-strong', usage: '更强调的金棕角标', kind: 'color' },
      { name: '--fi-badge-gray', usage: '中性灰角标', kind: 'color' },
      { name: '--fi-badge-pending-bg', usage: '待审核徽标底色', kind: 'color' },
      { name: '--fi-badge-pending-border', usage: '待审核徽标描边', kind: 'color' },
      { name: '--fi-badge-pending-text', usage: '待审核徽标文字', kind: 'color' },
      { name: '--fi-heat-empty', usage: '热力图：无提交', kind: 'color' },
      { name: '--fi-heat-1', usage: '热力图 1 级', kind: 'color' },
      { name: '--fi-heat-2', usage: '热力图 2 级', kind: 'color' },
      { name: '--fi-heat-3', usage: '热力图 3 级', kind: 'color' },
      { name: '--fi-heat-4', usage: '热力图 4 级', kind: 'color' },
      { name: '--fi-heat-5', usage: '热力图 5 级', kind: 'color' },
    ],
  },
];

/* ------------------------------------------------------------------
   标尺
   ------------------------------------------------------------------ */

export const SPACING: DesignToken[] = [
  { name: '--fi-space-1', usage: '图标与文字之间', kind: 'length' },
  { name: '--fi-space-2', usage: '紧凑内边距', kind: 'length' },
  { name: '--fi-space-3', usage: '卡片内边距', kind: 'length' },
  { name: '--fi-space-4', usage: '常用内边距、按钮之间的间距', kind: 'length' },
  { name: '--fi-space-5', usage: '卡片之间的间距', kind: 'length' },
  { name: '--fi-space-6', usage: '分区之间的间距', kind: 'length' },
  { name: '--fi-space-7', usage: '大分区之间的间距', kind: 'length' },
  { name: '--fi-space-8', usage: '页面级留白', kind: 'length' },
  { name: '--fi-space-9', usage: '首屏留白', kind: 'length' },
];

export const RADII: DesignToken[] = [
  { name: '--fi-radius-xs', usage: '小圆角：按钮、输入框相邻元素', kind: 'radius' },
  { name: '--fi-radius-sm', usage: '按钮 / tab 选中态', kind: 'radius' },
  { name: '--fi-radius-md', usage: '卡片默认圆角', kind: 'radius' },
  { name: '--fi-radius-lg', usage: '大块容器 / 弹层', kind: 'radius' },
  { name: '--fi-radius-pill', usage: '胶囊：标签、圆形头像容器', kind: 'radius' },
  // 下面两个是历史遗留的例外，不在 8/10/14/18/999 这套标尺上
  { name: '--fi-input-radius', usage: '输入框圆角（历史例外值）', kind: 'radius' },
  { name: '--fi-tag-radius', usage: '标签圆角（历史例外值）', kind: 'radius' },
];

export const SHADOWS: DesignToken[] = [
  { name: '--fi-shadow-soft', usage: '静态卡片', kind: 'shadow' },
  { name: '--fi-shadow', usage: '默认层级', kind: 'shadow' },
  { name: '--fi-shadow-hover', usage: 'hover 抬升', kind: 'shadow' },
  { name: '--fi-shadow-tint-rgb', usage: '组件小阴影的色通道（浅色暖棕 / 暗色纯黑）', kind: 'shadow' },
  { name: '--fi-shadow-header', usage: '固定顶栏投影', kind: 'shadow' },
  { name: '--fi-shadow-fab', usage: '移动端浮动按钮', kind: 'shadow' },
  { name: '--fi-shadow-avatar', usage: '头像 / 立绘', kind: 'shadow' },
  { name: '--fi-shadow-image', usage: '正文插图', kind: 'shadow' },
  { name: '--fi-shadow-table', usage: '正文表格', kind: 'shadow' },
  { name: '--fi-shadow-code', usage: '代码块', kind: 'shadow' },
];

export const LAYOUT_TOKENS: DesignToken[] = [
  { name: '--fi-page-max', usage: '标准页面最大宽度（.fi-page）', kind: 'length' },
  { name: '--fi-page-max-narrow', usage: '窄版最大宽度（.fi-page--narrow）', kind: 'length' },
  { name: '--fi-control-height-sm', usage: '小号控件高度', kind: 'length' },
  { name: '--fi-control-height-md', usage: '中号控件高度', kind: 'length' },
  { name: '--fi-control-height-lg', usage: '大号控件高度（移动端触控下限 44px）', kind: 'length' },
  { name: '--fi-z-float', usage: '回顶按钮等浮动件（低于吸顶导航）', kind: 'length' },
  { name: '--fi-z-sticky', usage: '吸顶导航、移动端导航面板', kind: 'length' },
  { name: '--fi-z-scrim', usage: '全站遮罩层', kind: 'length' },
  { name: '--fi-z-popover', usage: '浮层：想法气泡、移动端遮罩面板', kind: 'length' },
  { name: '--fi-z-popover-raised', usage: '浮层内的抬升内容', kind: 'length' },
  { name: '--fi-z-toast', usage: '轻提示（最高层）', kind: 'length' },
];

/* ------------------------------------------------------------------
   排版
   ------------------------------------------------------------------ */

export const FONT_SIZES: DesignToken[] = [
  { name: '--fi-font-size-2xs', usage: '角标、徽标', kind: 'fontSize' },
  { name: '--fi-font-size-xs', usage: '极小说明', kind: 'fontSize' },
  { name: '--fi-font-size-sm', usage: '说明文字、元信息', kind: 'fontSize' },
  { name: '--fi-font-size-md', usage: '正文', kind: 'fontSize' },
  { name: '--fi-font-size-lg', usage: '正文强调 / 移动端正文字号', kind: 'fontSize' },
  { name: '--fi-font-size-xl', usage: '小节标题', kind: 'fontSize' },
  { name: '--fi-font-size-2xl', usage: '区块大标题 / 页面副标题', kind: 'fontSize' },
  { name: '--fi-font-size-3xl', usage: '页面标题', kind: 'fontSize' },
];

export const FONT_WEIGHTS: DesignToken[] = [
  { name: '--fi-font-weight-light', usage: '300 轻', kind: 'fontWeight' },
  { name: '--fi-font-weight-regular', usage: '400 常规', kind: 'fontWeight' },
  { name: '--fi-font-weight-medium', usage: '500 中等：导航、标签', kind: 'fontWeight' },
  { name: '--fi-font-weight-semibold', usage: '600 半粗：卡片标题', kind: 'fontWeight' },
  { name: '--fi-font-weight-bold', usage: '700 粗：页面标题', kind: 'fontWeight' },
];

export const LINE_HEIGHTS: DesignToken[] = [
  { name: '--fi-line-height-tight', usage: '标题行高 1.25', kind: 'length' },
  { name: '--fi-line-height-normal', usage: '常规行高 1.5', kind: 'length' },
  { name: '--fi-line-height-relaxed', usage: '长文行高 1.75', kind: 'length' },
];

export const FONT_FAMILIES: DesignToken[] = [
  { name: '--fi-font-base', usage: '正文：Inter + Noto Sans SC + Noto Emoji（自托管）', kind: 'length' },
  { name: '--fi-font-mono', usage: '等宽：JetBrains Mono → Fira Code → Consolas', kind: 'length' },
];

/* ------------------------------------------------------------------
   动效标尺
   ------------------------------------------------------------------ */

export const MOTION_DURATIONS: DesignToken[] = [
  { name: '--fi-motion-fast', usage: 'hover / focus 等即时反馈', kind: 'motion' },
  { name: '--fi-motion-normal', usage: '卡片、下拉、抽屉、入场', kind: 'motion' },
  { name: '--fi-motion-slow', usage: '较长的过渡与列表错走', kind: 'motion' },
  { name: '--fi-motion-reveal', usage: '整页主题圆形揭示', kind: 'motion' },
];

export const MOTION_EASES: DesignToken[] = [
  { name: '--fi-ease-standard', usage: '全站统一缓动：起步快、末尾极慢地安定下来', kind: 'motion' },
  { name: '--fi-ease-drawer', usage: '尺寸连续形变：抽屉展开/收起与悬浮播放器三态过渡', kind: 'motion' },
];

export const MOTION_LIFTS: DesignToken[] = [
  { name: '--fi-motion-lift', usage: '通用 hover 抬升（导航、按钮、子菜单）', kind: 'motion' },
  { name: '--fi-motion-lift-card', usage: '卡片 hover 抬升', kind: 'motion' },
  { name: '--fi-motion-lift-emoji', usage: '表情格子 hover 抬升', kind: 'motion' },
];

/**
 * 页面上实际在用的 Angular 触发器（`common_ui/animations/animation.ts`）。
 *
 * `duration` 一栏写的是「相对 token」的说明而不是具体毫秒 ——
 * 因为 Angular 的 animate() 走 Web Animations API，不接受 CSS 变量，
 * 所以 animation.ts 里复写了一份常量。这一节的作用就是把两边摊开对照。
 */
export interface MotionTrigger {
  name: string;
  trigger: string;
  usage: string;
  duration: string;
}

export const MOTION_TRIGGERS: MotionTrigger[] = [
  { name: 'QuickUp', trigger: 'QuickUp', usage: '页面主体入场：下方 20px 上浮 + 淡入', duration: 'normal' },
  { name: 'QuickDown', trigger: 'QuickDown', usage: '头部下拉入场', duration: 'normal' },
  { name: 'SlowUp', trigger: 'SlowUp', usage: '侧栏 / 分区入场，比 QuickUp 晚半拍', duration: 'normal + normal 延迟' },
  { name: 'SlowDown', trigger: 'SlowDown', usage: '从上方下坠入场，带延迟', duration: 'normal + normal 延迟' },
  { name: 'RefreshUp', trigger: 'RefreshUp', usage: '列表筛选变化后重放（article / heart）', duration: 'normal' },
  { name: 'StaggerList', trigger: 'StaggerList', usage: '列表逐条错走入场，前 12 项生效', duration: 'slow / 每条 +60ms' },
  { name: 'FadeSlide', trigger: 'FadeSlide', usage: '回复框等表单区展开收起', duration: 'normal 进 / fast 出' },
  { name: 'ExpandCollapse', trigger: 'ExpandCollapse', usage: '展开更多评论（高度动画）', duration: 'normal' },
  { name: 'PopoverIn', trigger: 'PopoverIn', usage: '段落想法浮窗进出（含轻微缩放）', duration: 'normal 进 / fast 出' },
  { name: 'BubbleIn', trigger: 'BubbleIn', usage: '「写想法」气泡弹出（回弹曲线）', duration: 'fast' },
];

/**
 * 已实现但当前**没有页面引用**的触发器与 keyframes。
 *
 * 按 2026-10-07 的决策保留备用，不当作死代码删除；
 * 这里列出来就是为了让它们有据可查、可现场预览，而不是躺在源码里当疑似垃圾。
 */
export const MOTION_UNUSED: MotionTrigger[] = [
  { name: 'QuickLeft', trigger: 'QuickLeft', usage: '从左往右快速滑入（备用）', duration: 'normal' },
  { name: 'QuickRight', trigger: 'QuickRight', usage: '从右往左快速滑入（备用）', duration: 'normal' },
  { name: 'SlowLeft', trigger: 'SlowLeft', usage: '从左往右慢滑，带延迟（备用）', duration: 'slow' },
  { name: 'SlowRight', trigger: 'SlowRight', usage: '从右往左慢滑，带延迟（备用）', duration: 'slow' },
  { name: 'SlideEnter', trigger: 'SlideEnter', usage: '方向感知滑动，靠 params.offset 控制方向（备用）', duration: 'normal' },
];

/** 断点是硬编码约定，不是 token —— CSS 的 @media 不接受 var()，所以只能写死在注释里 */
export const BREAKPOINTS = [
  { value: '480px', usage: '小屏手机：网格收单列、间距收紧' },
  { value: '768px', usage: '手机 / 平板分界，与 WindowService.isMobile 对齐（主导断点）' },
  { value: '1024px', usage: '中间过渡：卡片元信息堆叠' },
  { value: '1200px', usage: '宽屏：侧栏收拢、桌面网格' },
];

/* ------------------------------------------------------------------
   语义排版类
   ------------------------------------------------------------------ */

export interface TypeSpec {
  className: string;
  usage: string;
  sample: string;
}

export const TEXT_CLASSES: TypeSpec[] = [
  { className: 'fi-text-title-1', usage: '页面级标题', sample: '花墨 · 页面级标题' },
  { className: 'fi-text-title-2', usage: '分区级标题', sample: '分区级标题' },
  { className: 'fi-text-body', usage: '段落正文', sample: '正文段落。写作时优先用这个类，不要临时写 font-size。' },
  { className: 'fi-text-caption', usage: '次要 / 说明文字', sample: '次要说明文字，例如时间、字数、来源' },
  { className: 'fi-text-strong', usage: '行内强调（继承父级字号）', sample: '这段里有强调的部分' },
  { className: 'fi-text-link', usage: '链接样式的文本', sample: '链接文本样式' },
  { className: 'fi-primary-text', usage: '品牌色强调文字', sample: '品牌色强调' },
];

/* ------------------------------------------------------------------
   展示用的自带示例 Markdown（第 13 节用真实 <markdown> 渲染）
   ------------------------------------------------------------------ */

export const MARKDOWN_SAMPLE = `
## 二级标题

正文段落。花墨的正文排版由 \`markdown-zaihua.css\` 统一负责，作用域挂在 \`#currentAnchor\` 上，
所以本页用同一个 id 即可复现博客详情页的真实观感 —— 而不是手写一份"长得像"的复刻。

### 三级标题

普通段落里可以包含 **加粗**、*斜体*、\`行内代码\` 和 [站内链接](/blog/article)。

> 引用块。左侧的装饰线与文字色都由主题统一给出。

无序列表：

- 第一项
- 第二项，带一点补充 \`inline\`
  - 嵌套的子项

有序列表：

1. 第一步
2. 第二步

代码块：

\`\`\`typescript
interface DesignToken {
  name: string;
  usage: string;
}

export function readToken(name: string): string {
  return getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim();
}
\`\`\`

表格：

| 层级 | 存放位置 | 典型例子 |
| --- | --- | --- |
| Token | \`fi-tokens.css\` | \`--fi-primary\` |
| Base | \`fi-base.css\` | \`.fi-text-title-1\` |
| Component | \`fi-*.css\` + \`fl_ui/*\` | \`fl-button\` |
| Feature | 页面私有 CSS | \`.hero-row\` |

### 公共组件

#### 推荐卡片

<div>
  <a class="fi-md-card" href="https://github.com/ZaiHuaOvO/FlowersInkV2">
    <b>FlowersInkV2</b>
    <small>花墨博客主站：未提供 logo 的 GitHub 链接，左侧自动绘制 GitHub 标记。</small>
  </a>
</div>

<div>
  <a class="fi-md-card" href="https://flowersink.com">
    <img src="assets/img/web/小雏菊.png" alt="">
    <b>花墨 · 自定义 logo</b>
    <small>提供 logo 地址时，左侧直接显示给出的图片；加载失败会回退到兜底标记。</small>
  </a>
</div>

<div>
  <a class="fi-md-card" href="https://example.com">
    <b>默认兜底标记</b>
    <small>既没有 logo、也不是 GitHub 链接时，显示花墨默认的花字标记。</small>
  </a>
</div>

#### 多图与堆叠图片

两张或三张图片显示为居中的拍立得照片墙：各自轻微倾斜并保留原比例，不同高度也会垂直居中；下方紧跟引用块会变成底部小字图注。

<div class="fi-md-gallery">
  <img src="assets/img/test/首页.jpg" alt="花墨首页">
  <img src="assets/img/web/再花猫猫头.png" alt="再花猫猫头">
</div>

> 照片墙图注：两张照片居中微倾，不同高度也能平衡展示。

三张照片同样是照片墙：单张略收窄，三张并排更轻盈；窄屏自动排成两张一行。

<div class="fi-md-gallery">
  <img src="assets/img/test/首页.jpg" alt="花墨首页">
  <img src="assets/img/web/再花猫猫头.png" alt="再花猫猫头">
  <img src="assets/img/test/网站主站.png" alt="花墨主站设计">
</div>

> 三图照片墙：单张略收窄，不同比例也能协调展示。

四张及以上变为可翻页的堆叠画廊：点击两侧切换，点击中央放大，支持方向键与滑动；下方同样可以紧跟引用块作为图注。

<div class="fi-md-gallery">
  <img src="assets/img/web/再花猫猫头.png" alt="再花猫猫头">
  <img src="assets/img/web/小雏菊.png" alt="小雏菊">
  <img src="assets/img/web/洱海.png" alt="洱海">
  <img src="assets/img/web/再花方长贴贴趴趴.png" alt="再花与方长贴贴">
  <img src="assets/img/web/龙娘.jpeg" alt="龙娘">
</div>

> 堆叠图注：五张照片以可翻页的堆叠画廊展示。

#### 模糊剧透

行内文字可以写成 <span class="fi-md-spoiler" role="button">被细腻模糊处理的剧透内容</span>，悬停或键盘聚焦即显形，点击后常驻显示。

长剧透也能自然换行：<span class="fi-md-spoiler" role="button">这是一段比较长的剧透文字，用来确认模糊效果在自动换行时每一行都均匀柔和，不会出现半截清晰半截模糊的割裂感。</span>

#### 照片说明

![洱海](assets/img/web/洱海.png)
> 照片说明：图片后紧跟的引用块会自动变成居中图注。

#### 音乐播放器

正文里用 \`music-player\` 代码块插入一首歌，会渲染成专辑封面主导的播放器；点击播放后由全站唯一的悬浮播放器接管，切歌、收起 / 关闭和站内切换路由都会保持同步。JSON 中 \`title\`、\`artist\`、\`cover\` 必填，可选 \`album\`、\`audio\`、\`platformUrl\`、\`note\`；\`audio\` 与 \`platformUrl\` 至少填写一个，示例音频为 30 秒试听片段。

\`\`\`music-player
{
  "title": "Luv Letter",
  "artist": "DJ OKAWARI",
  "album": "MIRROR",
  "cover": "assets/music/luv-letter-cover.jpg",
  "audio": "assets/music/luv-letter-preview.m4a",
  "platformUrl": "https://music.apple.com/jp/album/luv-letter/322094298?i=322094334",
  "note": "钢琴和鼓点一层层铺开，像把没寄出的信折好放回抽屉。"
}
\`\`\`

\`\`\`music-player
{
  "title": "Flower Dance",
  "artist": "DJ OKAWARI",
  "album": "Kaleidoscope",
  "cover": "assets/music/flower-dance-cover.jpg",
  "audio": "assets/music/flower-dance-preview.m4a",
  "platformUrl": "https://music.apple.com/jp/album/flower-dance/445788118?i=445788320",
  "note": "适合单曲循环的鼓点与钢琴，读长文的时候听刚刚好。"
}
\`\`\`

#### 作品展示

正文里用 \`fi-book\`、\`fi-work\`、\`fi-game\` 代码块插入作品卡片，分别展示书籍、影视（\`type: movie\` 或 \`anime\`）与游戏。块内按「字段名: 值」逐行填写，\`title\` 与 \`cover\` / \`poster\` 必填（书籍还需 \`author\`）；字段缺失或地址非法时原位提示错误，不影响整篇文章。

\`\`\`fi-book
title: 小王子
originalTitle: Le Petit Prince
author: 安托万·德·圣-埃克苏佩里
translator: 马振聘
publisher: 人民文学出版社
year: 2003
cover: assets/img/web/小雏菊.png
\`\`\`

\`\`\`fi-work
type: movie
title: 千与千寻
originalTitle: 千と千尋の神隠し
year: 2001
director: 宫崎骏
studio: 吉卜力工作室
region: 日本
poster: assets/img/web/龙娘.jpeg
\`\`\`

\`\`\`fi-work
type: anime
title: 葬送的芙莉莲
originalTitle: 葬送のフリーレン
year: 2023
director: 斋藤圭一郎
studio: MADHOUSE
region: 日本
poster: assets/img/web/再花猫猫头.png
\`\`\`

\`\`\`fi-game
title: 塞尔达传说：旷野之息
originalTitle: The Legend of Zelda: Breath of the Wild
platform: Nintendo Switch
developer: 任天堂企划制作本部
publisher: 任天堂
year: 2017
genre: 动作冒险
cover: assets/img/test/网站主站.png
\`\`\`

---

最后一段：分割线以上是正文排版的全部元素。
`;
