import { Network } from '../domain';
import { analyze } from './analytics';
import { procurement } from './procurement';
export function workspacePayload(network: Network, source: string) {
  const analytics = analyze(network),
    p = procurement(network),
    after = procurement(analytics.redistribution.projectedNetwork);
  return {
    network,
    analytics: { baseline: analytics.baseline, after: analytics.after, impact: analytics.impact },
    redistribution: { ...analytics.redistribution, projectedNetwork: undefined },
    procurement: { ...p, projectedNetwork: undefined },
    procurementAfterRedistribution: { ...after, projectedNetwork: undefined },
    source,
  };
}
export type WorkspacePayload = ReturnType<typeof workspacePayload>;
