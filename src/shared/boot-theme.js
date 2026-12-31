(() => {
  try {
    const savedTheme = localStorage.getItem('ts_boot_theme') || 'system';
    const resolvedTheme =
      savedTheme === 'system'
        ? window.matchMedia('(prefers-color-scheme: light)').matches
          ? 'light'
          : 'dark'
        : savedTheme;
    const savedAccent = localStorage.getItem('ts_boot_accent') || 'indigo';
    document.documentElement.setAttribute('data-theme', resolvedTheme);
    document.documentElement.setAttribute('data-accent', savedAccent);
  } catch {
    // Ignore storage access errors
  }
})();
