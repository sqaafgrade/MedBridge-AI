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
  }
}
