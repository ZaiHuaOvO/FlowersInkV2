import { Component, Input } from '@angular/core';

/**
 * 透明抠图头像。
 *
 * 与首页 hero 头像同一套做法：同一张透明图放两片——
 * base 裁成圆形管身体，pop 只留上半身盖住圆环，耳朵因此能自然破框。
 * 底盘用 --fi-surface，暗色下透明区域显示深色表面，不再是白底 JPEG。
 */
@Component({
  selector: 'fl-cutout-avatar',
  standalone: true,
  templateUrl: './fl-cutout-avatar.component.html',
  styleUrl: './fl-cutout-avatar.component.css',
})
export class FlCutoutAvatarComponent {
  @Input() size = 64;
  @Input() scale = 1.05;
  @Input() alt = '再花的猫娘头像';
}
