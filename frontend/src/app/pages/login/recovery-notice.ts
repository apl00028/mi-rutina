import { Injectable, signal } from '@angular/core';

/**
 * Aviso de un enlace de recuperación fallido. Vive fuera de la pantalla de
 * acceso porque esta puede volver a crearse durante el arranque.
 */
@Injectable({ providedIn: 'root' })
export class RecoveryNotice {
  readonly message = signal<string | null>(null);
}
