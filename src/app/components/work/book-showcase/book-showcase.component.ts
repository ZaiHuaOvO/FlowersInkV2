import { Component, computed, input } from '@angular/core';
import type { BookShowcaseData } from '../../../shared/work/work.model';
import { buildBookView } from '../../../shared/work/work-view.util';
import { WorkShowcaseComponent } from '../work-showcase/work-showcase.component';

@Component({
  selector: 'flower-book-showcase',
  standalone: true,
  imports: [WorkShowcaseComponent],
  template: `<flower-work-showcase
    [showcase]="view()"
    [errorMessage]="errorMessage()"
  ></flower-work-showcase>`,
})
export class BookShowcaseComponent {
  readonly data = input<BookShowcaseData | null>(null);
  readonly errorMessage = input<string | null>(null);

  readonly view = computed(() => {
    const value = this.data();
    return value ? buildBookView(value) : null;
  });
}
