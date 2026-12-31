import {
  ApplicationConfig,
  importProvidersFrom,
  provideZoneChangeDetection,
} from '@angular/core';
import { provideRouter, withInMemoryScrolling } from '@angular/router';

import { routes } from './app.routes';
import { provideNzIcons } from './icons-provider';
import { zh_CN, provideNzI18n } from 'ng-zorro-antd/i18n';
import { registerLocaleData } from '@angular/common';
import zh from '@angular/common/locales/zh';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideHttpClient, withFetch } from '@angular/common/http';
import { MARKED_EXTENSIONS, provideMarkdown } from 'ngx-markdown';
import markedCjkFriendly from 'marked-cjk-friendly';
import { NzModalModule } from 'ng-zorro-antd/modal';
import { NzConfig, provideNzConfig } from 'ng-zorro-antd/core/config';

registerLocaleData(zh);

// ng-zorro全局配置项
const ngZorroConfig: NzConfig = {
  pagination: { nzSimple: true },
  // 消息提示落在固定顶栏下方（48px 顶栏 + 安全区 + 8px），不再压住导航。
  // ng-zorro 把这个值写成内联 top，CSS 选择器盖不掉，只能在这里给。
  message: { nzTop: 'calc(48px + var(--fi-safe-top) + var(--fi-space-2))' },
};

// 用户在系统里开了「减少动态效果」时，干脆不注册 Angular 动画。
// 这些入场全是「位移 + 淡入」，正是前庭敏感用户要避开的东西。
// CSS 侧的循环动画由 fi-base.css 的 prefers-reduced-motion 兜底 —— 两边都要做：
// Angular 触发器走 Web Animations API，CSS 媒体查询管不到它。
const prefersReducedMotion =
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true, runCoalescing: true }),
    // anchorScrolling 必须开：否则带 #片段 的导航会被 scrollPositionRestoration:'top'
    // 一律拉回顶部，把页内锚点定位冲掉（博客详情正文异步渲染，路由那一刻还找不到锚点）
    provideRouter(
      routes,
      withInMemoryScrolling({
        scrollPositionRestoration: 'top',
        anchorScrolling: 'enabled',
      })
    ),
    provideNzIcons(),
    provideNzI18n(zh_CN),
    prefersReducedMotion ? provideNoopAnimations() : provideAnimationsAsync(),
    provideHttpClient(withFetch()),    // 提到根上：评论组件用在 blog / life / world / about 多条路由上，
    // 之前只在 blog.routes.ts 里注册，别的路由用 <markdown> 会 NullInjectorError。
    // CommonMark 把中文标点（。！？」等）算作标点，`**……。**后面` 会被判成不能闭合而原样显示星号；
    // 该扩展只放宽中文/日文/韩文相邻时的强调规则，英文渲染行为不变。
    provideMarkdown({
      markedExtensions: [
        { provide: MARKED_EXTENSIONS, useValue: markedCjkFriendly(), multi: true },
      ],
    }),
    provideNzConfig(ngZorroConfig),
    // 外链确认弹窗需要根级 NzModalService，不能等某个懒加载页面再提供
    importProvidersFrom(NzModalModule),
  ],
};
