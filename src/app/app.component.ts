import { AfterViewInit, Component, TemplateRef, ViewChild } from '@angular/core';
import { ViewportScroller } from '@angular/common';
import { RouterOutlet } from '@angular/router';
import { NzLayoutModule } from 'ng-zorro-antd/layout';
import { NzFlexModule } from 'ng-zorro-antd/flex';
import { HeaderComponent } from './components/website/header/header.component';
import { FooterComponent } from './components/website/footer/footer.component';
import { NzConfigService } from 'ng-zorro-antd/core/config';
import { BackTopComponent } from './components/website/back-top/back-top.component';
import { BookmarkPromptComponent } from './components/website/bookmark-prompt/bookmark-prompt.component';
import { MusicPlayerHostComponent } from './components/music/music-player-host/music-player-host.component';
import { RoutePrefetchService } from './services/route-prefetch.service';
import { VisitorTrackingService } from './services/visitor-tracking.service';
import { ExternalLinkService } from './services/external-link.service';
import { getSafeTopInset } from './shared/utils/safe-area.util';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    RouterOutlet,
    NzLayoutModule,
    NzFlexModule,
    HeaderComponent,
    FooterComponent,
    BackTopComponent,
    BookmarkPromptComponent,
    MusicPlayerHostComponent,
  ],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css'],
})
export class AppComponent implements AfterViewInit {
  @ViewChild('loadingTemplate', { static: true })
  loadingTemplate!: TemplateRef<any>;

  constructor(
    private nzConfigService: NzConfigService,
    private routePrefetchService: RoutePrefetchService,
    private visitorTrackingService: VisitorTrackingService,
    private viewportScroller: ViewportScroller,
    private externalLinkService: ExternalLinkService,
  ) {
    this.externalLinkService.install();
    // 路由自带的锚点滚动不认 CSS 的 scroll-margin-top，这里给它同样的偏移，
    // 避免 #标题 定位后被固定头部挡住（数值与 markdown-zaihua.css 一致，含安全区）
    this.viewportScroller.setOffset([0, 96 + getSafeTopInset()]);
  }

  ngAfterViewInit(): void {
    this.visitorTrackingService.startRouteTracking();
    this.nzConfigService.set('spin', { nzIndicator: this.loadingTemplate });
    this.routePrefetchService.startIdlePreload();
  }
}
