import type { Actor, Network } from '../domain';
import type { TransferCommand } from '../services/transfers';
import type { WorkspacePayload } from './payload';
import type { Scenario, whatIf } from './simulation';
interface Tasks {
  payload: { input: { network: Network; source: string }; output: WorkspacePayload };
  transfer: {
    input: { network: Network; actor: Actor; command: TransferCommand; now: string };
    output: WorkspacePayload;
  };
  scenario: { input: { network: Network; config: Scenario }; output: ReturnType<typeof whatIf> };
}
let worker: Worker | undefined;
const requests = new Map<
  string,
  {
    resolve: (value: unknown) => void;
    reject: (error: Error) => void;
    timer: ReturnType<typeof setTimeout>;
  }
>();
export function computeInBrowser<K extends keyof Tasks>(
  kind: K,
  input: Tasks[K]['input'],
): Promise<Tasks[K]['output']> {
  if (!worker) {
    worker = new Worker(new URL('./intelligence.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (event: MessageEvent) => {
      const pending = requests.get(event.data.id);
      if (!pending) return;
      clearTimeout(pending.timer);
      requests.delete(event.data.id);
      if (event.data.error) pending.reject(Error(event.data.error));
      else pending.resolve(event.data.result);
    };
    worker.onerror = () => {
      for (const pending of requests.values()) {
        clearTimeout(pending.timer);
        pending.reject(
          Error('The computation worker could not complete the request. Retry the operation.'),
        );
      }
      requests.clear();
      worker?.terminate();
      worker = undefined;
    };
  }
  return new Promise((resolve, reject) => {
    const id = crypto.randomUUID(),
      timer = setTimeout(() => {
        requests.delete(id);
        reject(Error('Computation timed out. Reduce the scenario or retry.'));
      }, 60000);
    requests.set(id, { resolve: (value) => resolve(value as Tasks[K]['output']), reject, timer });
    worker!.postMessage({ id, kind, input });
  });
}
