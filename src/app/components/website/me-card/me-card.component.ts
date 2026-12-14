import { Component, Input } from '@angular/core';
import { RouterModule } from '@angular/router';
import { NzFlexModule } from 'ng-zorro-antd/flex';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzImageModule, NzImageService } from 'ng-zorro-antd/image';
import { NzMessageService } from 'ng-zorro-antd/message';
import { NzTooltipModule } from 'ng-zorro-antd/tooltip';
import { NzTypographyModule } from 'ng-zorro-antd/typography';
import { FlCutoutAvatarComponent } from '../../../common_ui/fl_ui/fl-cutout-avatar/fl-cutout-avatar.component';
import { RssComponent } from '../svg/rss/rss.component';

export interface MeCardProfile {
  subtitle: string | null;
  latestUpdate: string | null;
  latestUpdateId: number | null;
  latestPlaying: string | null;
  latestLife: string | null;
  latestLifeId: number | null;
}

export interface MeCardInfo {
  blogTotal: number;
  lifeTotal: number;
  gameTotal: number;
  runDays: number;
  blogCharTotal: number;
  profile?: MeCardProfile;
}

@Component({
  selector: 'flower-me-card',
  templateUrl: './me-card.component.html',
  styleUrls: ['./me-card.component.css'],
  standalone: true,
  imports: [
    RouterModule,
    NzFlexModule,
    NzTypographyModule,
    NzIconModule,
    NzTooltipModule,
    NzImageModule,
    FlCutoutAvatarComponent,
    RssComponent,
  ],
})
export class MeCardComponent {
  @Input() info: MeCardInfo = {
    blogTotal: 0,
    lifeTotal: 0,
    gameTotal: 0,
    runDays: 0,
    blogCharTotal: 0,
    profile: undefined,
  };
  @Input() numLoading = true;

  // readonly qq = '446840401';
  // readonly wechat = 'zaihua_huahua';
  readonly email = 'ZyZy1724@gmail.com';
  // private readonly qqQrCode = 'assets/img/QRCode/qq.png';
  // private readonly wechatQrCode = 'assets/img/QRCode/wx.png';

  /** 最近点滴跳转目标：有 ID 跳详情，无 ID（历史数据）回退到点滴列表 */
  get latestLifeLink(): (string | number)[] {
    const id = this.info.profile?.latestLifeId;
    return id ? ['/life', id] : ['/life'];
  }

  constructor(
    private readonly imageService: NzImageService,
    private readonly msg: NzMessageService,
  ) {}

  // previewContactQr(type: 'qq' | 'wechat'): void {
  //   const src = type === 'qq' ? this.qqQrCode : this.wechatQrCode;
  //   this.imageService.preview([{ src }], {
  //     nzZoom: 0.8,
  //     nzRotate: 0,
  //   });
  // }

  copyEmail(event?: MouseEvent): void {
    event?.preventDefault();

    navigator.clipboard
      .writeText(this.email)
      .then(() => {
        this.msg.success('已复制邮箱，欢迎邮件');
      })
      .catch(() => {
        this.msg.error('复制失败，请稍后重试。');
      });
  }

  formatCharTotal(total: number): string {
    if (total < 10_000) {
      return `${total}`;
    }
    const wan = total / 10_000;
    return `${wan.toFixed(1)} 万`;
  }
}
