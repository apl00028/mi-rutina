import {
  bootstrapApplication
} from '@angular/platform-browser';

import {
  Capacitor
} from '@capacitor/core';

import {
  SplashScreen
} from '@capacitor/splash-screen';

import {
  appConfig
} from './app/app.config';

import {
  App
} from './app/app';

import {
  environment
} from './environments/environment';


// Despierta el servidor nada más abrir la app, o al volver a ella.
let lastWake = 0;

function wakeServer(): void {
  if (!environment.production || Date.now() - lastWake < 5 * 60 * 1000) return;
  lastWake = Date.now();
  void fetch(environment.apiUrl.replace(/\/api\/v1$/, '/health')).catch(() => {});
}

wakeServer();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') wakeServer();
});


if (
  Capacitor.isNativePlatform()
) {
  console.info(
    `[Aptus startup] JavaScript ready: ` +
    `${Math.round(performance.now())} ms total`
  );
}


bootstrapApplication(
  App,
  appConfig
)
  .then(() => {
    if (
      Capacitor.isNativePlatform()
    ) {
      console.info(
        `[Aptus startup] Angular ready: ` +
        `${Math.round(performance.now())} ms total`
      );
    }

    if (
      !Capacitor.isNativePlatform()
    ) {
      return;
    }

    requestAnimationFrame(() => {
      void SplashScreen.hide();
    });
  })
  .catch(
    err => console.error(err)
  );
