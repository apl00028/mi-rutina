import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { EasyWorkout } from './easy-workout';

describe('EasyWorkout', () => {
  const session = (sessionId: string, name: string) => ({
    sessionId, name, label: name,
    exercises: [{ exerciseId: 'leg-press', name: 'Prensa', sets: 2, target: '10-12' }]
  });

  function create(overrides: Record<string, unknown> = {}) {
    const sets: any[] = [];
    const train: any = {
      routine: signal({ sessions: [session('a', 'Piernas'), session('b', 'Torso')] }),
      workoutHistory: signal([
        { workoutId: '1', sessionId: 'a', status: 'finished', finishedAt: '2026-01-05T10:00:00Z', sets: [] }
      ]),
      activeSession: signal(session('a', 'Piernas')),
      expandedExerciseId: signal(null),
      restTimer: signal(null),
      isSetCompleted: () => false,
      isNextSet: (_: unknown, index: number) => index === 0,
      getCurrentSet: () => sets[0],
      getPreviousSet: () => ({ weight: 40, reps: 11 }),
      isDurationExercise: () => false,
      supportsWeight: () => true,
      supportsReps: () => true,
      setTimerForSet: () => null,
      updateSet: vi.fn((_: string, __: number, field: string, value: string) => {
        sets[0] = { ...sets[0], [field]: Number(value) };
      }),
      completeSet: vi.fn().mockResolvedValue(undefined),
      ...overrides
    };
    TestBed.overrideComponent(EasyWorkout, { set: { template: '', imports: [] } });
    const fixture = TestBed.createComponent(EasyWorkout);
    fixture.componentRef.setInput('t', train);
    return { easy: fixture.componentInstance, train };
  }

  it('propone la sesión que sigue a la última terminada', () => {
    expect(create().easy.today()?.name).toBe('Torso');
  });

  it('apunta lo que se ve en pantalla al pulsar Hecho', async () => {
    const { easy, train } = create();
    await easy.done();
    expect(train.updateSet).toHaveBeenCalledWith('leg-press', 0, 'weight', '40');
    expect(train.updateSet).toHaveBeenCalledWith('leg-press', 0, 'reps', '11');
    expect(train.completeSet).toHaveBeenCalledWith('leg-press', 0);
  });

  it('sin historial usa las repeticiones del objetivo y no inventa el peso', async () => {
    const { easy, train } = create({ getPreviousSet: () => null });
    await easy.done();
    expect(train.updateSet).toHaveBeenCalledTimes(1);
    expect(train.updateSet).toHaveBeenCalledWith('leg-press', 0, 'reps', '10');
  });

  it('apunta el peso tecleado, con coma', () => {
    const { easy, train } = create();
    const input = { value: ' 22,5 ' } as HTMLInputElement;
    easy.type('weight', input);
    expect(train.updateSet).toHaveBeenCalledWith('leg-press', 0, 'weight', '22.5');
    expect(input.value).toBe('22.5');
  });

  it('sube el peso de 2,5 en 2,5', () => {
    const { easy, train } = create();
    easy.change('weight', 2.5);
    expect(train.updateSet).toHaveBeenCalledWith('leg-press', 0, 'weight', '42.5');
  });
});
