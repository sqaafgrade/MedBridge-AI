import { Network } from '../domain';
import { analyze } from './analytics';
import { procurement } from './procurement';
import { indexConsumption } from './stockout';
export function workspacePayload(network: Network, source: string) {
  const historyIndex = indexConsumption(network.consumption);
  const analytics = analyze(network),
    knownDemands = new Map(analytics.baseline.risks.map((r) => [r.id, r.demand])),
    p = procurement(network, undefined, knownDemands, historyIndex),
    after = procurement(analytics.redistribution.projectedNetwork, undefined, knownDemands, historyIndex);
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
