import { it, expect, vi } from 'vitest';
import { getPool } from '@/lib/db/client';

it('idle database disconnects do not crash the process or disclose provider error details', async () => {
  const previous = process.env.DATABASE_URL;
  process.env.DATABASE_URL = 'postgresql://unused:unused@localhost/unused';
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  const pool = getPool(); // Pool creation is lazy; no network request is made.
  try {
    expect(() => pool.emit('error', new Error('private-provider-detail'))).not.toThrow();
    expect(log).toHaveBeenCalledWith('{"level":"error","code":"DATABASE_IDLE_CONNECTION"}');
    expect(log.mock.calls.flat().join(' ')).not.toContain('private-provider-detail');
  } finally {
    log.mockRestore();
    await pool.end();
    delete (globalThis as unknown as Record<string, unknown>).medbridgePool;
    if (previous === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previous;
  }
});
