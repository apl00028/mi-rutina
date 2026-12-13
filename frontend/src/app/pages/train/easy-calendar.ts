import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivityHistoryService } from '../../core/activity-history.service';
import {
  ActivityDiscipline, activityDateKey, calendarDateLabel, disciplineLabel, localDateKey
} from '../../features/training/components/activity-calendar/activity-calendar';

const COLORS: Record<ActivityDiscipline, string> = {
  strength: '#0b5d52', running: '#b4460e', swimming: '#1557b0', cycling: '#6b2fa0', unknown: '#46586a'
};
const NAMES: Record<ActivityDiscipline, string> = {
  strength: 'Gimnasio', running: 'Correr', swimming: 'Nadar', cycling: 'Bici', unknown: 'Otro'
};

/** «Mis días» en modo fácil: un mes, con un color por cada cosa que se ha hecho. */
@Component({
  selector: 'app-easy-calendar',
  standalone: true,
  providers: [ActivityHistoryService],
  templateUrl: './easy-calendar.html',
  styleUrl: './easy-calendar.scss'
})
export class EasyCalendar implements OnInit {
  readonly history = inject(ActivityHistoryService);
  readonly weekdays = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
  readonly todayKey = localDateKey(new Date());
  readonly month = signal(this.todayKey.slice(0, 7));
  readonly selected = signal<string | null>(this.todayKey);

  private readonly byDay = computed(() => {
    const days = new Map<string, { id: string; discipline: ActivityDiscipline; title: string }[]>();
    for (const activity of this.history.activities()) {
      const key = activityDateKey(activity.event_at);
      if (key) days.set(key, [...(days.get(key) ?? []), activity]);
    }
    return days;
  });

  readonly monthLabel = computed(() => new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(`${this.month()}-01T00:00:00Z`)));

  readonly cells = computed(() => {
    const [year, month] = this.month().split('-').map(Number);
    const blanks = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7;
    const length = new Date(Date.UTC(year, month, 0)).getUTCDate();
    return [
      ...Array.from({ length: blanks }, (_, index) => ({ key: `blank-${index}`, day: 0, color: null, label: '' })),
      ...Array.from({ length }, (_, index) => {
        const key = `${this.month()}-${String(index + 1).padStart(2, '0')}`;
        const done = [...new Set((this.byDay().get(key) ?? []).map(activity => activity.discipline))];
        return {
          key, day: index + 1, color: this.fill(done),
          label: `${calendarDateLabel(key)}: ${done.map(item => NAMES[item]).join(' y ') || 'sin entrenamiento'}`
        };
      })
    ];
  });

  /** Solo lo que aparece de verdad, para no llenar la pantalla. */
  readonly legend = computed(() => {
    const used = new Set(this.history.activities().map(activity => activity.discipline));
    return (Object.keys(NAMES) as ActivityDiscipline[])
      .filter(item => used.has(item))
      .map(item => ({ name: NAMES[item], color: COLORS[item] }));
  });

  readonly dayItems = computed(() => (this.byDay().get(this.selected() ?? '') ?? []).map(activity => ({
    id: activity.id,
    title: activity.title,
    kind: NAMES[activity.discipline] ?? disciplineLabel(activity.discipline),
    color: COLORS[activity.discipline]
  })));

  readonly selectedLabel = computed(() => this.selected() ? calendarDateLabel(this.selected()!) : '');

  readonly daysThisWeek = computed(() => {
    const monday = new Date();
    monday.setHours(0, 0, 0, 0);
    monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
    const first = localDateKey(monday);
    return [...this.byDay().keys()].filter(key => key >= first && key <= this.todayKey).length;
  });

  ngOnInit(): void {
    void this.history.load();
  }

  move(delta: number): void {
    const [year, month] = this.month().split('-').map(Number);
    this.month.set(new Date(Date.UTC(year, month - 1 + delta, 1)).toISOString().slice(0, 7));
    this.selected.set(null);
  }

  /** Un color; si hubo dos cosas el mismo día, la casilla se reparte. */
  private fill(done: ActivityDiscipline[]): string | null {
    if (!done.length) return null;
    const step = 100 / done.length;
    return done.length === 1
      ? COLORS[done[0]]
      : `linear-gradient(135deg, ${done.map((item, index) => `${COLORS[item]} ${index * step}% ${(index + 1) * step}%`).join(', ')})`;
  }
}
