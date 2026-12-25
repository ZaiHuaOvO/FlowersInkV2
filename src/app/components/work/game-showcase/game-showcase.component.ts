import { Component, computed, input } from '@angular/core';
import type { GameShowcaseData } from '../../../shared/work/work.model';
import { buildGameView } from '../../../shared/work/work-view.util';
import { WorkShowcaseComponent } from '../work-showcase/work-showcase.component';

@Component({
  selector: 'flower-game-showcase',
  standalone: true,
  imports: [WorkShowcaseComponent],
  template: `<flower-work-showcase
    [showcase]="view()"
    [errorMessage]="errorMessage()"
  ></flower-work-showcase>`,
})
export class GameShowcaseComponent {
  readonly data = input<GameShowcaseData | null>(null);
  readonly errorMessage = input<string | null>(null);

  readonly view = computed(() => {
    const value = this.data();
    return value ? buildGameView(value) : null;
  });
}
