import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { AuthService } from '../../core/auth.service';

/** Solo entrenador o administrador: genera un código para dar de alta a alguien. */
@Component({
  selector: 'app-access-code-card',
  standalone: true,
  imports: [DatePipe, RouterLink],
  template: `
    @if (allowed()) {
      <section class="invite">
        <h2>Dar acceso a alguien</h2>
        <p>Cada código sirve para una sola persona y caduca en 7 días.</p>

        @if (code(); as value) {
          <output>{{ value.code }}</output>
          <p>Válido hasta el {{ value.expiresAt | date: 'd/M/yyyy' }}.</p>
          <button type="button" (click)="copy(value.code)">
            {{ copied() ? 'Copiado' : 'Copiar código' }}
          </button>
        }

        <button type="button" [disabled]="busy()" (click)="create()">
          {{ busy() ? 'Creando…' : code() ? 'Crear otro código' : 'Crear código' }}
        </button>

        @if (isAdmin()) {
          @if (inTrainerPanel()) {
            <a routerLink="/">Volver a mi entrenamiento</a>
          } @else {
            <a routerLink="/trainer">Ver mis clientes</a>
          }
        }

        @if (error()) {
          <p role="alert">{{ error() }}</p>
        }
      </section>
    }
  `,
  styles: `
    .invite {
      display: grid;
      gap: 10px;
      margin: 0 0 20px;
      padding: 18px;
      border: 1px solid var(--aptus-border);
      border-radius: var(--aptus-radius-md);
      background: var(--aptus-surface);
      color: var(--aptus-text);
    }
    h2,
    p {
      margin: 0;
    }
    h2 {
      font-size: 18px;
    }
    p {
      color: var(--aptus-text-muted);
      font-size: 14px;
    }
    output {
      font-size: 30px;
      font-weight: 800;
      letter-spacing: 0.08em;
      text-align: center;
      user-select: all;
    }
    a {
      display: grid;
      place-items: center;
      min-height: 48px;
      border: 1px solid var(--aptus-border);
      border-radius: var(--aptus-radius-md);
      color: var(--aptus-text);
      font-weight: 700;
      text-decoration: none;
    }
    button {
      min-height: 48px;
      border: 1px solid var(--aptus-accent);
      border-radius: var(--aptus-radius-md);
      background: var(--aptus-accent);
      color: var(--aptus-accent-contrast);
      font: inherit;
      font-weight: 700;
    }
  `,
})
export class AccessCodeCard {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly code = signal<{ code: string; expiresAt: string } | null>(null);
  readonly busy = signal(false);
  readonly copied = signal(false);
  readonly error = signal<string | null>(null);

  allowed(): boolean {
    const role = this.auth.me?.()?.role;
    return role === 'trainer' || role === 'admin';
  }

  isAdmin(): boolean {
    return this.auth.me?.()?.role === 'admin';
  }

  inTrainerPanel(): boolean {
    return this.router.url.startsWith('/trainer');
  }

  async create(): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    this.copied.set(false);
    try {
      this.code.set(await this.auth.createAccessCode());
    } catch {
      this.error.set('No se pudo crear el código. Inténtalo de nuevo.');
    } finally {
      this.busy.set(false);
    }
  }

  async copy(code: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(code);
      this.copied.set(true);
    } catch {
      this.error.set('No se pudo copiar. Apunta el código a mano.');
    }
  }
}
