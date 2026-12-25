import { ApplicationRef, Component, EnvironmentInjector } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { provideNzIcons } from '../../icons-provider';
import { WorkBlockMounter } from './work-block-mounter';
import { prepareWorkMarkdown } from './work-block.util';

@Component({
  standalone: true,
  template: '<div id="mount"></div>',
})
class MountHostComponent {}

describe('WorkBlockMounter', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MountHostComponent],
      providers: [provideNoopAnimations(), provideRouter([]), provideNzIcons()],
    }).compileComponents();
  });

  it('mounts book, screen, game and error entries into their slots', () => {
    const fixture = TestBed.createComponent(MountHostComponent);
    fixture.detectChanges();
    const host = fixture.nativeElement.querySelector('#mount') as HTMLElement;
    const prepared = prepareWorkMarkdown(
      [
        '```fi-book',
        'title: 小王子',
        'author: 圣-埃克苏佩里',
        'cover: assets/book.jpg',
        '```',
        '',
        '```fi-game',
        'title: 塞尔达传说：旷野之息',
        'platform: Nintendo Switch',
        'cover: assets/game.jpg',
        '```',
        '',
        '```fi-work',
        'type: movie',
        'title: 缺少海报',
        '```',
      ].join('\n'),
    );
    host.innerHTML = prepared.markdown;

    const mounter = new WorkBlockMounter(
      TestBed.inject(ApplicationRef),
      TestBed.inject(EnvironmentInjector),
    );
    mounter.mount(host, prepared);
    fixture.detectChanges();

    expect(host.querySelectorAll('.fi-work-showcase').length).toBe(2);
    expect(host.querySelectorAll('.fi-work-error').length).toBe(1);
    expect(host.textContent).toContain('小王子');
    expect(host.textContent).toContain('塞尔达传说：旷野之息');
    expect(host.textContent).toContain('Nintendo Switch');
    expect(host.textContent).toContain('缺少必填字段 poster');

    mounter.destroy();
  });

  it('replaces previously mounted components when mounted again', () => {
    const fixture = TestBed.createComponent(MountHostComponent);
    fixture.detectChanges();
    const host = fixture.nativeElement.querySelector('#mount') as HTMLElement;
    const prepared = prepareWorkMarkdown(
      [
        '```fi-game',
        'title: 游戏甲',
        'cover: assets/game.jpg',
        '```',
      ].join('\n'),
    );
    host.innerHTML = prepared.markdown;

    const mounter = new WorkBlockMounter(
      TestBed.inject(ApplicationRef),
      TestBed.inject(EnvironmentInjector),
    );
    mounter.mount(host, prepared);
    fixture.detectChanges();
    mounter.mount(host, prepared);
    fixture.detectChanges();

    expect(host.querySelectorAll('.fi-work-showcase').length).toBe(1);
    expect(host.textContent).toContain('游戏甲');
    expect(host.querySelectorAll('.fi-work-slot').length).toBe(1);

    mounter.destroy();
  });
});
