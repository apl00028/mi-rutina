import { Component, inject, signal } from '@angular/core';
import { NotesService } from '../../core/notes.service';

/** «Escribir a mi entrenador»: un texto corto y un botón. */
@Component({
  selector: 'app-send-note',
  standalone: true,
  template: `
    @if (open()) {
      <label>
        Mensaje para tu entrenador
        <textarea #box rows="4" maxlength="500" [value]="text()" (input)="text.set(box.value)"></textarea>
      </label>
      <button type="button" class="send" [disabled]="sending() || !text().trim()" (click)="send()">
        {{ sending() ? 'Enviando…' : 'Enviar' }}
      </button>
      <button type="button" class="cancel" (click)="open.set(false)">Cancelar</button>
    } @else {
      <button type="button" class="open" (click)="sent.set(false); open.set(true)">Escribir a mi entrenador</button>
    }
    @if (sent()) { <p role="status">Mensaje enviado.</p> }
    @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 10px; }
    label { display: flex; flex-direction: column; gap: 8px; font-size: 1.2rem; font-weight: 700; }
    textarea { font: inherit; font-weight: 400; padding: 14px; border-radius: 16px; border: 2px solid #d5dde3; background: #fff; color: #10202b; resize: vertical; }
    button { font: inherit; font-size: 1.25rem; font-weight: 700; min-height: 60px; border-radius: 16px; border: 2px solid #d5dde3; background: #fff; color: #10202b; cursor: pointer; }
    button.send { background: #0b5d52; border-color: #0b5d52; color: #fff; }
    button.cancel { border: 0; background: none; text-decoration: underline; font-weight: 400; min-height: 44px; }
    button:disabled { opacity: .5; }
    p { margin: 0; font-size: 1.15rem; }
    .error { color: #a1260d; }
  `
})
export class SendNote {
  private readonly notes = inject(NotesService);
  readonly open = signal(false);
  readonly text = signal('');
  readonly sending = signal(false);
  readonly sent = signal(false);
  readonly error = signal<string | null>(null);

  async send(): Promise<void> {
    const body = this.text().trim();
    if (!body || this.sending()) return;
    this.sending.set(true);
    this.error.set(null);
    try {
      await this.notes.send(body);
      this.text.set('');
      this.open.set(false);
      this.sent.set(true);
    } catch {
      // El texto se conserva para volver a intentarlo.
      this.error.set('No se ha podido enviar. Vuelve a intentarlo.');
    } finally {
      this.sending.set(false);
    }
  }
}
