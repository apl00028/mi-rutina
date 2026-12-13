import { HttpClient, HttpHeaders, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { environment } from '../../environments/environment';
import { apiCacheInterceptor, clearApiCache, SLOW_SERVER_MS } from './api-cache.interceptor';

const url = (path: string) => `${environment.apiUrl}${path}`;
const headers = new HttpHeaders({ Authorization: `Bearer a.${btoa('{"sub":"u1"}')}.b` });
let http: HttpClient;
let server: HttpTestingController;

beforeEach(() => {
  localStorage.clear();
  TestBed.configureTestingModule({
    providers: [provideHttpClient(withInterceptors([apiCacheInterceptor])), provideHttpClientTesting()]
  });
  http = TestBed.inject(HttpClient);
  server = TestBed.inject(HttpTestingController);
});

afterEach(() => { vi.useRealTimers(); localStorage.clear(); });

function get(path: string) {
  const result: { value?: unknown; error?: number } = {};
  http.get(url(path), { headers }).subscribe({
    next: value => (result.value = value),
    error: error => (result.error = error.status)
  });
  return result;
}

function remember(path: string, body: object) {
  get(path);
  server.expectOne(url(path)).flush(body);
}

it('con el servidor lento enseña lo guardado y actualiza la copia después', () => {
  remember('/routines/active', { name: 'vieja' });
  vi.useFakeTimers();
  const second = get('/routines/active');
  const request = server.expectOne(url('/routines/active'));
  expect(second.value).toBeUndefined();
  vi.advanceTimersByTime(SLOW_SERVER_MS);
  expect(second.value).toEqual({ name: 'vieja' });
  expect(request.cancelled).toBe(false);
  request.flush({ name: 'nueva' });
  const third = get('/routines/active');
  vi.advanceTimersByTime(SLOW_SERVER_MS);
  expect(third.value).toEqual({ name: 'nueva' });
});

it('con el servidor despierto devuelve siempre lo último', () => {
  remember('/workouts', [1]);
  const second = get('/workouts');
  server.expectOne(url('/workouts')).flush([2]);
  expect(second.value).toEqual([2]);
});

it('sin conexión usa lo guardado, pero no ante un error de permisos', () => {
  remember('/workouts', [1]);
  const offline = get('/workouts');
  server.expectOne(url('/workouts')).error(new ProgressEvent('error'), { status: 0 });
  expect(offline.value).toEqual([1]);
  const denied = get('/workouts');
  server.expectOne(url('/workouts')).flush({}, { status: 403, statusText: 'Forbidden' });
  expect(denied.error).toBe(403);
});

it('olvida lo guardado al escribir y al cerrar sesión', () => {
  remember('/workouts', [1]);
  http.put(url('/workouts/w1'), {}, { headers }).subscribe();
  server.expectOne(url('/workouts/w1')).flush({});
  expect(Object.keys(localStorage)).toEqual([]);
  remember('/routines', []);
  clearApiCache();
  expect(Object.keys(localStorage)).toEqual([]);
});

it('no recuerda una cuenta que no está activa', () => {
  remember('/me', { access_status: 'pending' });
  expect(Object.keys(localStorage)).toEqual([]);
});
