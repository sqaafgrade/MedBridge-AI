import { Network, dateAdd } from '@/lib/domain';
export const AS_OF = '2026-12-05';
export function createSeed(tenantId = 'medbridge-public-demo'): Network {
  const names = [
    ['A', 'Aster Community Hospital', 'Community hospital', 19.076, 72.8777],
    ['B', 'Beacon Regional Medical Center', 'Regional hub', 19.127, 72.935],
    ['C', 'Cedar Primary Health Centre', 'Primary care', 19.024, 72.925],
    ['D', 'Delta District Hospital', 'District hospital', 19.19, 72.865],
    ['E', 'Elm Rural Health Centre', 'Rural care', 19.06, 73.035],
    ['F', 'Fern Specialty Hospital', 'Specialty hospital', 18.975, 72.83],
  ] as const;
  const facilities = names.map(([code, name, kind, lat, lng], i) => ({
    id: `fac-${code.toLowerCase()}`,
    tenantId,
    name,
    code,
    kind,
    lat,
    lng,
    storageCapacity: 20000,
    coldStorage: i !== 4,
  }));
  const catalog = [
    ['Medicine X', '250 mg', 'tablet'],
    ['Medicine Y', '500 mg', 'tablet'],
    ['Medicine Z', '10 mg', 'tablet'],
    ['Paracetamol', '500 mg', 'tablet'],
    ['Amoxicillin', '250 mg', 'capsule'],
    ['Oral rehydration salts', '20.5 g', 'sachet'],
    ['Ceftriaxone', '1 g', 'vial'],
    ['Metformin', '500 mg', 'tablet'],
    ['Amlodipine', '5 mg', 'tablet'],
    ['Salbutamol', '100 mcg', 'inhaler'],
    ['Insulin (simulated)', '100 IU/ml', 'vial'],
    ['Oxytocin (simulated)', '10 IU', 'ampoule'],
    ['Doxycycline', '100 mg', 'capsule'],
    ['Azithromycin', '500 mg', 'tablet'],
    ['Zinc', '20 mg', 'tablet'],
    ['Ferrous sulfate', '200 mg', 'tablet'],
    ['Folic acid', '5 mg', 'tablet'],
    ['Cetirizine', '10 mg', 'tablet'],
    ['Omeprazole', '20 mg', 'capsule'],
    ['Sodium chloride', '0.9% 500 ml', 'bag'],
    ['Ringer lactate', '500 ml', 'bag'],
    ['Glucose', '5% 500 ml', 'bag'],
    ['Adrenaline', '1 mg/ml', 'ampoule'],
    ['Hydrocortisone', '100 mg', 'vial'],
  ];
  const medicines = catalog.map(([name, strength, form], i) => ({
    id: `med-${i < 3 ? 'xyz'[i] : String(i + 1).padStart(2, '0')}`,
    tenantId,
    sku: `MB-${String(i + 1).padStart(3, '0')}`,
    name,
    strength,
    form,
    unit: 'unit',
    storageClass: (i === 10 || i === 11 ? 'cold' : 'ambient') as 'cold' | 'ambient',
  }));
  const n: Network = {
    tenantId,
    name: 'Western Region · Synthetic Network',
    asOf: AS_OF,
    revision: 1,
    simulated: true,
    facilities,
    medicines,
    batches: [],
    consumption: [],
    suppliers: [
      { id: 'sup-1', tenantId, name: 'Meridian Supply · fictional' },
      { id: 'sup-2', tenantId, name: 'Atlas Medical Logistics · fictional' },
    ],
    offers: [],
    routes: [],
    receipts: [],
    proposals: [],
    audit: [],
    notifications: [],
  };
  for (const [fi, f] of facilities.entries())
    for (const [mi, m] of medicines.entries()) {
      let daily =
        mi < 3
          ? [
              [1.5, 0.6, 0.6],
              [1, 0.8, 0.5],
              [0.4, 0.5, 2],
            ][fi % 3][mi]
          : 2 + ((fi * 7 + mi * 3) % 10);
      if (mi === 23 && fi === 5) daily = 0;
      const special = [
        [5, 80, 20],
        [100, 10, 15],
        [20, 15, 120],
      ];
      const onHand =
        mi < 3 && fi < 3
          ? special[fi][mi]
          : Math.round(daily * [4, 65, 25, 42, 7, 80][fi] + (mi % 3) * 5);
      const near = (fi === 1 || fi === 5) && mi % 3 === 0;
      const a = Math.floor(onHand * (near ? 0.5 : 0.65));
      n.batches.push(
        {
          id: `b-${f.code}-${m.id}-1`,
          tenantId,
          facilityId: f.id,
          medicineId: m.id,
          lot: `SIM-${f.code}-${mi + 1}-A`,
          expiryDate: dateAdd(AS_OF, near ? 14 : 120),
          onHand: a,
          reserved: 0,
          unitCost: mi < 3 ? 120 : 45 + mi * 85,
          status: 'usable',
        },
        {
          id: `b-${f.code}-${m.id}-2`,
          tenantId,
          facilityId: f.id,
          medicineId: m.id,
          lot: `SIM-${f.code}-${mi + 1}-B`,
          expiryDate: dateAdd(AS_OF, 240),
          onHand: onHand - a,
          reserved: 0,
          unitCost: mi < 3 ? 120 : 45 + mi * 85,
          status: 'usable',
        },
      );
      for (let d = 60; d >= 1; d--) {
        const missing = mi === 22 && fi === 4 && d > 5,
          censored = mi === 21 && fi === 0 && d < 5;
        const units =
          daily === 0
            ? 0
            : mi < 3
              ? Math.floor(daily) + (d % 10 < Math.round((daily % 1) * 10) ? 1 : 0)
              : Math.max(0, Math.round(daily + Math.sin(d * 0.7 + mi) * daily * 0.15));
        n.consumption.push({
          id: `c-${f.code}-${mi}-${d}`,
          tenantId,
          facilityId: f.id,
          medicineId: m.id,
          date: dateAdd(AS_OF, -d),
          units: missing ? null : units,
          qualityFlag: missing ? 'missing' : censored ? 'censored' : 'valid',
        });
      }
    }
  // Explicit calibrated X/A alternating sequence: mean28=1.5, five units stock, first unmet day 4.
  n.consumption
    .filter((c) => c.facilityId === 'fac-a' && c.medicineId === 'med-x')
    .forEach((c, i) => (c.units = i % 2 ? 2 : 1));
  n.batches.push({
    id: 'expired-1',
    tenantId,
    facilityId: 'fac-b',
    medicineId: 'med-04',
    lot: 'SIM-EXPIRED',
    expiryDate: dateAdd(AS_OF, -3),
    onHand: 40,
    reserved: 0,
    unitCost: 300,
    status: 'quarantined',
  });
  for (const [i, m] of medicines.entries())
    for (let s = 1; s <= 2; s++)
      n.offers.push({
        id: `offer-${i}-${s}`,
        tenantId,
        supplierId: `sup-${s}`,
        medicineId: m.id,
        leadDays: s === 1 ? 7 + (i % 4) : 12,
        packSize: 10,
        minOrder: 20,
        unitCost: 75 + i * 80 + (s === 1 ? 15 : 0),
        availableUnits: i === 22 ? 20 : 10000,
      });
  for (const a of facilities)
    for (const b of facilities)
      if (a.id !== b.id) {
        const km = Math.round(Math.hypot((a.lat - b.lat) * 111, (a.lng - b.lng) * 105) * 1.4);
        n.routes.push({
          id: `route-${a.code}-${b.code}`,
          tenantId,
          fromFacility: a.id,
          toFacility: b.id,
          distanceKm: km,
          durationHours: a.code === 'F' && b.code === 'A' ? 120 : Math.max(2, km / 12),
          cost: Math.round((180 + km * 12) * 100),
          capacity: a.code === 'B' && b.code === 'A' ? 5000 : 400,
          storageClass: a.coldStorage && b.coldStorage ? 'cold' : 'ambient',
          available: !(a.code === 'B' && b.code === 'E'),
        });
      }
  n.receipts.push(
    {
      id: 'po-confirmed',
      tenantId,
      facilityId: 'fac-e',
      medicineId: 'med-04',
      quantity: 120,
      expectedAt: dateAdd(AS_OF, 3),
      expiryDate: dateAdd(AS_OF, 300),
      lot: 'SIM-PO-1',
      unitCost: 300,
      status: 'confirmed',
      source: 'purchase',
    },
    {
      id: 'po-late',
      tenantId,
      facilityId: 'fac-a',
      medicineId: 'med-x',
      quantity: 60,
      expectedAt: dateAdd(AS_OF, 35),
      expiryDate: dateAdd(AS_OF, 365),
      lot: 'SIM-PO-LATE',
      unitCost: 120,
      status: 'delayed',
      source: 'purchase',
    },
  );
  n.audit.push({
    id: 'seed-event',
    tenantId,
    actor: 'system:seed',
    action: 'simulation.seeded',
    entityId: tenantId,
    metadata: { facilities: 6, skus: 24, historyDays: 60 },
    createdAt: AS_OF + 'T00:00:00Z',
  });
  n.notifications.push({
    id: 'notice-x',
    tenantId,
    facilityId: 'fac-a',
    title: 'Medicine X needs review',
    message:
      'Open stockout intelligence to inspect the calculated forecast and supporting evidence.',
    readBy: [],
    createdAt: AS_OF + 'T00:00:00Z',
  });
  return n;
}
