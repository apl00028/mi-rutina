import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivityHistoryService } from '../../core/activity-history.service';
import { EasyCalendar } from './easy-calendar';

describe('EasyCalendar', () => {
  function create() {
    const now = new Date();
    const at = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 10).toISOString();
    const history = {
      activities: signal([
        { id: '1', discipline: 'strength', title: 'Piernas', event_at: at },
        { id: '2', discipline: 'running', title: 'Carrera', event_at: at }
      ]),
      loading: signal(false),
      errors: signal<string[]>([]),
      load: vi.fn().mockResolvedValue(undefined)
    };
    TestBed.overrideComponent(EasyCalendar, {
      set: { providers: [{ provide: ActivityHistoryService, useValue: history }] }
    });
    const fixture = TestBed.createComponent(EasyCalendar);
    fixture.detectChanges();
    return { calendar: fixture.componentInstance, element: fixture.nativeElement as HTMLElement, history };
  }

  it('pinta el día con los colores de lo que se hizo y lo explica', () => {
    const { calendar, element, history } = create();
    const today = calendar.cells().find(cell => cell.key === calendar.todayKey)!;
    expect(history.load).toHaveBeenCalled();
    expect(today.color).toContain('linear-gradient');
    expect(today.label).toContain('Gimnasio y Correr');
    expect(calendar.daysThisWeek()).toBe(1);
    expect(element.textContent).toContain('Piernas');
  });

  it('cambia de mes y deja de mostrar el detalle del día', () => {
    const { calendar } = create();
    calendar.move(-1);
    expect(calendar.month() < calendar.todayKey.slice(0, 7)).toBe(true);
    expect(calendar.selected()).toBeNull();
    expect(calendar.cells().every(cell => !cell.color)).toBe(true);
  });
});
