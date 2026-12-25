import { Component, computed, input } from '@angular/core';
import type { ScreenShowcaseData } from '../../../shared/work/work.model';
import { buildScreenView } from '../../../shared/work/work-view.util';
import { WorkShowcaseComponent } from '../work-showcase/work-showcase.component';

@Component({
  selector: 'flower-screen-showcase',
  standalone: true,
  imports: [WorkShowcaseComponent],
  template: `<flower-work-showcase
    [showcase]="view()"
    [errorMessage]="errorMessage()"
  ></flower-work-showcase>`,
})
export class ScreenShowcaseComponent {
  readonly data = input<ScreenShowcaseData | null>(null);
  readonly errorMessage = input<string | null>(null);

  readonly view = computed(() => {
    const value = this.data();
    return value ? buildScreenView(value) : null;
  });
}
