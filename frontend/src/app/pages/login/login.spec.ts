/**
 * @vitest-environment jsdom
 */

import {
  signal
} from '@angular/core';

import {
  TestBed
} from '@angular/core/testing';

import {
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest';

import {
  Router
} from '@angular/router';

import {
  AuthService
} from '../../core/auth.service';

import {
  LanguageService
} from '../../core/language.service';

import {
  Login
} from './login';


describe(
  'Login',
  () => {
    const authMock = {
      nativeLoginCompleted:
        signal(0),

      passwordRecoverySession:
        signal<{
          access_token: string;
        } | null>(null),

      isPasskeySupported:
        vi.fn(),

      waitForSession:
        vi.fn(),

      waitForPasswordRecoverySession:
        vi.fn(),

      exchangePasswordRecoveryCode:
        vi.fn(),

      exchangeEmailVerificationCode:
        vi.fn(),

      consumeNativeAuthError:
        vi.fn(),

      signInWithPasskey:
        vi.fn(),

      signInWithPassword:
        vi.fn(),

      requestPasswordReset:
        vi.fn(),

      updatePassword:
        vi.fn(),

      signOut:
        vi.fn(),

      resolveAccess:
        vi.fn(),

      signInWithMagicLink:
        vi.fn(),

      signUpWithPassword:
        vi.fn(),

      resendSignupConfirmation:
        vi.fn(),

      clearSignupIntent:
        vi.fn(),

      signInWithGoogle:
        vi.fn()
    };

    const routerMock = {
      navigateByUrl:
        vi.fn()
    };

    const languageMock = {
      language:
        signal<'es' | 'en'>('es'),

      setLanguage:
        vi.fn()
    };


    function deferred<T>() {
      let resolve:
        (value: T) => void =
          () => {};

      const promise =
        new Promise<T>(
          promiseResolve => {
            resolve =
              promiseResolve;
          }
        );

      return {
        promise,
        resolve
      };
    }


    async function flushPromises():
      Promise<void> {
      await Promise.resolve();
      await Promise.resolve();
    }


    function setLoginSearch(
      search: string
    ): void {
      window.history.pushState(
        {},
        '',
        `/login${search}`
      );
    }


    beforeEach(() => {
      vi.clearAllMocks();

      setLoginSearch('');

      languageMock.language.set(
        'es'
      );

      authMock.nativeLoginCompleted.set(
        0
      );

      authMock.passwordRecoverySession.set(
        null
      );

      authMock.isPasskeySupported
        .mockReturnValue(
          true
        );

      authMock.waitForSession
        .mockResolvedValue(
          null
        );

      authMock.waitForPasswordRecoverySession
        .mockResolvedValue(
          null
        );

      authMock.exchangeEmailVerificationCode
        .mockImplementation(
          async code => ({
            access_token:
              `verification-${code}`,

            user: {
              email:
                'new@example.com'
            }
          })
        );

      authMock.exchangePasswordRecoveryCode
        .mockImplementation(
          async code => {
            const session = {
              access_token:
                `recovery-${code}`
            };

            authMock.passwordRecoverySession.set(
              session
            );

            return session;
          }
        );

      authMock.consumeNativeAuthError
        .mockReturnValue(
          null
        );

      authMock.signInWithPasskey
        .mockResolvedValue(
          undefined
        );

      authMock.signInWithPassword
        .mockResolvedValue(
          undefined
        );

      authMock.requestPasswordReset
        .mockResolvedValue(
          undefined
        );

      authMock.updatePassword
        .mockResolvedValue(
          undefined
        );

      authMock.signOut
        .mockResolvedValue(
          undefined
        );

      authMock.resolveAccess
        .mockResolvedValue({
          user_id:
            'user-123',

          email:
            'test@example.com',

          access_status:
            'active',

          plan:
            'free',

          role:
            'user',

          expires_at:
            null,

          onboarding_completed:
            true
        });

      authMock.signInWithMagicLink
        .mockResolvedValue(undefined);

      authMock.signUpWithPassword
        .mockResolvedValue(undefined);

      authMock.resendSignupConfirmation
        .mockResolvedValue(undefined);

      routerMock.navigateByUrl
        .mockResolvedValue(
          true
        );

      TestBed.configureTestingModule({
        imports: [
          Login
        ],

        providers: [
          {
            provide:
              AuthService,

            useValue:
              authMock
          },
          {
            provide:
              Router,

            useValue:
              routerMock
          },
          {
            provide:
              LanguageService,

            useValue:
              languageMock
          }
        ]
      });
    });


    it.each([
      ['pending user', {
        access_status: 'pending',
        role: 'user',
        onboarding_completed: false
      }, '/access-pending'],
      ['incomplete athlete', {
        access_status: 'active',
        role: 'user',
        onboarding_completed: false
      }, '/onboarding'],
      ['complete athlete', {
        access_status: 'active',
        role: 'user',
        onboarding_completed: true
      }, '/'],
      ['incomplete trainer', {
        access_status: 'active',
        role: 'trainer',
        onboarding_completed: false
      }, '/trainer'],
      ['complete trainer', {
        access_status: 'active',
        role: 'trainer',
        onboarding_completed: true
      }, '/trainer'],
      ['incomplete admin', {
        access_status: 'active',
        role: 'admin',
        onboarding_completed: false
      }, '/onboarding'],
      ['complete admin', {
        access_status: 'active',
        role: 'admin',
        onboarding_completed: true
      }, '/']
    ] as const)(
      'routes a %s to %s after login',
      async (_label, patch, expected) => {
        authMock.waitForSession
          .mockResolvedValue({
            access_token: 'access-token'
          });
        authMock.resolveAccess
          .mockResolvedValue({
            user_id: 'user-123',
            email: 'test@example.com',
            plan: 'trial',
            expires_at: null,
            ...patch
          });

        const fixture =
          TestBed.createComponent(Login);
        fixture.detectChanges();
        await fixture.whenStable();
        await flushPromises();

        expect(routerMock.navigateByUrl)
          .toHaveBeenCalledWith(expected);
      }
    );


    it(
      'signs out after web email verification and requires password login',
      async () => {
        authMock.waitForSession
          .mockResolvedValue({
            access_token:
              'verified-session',

            user: {
              email:
                'new@example.com'
            }
          });

        setLoginSearch(
          '?verification=1&code=abc'
        );

        const fixture =
          TestBed.createComponent(
            Login
          );

        fixture.detectChanges();
        await fixture.whenStable();
        await flushPromises();
        fixture.detectChanges();

        expect(
          authMock.signOut
        ).toHaveBeenCalledOnce();

        expect(
          authMock.resolveAccess
        ).not.toHaveBeenCalled();

        expect(
          fixture.componentInstance
            .authView()
        ).toBe('login');

        expect(
          fixture.componentInstance
            .message()
        ).toContain(
          'Correo verificado'
        );

        expect(
          window.location.search
        ).toBe('');
      }
    );


    it(
      'exchanges a verification code when the initial web session is absent',
      async () => {
        authMock.waitForSession
          .mockResolvedValue(
            null
          );

        setLoginSearch(
          '?verification=1&code=abc'
        );

        const fixture =
          TestBed.createComponent(
            Login
          );

        fixture.detectChanges();
        await fixture.whenStable();
        await flushPromises();
        fixture.detectChanges();

        expect(
          authMock.exchangeEmailVerificationCode
        ).toHaveBeenCalledWith(
          'abc'
        );

        expect(
          authMock.signOut
        ).toHaveBeenCalledOnce();

        expect(
          authMock.resolveAccess
        ).not.toHaveBeenCalled();
      }
    );


    it(
      'shows verified state after the native callback has already signed out',
      async () => {
        setLoginSearch(
          '?verified=1'
        );

        const fixture =
          TestBed.createComponent(
            Login
          );

        fixture.detectChanges();
        await fixture.whenStable();
        await flushPromises();
        fixture.detectChanges();

        expect(
          fixture.componentInstance
            .authView()
        ).toBe('login');

        expect(
          fixture.componentInstance
            .message()
        ).toContain(
          'Correo verificado'
        );

        expect(
          authMock.resolveAccess
        ).not.toHaveBeenCalled();
      }
    );


    it(
      'keeps the failed recovery notice if the screen is created again',
      async () => {
        setLoginSearch('?recovery=1&code=abc');
        authMock.exchangePasswordRecoveryCode
          .mockRejectedValueOnce(new Error('no verifier'));

        const first = TestBed.createComponent(Login);
        first.detectChanges();
        await first.whenStable();
        await flushPromises();
        first.destroy();

        setLoginSearch('');
        const second = TestBed.createComponent(Login);
        second.detectChanges();
        await flushPromises();
        second.detectChanges();

        expect(second.nativeElement.textContent)
          .toContain('en el mismo navegador');
      }
    );


    it(
      'exchanges web recovery auth codes explicitly',
      async () => {
        setLoginSearch(
          '?recovery=1&code=abc'
        );

        const fixture =
          TestBed.createComponent(
            Login
          );

        fixture.detectChanges();
        await fixture.whenStable();
        await flushPromises();
        fixture.detectChanges();

        expect(
          authMock.exchangePasswordRecoveryCode
        ).toHaveBeenCalledWith(
          'abc'
        );
      }
    );


    it(
      'shows recovery form after a successful web recovery code exchange',
      async () => {
        setLoginSearch(
          '?recovery=1&code=abc'
        );

        const fixture =
          TestBed.createComponent(
            Login
          );

        fixture.detectChanges();
        await fixture.whenStable();
        await flushPromises();
        fixture.detectChanges();

        expect(
          fixture.componentInstance
            .recoveryMode()
        ).toBe(true);
        expect(
          fixture.nativeElement
            .querySelector(
              '.recovery-form'
            )
        ).not.toBeNull();
      }
    );


    it(
      'does not navigate after a successful web recovery code exchange',
      async () => {
        setLoginSearch(
          '?recovery=1&code=abc'
        );

        const fixture =
          TestBed.createComponent(
            Login
          );

        fixture.detectChanges();
        await fixture.whenStable();
        await flushPromises();
        fixture.detectChanges();

        expect(
          authMock.resolveAccess
        ).not.toHaveBeenCalled();
        expect(
          routerMock.navigateByUrl
        ).not.toHaveBeenCalled();
      }
    );


    it(
      'shows recovery form when Supabase already consumed the web callback code',
      async () => {
        const recoverySession = {
          access_token:
            'observed-recovery-token'
        };

        authMock.passwordRecoverySession.set(
          recoverySession
        );
        authMock.waitForSession
          .mockResolvedValue(
            recoverySession
          );

        setLoginSearch(
          '?recovery=1&code=abc'
        );

        const fixture =
          TestBed.createComponent(
            Login
          );

        fixture.detectChanges();
        await fixture.whenStable();
        await flushPromises();
        fixture.detectChanges();

        expect(
          authMock.exchangePasswordRecoveryCode
        ).not.toHaveBeenCalled();
        expect(
          fixture.componentInstance
            .recoveryMode()
        ).toBe(true);
        expect(
          fixture.nativeElement
            .querySelector(
              '.recovery-form'
            )
        ).not.toBeNull();
        expect(
          authMock.resolveAccess
        ).not.toHaveBeenCalled();
        expect(
          routerMock.navigateByUrl
        ).not.toHaveBeenCalled();
      }
    );


    it(
      'shows recovery form when the recovery session exists after Supabase cleaned the URL',
      async () => {
        const recoverySession = {
          access_token:
            'cleaned-url-recovery-token'
        };

        authMock.passwordRecoverySession.set(
          recoverySession
        );
        authMock.waitForSession
          .mockResolvedValue(
            recoverySession
          );

        setLoginSearch('');

        const fixture =
          TestBed.createComponent(
            Login
          );

        fixture.detectChanges();
        await fixture.whenStable();
        await flushPromises();
        fixture.detectChanges();

        expect(
          fixture.componentInstance
            .recoveryMode()
        ).toBe(true);
        expect(
          fixture.nativeElement
            .querySelector(
              '.recovery-form'
            )
        ).not.toBeNull();
        expect(
          authMock.resolveAccess
        ).not.toHaveBeenCalled();
        expect(
          routerMock.navigateByUrl
        ).not.toHaveBeenCalled();
      }
    );


    it(
      'accepts type recovery callbacks with an auth code',
      async () => {
        setLoginSearch(
          '?type=recovery&code=abc'
        );

        const fixture =
          TestBed.createComponent(
            Login
          );

        fixture.detectChanges();
        await fixture.whenStable();
        await flushPromises();
        fixture.detectChanges();

        expect(
          authMock.exchangePasswordRecoveryCode
        ).toHaveBeenCalledWith(
          'abc'
        );
        expect(
          fixture.componentInstance
            .recoveryMode()
        ).toBe(true);
      }
    );


    it(
      'accepts hash recovery callbacks when Supabase exposes the recovery session',
      async () => {
        const recoverySession = {
          access_token:
            'hash-recovery-token'
        };

        authMock.passwordRecoverySession.set(
          recoverySession
        );

        setLoginSearch(
          '#access_token=token&refresh_token=refresh&type=recovery'
        );

        const fixture =
          TestBed.createComponent(
            Login
          );

        fixture.detectChanges();
        await fixture.whenStable();
        await flushPromises();
        fixture.detectChanges();

        expect(
          fixture.componentInstance
            .recoveryMode()
        ).toBe(true);
        expect(
          authMock.resolveAccess
        ).not.toHaveBeenCalled();
      }
    );


    it(
      'returns to normal login when web recovery code exchange fails',
      async () => {
        authMock.exchangePasswordRecoveryCode
          .mockRejectedValue(
            new Error(
              'expired'
            )
          );

        setLoginSearch(
          '?recovery=1&code=abc'
        );

        const fixture =
          TestBed.createComponent(
            Login
          );

        fixture.detectChanges();
        await fixture.whenStable();
        await flushPromises();
        fixture.detectChanges();

        expect(
          fixture.componentInstance
            .recoveryMode()
        ).toBe(false);
        expect(
          fixture.nativeElement
            .querySelector(
              '.recovery-form'
            )
        ).toBeNull();
        expect(
          fixture.componentInstance.recoveryNotice.message()
        ).toContain(
          'Este enlace no vale'
        );
        expect(
          window.location.search
        ).toBe('');
      }
    );


    it(
      'shows recovery form when PASSWORD_RECOVERY arrives after an initial null session',
      async () => {
        const recovery =
          deferred<{
            access_token: string;
          }>();

        authMock.waitForSession
          .mockResolvedValue(null);
        authMock.waitForPasswordRecoverySession
          .mockReturnValue(
            recovery.promise
          );

        setLoginSearch(
          '?recovery=1'
        );

        const fixture =
          TestBed.createComponent(
            Login
          );

        fixture.detectChanges();
        await flushPromises();
        fixture.detectChanges();

        expect(
          fixture.componentInstance
            .recoveryMode()
        ).toBe(false);
        expect(
          fixture.nativeElement
            .querySelector(
              '.recovery-form'
            )
        ).toBeNull();

        recovery.resolve({
          access_token:
            'recovery-token'
        });

        await fixture.whenStable();
        await flushPromises();
        fixture.detectChanges();

        expect(
          fixture.componentInstance
            .recoveryMode()
        ).toBe(true);
        expect(
          fixture.nativeElement
            .querySelector(
              '.recovery-form'
            )
        ).not.toBeNull();
        expect(
          fixture.componentInstance.error()
        ).toBeNull();
      }
    );


    it(
      'does not confuse an existing normal session with a recovery session',
      async () => {
        authMock.waitForSession
          .mockResolvedValue({
            access_token:
              'normal-token'
          });

        authMock.waitForPasswordRecoverySession
          .mockResolvedValue(
            null
          );

        setLoginSearch(
          '?recovery=1'
        );

        const fixture =
          TestBed.createComponent(
            Login
          );

        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        expect(
          authMock.waitForPasswordRecoverySession
        ).toHaveBeenCalledOnce();

        expect(
          authMock.updatePassword
        ).not.toHaveBeenCalled();

        expect(
          fixture.componentInstance
            .recoveryMode()
        ).toBe(false);

        expect(
          fixture.nativeElement
            .querySelector(
              '.recovery-form'
            )
        ).toBeNull();
      }
    );


    it(
      'enters recovery when PASSWORD_RECOVERY arrives despite an existing session',
      async () => {
        const recoverySession = {
          access_token:
            'recovery-token'
        };

        authMock.waitForSession
          .mockResolvedValue({
            access_token:
              'normal-token'
          });

        authMock.waitForPasswordRecoverySession
          .mockImplementation(
            async () => {
              authMock.passwordRecoverySession.set(
                recoverySession
              );

              return recoverySession;
            }
          );

        setLoginSearch(
          '?recovery=1'
        );

        const fixture =
          TestBed.createComponent(
            Login
          );

        fixture.detectChanges();
        await fixture.whenStable();
        await flushPromises();
        fixture.detectChanges();

        expect(
          authMock.waitForPasswordRecoverySession
        ).toHaveBeenCalledOnce();

        expect(
          fixture.componentInstance
            .recoveryMode()
        ).toBe(true);

        expect(
          fixture.nativeElement
            .querySelector(
              '.recovery-form'
            )
        ).not.toBeNull();

        expect(
          authMock.resolveAccess
        ).not.toHaveBeenCalled();

        expect(
          routerMock.navigateByUrl
        ).not.toHaveBeenCalled();
      }
    );


    it(
      'does not navigate to home during password recovery',
      async () => {
        const recoverySession = {
          access_token:
            'recovery-token'
        };

        authMock.passwordRecoverySession.set(
          recoverySession
        );
        authMock.waitForSession
          .mockResolvedValue(null);
        authMock.waitForPasswordRecoverySession
          .mockResolvedValue(
            recoverySession
          );

        setLoginSearch(
          '?recovery=1'
        );

        const fixture =
          TestBed.createComponent(
            Login
          );

        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        expect(
          authMock.resolveAccess
        ).not.toHaveBeenCalled();
        expect(
          routerMock.navigateByUrl
        ).not.toHaveBeenCalled();
        expect(
          fixture.componentInstance
            .recoveryMode()
        ).toBe(true);
      }
    );


    it(
      'shows an error for invalid recovery callbacks',
      async () => {
        authMock.waitForSession
          .mockResolvedValue(null);

        setLoginSearch(
          '?recovery=1&error_description=Expired'
        );

        const fixture =
          TestBed.createComponent(
            Login
          );

        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        expect(
          authMock.waitForPasswordRecoverySession
        ).not.toHaveBeenCalled();
        expect(
          fixture.componentInstance
            .recoveryMode()
        ).toBe(false);
        expect(
          fixture.componentInstance.recoveryNotice.message()
        ).toContain(
          'Este enlace no vale'
        );
      }
    );


    it(
      'exposes passkey sign-in when passkeys are supported',
      async () => {
        const fixture =
          TestBed.createComponent(
            Login
          );

        fixture.componentInstance
          .openEmailLogin();

        fixture.detectChanges();

        await fixture.whenStable();

        fixture.detectChanges();

        expect(
          fixture.nativeElement
            .querySelector(
              '.passkey-button'
            )
        ).not.toBeNull();
      }
    );


    it(
      'signs in with email and password and follows the Aptus access flow',
      async () => {
        const fixture =
          TestBed.createComponent(
            Login
          );

        const component =
          fixture.componentInstance;

        component.email.set(
          'test@example.com'
        );

        component.password.set(
          'secret-password'
        );

        await component.signInWithPassword(
          new Event('submit')
        );

        expect(
          authMock.signInWithPassword
        ).toHaveBeenCalledWith(
          'test@example.com',
          'secret-password'
        );

        expect(
          authMock.resolveAccess
        ).toHaveBeenCalledOnce();

        expect(
          routerMock.navigateByUrl
        ).toHaveBeenCalledWith(
          '/'
        );

        expect(
          authMock.signOut
        ).not.toHaveBeenCalled();
      }
    );

    it(
      'renders email and password fields',
      async () => {
        const fixture =
          TestBed.createComponent(
            Login
          );

        fixture.componentInstance
          .openEmailLogin();

        fixture.detectChanges();

        await fixture.whenStable();

        fixture.detectChanges();

        expect(
          fixture.nativeElement
            .querySelector(
              'input[type="email"]'
            )
        ).not.toBeNull();

        expect(
          fixture.nativeElement
            .querySelector(
              'input[type="password"]'
            )
        ).not.toBeNull();
      }
    );


    it(
      'requests a password reset for the entered email',
      async () => {
        const fixture =
          TestBed.createComponent(
            Login
          );

        const component =
          fixture.componentInstance;

        component.email.set(
          'test@example.com'
        );

        await component.sendPasswordReset(
          new Event('click')
        );

        expect(
          authMock.requestPasswordReset
        ).toHaveBeenCalledWith(
          'test@example.com'
        );
      }
    );


    it(
      'shows the two root authentication choices without a role selector',
      async () => {
        const fixture =
          TestBed.createComponent(
            Login
          );

        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        expect(
          fixture.nativeElement
            .querySelector('.create-account-button')
        ).not.toBeNull();
        expect(
          fixture.nativeElement
            .querySelector('.email-login-button')
        ).not.toBeNull();
        expect(
          fixture.nativeElement
            .querySelector('.access-role-toggle')
        ).toBeNull();
      }
    );


    it(
      'asks for a trainer code instead of offering roles on account creation',
      async () => {
        const fixture = TestBed.createComponent(Login);
        const component = fixture.componentInstance;

        component.openCreateAccount();
        fixture.detectChanges();

        expect(
          fixture.nativeElement.querySelector('.access-role-toggle')
        ).toBeNull();
        expect(fixture.nativeElement.textContent)
          .toContain('código de tu entrenador');
      }
    );


    it.each([
      'athlete',
      'trainer'
    ] as const)(
      'shows the same full login methods for %s',
      async role => {
        const fixture = TestBed.createComponent(Login);
        const component = fixture.componentInstance;

        component.openEmailLogin();
        component.selectAccessRole(role);
        fixture.detectChanges();

        expect(
          fixture.nativeElement.querySelector('.passkey-button')
        ).not.toBeNull();
        expect(
          fixture.nativeElement.querySelector('.google-button')
        ).not.toBeNull();
        expect(
          fixture.nativeElement.querySelector('input[type="email"]')
        ).not.toBeNull();
        expect(
          fixture.nativeElement.querySelector('input[type="password"]')
        ).not.toBeNull();
      }
    );


    it(
      'opens account creation without sending email',
      async () => {
        const fixture =
          TestBed.createComponent(
            Login
          );

        fixture.detectChanges();
        await fixture.whenStable();

        const createButton =
          fixture.nativeElement.querySelector(
            '.create-account-button'
          ) as HTMLButtonElement;

        createButton.click();
        fixture.detectChanges();

        expect(
          fixture.componentInstance.authView()
        ).toBe('create');

        expect(
          authMock.signUpWithPassword
        ).not.toHaveBeenCalled();
      }
    );


    it(
      'creates an account with email and password and shows verification state',
      async () => {
        const fixture =
          TestBed.createComponent(
            Login
          );

        fixture.detectChanges();
        await fixture.whenStable();

        const component =
          fixture.componentInstance;

        component.openCreateAccount();

        component.email.set(
          ' new@example.com '
        );

        component.registrationPassword.set(
          'secret-password'
        );

        component.registrationConfirmPassword.set(
          'secret-password'
        );

        await component.submitCreateAccount(
          new Event('submit')
        );

        expect(
          authMock.signUpWithPassword
        ).toHaveBeenCalledWith(
          'new@example.com',
          'secret-password',
          'user'
        );

        expect(
          component.authView()
        ).toBe(
          'verification'
        );

        expect(
          component.verificationEmail()
        ).toBe(
          'new@example.com'
        );
      }
    );


    it(
      'rejects an invalid registration email',
      async () => {
        const fixture =
          TestBed.createComponent(Login);
        const component =
          fixture.componentInstance;

        component.openCreateAccount();
        component.email.set('not-an-email');

        await component.submitCreateAccount(
          new Event('submit')
        );

        expect(
          authMock.signUpWithPassword
        ).not.toHaveBeenCalled();
        expect(component.error())
          .toContain('email válido');
      }
    );


    it(
      'rejects a short registration password',
      async () => {
        const fixture =
          TestBed.createComponent(
            Login
          );

        const component =
          fixture.componentInstance;

        component.openCreateAccount();
        component.email.set(
          'new@example.com'
        );
        component.registrationPassword.set(
          'short'
        );
        component.registrationConfirmPassword.set(
          'short'
        );

        await component.submitCreateAccount(
          new Event('submit')
        );

        expect(
          authMock.signUpWithPassword
        ).not.toHaveBeenCalled();

        expect(
          component.error()
        ).toContain(
          'al menos 8 caracteres'
        );
      }
    );


    it(
      'rejects mismatched registration passwords',
      async () => {
        const fixture =
          TestBed.createComponent(
            Login
          );

        const component =
          fixture.componentInstance;

        component.openCreateAccount();
        component.email.set(
          'new@example.com'
        );
        component.registrationPassword.set(
          'secret-password'
        );
        component.registrationConfirmPassword.set(
          'different-password'
        );

        await component.submitCreateAccount(
          new Event('submit')
        );

        expect(
          authMock.signUpWithPassword
        ).not.toHaveBeenCalled();

        expect(
          component.error()
        ).toContain(
          'no coinciden'
        );
      }
    );


    it(
      'prevents duplicate registration submissions while creating the account',
      async () => {
        const sending =
          deferred<void>();

        authMock.signUpWithPassword
          .mockReturnValue(
            sending.promise
          );

        const fixture =
          TestBed.createComponent(
            Login
          );

        const component =
          fixture.componentInstance;

        component.openCreateAccount();

        component.email.set(
          'new@example.com'
        );

        component.registrationPassword.set(
          'secret-password'
        );

        component.registrationConfirmPassword.set(
          'secret-password'
        );

        const first =
          component.submitCreateAccount(
            new Event('submit')
          );

        const duplicate =
          component.submitCreateAccount(
            new Event('submit')
          );

        expect(
          component.loading()
        ).toBe(true);

        expect(
          authMock.signUpWithPassword
        ).toHaveBeenCalledOnce();

        sending.resolve();

        await Promise.all([
          first,
          duplicate
        ]);
      }
    );


    it(
      'returns from login to the auth choice',
      async () => {
        const fixture =
          TestBed.createComponent(Login);
        const component =
          fixture.componentInstance;

        component.openEmailLogin();
        expect(component.authView()).toBe('login');

        component.back();
        expect(component.authView()).toBe('choice');
        expect(authMock.clearSignupIntent)
          .toHaveBeenCalledOnce();
      }
    );


    it(
      'resends signup verification without creating another account',
      async () => {
        const fixture =
          TestBed.createComponent(
            Login
          );

        const component =
          fixture.componentInstance;

        component.openCreateAccount();
        component.selectAccessRole(
          'trainer'
        );

        component.email.set(
          'new@example.com'
        );

        component.registrationPassword.set(
          'secret-password'
        );

        component.registrationConfirmPassword.set(
          'secret-password'
        );

        await component.submitCreateAccount(
          new Event('submit')
        );

        authMock.signUpWithPassword
          .mockClear();

        await component.resendEmail();

        expect(
          authMock.resendSignupConfirmation
        ).toHaveBeenCalledWith(
          'new@example.com'
        );

        expect(
          authMock.signUpWithPassword
        ).not.toHaveBeenCalled();

        component.changeEmail();

        expect(
          component.authView()
        ).toBe('create');

        expect(
          component.email()
        ).toBe(
          'new@example.com'
        );
      }
    );


    it(
      'returns from verification to account creation',
      async () => {
        const fixture =
          TestBed.createComponent(
            Login
          );

        const component =
          fixture.componentInstance;

        component.openCreateAccount();

        component.email.set(
          'new@example.com'
        );

        component.registrationPassword.set(
          'secret-password'
        );

        component.registrationConfirmPassword.set(
          'secret-password'
        );

        await component.submitCreateAccount(
          new Event('submit')
        );

        component.back();

        expect(
          component.authView()
        ).toBe('create');
      }
    );


    it(
      'restores the auth choice on system back',
      () => {
        const fixture = TestBed.createComponent(Login);
        const component = fixture.componentInstance;

        component.openEmailLogin();
        component.handleSystemBack(
          new PopStateEvent('popstate', { state: null })
        );

        expect(component.authView()).toBe('choice');
      }
    );


    it(
      'updates the password during recovery and returns to sign-in',
      async () => {
        const recoverySession = {
          access_token:
            'recovery-token'
        };

        authMock.passwordRecoverySession.set(
          recoverySession
        );
        authMock.waitForSession
          .mockResolvedValue(null);
        authMock.waitForPasswordRecoverySession
          .mockResolvedValue(
            recoverySession
          );

        setLoginSearch(
          '?recovery=1'
        );

        const fixture =
          TestBed.createComponent(
            Login
          );

        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        const component =
          fixture.componentInstance;

        component.recoveryPassword.set(
          'new-password'
        );

        component.recoveryConfirmPassword.set(
          'new-password'
        );

        await component.completePasswordRecovery(
          new Event('submit')
        );

        expect(
          authMock.updatePassword
        ).toHaveBeenCalledWith(
          'new-password'
        );

        expect(
          authMock.signOut
        ).toHaveBeenCalledOnce();

        expect(
          authMock.resolveAccess
        ).not.toHaveBeenCalled();

        expect(
          component.recoveryMode()
        ).toBe(false);

        expect(
          component.message()
        ).toBe(
          'Contraseña actualizada. Ya puedes iniciar sesión.'
        );
      }
    );
  }
);
describe(
  'LanguageService migration',
  () => {
    beforeEach(() => {
      localStorage.removeItem(
        'aptus-language'
      );

      localStorage.removeItem(
        'gymos-language'
      );
    });

    it(
      'migrates legacy GymOS language to Aptus storage',
      () => {
        localStorage.setItem(
          'gymos-language',
          'en'
        );

        const service =
          new LanguageService();

        expect(
          service.language()
        ).toBe('en');

        expect(
          localStorage.getItem(
            'aptus-language'
          )
        ).toBe('en');
      }
    );
  }
);
