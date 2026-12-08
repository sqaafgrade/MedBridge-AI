import { describe, it, expect } from 'vitest';
import { createSeed } from '@/db/seed/data';
import { dateAdd, sum } from '@/lib/domain';
import { ewma, demandModel, forecastPair } from '@/lib/compute/stockout';
import { simulateInventory } from '@/lib/compute/simulator';
import { expiryIntelligence } from '@/lib/compute/expiry';
import { applyCandidate, evaluateCandidate, redistribute } from '@/lib/compute/redistribution';
import { procurement } from '@/lib/compute/procurement';
import { whatIf } from '@/lib/compute/simulation';
import { fixture } from '../fixtures';
describe('forecast mathematics', () => {
  it('EWMA known sequence yields 19.275', () => expect(ewma([10, 20, 30])).toBeCloseTo(19.275, 10));
  it('calibrated A/X stock five and 1.5/day projects first shortage on day four', () => {
    const n = fixture(),
      r = forecastPair(n, 'fac-a', 'med-x');
    expect(r.demand.method).toBe('mean28');
    expect(r.demand.daily).toBe(1.5);
    expect(r.stockoutDate).toBe(dateAdd(n.asOf, 3));
    expect(r.shortage).toBe(40);
    expect(r.onHand).toBe(5);
    expect(r.risk).toBe('critical');
  });
  it('confirmed inbound prevents shortage; late and delayed receipts do not', () => {
    const n = fixture(),
      base = {
        id: 'r',
        tenantId: n.tenantId,
        facilityId: 'fac-a',
        medicineId: 'med-x',
        quantity: 60,
        expectedAt: dateAdd(n.asOf, 1),
        expiryDate: dateAdd(n.asOf, 100),
        unitCost: 100,
        lot: 'INBOUND',
        status: 'confirmed' as const,
        source: 'purchase' as const,
      };
    n.receipts = [base];
    expect(forecastPair(n, 'fac-a', 'med-x').shortage).toBe(0);
    n.receipts = [{ ...base, status: 'delayed' }];
    expect(forecastPair(n, 'fac-a', 'med-x').shortage).toBe(40);
    n.receipts = [{ ...base, expectedAt: dateAdd(n.asOf, 6) }];
    expect(forecastPair(n, 'fac-a', 'med-x').stockoutDate).toBe(dateAdd(n.asOf, 3));
  });
  it('missing history is unknown, not safe', () => {
    const n = fixture();
    n.consumption = [];
    expect(forecastPair(n, 'fac-a', 'med-x').risk).toBe('unknown');
    expect(forecastPair(n, 'fac-a', 'med-x').shortage).toBeNull();
  });
  it('adequate zero-demand evidence yields no stockout and undefined WAPE', () => {
    const n = fixture();
    n.consumption.forEach((c) => (c.units = 0));
    const r = forecastPair(n, 'fac-a', 'med-x');
    expect(r.demand.confidence).toBe('high');
    expect(r.stockoutDate).toBeNull();
    expect(r.shortage).toBe(0);
    expect(r.demand.scores[0].wape).toBeNull();
  });
  it('sparse history gives low confidence and never imputes missing as zero', () => {
    const n = fixture(),
      history = n.consumption
        .slice(0, 4)
        .map((c) => ({ ...c, units: 4, date: dateAdd(n.asOf, -1) }));
    const d = demandModel(history, n.asOf);
    expect(d.confidence).toBe('low');
    expect(d.daily).toBe(4);
    expect(d.missingDays).toBe(24);
  });
  it('censored demand is excluded and flagged', () => {
    const n = fixture(),
      h = n.consumption.filter((c) => c.facilityId === 'fac-a' && c.medicineId === 'med-x');
    h[0].qualityFlag = 'censored';
    h[0].units = 999;
    const d = demandModel(h, n.asOf);
    expect(d.censoredDays).toBe(1);
    expect(d.observations).toBe(59);
    expect(d.daily).toBeLessThan(3);
    expect(d.confidence).toBe('moderate');
  });
  it('recent demand spike changes the demand estimate', () => {
    const n = fixture(),
      before = forecastPair(n, 'fac-a', 'med-x').demand.daily!;
    n.consumption
      .filter(
        (c) =>
          c.facilityId === 'fac-a' && c.medicineId === 'med-x' && c.date >= dateAdd(n.asOf, -7),
      )
      .forEach((c) => (c.units = 20));
    expect(forecastPair(n, 'fac-a', 'med-x').demand.daily).toBeGreaterThan(before);
  });
});
describe('FEFO and expiry conservation', () => {
  it('consumes earlier expiry first and calculates waste at acquisition cost', () => {
    const n = fixture(),
      b = n.batches[0];
    n.batches = [
      { ...b, id: 'early', onHand: 10, expiryDate: dateAdd(n.asOf, 1), unitCost: 150 },
      { ...b, id: 'later', onHand: 20, expiryDate: dateAdd(n.asOf, 100) },
    ];
    n.consumption = n.consumption
      .filter((c) => c.facilityId === b.facilityId && c.medicineId === b.medicineId)
      .map((c) => ({ ...c, units: 2 }));
    const rows = expiryIntelligence(n),
      early = rows.find((b) => b.id === 'early')!;
    expect(early.expectedConsumption).toBe(4);
    expect(early.potentialWaste).toBe(6);
    expect(early.potentialValue).toBe(900);
  });
  it('expiry date is usable, following day removes residual', () => {
    const n = fixture(),
      b = { ...n.batches[0], onHand: 10, expiryDate: n.asOf };
    const s = simulateInventory({ batches: [b], asOf: n.asOf, horizon: 2, dailyDemand: 3 });
    expect(s.days[0].consumed).toBe(3);
    expect(s.days[1].expired).toBe(7);
    expect(s.days[1].unmet).toBe(3);
  });
  it('already expired and quarantined inventory cannot satisfy demand', () => {
    const n = fixture(),
      b = { ...n.batches[0], onHand: 10 };
    const s = simulateInventory({
      batches: [
        { ...b, expiryDate: dateAdd(n.asOf, -1) },
        { ...b, id: 'q', status: 'quarantined' },
      ],
      asOf: n.asOf,
      horizon: 1,
      dailyDemand: 3,
    });
    expect(s.totalUnmet).toBe(3);
  });
  it('captures residual waste at the final horizon expiry boundary', () => {
    const n = fixture(),
      b = { ...n.batches[0], onHand: 10, expiryDate: dateAdd(n.asOf, 1) };
    const s = simulateInventory({ batches: [b], asOf: n.asOf, horizon: 2, dailyDemand: 2 });
    expect(s.waste[b.id]).toBe(6);
  });
  it('preserves units over varied integer stocks and demand rates', () => {
    const n = fixture();
    for (let stock = 0; stock <= 100; stock += 5)
      for (const demand of [0, 0.3, 1.5, 7]) {
        const b = { ...n.batches[0], onHand: stock, reserved: 0, expiryDate: dateAdd(n.asOf, 5) };
        const s = simulateInventory({
          batches: [b],
          asOf: n.asOf,
          horizon: 15,
          dailyDemand: demand,
        });
        expect(
          sum(s.days.map((d) => d.consumed)) + sum(Object.values(s.waste)) + s.endingStock,
        ).toBe(stock);
        expect(s.days.every((d) => d.remaining >= 0 && d.unmet >= 0)).toBe(true);
      }
  });
});
describe('redistribution feasibility', () => {
  const candidateInput = () => {
    const n = fixture(),
      b = n.batches.find((b) => b.facilityId === 'fac-b' && b.medicineId === 'med-x')!,
      route = n.routes.find((r) => r.fromFacility === 'fac-b' && r.toFacility === 'fac-a')!;
    return { n, b, route };
  };
  it('allocations improve shortage and preserve donor reserve', () => {
    const n = fixture(),
      r = redistribute(n);
    expect(r.selected.length).toBeGreaterThan(0);
    for (const c of r.selected) {
      expect(c.quantity).toBeGreaterThan(0);
      expect(c.donorReserveAfter).toBeGreaterThanOrEqual(c.requiredReserve);
      expect(c.arrivalDate <= forecastPair(n, c.receiver, c.medicineId).stockoutDate!).toBe(true);
    }
    expect(r.avoidedShortage).toBeGreaterThan(0);
  });
  it('rejects unavailable routes', () => {
    const { n, b, route } = candidateInput();
    expect(
      evaluateCandidate(n, b.facilityId, 'fac-a', b.medicineId, b.id, {
        ...route,
        available: false,
      }),
    ).toMatch(/unavailable/);
  });
  it('rejects late transport', () => {
    const { n, b, route } = candidateInput();
    expect(
      evaluateCandidate(n, b.facilityId, 'fac-a', b.medicineId, b.id, {
        ...route,
        durationHours: 240,
      }),
    ).toMatch(/after projected stockout/);
  });
  it('rejects cold-chain mismatch', () => {
    const { n, b, route } = candidateInput();
    n.medicines.find((m) => m.id === b.medicineId)!.storageClass = 'cold';
    expect(
      evaluateCandidate(n, b.facilityId, 'fac-a', b.medicineId, b.id, {
        ...route,
        storageClass: 'ambient',
      }),
    ).toMatch(/Cold-chain/);
  });
  it('rejects expired and short shelf-life batches', () => {
    const { n, b, route } = candidateInput();
    b.expiryDate = dateAdd(n.asOf, -1);
    expect(evaluateCandidate(n, b.facilityId, 'fac-a', b.medicineId, b.id, route)).toMatch(
      /Expired/,
    );
    b.expiryDate = dateAdd(n.asOf, 1);
    expect(evaluateCandidate(n, b.facilityId, 'fac-a', b.medicineId, b.id, route)).toMatch(
      /shelf life/,
    );
  });
  it('respects route capacity and destination capacity', () => {
    const { n, b, route } = candidateInput();
    const c = evaluateCandidate(n, b.facilityId, 'fac-a', b.medicineId, b.id, {
      ...route,
      capacity: 3,
    });
    expect(typeof c).toBe('object');
    if (typeof c !== 'string') expect(c.quantity).toBeLessThanOrEqual(3);
    n.facilities[0].storageCapacity = 0;
    expect(evaluateCandidate(n, b.facilityId, 'fac-a', b.medicineId, b.id, route)).toMatch(
      /capacity/,
    );
  });
  it('rejects insufficient donor demand coverage', () => {
    const { n, b, route } = candidateInput();
    n.batches
      .filter((x) => x.facilityId === 'fac-b' && x.medicineId === b.medicineId)
      .forEach((x) => (x.onHand = 1));
    expect(evaluateCandidate(n, b.facilityId, 'fac-a', b.medicineId, b.id, route)).toMatch(/Donor/);
  });
  it('cannot allocate a batch twice to competing recipients', () => {
    const n = fixture();
    n.batches
      .filter((b) => b.facilityId === 'fac-c' && b.medicineId === 'med-x')
      .forEach((b) => (b.onHand = 0));
    const r = redistribute(n);
    expect(new Set(r.selected.map((c) => c.batchId)).size).toBe(r.selected.length);
    for (const b of n.batches)
      expect(
        sum(r.selected.filter((c) => c.batchId === b.id).map((c) => c.quantity)),
      ).toBeLessThanOrEqual(b.onHand - b.reserved);
  });
  it('tie-breaking is deterministic and input remains immutable', () => {
    const n = fixture(),
      before = JSON.stringify(n);
    expect(redistribute(n).selected).toEqual(redistribute(n).selected);
    expect(JSON.stringify(n)).toBe(before);
  });
  it('simple one-batch case matches brute-force feasible shortage improvement', () => {
    const { n, b, route } = candidateInput();
    const c = evaluateCandidate(n, b.facilityId, 'fac-a', b.medicineId, b.id, route);
    expect(typeof c).toBe('object');
    if (typeof c === 'string') return;
    let optimum = 0;
    for (let q = 1; q <= b.onHand; q++) {
      const test = { ...c, quantity: q },
        trial = applyCandidate(n, test),
        dr = forecastPair(trial, c.donor, c.medicineId),
        rr = forecastPair(trial, c.receiver, c.medicineId);
      if (
        dr.shortage === 0 &&
        dr.simulation.endingStock >= (dr.safetyStock || 0) &&
        (rr.simulation.consumedByBatch[`receipt-candidate-${c.id}`] || 0) >= q
      )
        optimum = Math.max(
          optimum,
          (forecastPair(n, c.receiver, c.medicineId).shortage || 0) - (rr.shortage || 0),
        );
    }
    expect(c.avoidedShortage).toBe(optimum);
  });
});
describe('procurement and simulation', () => {
  it('pack rounds orders and honors MOQ and supplier availability', () => {
    const n = fixture(),
      p = procurement(n);
    expect(p.orders.length).toBeGreaterThan(0);
    for (const o of p.orders.filter((o) => o.quantity > 0)) {
      expect(o.quantity % o.packSize).toBe(0);
      expect(o.quantity).toBeGreaterThanOrEqual(o.minOrder);
      expect(o.quantity).toBeLessThanOrEqual(
        n.offers.find((x) => x.id === o.offerId)!.availableUnits,
      );
    }
  });
  it('zero budget creates no purchases and reports residual shortage', () => {
    const p = procurement(fixture(), 0);
    expect(p.totalCost).toBe(0);
    expect(p.orders.every((o) => o.quantity === 0)).toBe(true);
    expect(p.residualUnmet).toBeGreaterThan(0);
  });
  it('existing confirmed supply removes duplicate recommendations', () => {
    const n = fixture();
    n.receipts = n.facilities.flatMap((f) =>
      n.medicines.map((m) => ({
        id: f.id + m.id,
        tenantId: n.tenantId,
        facilityId: f.id,
        medicineId: m.id,
        quantity: 2000,
        expectedAt: n.asOf,
        expiryDate: dateAdd(n.asOf, 365),
        unitCost: 100,
        lot: 'CONFIRMED',
        status: 'confirmed' as const,
        source: 'purchase' as const,
      })),
    );
    expect(procurement(n).orders).toHaveLength(0);
  });
  it('flags orders that arrive after initial stockout', () =>
    expect(procurement(fixture()).orders.some((o) => o.late)).toBe(true));
  it('supplier availability is shared across all recommendations', () => {
    const n = fixture();
    n.offers.forEach((o) => (o.availableUnits = 20));
    const p = procurement(n);
    for (const o of n.offers)
      expect(
        sum(p.orders.filter((r) => r.offerId === o.id).map((r) => r.quantity)),
      ).toBeLessThanOrEqual(o.availableUnits);
  });
  it('scenario reproducibility and zero operational mutation', () => {
    const n = fixture(),
      before = JSON.stringify(n),
      a = whatIf(n, { demandMultiplier: 1.5, supplierDelayDays: 5 });
    expect(a).toEqual(whatIf(n, { demandMultiplier: 1.5, supplierDelayDays: 5 }));
    expect(JSON.stringify(n)).toBe(before);
    expect(a.scenario.unmetUnits).toBeGreaterThanOrEqual(a.baseline.unmetUnits);
  });
  it('identity scenario produces zero metric deltas', () => {
    const r = whatIf(fixture(), {});
    expect(Object.values(r.delta).every((v) => v === 0)).toBe(true);
  });
  it('facility closure, route disruption, inventory loss and budget settings are honored', () => {
    const n = fixture(),
      r = whatIf(n, {
        closedFacilities: ['fac-b'],
        blockedRoutes: ['route-C-A'],
        transportDelayHours: 120,
        inventoryLossPercent: 30,
        budgetPercent: 0,
        outbreakMultiplier: 1.2,
      });
    expect(r.scenario.procurementCost).toBe(0);
    expect(r.scenario.unmetUnits).toBeGreaterThan(r.baseline.unmetUnits);
  });
  it('full seed has all required edge-case records', () => {
    const n = createSeed();
    expect(n.facilities).toHaveLength(6);
    expect(n.medicines).toHaveLength(24);
    expect(n.consumption).toHaveLength(8640);
    expect(n.routes.some((r) => !r.available)).toBe(true);
    expect(n.batches.some((b) => b.expiryDate < n.asOf)).toBe(true);
  });
});
