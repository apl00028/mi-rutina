import {
  Component,
  effect,
  HostListener,
  inject,
  signal
} from '@angular/core';

import {
  Router
} from '@angular/router';
import {
  LucideKeyRound
} from '@lucide/angular';

import {
  AuthService,
  AptusMe
} from '../../core/auth.service';
import { RecoveryNotice } from './recovery-notice';

import {
  aptusEntryRoute
} from '../../core/access-routing';

import {
  AppLanguage,
  LanguageService
} from '../../core/language.service';


type AuthView =
  | 'choice'
  | 'create'
  | 'login'
  | 'verification';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    LucideKeyRound
  ],
  templateUrl: './login.html',
  styleUrl: './login.scss'
})
export class Login {
  private readonly languageService =
    inject(LanguageService);

  readonly language =
    this.languageService.language;

  email =
    signal('');

  password =
    signal('');

  registrationPassword =
    signal('');

  registrationConfirmPassword =
    signal('');

  passwordLoading =
    signal(false);

  loading =
    signal(false);

  googleLoading =
    signal(false);

  passkeyLoading =
    signal(false);

  readonly resetLoading =
    signal(false);

  readonly recoveryMode =
    signal(false);

  readonly recoveryPassword =
    signal('');

  readonly recoveryConfirmPassword =
    signal('');

  readonly recoveryLoading =
    signal(false);


  readonly passkeySupported =
    signal(false);

  message =
    signal<string | null>(null);

  error =
    signal<string | null>(null);

  readonly requestedAccessRole =
    signal<'athlete' | 'trainer'>(
      'athlete'
    );

  readonly authView =
    signal<AuthView>('choice');

  readonly verificationEmail =
    signal('');

  readonly recoveryNotice = inject(RecoveryNotice);

  constructor(
    public auth: AuthService,
    private router: Router
  ) {
    this.passkeySupported.set(
      this.auth.isPasskeySupported()
    );

    effect(() => {
      const completed =
        this.auth.nativeLoginCompleted();

      if (completed === 0) {
        return;
      }

      void this.handleLoginState();
    });

    void this.handleLoginState();
  }


  private async handleLoginState():
    Promise<void> {
    const params =
      new URLSearchParams(
        window.location.search
      );

    const hash =
      new URLSearchParams(
        window.location.hash.replace(
          /^#/,
          ''
        )
      );

    const oauthReturn =
      params.get('oauth') ===
      'google';

    const verificationCallbackReturn =
      params.get('verification') ===
      '1';

    const verificationCompleted =
      params.get('verified') ===
      '1';

    const recoveryCallbackReturn =
      params.get('recovery') === '1' ||
      params.get('type') === 'recovery' ||
      hash.get('type') === 'recovery';

    const recoveryCode =
      params.get('code') ??
      hash.get('code');

    const verificationCode =
      params.get('code') ??
      hash.get('code');

    const authReturnError =
      params.get(
        'error_description'
      ) ??
      params.get('error') ??
      hash.get(
        'error_description'
      ) ??
      hash.get('error');

    const nativeError =
      this.auth.consumeNativeAuthError();

    if (nativeError) {
      this.error.set(
        nativeError
      );
    }

    if (verificationCompleted) {
      this.authView.set(
        'login'
      );

      this.message.set(
        this.language() === 'es'
          ? 'Correo verificado. Ya puedes iniciar sesión con tu email y contraseña.'
          : 'Email verified. You can now sign in with your email and password.'
      );

      window.history.replaceState(
        {},
        document.title,
        '/login'
      );

      return;
    }

    const session =
      await this.auth.waitForSession();

    const observedRecoverySession =
      this.auth.passwordRecoverySession();

    if (
      recoveryCallbackReturn ||
      observedRecoverySession
    ) {
      let recoverySession =
        observedRecoverySession;

      if (
        !recoverySession &&
        !authReturnError &&
        recoveryCode
      ) {
        try {
          recoverySession =
            await this.auth
              .exchangePasswordRecoveryCode(
                recoveryCode
              );
        } catch {
          recoverySession =
            this.auth.passwordRecoverySession();
        }
      }

      if (
        !recoverySession &&
        !authReturnError &&
        !recoveryCode
      ) {
        recoverySession =
          await this.auth
            .waitForPasswordRecoverySession();
      }

      if (!recoverySession) {
        this.recoveryNotice.message.set(
          this.language() === 'es'
            ? 'Este enlace no vale: ya se ha usado, ha caducado o se ha abierto en otro navegador. Pide uno nuevo y ábrelo en el mismo navegador desde el que lo pidas.'
            : 'This link does not work: it was already used, has expired or was opened in another browser. Request a new one and open it in the same browser you request it from.'
        );

        this.recoveryMode.set(
          false
        );

        window.history.replaceState(
          {},
          document.title,
          '/login'
        );

        return;
      }

      this.recoveryNotice.message.set(null);

      this.recoveryMode.set(
        true
      );

      window.history.replaceState(
        {},
        document.title,
        '/login'
      );

      return;
    }

    if (verificationCallbackReturn) {
      let verificationSession =
        session;

      if (
        !verificationSession &&
        !authReturnError &&
        verificationCode
      ) {
        try {
          verificationSession =
            await this.auth
              .exchangeEmailVerificationCode(
                verificationCode
              );
        } catch {
          verificationSession =
            null;
        }
      }

      if (!verificationSession) {
        this.authView.set(
          'login'
        );

        this.error.set(
          authReturnError ??
          (
            this.language() === 'es'
              ? 'El enlace de verificación no es válido o ha caducado.'
              : 'The verification link is invalid or has expired.'
          )
        );

        window.history.replaceState(
          {},
          document.title,
          '/login'
        );

        return;
      }

      await this.auth.signOut();

      this.authView.set(
        'login'
      );

      this.message.set(
        this.language() === 'es'
          ? 'Correo verificado. Ya puedes iniciar sesión con tu email y contraseña.'
          : 'Email verified. You can now sign in with your email and password.'
      );

      window.history.replaceState(
        {},
        document.title,
        '/login'
      );

      return;
    }


    if (!session) {
      if (
        !this.error() &&
        oauthReturn
      ) {
        this.error.set(
          this.language() === 'es'
            ? 'No se pudo completar el acceso.'
            : 'Sign-in could not be completed.'
        );
      }

      if (oauthReturn) {
        window.history.replaceState(
          {},
          document.title,
          '/login'
        );
      }

      return;
    }

    try {
      const me =
        await this.auth.resolveAccess();

      await this.navigateAfterLogin(
        me
      );
    } catch (err: unknown) {
      this.error.set(
        this.authErrorMessage(
          err,
          this.language() === 'es'
            ? 'No se pudo comprobar tu acceso a Aptus.'
            : 'Your Aptus access could not be verified.'
        )
      );
    } finally {
      if (oauthReturn) {
        window.history.replaceState(
          {},
          document.title,
          '/login'
        );
      }
    }
  }


  private async navigateAfterLogin(
    me: AptusMe
  ): Promise<void> {
    await this.router.navigateByUrl(
      aptusEntryRoute(me)
    );
  }


  async signInWithPasskey():
    Promise<void> {
    if (
      this.passkeyLoading()
    ) {
      return;
    }

    this.passkeyLoading.set(
      true
    );

    this.message.set(null);
    this.error.set(null);

    try {
      await this.auth.signInWithPasskey();

      const me =
        await this.auth.resolveAccess();

      await this.navigateAfterLogin(
        me
      );

    } catch (err: unknown) {
      this.error.set(
        this.passkeyErrorMessage(
          err
        )
      );

    } finally {
      this.passkeyLoading.set(
        false
      );
    }
  }


  async sendPasswordReset(
    event: Event
  ): Promise<void> {
    event.preventDefault();

    if (this.resetLoading()) {
      return;
    }

    const email =
      this.email().trim();

    this.message.set(null);
    this.error.set(null);

    if (!email) {
      this.error.set(
        this.language() === 'es'
          ? 'Introduce tu email para recuperar la contraseña.'
          : 'Enter your email to reset your password.'
      );

      return;
    }

    this.resetLoading.set(
      true
    );

    try {
      await this.auth.requestPasswordReset(
        email
      );

      this.message.set(
        this.language() === 'es'
          ? 'Si existe una cuenta con ese email, recibirás un enlace para cambiar la contraseña.'
          : 'If an account exists for that email, you will receive a password reset link.'
      );
    } catch (err: unknown) {
      this.error.set(
        this.authErrorMessage(
          err,
          this.language() === 'es'
            ? 'No se pudo solicitar la recuperación de contraseña.'
            : 'Password recovery could not be requested.'
        )
      );
    } finally {
      this.resetLoading.set(
        false
      );
    }
  }


  async completePasswordRecovery(
    event: Event
  ): Promise<void> {
    event.preventDefault();

    if (this.recoveryLoading()) {
      return;
    }

    if (!this.recoveryMode()) {
      return;
    }

    const password =
      this.recoveryPassword();

    const confirmation =
      this.recoveryConfirmPassword();

    this.message.set(null);
    this.error.set(null);

    if (password.length < 8) {
      this.error.set(
        this.language() === 'es'
          ? 'La contraseña debe tener al menos 8 caracteres.'
          : 'The password must contain at least 8 characters.'
      );

      return;
    }

    if (
      password !==
      confirmation
    ) {
      this.error.set(
        this.language() === 'es'
          ? 'Las contraseñas no coinciden.'
          : 'The passwords do not match.'
      );

      return;
    }

    this.recoveryLoading.set(
      true
    );

    try {
      await this.auth.updatePassword(
        password
      );

      await this.auth.signOut();

      this.recoveryPassword.set('');
      this.recoveryConfirmPassword.set('');
      this.recoveryMode.set(false);

      this.message.set(
        this.language() === 'es'
          ? 'Contraseña actualizada. Ya puedes iniciar sesión.'
          : 'Password updated. You can now sign in.'
      );

      window.history.replaceState(
        {},
        document.title,
        '/login'
      );
    } catch (err: unknown) {
      this.error.set(
        this.authErrorMessage(
          err,
          this.language() === 'es'
            ? 'No se pudo cambiar la contraseña.'
            : 'The password could not be changed.'
        )
      );
    } finally {
      this.recoveryLoading.set(
        false
      );
    }
  }


  async signInWithPassword(
    event: Event
  ): Promise<void> {
    event.preventDefault();

    const email =
      this.email().trim();

    const password =
      this.password();

    if (!email || !password) {
      return;
    }

    this.passwordLoading.set(true);
    this.message.set(null);
    this.error.set(null);

    try {
      await this.auth.signInWithPassword(
        email,
        password
      );

      const me =
        await this.auth.resolveAccess();

      await this.navigateAfterLogin(
        me
      );
    } catch (err: unknown) {
      this.error.set(
        this.authErrorMessage(
          err,
          this.language() === 'es'
            ? 'Email o contraseña incorrectos.'
            : 'Incorrect email or password.'
        )
      );
    } finally {
      this.passwordLoading.set(false);
    }
  }


  openCreateAccount(): void {
    this.showAuthView('create');
  }


  openEmailLogin(): void {
    this.auth.clearSignupIntent();
    this.showAuthView('login');
  }


  private showAuthView(
    view: AuthView,
    pushHistory = true
  ): void {
    const currentView =
      this.authView();

    this.authView.set(view);
    this.message.set(null);
    this.error.set(null);
    this.recoveryNotice.message.set(null);

    if (pushHistory) {
      const replaceCurrentForm =
        (
          currentView === 'create' ||
          currentView === 'login'
        ) &&
        (
          view === 'create' ||
          view === 'login'
        );

      window.history[
        replaceCurrentForm
          ? 'replaceState'
          : 'pushState'
      ](
        {
          ...window.history.state,
          aptusAuthView: view
        },
        document.title,
        window.location.href
      );
    }
  }


  async submitCreateAccount(
    event: Event
  ): Promise<void> {
    event.preventDefault();

    await this.submitRegistration();
  }


  private isValidEmail(
    email: string
  ): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
      email
    );
  }


  private async submitRegistration():
    Promise<void> {
    if (this.loading()) {
      return;
    }

    const email =
      this.email().trim();

    const password =
      this.registrationPassword();

    const confirmation =
      this.registrationConfirmPassword();

    this.message.set(null);
    this.error.set(null);

    if (!this.isValidEmail(email)) {
      this.error.set(
        this.language() === 'es'
          ? 'Introduce un email válido.'
          : 'Enter a valid email address.'
      );

      return;
    }

    if (password.length < 8) {
      this.error.set(
        this.language() === 'es'
          ? 'La contraseña debe tener al menos 8 caracteres.'
          : 'The password must contain at least 8 characters.'
      );

      return;
    }

    if (password !== confirmation) {
      this.error.set(
        this.language() === 'es'
          ? 'Las contraseñas no coinciden.'
          : 'The passwords do not match.'
      );

      return;
    }

    this.loading.set(true);

    try {
      await this.auth.signUpWithPassword(
        email,
        password,
        this.requestedAccessRole() === 'trainer'
          ? 'trainer'
          : 'user'
      );

      this.verificationEmail.set(
        email
      );

      this.registrationPassword.set('');
      this.registrationConfirmPassword.set('');

      this.showAuthView(
        'verification'
      );

    } catch (err: unknown) {
      this.error.set(
        this.authErrorMessage(
          err,
          this.language() === 'es'
            ? 'No se pudo crear la cuenta. Inténtalo de nuevo.'
            : 'The account could not be created. Please try again.'
        )
      );

    } finally {
      this.loading.set(false);
    }
  }


  async resendEmail():
    Promise<void> {
    if (this.loading()) {
      return;
    }

    const email =
      this.verificationEmail()
        .trim();

    this.message.set(null);
    this.error.set(null);

    if (!this.isValidEmail(email)) {
      this.error.set(
        this.language() === 'es'
          ? 'El email de verificación no es válido.'
          : 'The verification email is invalid.'
      );

      return;
    }

    this.loading.set(true);

    try {
      await this.auth
        .resendSignupConfirmation(
          email
        );

      this.message.set(
        this.language() === 'es'
          ? 'Correo reenviado.'
          : 'Email sent again.'
      );

    } catch (err: unknown) {
      this.error.set(
        this.authErrorMessage(
          err,
          this.language() === 'es'
            ? 'No se pudo reenviar el correo.'
            : 'The email could not be resent.'
        )
      );

    } finally {
      this.loading.set(false);
    }
  }


  changeEmail(): void {
    this.backTo('create');
  }


  back(): void {
    this.backTo(
      this.authView() === 'verification'
        ? 'create'
        : 'choice'
    );
  }


  private backTo(
    view: AuthView
  ): void {
    this.authView.set(view);
    this.message.set(null);
    this.error.set(null);

    if (
      window.history.state
        ?.aptusAuthView
    ) {
      window.history.back();
    }
  }


  @HostListener(
    'window:popstate',
    ['$event']
  )
  handleSystemBack(
    event: PopStateEvent
  ): void {
    if (this.recoveryMode()) {
      void this.backFromRecovery();
      return;
    }

    const view =
      event.state?.aptusAuthView;

    this.authView.set(
      view === 'create' ||
      view === 'login' ||
      view === 'verification'
        ? view
        : 'choice'
    );

    this.message.set(null);
    this.error.set(null);
  }


  async backFromRecovery():
    Promise<void> {
    await this.auth.signOut();

    this.recoveryMode.set(false);
    this.recoveryPassword.set('');
    this.recoveryConfirmPassword.set('');
    this.authView.set('login');
    this.message.set(null);
    this.error.set(null);

    window.history.replaceState(
      {
        ...window.history.state,
        aptusAuthView: 'login'
      },
      document.title,
      '/login'
    );
  }


  async signInWithGoogle():
    Promise<void> {
    this.googleLoading.set(true);
    this.message.set(null);
    this.error.set(null);

    try {
      await this.auth.signInWithGoogle();

    } catch (err: unknown) {
      this.error.set(
        this.authErrorMessage(
          err,
          this.language() === 'es'
            ? 'No se pudo iniciar sesión con Google.'
            : 'Google sign-in could not be started.'
        )
      );

      this.googleLoading.set(false);
    }
  }


  setLanguage(
    language: AppLanguage
  ): void {
    this.languageService.setLanguage(
      language
    );
  }


  selectAccessRole(
    role: 'athlete' | 'trainer'
  ): void {
    this.requestedAccessRole.set(
      role
    );

    this.message.set(null);
    this.error.set(null);
  }


  private passkeyErrorMessage(
    error: unknown
  ): string {
    const candidate =
      error as {
        name?: string;
        code?: string;
        message?: string;
      };

    if (
      candidate.name ===
      'NotAllowedError'
    ) {
      return (
        this.language() === 'es'
          ? 'El acceso se canceló o no fue autorizado por el dispositivo.'
          : 'Device sign-in was cancelled or not authorized.'
      );
    }

    switch (
      candidate.code
    ) {
      case 'webauthn_credential_not_found':
        return (
          this.language() === 'es'
            ? 'No se encontró una passkey de Aptus en este dispositivo.'
            : 'No Aptus passkey was found on this device.'
        );

      case 'webauthn_challenge_expired':
        return (
          this.language() === 'es'
            ? 'La solicitud ha caducado. Inténtalo de nuevo.'
            : 'The request expired. Please try again.'
        );

      case 'webauthn_verification_failed':
        return (
          this.language() === 'es'
            ? 'No se pudo verificar el acceso con este dispositivo.'
            : 'Device sign-in could not be verified.'
        );

      case 'passkey_disabled':
        return (
          this.language() === 'es'
            ? 'El acceso con dispositivo no está disponible temporalmente.'
            : 'Device sign-in is temporarily unavailable.'
        );

      default:
        return this.authErrorMessage(
          error,
          this.language() === 'es'
            ? 'No se pudo iniciar sesión con el dispositivo.'
            : 'Device sign-in could not be completed.'
        );
    }
  }


  private authErrorMessage(
    error: unknown,
    fallback: string
  ): string {
    const candidate =
      error as {
        error?: {
          detail?: string;
        };
        message?: string;
      };

    return (
      candidate?.error?.detail ??
      candidate?.message ??
      fallback
    );
  }
}
