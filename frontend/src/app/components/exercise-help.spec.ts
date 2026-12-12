import { TestBed } from '@angular/core/testing';
import { afterEach, expect, it, vi } from 'vitest';
import { ExerciseHelp } from './exercise-help';

function create(id: string) {
  const fixture = TestBed.createComponent(ExerciseHelp);
  fixture.componentRef.setInput('exerciseId', id);
  fixture.componentRef.setInput('name', 'Prensa de piernas');
  fixture.detectChanges();
  return fixture;
}

afterEach(() => vi.useRealTimers());

it('no muestra botón si el ejercicio no tiene fotos', () => {
  expect(create('ejercicio-propio').nativeElement.querySelector('button')).toBeNull();
});

it('abre las fotos, las alterna y se cierra', () => {
  vi.useFakeTimers();
  const fixture = create('leg-press');
  const host: HTMLElement = fixture.nativeElement;
  host.querySelector<HTMLButtonElement>('.help-button')!.click();
  fixture.detectChanges();
  expect(host.querySelector('img')!.getAttribute('src')).toBe('ejercicios/leg-press-0.jpg');
  vi.advanceTimersByTime(1200);
  fixture.detectChanges();
  expect(host.querySelector('img')!.getAttribute('src')).toBe('ejercicios/leg-press-1.jpg');
  host.querySelector<HTMLButtonElement>('.primary-button')!.click();
  fixture.detectChanges();
  expect(host.querySelector('img')).toBeNull();
});
