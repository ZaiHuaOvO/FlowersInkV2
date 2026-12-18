import { Component, inject, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NzFlexModule } from 'ng-zorro-antd/flex';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzMessageService } from 'ng-zorro-antd/message';
import { NzModalRef, NZ_MODAL_DATA } from 'ng-zorro-antd/modal';
import { FlButtonComponent } from '../../../common_ui/fl_ui/fl-button/fl-button.component';
import { FlInputDirective } from '../../../common_ui/fl_ui/fl-input/fl-input.directive';
import { AboutService } from '../../../pages/about/about.service';
import type { MessageItem } from '../../../pages/about/message.model';
import { findForeignImageUrl } from '../../../shared/comment/content-image-policy.util';
import { extractHttpErrorMessage } from '../../../shared/utils/http-error-message.util';
import { normalizeWebsiteUrl } from '../../../shared/utils/website-url.util';
import { SimpleCaptchaComponent } from '../../website/simple-captcha/simple-captcha.component';

export interface MessageEditDialogData {
  message: MessageItem;
}

export interface MessageEditResult {
  content: string;
  name: string;
  url: string;
}

/**
 * 留言编辑弹窗（由 about 页面通过 NzModalService 打开）。
 *
 * 与评论编辑弹窗同理：modal 内容渲染在 CDK overlay 里，宿主拿不到里面的
 * 验证码实例，所以验证码交给本组件自己管。
 */
@Component({
  selector: 'flower-edit-message-dialog',
  standalone: true,
  imports: [
    FormsModule,
    NzFlexModule,
    NzInputModule,
    FlInputDirective,
    FlButtonComponent,
    SimpleCaptchaComponent,
  ],
  templateUrl: './edit-message-dialog.component.html',
})
export class EditMessageDialogComponent {
  private readonly data: MessageEditDialogData = inject(NZ_MODAL_DATA);

  content = '';
  name = '';
  url = '';
  submitting = false;

  @ViewChild('captcha') captchaRef?: SimpleCaptchaComponent;

  constructor(
    private readonly modal: NzModalRef,
    private readonly msg: NzMessageService,
    private readonly about: AboutService,
  ) {
    this.content = this.data.message.content || '';
    this.name = this.data.message.name || '';
    this.url = this.data.message.url || '';
  }

  /** 补齐网址协议头并纠正常见手误；输入框 blur 与提交前各调一次 */
  normalizeUrlField(): void {
    this.url = normalizeWebsiteUrl(this.url);
  }

  submit(): void {
    if (!(this.name ?? '').trim()) {
      this.msg.info('先留下名字吧，不然我会认不出你哦 (｡･ω･｡)');
      return;
    }
    if (!(this.content ?? '').trim()) {
      this.msg.info('留言内容还空着呢，写点什么吧 (๑•̀ㅂ•́)و✧');
      return;
    }
    if (findForeignImageUrl(this.content)) {
      this.msg.info('留言里的图片只能来自本站哦，请先把图片上传到本站再引用 (´-ω-`)');
      return;
    }
    const captcha = this.captchaRef;
    if (!captcha || !captcha.isReady) {
      this.msg.info('验证码还在赶来的路上，再等等呀 (´ . .̫ . `)');
      return;
    }
    const payload = captcha.buildPayload();
    if (!payload) {
      this.msg.info('验证码结果还没填哦，悄悄算一下吧 (｀・ω・´)');
      return;
    }

    this.normalizeUrlField();
    this.submitting = true;
    this.about
      .editMessage(this.data.message.id, {
        content: this.content,
        name: this.name || undefined,
        url: this.url || undefined,
        ...payload,
      })
      .subscribe({
        next: () => {
          this.msg.success('留言已更新 ✨');
          this.modal.close({
            content: this.content,
            name: this.name || '匿名',
            url: this.url || '',
          } satisfies MessageEditResult);
        },
        error: (error) => {
          this.submitting = false;
          this.captchaRef?.refresh();
          this.msg.error(
            extractHttpErrorMessage(error, '编辑失败啦，稍后再试试吧 (╥﹏╥)'),
          );
        },
      });
  }

  cancel(): void {
    this.modal.close();
  }
}
