import { it, expect } from 'vitest';
import { fixture } from '../fixtures';
import { procurement } from '@/lib/compute/procurement';
import { jsonBody } from '@/lib/http';
import { z } from 'zod';
import { createSeed } from '@/db/seed/data';
import { redistribute } from '@/lib/compute/redistribution';
import { fallbackExplanation } from '@/lib/ai/explain';
import { forecastPair } from '@/lib/compute/stockout';
it('MOQ is rounded to a valid pack even when MOQ is not a pack multiple', () => {
  const n = fixture();
  n.offers.forEach((o) => (o.minOrder = 15));
  for (const o of procurement(n).orders.filter((o) => o.quantity > 0)) {
    expect(o.quantity % o.packSize).toBe(0);
    expect(o.quantity).toBeGreaterThanOrEqual(15);
  }
});
it('procurement plans lead + review + safety beyond the stockout display horizon', () => {
  const n = fixture();
  n.offers.filter((o) => o.medicineId === 'med-x').forEach((o) => (o.leadDays = 35));
  n.batches
    .filter((b) => b.facilityId === 'fac-a' && b.medicineId === 'med-x')
    .forEach((b, i) => {
      b.onHand = i === 0 ? 60 : 0;
      b.expiryDate = '2028-01-01';
    });
  const orders = procurement(n).orders.filter(
    (o) => o.facilityId === 'fac-a' && o.medicineId === 'med-x',
  );
  expect(orders.some((o) => o.quantity > 0)).toBe(true);
  expect(orders[0].horizon).toBe(56);
  expect(orders[0].requiredBy).toBeTruthy();
});
it('safety horizon is counted once in known procurement quantity', () => {
  const n = fixture();
  const order = procurement(n).orders.find(
    (o) => o.facilityId === 'fac-a' && o.medicineId === 'med-x',
  )!;
  expect(order.leadDays).toBe(7);
  expect(order.horizon).toBe(28);
  expect(order.netRequirement).toBe(31);
  expect(order.quantity).toBe(40);
});
it('streaming request limit rejects oversized chunked input', async () => {
  const req = new Request('http://localhost', { method: 'POST', body: 'x'.repeat(524289) });
  await expect(jsonBody(req, z.unknown())).rejects.toMatchObject({ status: 413 });
});
it('procurement never orders cold medicines into an ambient-only facility', () => {
  const n = fixture();
  n.medicines.find((m) => m.id === 'med-x')!.storageClass = 'cold';
  n.facilities.find((f) => f.id === 'fac-a')!.coldStorage = false;
  const orders = procurement(n).orders.filter(
    (o) => o.facilityId === 'fac-a' && o.medicineId === 'med-x',
  );
  expect(orders.every((o) => o.quantity === 0)).toBe(true);
  expect(orders[0].explanation).toContain('cold storage');
});
it('full six-facility network retains feasible A/X redistribution despite competing SKUs', () => {
  const result = redistribute(createSeed());
  const selected = result.selected.filter(
    (c) => c.receiver === 'fac-a' && c.medicineId === 'med-x',
  );
  expect(selected.some((c) => c.donor === 'fac-b')).toBe(true);
  expect(selected.reduce((s, c) => s + c.avoidedShortage, 0)).toBe(40);
});
it('unknown demand explanation never asserts that supply is adequate', () => {
  const n = fixture();
  n.consumption = [];
  const result = fallbackExplanation(n, forecastPair(n, 'fac-a', 'med-x'));
  expect(result.recommendedAction).toBe('request_history');
  expect(result.causes[0]).toContain('insufficient');
  expect(result.causes.join(' ')).not.toContain('Usable supply covers');
});
