import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { provideNzIcons } from '../../../icons-provider';
import { GameShowcaseComponent } from './game-showcase.component';

describe('GameShowcaseComponent', () => {
  let fixture: ComponentFixture<GameShowcaseComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GameShowcaseComponent],
      providers: [provideNoopAnimations(), provideRouter([]), provideNzIcons()],
    }).compileComponents();
    fixture = TestBed.createComponent(GameShowcaseComponent);
  });

  it('renders game platform, subtitle, vendor meta and landscape cover', () => {
    fixture.componentRef.setInput('data', {
      kind: 'game',
      title: '塞尔达传说：旷野之息',
      originalTitle: 'The Legend of Zelda: Breath of the Wild',
      platform: 'Nintendo Switch',
      developer: '任天堂企划制作本部',
      publisher: '任天堂',
      year: '2017',
      genre: '动作冒险',
      cover: 'assets/game.jpg',
    });
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;

    expect(host.querySelector('.fi-work-showcase--game')).not.toBeNull();
    expect(host.querySelector('.fi-work-showcase--landscape')).not.toBeNull();
    expect(host.querySelector('.fi-work-title')?.textContent?.trim()).toBe(
      '塞尔达传说：旷野之息',
    );
    expect(host.querySelector('.fi-work-subtitle')?.textContent?.trim()).toBe(
      'The Legend of Zelda: Breath of the Wild',
    );
    expect(host.querySelector('.fi-work-primary-label')?.textContent?.trim()).toBe(
      '平台',
    );
    expect(host.querySelector('.fi-work-primary-value')?.textContent?.trim()).toBe(
      'Nintendo Switch',
    );
    const rows = Array.from(host.querySelectorAll('.fi-work-meta-row')).map(
      (row) => [
        row.querySelector('dt')?.textContent?.trim(),
        row.querySelector('dd')?.textContent?.trim(),
      ],
    );
    expect(rows).toEqual([
      ['开发商', '任天堂企划制作本部'],
      ['发行商', '任天堂'],
      ['年份', '2017'],
      ['类型', '动作冒险'],
    ]);
    const img = host.querySelector<HTMLImageElement>('img.fi-work-cover');
    expect(img?.getAttribute('src')).toBe('assets/game.jpg');
    expect(img?.getAttribute('alt')).toBe('《塞尔达传说：旷野之息》封面');
    expect(host.querySelector('a.fl-button')).toBeNull();
  });

  it('renders minimal game data without platform or meta sections', () => {
    fixture.componentRef.setInput('data', {
      kind: 'game',
      title: '独立游戏',
      cover: 'assets/indie.jpg',
    });
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;

    expect(host.querySelector('.fi-work-showcase--game')).not.toBeNull();
    expect(host.querySelector('.fi-work-showcase--landscape')).not.toBeNull();
    expect(host.querySelector('.fi-work-title')?.textContent?.trim()).toBe('独立游戏');
    expect(host.querySelector('.fi-work-primary')).toBeNull();
    expect(host.querySelector('.fi-work-meta')).toBeNull();
    expect(host.querySelector('.fi-work-subtitle')).toBeNull();
    expect(host.querySelector('a.fl-button')).toBeNull();
    expect(
      host.querySelector<HTMLImageElement>('img.fi-work-cover')?.getAttribute('src'),
    ).toBe('assets/indie.jpg');
  });

  it('shows the cover placeholder when the game cover URL is unsafe', () => {
    fixture.componentRef.setInput('data', {
      kind: 'game',
      title: '危险封面',
      cover: 'javascript:alert(1)',
    });
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;

    expect(host.querySelector('img.fi-work-cover')).toBeNull();
    expect(
      host.querySelector('.fi-work-cover-placeholder')?.getAttribute('aria-label'),
    ).toBe('《危险封面》封面（暂不可用）');
  });

  it('forwards validation errors to the shared error notice', () => {
    fixture.componentRef.setInput('data', null);
    fixture.componentRef.setInput(
      'errorMessage',
      '缺少必填字段 title（游戏名）。 缺少必填字段 cover（封面地址）。',
    );
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;

    expect(host.querySelector('.fi-work-error')).not.toBeNull();
    expect(host.querySelector('.fi-work-error-text')?.textContent).toContain(
      'cover',
    );
    expect(host.querySelector('.fi-work-showcase')).toBeNull();
  });
});
