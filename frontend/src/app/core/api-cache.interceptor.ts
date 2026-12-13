import { HttpEvent, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

// El servidor tarda cerca de un minuto en despertar. Si no contesta pronto, se
// enseña la última respuesta guardada y la petición sigue para ponerla al día.
export const SLOW_SERVER_MS = 2500;

const PREFIX = 'aptus-api:';
const CACHEABLE = ['me', 'routines', 'workouts', 'exercises', 'custom-exercises', 'goals', 'nutrition'];
// Cambia con cada escritura, para no guardar lecturas que ya iban de camino.
let generation = 0;

export function clearApiCache(resource = ''): void {
  generation++;
  try {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(PREFIX)) continue;
      const path = key.slice(key.indexOf('|') + 1);
      if (!resource || path.split(/[/?]/)[1] === resource) localStorage.removeItem(key);
    }
  } catch { /* sin almacenamiento */ }
}

function userOf(authorization: string | null): string | null {
  try {
    const part = authorization!.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return (JSON.parse(atob(part)) as { sub?: string }).sub ?? null;
  } catch {
    return null;
  }
}

function read(key: string): { body: unknown } | null {
  try {
    const value = localStorage.getItem(key);
    return value === null ? null : { body: JSON.parse(value) };
  } catch {
    return null;
  }
}

function write(key: string, path: string, body: unknown): void {
  // Una cuenta pendiente o suspendida nunca se recuerda.
  if (path === '/me' && (body as { access_status?: string } | null)?.access_status !== 'active') {
    try { localStorage.removeItem(key); } catch { /* sin almacenamiento */ }
    return;
  }
  try { localStorage.setItem(key, JSON.stringify(body)); } catch { /* lleno o bloqueado */ }
}

export const apiCacheInterceptor: HttpInterceptorFn = (request, next) => {
  if (!request.url.startsWith(environment.apiUrl)) return next(request);

  const path = request.urlWithParams.slice(environment.apiUrl.length);
  const resource = path.split(/[/?]/)[1];

  if (request.method !== 'GET') {
    if (CACHEABLE.includes(resource)) clearApiCache(resource);
    return next(request);
  }

  const user = userOf(request.headers.get('Authorization'));
  if (!user || !CACHEABLE.includes(resource) || request.responseType !== 'json') {
    return next(request);
  }

  const key = `${PREFIX}${user}|${path}`;

  return new Observable<HttpEvent<unknown>>(subscriber => {
    const startedAt = generation;
    let served = false;

    const serve = (): boolean => {
      const cached = startedAt === generation ? read(key) : null;
      if (!cached || served) return false;
      served = true;
      subscriber.next(new HttpResponse({ body: cached.body, status: 200, url: request.url }));
      subscriber.complete();
      return true;
    };

    const timer = setTimeout(serve, SLOW_SERVER_MS);

    const subscription = next(request).subscribe({
      next: event => {
        if (event instanceof HttpResponse && startedAt === generation) write(key, path, event.body);
        if (!served) subscriber.next(event);
      },
      error: error => {
        clearTimeout(timer);
        const unreachable = [0, 502, 503, 504].includes(error?.status);
        if (!unreachable && startedAt === generation) {
          try { localStorage.removeItem(key); } catch { /* sin almacenamiento */ }
        }
        if (served || (unreachable && serve())) return;
        subscriber.error(error);
      },
      complete: () => {
        clearTimeout(timer);
        if (!served) subscriber.complete();
      }
    });

    return () => {
      // Si ya se respondió con lo guardado, la red sigue y actualiza la copia.
      if (served) return;
      clearTimeout(timer);
      subscription.unsubscribe();
    };
  });
};
