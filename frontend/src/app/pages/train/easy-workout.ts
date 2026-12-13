import { Component, OnDestroy, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { ExerciseHelp } from '../../components/exercise-help';
import { EXERCISES_WITH_PHOTOS } from '../../components/exercise-help-ids';
import type { Train } from './train';

type Exercise = NonNullable<ReturnType<Train['activeSession']>>['exercises'][number];
type Session = NonNullable<ReturnType<Train['activeSession']>>;

/** Entrenamiento en modo fácil: una sola cosa que hacer en cada pantalla. */
@Component({
  selector: 'app-easy-workout',
  standalone: true,
  imports: [ExerciseHelp],
  templateUrl: './easy-workout.html',
  styleUrl: './easy-workout.scss'
})
export class EasyWorkout implements OnDestroy {
  readonly t = input.required<Train>();

  private readonly route = inject(ActivatedRoute, { optional: true });
  private readonly params = this.route ? toSignal(this.route.queryParamMap) : null;
  readonly daysView = computed(() => this.params?.()?.get('vista') === 'dias');

  readonly chosenSession = signal<string | null>(null);
  readonly picking = signal(false);
  readonly listing = signal(false);
  readonly leaving = signal(false);
  readonly frame = signal(0);
  /** Enseña la confirmación al terminar, haya o no récords. */
  readonly ended = signal(false);
  private readonly photoTimer = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ? undefined
    : setInterval(() => this.frame.update(value => 1 - value), 1500);

  ngOnDestroy(): void {
    clearInterval(this.photoTimer);
  }

  private readonly finished = computed(() => this.t().workoutHistory()
    .filter(workout => workout.status === 'finished')
    .map(workout => ({ workout, time: Date.parse(workout.finishedAt ?? workout.startedAt ?? '') || 0 }))
    .sort((a, b) => b.time - a.time));

  /** La sesión que sigue a la última terminada. */
  readonly today = computed<Session | null>(() => {
    const sessions = this.t().routine()?.sessions ?? [];
    const chosen = sessions.find(session => session.sessionId === this.chosenSession());
    if (chosen) return chosen;
    const last = this.finished().find(item =>
      sessions.some(session => session.sessionId === item.workout.sessionId));
    const index = sessions.findIndex(session => session.sessionId === last?.workout.sessionId);
    return sessions[(index + 1) % (sessions.length || 1)] ?? null;
  });

  readonly days = computed(() => this.finished().slice(0, 15).map(({ workout, time }) => ({
    id: workout.workoutId,
    name: this.sessionName(workout.sessionId),
    date: new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }).format(time)
  })));

  readonly thisWeek = computed(() => {
    const monday = new Date();
    monday.setHours(0, 0, 0, 0);
    monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
    return this.finished().filter(item => item.time >= monday.getTime()).length;
  });

  private sessionName(sessionId: string): string {
    const session = this.t().routine()?.sessions.find(item => item.sessionId === sessionId);
    return session?.label || session?.name || 'Entrenamiento';
  }

  /** Ejercicio y serie que tocan ahora. */
  readonly step = computed(() => {
    const exercises = this.t().activeSession()?.exercises ?? [];
    const pending = (exercise: Exercise) => Array.from({ length: exercise.sets }, (_, index) => index)
      .find(index => !this.t().isSetCompleted(exercise.exerciseId, index));
    const next = exercises.find(exercise => Array.from({ length: exercise.sets }, (_, index) => index)
      .some(index => this.t().isNextSet(exercise, index)));
    const opened = exercises.find(exercise => exercise.exerciseId === this.t().expandedExerciseId());
    const exercise = opened && pending(opened) !== undefined ? opened : next;
    if (!exercise) return null;
    const setIndex = pending(exercise);
    if (setIndex === undefined) return null;
    return { exercise, setIndex, position: exercises.indexOf(exercise) + 1, total: exercises.length };
  });

  readonly resting = computed(() => {
    const timer = this.t().restTimer();
    return timer && !timer.finished ? timer : null;
  });

  hasPhoto(id: string): boolean {
    return EXERCISES_WITH_PHOTOS.has(id);
  }

  photo(id: string): string {
    return `ejercicios/${id}-${this.frame()}.jpg`;
  }

  /** Lo ya escrito; si no, la serie anterior de hoy, la de la última vez o el objetivo. */
  value(field: 'weight' | 'reps' | 'durationSeconds'): number | null {
    const step = this.step();
    if (!step) return null;
    const { exercise, setIndex } = step;
    for (let index = setIndex; index >= 0; index--) {
      const value = this.t().getCurrentSet(exercise.exerciseId, index)?.[field];
      if (value !== null && value !== undefined) return value;
    }
    const previous = this.t().getPreviousSet(exercise.exerciseId, setIndex)?.[field];
    if (previous !== null && previous !== undefined) return previous;
    if (field === 'weight') return null;
    const target = Number(/\d+/.exec(String(exercise.target ?? ''))?.[0]);
    return Number.isFinite(target) ? target : null;
  }

  change(field: 'weight' | 'reps' | 'durationSeconds', delta: number): void {
    const step = this.step();
    if (!step) return;
    const next = Math.max(0, (this.value(field) ?? 0) + delta);
    this.t().updateSet(step.exercise.exerciseId, step.setIndex, field, String(next));
  }

  async done(): Promise<void> {
    const step = this.step();
    if (!step) return;
    const { exercise, setIndex } = step;
    const id = exercise.exerciseId;
    if (this.t().setTimerForSet(id, setIndex)?.status === 'running') {
      await this.t().finishTimedSet();
    }
    // Se apunta lo que se ve en pantalla aunque no se haya tocado.
    const fields = this.t().isDurationExercise(exercise)
      ? (['durationSeconds'] as const)
      : ([
          ...(this.t().supportsWeight(exercise) ? ['weight' as const] : []),
          ...(this.t().supportsReps(exercise) ? ['reps' as const] : [])
        ]);
    for (const field of fields) {
      const value = this.value(field);
      if (value !== null && this.t().getCurrentSet(id, setIndex)?.[field] == null) {
        this.t().updateSet(id, setIndex, field, String(value));
      }
    }
    await this.t().completeSet(id, setIndex);
  }

  doneLabel(): string {
    const step = this.step();
    if (!step) return 'Hecho';
    const label = this.t().completeSetActionLabel(step.exercise, step.setIndex);
    return label === 'Completar' ? 'Hecho' : label;
  }

  goTo(exercise: Exercise): void {
    this.t().openExercise(exercise.exerciseId);
    this.listing.set(false);
  }

  async start(): Promise<void> {
    if (this.t().activeWorkout()) {
      this.t().resumeWorkout();
      return;
    }
    this.ended.set(false);
    const session = this.today();
    if (session) await this.t().startWorkout(session);
  }

  async pause(): Promise<void> {
    this.leaving.set(false);
    await this.t().pauseWorkoutAndExit();
  }

  discard(): void {
    this.leaving.set(false);
    this.t().openCancelWorkoutConfirmation();
  }

  async finish(): Promise<void> {
    this.leaving.set(false);
    await this.t().finishWorkout();
    this.ended.set(!this.t().activeWorkout());
  }
}
