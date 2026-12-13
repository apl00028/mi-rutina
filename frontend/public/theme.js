(() => {
  try {
    const raw =
      localStorage.getItem('aptus-settings-v1') ??
      localStorage.getItem('gymos-settings-v1');
    const theme =
      raw
        ? JSON.parse(raw).theme
        : 'system';
    const safeTheme =
      theme === 'light' ||
      theme === 'dark'
        ? theme
        : 'system';

    document.documentElement.classList.add(
      `aptus-theme-${safeTheme}`
    );
  } catch {
    document.documentElement.classList.add(
      'aptus-theme-system'
    );
  }
})();
