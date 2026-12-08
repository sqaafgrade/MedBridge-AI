export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    try {
      const { validateConfiguration } = await import('./lib/config');
      validateConfiguration();
    } catch (error) {
      console.error(
        JSON.stringify({
          level: 'error',
          code: 'CONFIG_WARNING',
          message: error instanceof Error ? error.message : 'Invalid configuration.',
        }),
      );
    }
    if (
      process.env.NODE_ENV === 'production' &&
      process.env.NEXT_PHASE !== 'phase-production-build'
    ) {
      setTimeout(() => {
        void import('./lib/services/workspace')
          .then(({ publicDemo }) => publicDemo())
          .catch(() => {});
      }, 100);
    }
  }
}
