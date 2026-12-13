import { Component, OnInit, inject, input, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { AthleteNote, NotesService } from '../../core/notes.service';

/** Mensajes que ha enviado un deportista, para su entrenador. */
@Component({
  selector: 'app-athlete-notes',
  standalone: true,
  imports: [DatePipe],
  template: `
    <section class="notes">
      <h2>Mensajes</h2>
      @if (failed()) {
        <p role="alert">No se han podido cargar los mensajes.</p>
      } @else {
        @for (note of notes(); track note.id) {
          <article>
            <small>{{ note.created_at | date: 'd/M/yyyy, HH:mm' }}</small>
            <p>{{ note.body }}</p>
          </article>
        } @empty {
          <p>Sin mensajes.</p>
        }
      }
    </section>
  `,
  styles: `
    .notes { display: flex; flex-direction: column; gap: 8px; margin: 16px 0; }
    h2, p { margin: 0; }
    article { padding: 12px 16px; border: 1px solid #d5dde3; border-radius: 14px; }
    article p { white-space: pre-wrap; overflow-wrap: anywhere; }
  `
})
export class AthleteNotes implements OnInit {
  readonly athleteId = input.required<string>();
  private readonly service = inject(NotesService);
  readonly notes = signal<AthleteNote[]>([]);
  readonly failed = signal(false);

  async ngOnInit(): Promise<void> {
    try {
      this.notes.set((await this.service.listForAthlete(this.athleteId())) ?? []);
    } catch {
      this.failed.set(true);
    }
  }
}
