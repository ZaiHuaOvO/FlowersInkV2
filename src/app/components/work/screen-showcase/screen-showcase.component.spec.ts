import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { provideNzIcons } from '../../../icons-provider';
import { ScreenShowcaseComponent } from './screen-showcase.component';

describe('ScreenShowcaseComponent', () => {
  let fixture: ComponentFixture<ScreenShowcaseComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ScreenShowcaseComponent],
      providers: [provideNoopAnimations(), provideRouter([]), provideNzIcons()],
    }).compileComponents();
    fixture = TestBed.createComponent(ScreenShowcaseComponent);
  });

  it('renders a movie with 电影 badge and director / studio labels', () => {
    fixture.componentRef.setInput('data', {
      kind: 'movie',
      type: 'movie',
      title: '千与千寻',
      poster: 'assets/movie.jpg',
      originalTitle: '千と千尋の神隠し',
      year: '2001',
      director: '宫崎骏',
      studio: '吉卜力工作室',
      region: '日本',
    });
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;

    expect(host.querySelector('.fi-work-showcase--screen')).not.toBeNull();
    expect(host.querySelector('.fi-work-showcase--landscape')).toBeNull();
    expect(host.querySelector('.fi-work-badge')?.textContent?.trim()).toBe('电影');
    expect(host.querySelector('.fi-work-title')?.textContent?.trim()).toBe('千与千寻');
    expect(host.querySelector('.fi-work-subtitle')?.textContent?.trim()).toBe(
      '千と千尋の神隠し',
    );
    expect(
      Array.from(host.querySelectorAll('.fi-work-meta-label')).map((el) =>
        el.textContent?.trim(),
      ),
    ).toEqual(['年份', '导演', '制作公司', '地区']);
    const img = host.querySelector<HTMLImageElement>('img.fi-work-cover');
    expect(img?.getAttribute('src')).toBe('assets/movie.jpg');
    expect(img?.getAttribute('alt')).toBe('《千与千寻》海报');
  });

  it('renders an anime with 动漫 badge and 监督 / 动画制作 labels', () => {
    fixture.componentRef.setInput('data', {
      kind: 'anime',
      type: 'anime',
      title: '葬送的芙莉莲',
      poster: 'assets/anime.jpg',
      year: '2023',
      director: '斋藤圭一郎',
      studio: 'MADHOUSE',
      region: '日本',
    });
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;

    expect(host.querySelector('.fi-work-showcase--screen')).not.toBeNull();
    expect(host.querySelector('.fi-work-badge')?.textContent?.trim()).toBe('动漫');
    const rows = Array.from(host.querySelectorAll('.fi-work-meta-row')).map(
      (row) => [
        row.querySelector('dt')?.textContent?.trim(),
        row.querySelector('dd')?.textContent?.trim(),
      ],
    );
    expect(rows).toEqual([
      ['年份', '2023'],
      ['监督', '斋藤圭一郎'],
      ['动画制作', 'MADHOUSE'],
      ['地区', '日本'],
    ]);
    expect(host.querySelector('a.fl-button')).toBeNull();
  });

  it('forwards validation errors to the shared error notice', () => {
    fixture.componentRef.setInput('data', null);
    fixture.componentRef.setInput('errorMessage', 'type 只支持 movie 或 anime。');
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;

    expect(host.querySelector('.fi-work-error')).not.toBeNull();
    expect(host.querySelector('.fi-work-error-text')?.textContent).toContain(
      'movie',
    );
    expect(host.querySelector('.fi-work-showcase')).toBeNull();
  });
});
