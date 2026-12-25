import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { provideNzIcons } from '../../../icons-provider';
import { BookShowcaseComponent } from './book-showcase.component';

describe('BookShowcaseComponent', () => {
  let fixture: ComponentFixture<BookShowcaseComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BookShowcaseComponent],
      providers: [provideNoopAnimations(), provideRouter([]), provideNzIcons()],
    }).compileComponents();
    fixture = TestBed.createComponent(BookShowcaseComponent);
  });

  it('renders book metadata through the shared showcase skeleton', () => {
    fixture.componentRef.setInput('data', {
      kind: 'book',
      title: '小王子',
      cover: 'assets/img/web/小雏菊.png',
      author: '圣-埃克苏佩里',
      originalTitle: 'Le Petit Prince',
      translator: '马振聘',
      publisher: '人民文学出版社',
      year: '2003',
    });
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;

    expect(host.querySelector('.fi-work-showcase--book')).not.toBeNull();
    expect(host.querySelector('.fi-work-showcase--landscape')).toBeNull();
    expect(host.querySelector('.fi-work-title')?.textContent?.trim()).toBe('小王子');
    expect(host.querySelector('.fi-work-subtitle')?.textContent?.trim()).toBe(
      'Le Petit Prince',
    );
    expect(host.querySelector('.fi-work-primary-value')?.textContent?.trim()).toBe(
      '圣-埃克苏佩里',
    );
    expect(
      Array.from(host.querySelectorAll('.fi-work-meta-label')).map((el) =>
        el.textContent?.trim(),
      ),
    ).toEqual(['译者', '出版社', '出版年份']);
    const img = host.querySelector<HTMLImageElement>('img.fi-work-cover');
    expect(img?.getAttribute('src')).toBe('assets/img/web/小雏菊.png');
    expect(img?.getAttribute('alt')).toBe('《小王子》封面');
    expect(host.querySelector('a.fl-button')).toBeNull();
  });

  it('forwards validation errors to the shared error notice', () => {
    fixture.componentRef.setInput('data', null);
    fixture.componentRef.setInput('errorMessage', '缺少必填字段 title（书名）。');
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;

    expect(host.querySelector('.fi-work-error')).not.toBeNull();
    expect(host.querySelector('.fi-work-error-text')?.textContent).toContain(
      'title',
    );
    expect(host.querySelector('.fi-work-showcase')).toBeNull();
  });

  it('renders nothing when data is null and no error is set', () => {
    fixture.componentRef.setInput('data', null);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;

    expect(host.querySelector('.fi-work-showcase')).toBeNull();
    expect(host.querySelector('.fi-work-error')).toBeNull();
  });
});
