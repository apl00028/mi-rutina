import { Component, ElementRef, OnDestroy, computed, inject, input, signal, viewChild } from '@angular/core';
import { SettingsService } from '../core/settings.service';
import { EXERCISES_WITH_PHOTOS } from './exercise-help-ids';

/** Botón «?» que enseña las fotos de inicio y final de un ejercicio. */
@Component({
  selector: 'app-exercise-help',
  standalone: true,
  template: `
    @if (available()) {
      <button type="button" class="help-button" (click)="show()"
        [attr.aria-label]="'Cómo se hace: ' + name()">?</button>
      <dialog #dialog (close)="stop()" (click)="backdrop($event)">
        @if (open()) {
          <div class="help-body">
            <h2>{{ name() }}</h2>
            @if (still()) {
              @for (index of [0, 1]; track index) {
                <figure>
                  <img [src]="photo(index)" [alt]="name() + (index ? ', final' : ', inicio')" />
                  <figcaption>{{ index ? 'Final' : 'Inicio' }}</figcaption>
                </figure>
              }
            } @else {
              <figure>
                <img [src]="photo(frame())" [alt]="name()" />
                <figcaption>{{ frame() ? 'Final' : 'Inicio' }}</figcaption>
              </figure>
            }
            <button type="button" class="primary-button" (click)="close()">Cerrar</button>
          </div>
        }
      </dialog>
    }
  `,
  styles: `
    :host { display: contents; }
    .help-button {
      flex: none; width: 44px; height: 44px; margin-right: 10px; border-radius: 50%;
      border: 2px solid var(--aptus-border); background: var(--aptus-surface);
      color: inherit; font-size: 1.2rem; font-weight: 700; cursor: pointer;
    }
    dialog {
      width: min(92vw, 520px); max-height: 90dvh; padding: 16px; box-sizing: border-box;
      border: 1px solid var(--aptus-border); border-radius: var(--aptus-radius-md);
      background: var(--aptus-surface); color: inherit;
    }
    dialog::backdrop { background: var(--aptus-overlay, rgba(0, 0, 0, .6)); }
    .help-body { display: grid; gap: 12px; }
    h2 { margin: 0; font-size: 1.2rem; }
    figure { margin: 0; text-align: center; }
    img { width: 100%; max-height: 55dvh; object-fit: contain; border-radius: 8px; }
  `
})
export class ExerciseHelp implements OnDestroy {
  readonly exerciseId = input.required<string>();
  readonly name = input.required<string>();
  private readonly settings = inject(SettingsService);
  private readonly dialog = viewChild<ElementRef<HTMLDialogElement>>('dialog');
  private timer?: ReturnType<typeof setInterval>;

  readonly open = signal(false);
  readonly frame = signal(0);
  readonly still = signal(false);
  readonly available = computed(() => EXERCISES_WITH_PHOTOS.has(this.exerciseId()));

  photo(index: number): string {
    return `ejercicios/${this.exerciseId()}-${index}.jpg`;
  }

  show(): void {
    this.stop();
    this.still.set(
      this.settings.settings().reduceMotion ||
      (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false)
    );
    this.frame.set(0);
    this.open.set(true);
    this.dialog()?.nativeElement.showModal?.();
    if (!this.still()) {
      this.timer = setInterval(() => this.frame.update(value => 1 - value), 1200);
    }
  }

  close(): void {
    this.dialog()?.nativeElement.close?.();
    this.stop();
  }

  backdrop(event: Event): void {
    if (event.target === event.currentTarget) this.close();
  }

  stop(): void {
    clearInterval(this.timer);
    this.open.set(false);
  }

  ngOnDestroy(): void {
    clearInterval(this.timer);
  }
}
