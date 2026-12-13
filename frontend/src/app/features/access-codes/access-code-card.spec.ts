import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AuthService } from '../../core/auth.service';
import { AccessCodeCard } from './access-code-card';

describe('AccessCodeCard', () => {
  const createAccessCode = vi.fn();

  function render(role: string): HTMLElement {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: { me: () => ({ role }), createAccessCode } }],
    });
    const fixture = TestBed.createComponent(AccessCodeCard);
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  it('is hidden for an athlete', () => {
    expect(render('user').textContent?.trim()).toBe('');
  });

  it('is offered to a trainer', () => {
    expect(render('trainer').textContent).toContain('Crear código');
  });
});
