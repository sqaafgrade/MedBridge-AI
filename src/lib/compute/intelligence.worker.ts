import { workspacePayload } from './payload';
import { whatIf, type Scenario } from './simulation';
import { transferCommand, type TransferCommand } from '../services/transfers';
import type { Actor, Network } from '../domain';
type Task =
  | { id: string; kind: 'payload'; input: { network: Network; source: string } }
  | {
      id: string;
      kind: 'transfer';
      input: { network: Network; actor: Actor; command: TransferCommand; now: string };
    }
  | { id: string; kind: 'scenario'; input: { network: Network; config: Scenario } };
const context = self as unknown as {
  onmessage: ((event: MessageEvent<Task>) => void) | null;
  postMessage: (message: unknown) => void;
};
context.onmessage = (event) => {
  const task = event.data;
  try {
    let result;
    if (task.kind === 'transfer') {
      const changed = transferCommand(
        task.input.network,
        task.input.actor,
        task.input.command,
        task.input.now,
      );
      result = workspacePayload(
        changed.network,
        'Disposable browser simulation · no operational access',
      );
    } else if (task.kind === 'scenario') result = whatIf(task.input.network, task.input.config);
    else result = workspacePayload(task.input.network, task.input.source);
    context.postMessage({ id: task.id, result });
  } catch (error) {
    context.postMessage({
      id: task.id,
      error: error instanceof Error ? error.message : 'Computation failed.',
    });
  }
};
