import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js';

export type WorkspaceBroadcast = { revision?: number; reason?: string; at?: string };

/**
 * Broadcasts a zero-PII workspace revision ping over Supabase Realtime REST API
 * so connected organization tabs refresh their authenticated state immediately.
 */
export async function broadcastWorkspaceUpdate(
  tenantId: string,
  revision: number,
  reason = 'mutation',
): Promise<void> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return;
  try {
    await fetch(`${url.replace(/\/$/, '')}/realtime/v1/api/broadcast`, {
      method: 'POST',
      headers: {
        apikey: key,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messages: [
          {
            topic: `medbridge:tenant:${tenantId}`,
            event: 'workspace_updated',
            payload: { revision, reason, at: new Date().toISOString() },
          },
        ],
      }),
      signal: AbortSignal.timeout(2500),
    });
  } catch {
    /* Non-blocking notification; manual reload and regular polling remain intact. */
  }
}

let browserClient: SupabaseClient | undefined;

function getBrowserRealtimeClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  if (!browserClient) {
    browserClient = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return browserClient;
}

/**
 * Subscribes a signed-in workspace browser tab to tenant-scoped Broadcast updates.
 */
export function subscribeTenantUpdates(
  tenantId: string,
  onUpdate: (payload: WorkspaceBroadcast) => void,
  onStatus?: (status: 'connecting' | 'connected' | 'offline') => void,
): () => void {
  const client = getBrowserRealtimeClient();
  if (!client) {
    onStatus?.('offline');
    return () => {};
  }
  onStatus?.('connecting');
  const channel: RealtimeChannel = client.channel(`medbridge:tenant:${tenantId}`);
  channel
    .on('broadcast', { event: 'workspace_updated' }, ({ payload }) => {
      onUpdate((payload ?? {}) as WorkspaceBroadcast);
    })
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') onStatus?.('connected');
      else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        onStatus?.('offline');
      }
    });
  return () => {
    void client.removeChannel(channel);
  };
}
