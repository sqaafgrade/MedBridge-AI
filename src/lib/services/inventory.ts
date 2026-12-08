import { z } from 'zod';
import { parse } from 'csv-parse/sync';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { Actor, Batch, Network } from '../domain';
import { authorize } from '../auth/policy';
import { AppError, conflict } from './errors';
export const batchSchema = z
  .object({
    id: z
      .string()
      .min(1)
      .max(100)
      .regex(/^[\w-]+$/),
    facilityId: z.string().min(1).max(100),
    medicineId: z.string().min(1).max(100),
    lot: z.string().min(1).max(100),
    expiryDate: z.iso.date(),
    onHand: z.coerce.number().int().min(0).max(1000000),
    unitCost: z.coerce.number().int().min(0).max(10000000),
    status: z.enum(['usable', 'quarantined']),
  })
  .strict();
export function validateBatch(n: Network, a: Actor, value: unknown): Batch {
  const row = batchSchema.parse(value);
  authorize(a, n, 'manage', row.facilityId);
  if (
    !n.facilities.some((f) => f.id === row.facilityId) ||
    !n.medicines.some((m) => m.id === row.medicineId)
  )
    throw new AppError('VALIDATION', 'Unknown facility or medicine.');
  const old = n.batches.find((b) => b.id === row.id);
  if (
    old &&
    (old.facilityId !== row.facilityId || old.medicineId !== row.medicineId || old.lot !== row.lot)
  )
    throw conflict('Existing batch identity cannot be changed.');
  if (old && row.onHand < old.reserved) throw conflict('Quantity is below committed reservations.');
  const occupancy =
    n.batches
      .filter((b) => b.facilityId === row.facilityId && b.id !== row.id)
      .reduce((s, b) => s + b.onHand, 0) + row.onHand;
  if (occupancy > n.facilities.find((f) => f.id === row.facilityId)!.storageCapacity)
    throw conflict('Facility capacity exceeded.');
  if (row.status === 'quarantined' && old?.reserved)
    throw conflict('Cancel reservations before quarantining this batch.');
  return { ...row, tenantId: n.tenantId, reserved: old?.reserved || 0 };
}
export function previewCsv(n: Network, a: Actor, csv: string) {
  if (Buffer.byteLength(csv) > 250000)
    throw new AppError('PAYLOAD_TOO_LARGE', 'CSV exceeds 250 KiB.', 413);
  let rows: unknown[];
  try {
    rows = parse(csv, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
      bom: true,
      max_record_size: 10000,
    });
  } catch {
    throw new AppError('VALIDATION', 'CSV could not be parsed.');
  }
  if (rows.length > 500) throw new AppError('VALIDATION', 'CSV may contain at most 500 rows.');
  const valid: Batch[] = [],
    errors: { row: number; message: string }[] = [],
    seen = new Set<string>();
  let view = n;
  rows.forEach((row, index) => {
    try {
      const b = validateBatch(view, a, row);
      if (seen.has(b.id)) throw Error('Duplicate batch ID');
      seen.add(b.id);
      valid.push(b);
      view = { ...view, batches: [...view.batches.filter((x) => x.id !== b.id), b] };
    } catch (error) {
      errors.push({
        row: index + 2,
        message:
          error instanceof AppError ? error.message : 'Invalid fields, duplicate ID or format.',
      });
    }
  });
  return { rows: valid, errors, total: rows.length, revision: n.revision };
}
export function signPreview(payload: unknown) {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32)
    throw new AppError('CONFIGURATION', 'Import signing is not configured.', 503);
  const text = Buffer.from(JSON.stringify(payload)).toString('base64url'),
    signature = createHmac('sha256', secret).update(text).digest('base64url');
  return text + '.' + signature;
}
export function verifyPreview(token: string): {
  tenantId: string;
  uid: string;
  revision: number;
  rows: Batch[];
  expires: number;
} {
  const [text, signature] = token.split('.');
  const secret = process.env.SESSION_SECRET;
  if (!secret || !text || !signature) throw new AppError('VALIDATION', 'Invalid import preview.');
  const expected = createHmac('sha256', secret).update(text).digest('base64url');
  if (
    signature.length !== expected.length ||
    !timingSafeEqual(Buffer.from(signature), Buffer.from(expected))
  )
    throw new AppError('VALIDATION', 'Invalid import signature.');
  let parsed;
  try {
    parsed = JSON.parse(Buffer.from(text, 'base64url').toString());
  } catch {
    throw new AppError('VALIDATION', 'Invalid preview payload.');
  }
  if (parsed.expires < Date.now()) throw conflict('Import preview expired. Preview again.');
  return parsed;
}
export function safeCsvCell(value: unknown) {
  const text = String(value ?? '');
  return '"' + (/^[=+@\-\t\r]/.test(text) ? "'" + text : text).replace(/"/g, '""') + '"';
}
