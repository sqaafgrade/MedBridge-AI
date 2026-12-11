'use client';

import { useState } from 'react';
import { Printer, ShieldCheck } from 'lucide-react';
import type { Facility, Medicine, Network, Proposal, Route, Storage } from '@/lib/domain';
import { sum } from '@/lib/domain';
import { useLocale } from './locale-provider';
import { Button } from './ui/button';
import { Modal } from './ui/dialog';

export function FacilityModal({
  open,
  initial,
  busy,
  onClose,
  onSave,
}: {
  open: boolean;
  initial: Facility | null;
  busy: boolean;
  onClose: () => void;
  onSave: (payload: Omit<Facility, 'tenantId'>) => Promise<void>;
}) {
  const { t } = useLocale();
  const [name, setName] = useState(initial?.name || '');
  const [code, setCode] = useState(initial?.code || '');
  const [kind, setKind] = useState(initial?.kind || 'District hospital');
  const [storageCapacity, setStorageCapacity] = useState(String(initial?.storageCapacity ?? 10000));
  const [lat, setLat] = useState(String(initial?.lat ?? 22.7196));
  const [lng, setLng] = useState(String(initial?.lng ?? 75.8577));
  const [coldStorage, setColdStorage] = useState(initial?.coldStorage ?? true);

  return (
    <Modal open={open} onClose={onClose} title={initial ? t('ops.editFacility') : t('ops.addFacility')}>
      <form
        className="modal-form"
        onSubmit={async (e) => {
          e.preventDefault();
          await onSave({
            id: initial?.id || 'fac-' + crypto.randomUUID().slice(0, 8),
            name,
            code: code.toUpperCase(),
            kind,
            storageCapacity: Number(storageCapacity) || 0,
            lat: Number(lat) || 22.7196,
            lng: Number(lng) || 75.8577,
            coldStorage,
          });
          onClose();
        }}
      >
        <label className="field-block">
          <span>{t('ops.facilityName')}</span>
          <input required minLength={2} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <div className="two-col-fields">
          <label className="field-block">
            <span>{t('ops.facilityCode')}</span>
            <input required maxLength={12} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
          </label>
          <label className="field-block">
            <span>{t('ops.storageCapacity')}</span>
            <input type="number" min={0} required value={storageCapacity} onChange={(e) => setStorageCapacity(e.target.value)} />
          </label>
        </div>
        <label className="field-block">
          <span>{t('ops.facilityKind')}</span>
          <input required value={kind} onChange={(e) => setKind(e.target.value)} />
        </label>
        <div className="two-col-fields">
          <label className="field-block">
            <span>{t('ops.latitude')}</span>
            <input type="number" step="0.0001" required value={lat} onChange={(e) => setLat(e.target.value)} />
          </label>
          <label className="field-block">
            <span>{t('ops.longitude')}</span>
            <input type="number" step="0.0001" required value={lng} onChange={(e) => setLng(e.target.value)} />
          </label>
        </div>
        <label className="checkbox-row">
          <input type="checkbox" checked={coldStorage} onChange={(e) => setColdStorage(e.target.checked)} />
          <span>{t('ops.coldChainAvailable')}</span>
        </label>
        <div className="modal-actions">
          <Button variant="ghost" type="button" onClick={onClose}>
            {t('workspace.cancel')}
          </Button>
          <Button type="submit" disabled={busy}>
            {t('workspace.save')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function MedicineModal({
  open,
  busy,
  onClose,
  onSave,
}: {
  open: boolean;
  busy: boolean;
  onClose: () => void;
  onSave: (payload: Omit<Medicine, 'tenantId'>) => Promise<void>;
}) {
  const { t } = useLocale();
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [strength, setStrength] = useState('500 mg');
  const [form, setForm] = useState('Tablet');
  const [unit, setUnit] = useState('units');
  const [storageClass, setStorageClass] = useState<Storage>('ambient');

  return (
    <Modal open={open} onClose={onClose} title={t('ops.addMedicine')}>
      <form
        className="modal-form"
        onSubmit={async (e) => {
          e.preventDefault();
          await onSave({
            id: 'med-' + crypto.randomUUID().slice(0, 8),
            sku: sku.toUpperCase(),
            name,
            strength,
            form,
            unit,
            storageClass,
          });
          onClose();
        }}
      >
        <div className="two-col-fields">
          <label className="field-block">
            <span>SKU</span>
            <input required minLength={2} value={sku} onChange={(e) => setSku(e.target.value.toUpperCase())} placeholder="MED-025" />
          </label>
          <label className="field-block">
            <span>{t('workspace.storage')}</span>
            <select value={storageClass} onChange={(e) => setStorageClass(e.target.value as Storage)}>
              <option value="ambient">ambient</option>
              <option value="cold">cold</option>
            </select>
          </label>
        </div>
        <label className="field-block">
          <span>{t('ops.medicineName')}</span>
          <input required minLength={2} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <div className="two-col-fields">
          <label className="field-block">
            <span>{t('ops.strength')}</span>
            <input required value={strength} onChange={(e) => setStrength(e.target.value)} />
          </label>
          <label className="field-block">
            <span>{t('ops.dosageForm')}</span>
            <input required value={form} onChange={(e) => setForm(e.target.value)} />
          </label>
        </div>
        <label className="field-block">
          <span>{t('ops.unitLabel')}</span>
          <input required value={unit} onChange={(e) => setUnit(e.target.value)} />
        </label>
        <div className="modal-actions">
          <Button variant="ghost" type="button" onClick={onClose}>
            {t('workspace.cancel')}
          </Button>
          <Button type="submit" disabled={busy}>
            {t('workspace.save')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function RouteModal({
  open,
  facilities,
  busy,
  onClose,
  onSave,
}: {
  open: boolean;
  facilities: Facility[];
  busy: boolean;
  onClose: () => void;
  onSave: (payload: Omit<Route, 'tenantId'>) => Promise<void>;
}) {
  const { t } = useLocale();
  const [fromFacility, setFromFacility] = useState(facilities[0]?.id || '');
  const [toFacility, setToFacility] = useState(facilities[1]?.id || facilities[0]?.id || '');
  const [distanceKm, setDistanceKm] = useState('45');
  const [durationHours, setDurationHours] = useState('2');
  const [cost, setCost] = useState('150000');
  const [capacity, setCapacity] = useState('8000');
  const [storageClass, setStorageClass] = useState<Storage>('cold');

  return (
    <Modal open={open} onClose={onClose} title={t('ops.addRoute')}>
      <form
        className="modal-form"
        onSubmit={async (e) => {
          e.preventDefault();
          await onSave({
            id: 'route-' + crypto.randomUUID().slice(0, 8),
            fromFacility,
            toFacility,
            distanceKm: Number(distanceKm) || 0,
            durationHours: Number(durationHours) || 0,
            cost: Number(cost) || 0,
            capacity: Number(capacity) || 1000,
            storageClass,
            available: true,
          });
          onClose();
        }}
      >
        <div className="two-col-fields">
          <label className="field-block">
            <span>{t('workspace.from')}</span>
            <select value={fromFacility} onChange={(e) => setFromFacility(e.target.value)}>
              {facilities.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.code} · {f.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field-block">
            <span>{t('workspace.to')}</span>
            <select value={toFacility} onChange={(e) => setToFacility(e.target.value)}>
              {facilities.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.code} · {f.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="two-col-fields">
          <label className="field-block">
            <span>{t('workspace.distance')} (km)</span>
            <input type="number" min={0} step="0.1" value={distanceKm} onChange={(e) => setDistanceKm(e.target.value)} />
          </label>
          <label className="field-block">
            <span>{t('workspace.travelTime')} (hrs)</span>
            <input type="number" min={0} step="0.5" value={durationHours} onChange={(e) => setDurationHours(e.target.value)} />
          </label>
        </div>
        <div className="two-col-fields">
          <label className="field-block">
            <span>{t('ops.costPaise')}</span>
            <input type="number" min={0} value={cost} onChange={(e) => setCost(e.target.value)} />
          </label>
          <label className="field-block">
            <span>{t('workspace.capacity')}</span>
            <input type="number" min={1} value={capacity} onChange={(e) => setCapacity(e.target.value)} />
          </label>
        </div>
        <label className="field-block">
          <span>{t('workspace.storage')}</span>
          <select value={storageClass} onChange={(e) => setStorageClass(e.target.value as Storage)}>
            <option value="cold">cold</option>
            <option value="ambient">ambient</option>
          </select>
        </label>
        <div className="modal-actions">
          <Button variant="ghost" type="button" onClick={onClose}>
            {t('workspace.cancel')}
          </Button>
          <Button type="submit" disabled={busy || fromFacility === toFacility}>
            {t('workspace.save')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function SupplierOfferModal({
  open,
  medicines,
  busy,
  onClose,
  onSave,
}: {
  open: boolean;
  medicines: Medicine[];
  busy: boolean;
  onClose: () => void;
  onSave: (payload: {
    supplierName: string;
    medicineId: string;
    leadDays: number;
    packSize: number;
    minOrder: number;
    unitCost: number;
    availableUnits: number;
  }) => Promise<void>;
}) {
  const { t } = useLocale();
  const [supplierName, setSupplierName] = useState('');
  const [medicineId, setMedicineId] = useState(medicines[0]?.id || '');
  const [leadDays, setLeadDays] = useState('4');
  const [packSize, setPackSize] = useState('10');
  const [minOrder, setMinOrder] = useState('50');
  const [unitCost, setUnitCost] = useState('4500');
  const [availableUnits, setAvailableUnits] = useState('5000');

  return (
    <Modal open={open} onClose={onClose} title={t('ops.addSupplierOffer')}>
      <form
        className="modal-form"
        onSubmit={async (e) => {
          e.preventDefault();
          await onSave({
            supplierName,
            medicineId,
            leadDays: Number(leadDays) || 0,
            packSize: Number(packSize) || 1,
            minOrder: Number(minOrder) || 1,
            unitCost: Number(unitCost) || 1,
            availableUnits: Number(availableUnits) || 0,
          });
          onClose();
        }}
      >
        <label className="field-block">
          <span>{t('workspace.supplier')}</span>
          <input required minLength={2} value={supplierName} onChange={(e) => setSupplierName(e.target.value)} placeholder="MedSupply India Ltd" />
        </label>
        <label className="field-block">
          <span>{t('workspace.medicine')}</span>
          <select value={medicineId} onChange={(e) => setMedicineId(e.target.value)}>
            {medicines.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} ({m.sku})
              </option>
            ))}
          </select>
        </label>
        <div className="two-col-fields">
          <label className="field-block">
            <span>{t('ops.leadDays')}</span>
            <input type="number" min={0} value={leadDays} onChange={(e) => setLeadDays(e.target.value)} />
          </label>
          <label className="field-block">
            <span>{t('ops.availableUnits')}</span>
            <input type="number" min={0} value={availableUnits} onChange={(e) => setAvailableUnits(e.target.value)} />
          </label>
        </div>
        <div className="two-col-fields">
          <label className="field-block">
            <span>{t('ops.packSize')}</span>
            <input type="number" min={1} value={packSize} onChange={(e) => setPackSize(e.target.value)} />
          </label>
          <label className="field-block">
            <span>{t('ops.minOrder')}</span>
            <input type="number" min={1} value={minOrder} onChange={(e) => setMinOrder(e.target.value)} />
          </label>
        </div>
        <label className="field-block">
          <span>{t('ops.unitCostPaise')}</span>
          <input type="number" min={1} value={unitCost} onChange={(e) => setUnitCost(e.target.value)} />
        </label>
        <div className="modal-actions">
          <Button variant="ghost" type="button" onClick={onClose}>
            {t('workspace.cancel')}
          </Button>
          <Button type="submit" disabled={busy}>
            {t('workspace.save')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function ConsumptionModal({
  open,
  facilities,
  medicines,
  defaultDate,
  busy,
  onClose,
  onSave,
}: {
  open: boolean;
  facilities: Facility[];
  medicines: Medicine[];
  defaultDate: string;
  busy: boolean;
  onClose: () => void;
  onSave: (payload: { facilityId: string; medicineId: string; date: string; units: number }) => Promise<void>;
}) {
  const { t } = useLocale();
  const [facilityId, setFacilityId] = useState(facilities[0]?.id || '');
  const [medicineId, setMedicineId] = useState(medicines[0]?.id || '');
  const [dateStr, setDateStr] = useState(defaultDate);
  const [units, setUnits] = useState('20');

  return (
    <Modal open={open} onClose={onClose} title={t('ops.logConsumption')}>
      <form
        className="modal-form"
        onSubmit={async (e) => {
          e.preventDefault();
          await onSave({
            facilityId,
            medicineId,
            date: dateStr,
            units: Number(units) || 0,
          });
          onClose();
        }}
      >
        <label className="field-block">
          <span>{t('workspace.facility')}</span>
          <select value={facilityId} onChange={(e) => setFacilityId(e.target.value)}>
            {facilities.map((f) => (
              <option key={f.id} value={f.id}>
                {f.code} · {f.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field-block">
          <span>{t('workspace.medicine')}</span>
          <select value={medicineId} onChange={(e) => setMedicineId(e.target.value)}>
            {medicines.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} ({m.sku})
              </option>
            ))}
          </select>
        </label>
        <div className="two-col-fields">
          <label className="field-block">
            <span>{t('ops.usageDate')}</span>
            <input type="date" required value={dateStr} onChange={(e) => setDateStr(e.target.value)} />
          </label>
          <label className="field-block">
            <span>{t('ops.dispensedUnits')}</span>
            <input type="number" min={0} required value={units} onChange={(e) => setUnits(e.target.value)} />
          </label>
        </div>
        <div className="modal-actions">
          <Button variant="ghost" type="button" onClick={onClose}>
            {t('workspace.cancel')}
          </Button>
          <Button type="submit" disabled={busy}>
            {t('workspace.save')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function TransferManifestModal({
  proposal,
  network,
  onClose,
}: {
  proposal: Proposal | null;
  network: Network;
  onClose: () => void;
}) {
  const { t, money, date } = useLocale();
  if (!proposal) return null;
  const donor = network.facilities.find((f) => f.id === proposal.donor);
  const receiver = network.facilities.find((f) => f.id === proposal.receiver);
  const med = network.medicines.find((m) => m.id === proposal.medicineId);
  const route = network.routes.find((r) => r.id === proposal.routeId);
  const totalUnits = sum(proposal.lines.map((l) => l.quantity));

  return (
    <Modal
      open={Boolean(proposal)}
      onClose={onClose}
      title={t('manifest.title')}
      description={`${network.name} · ${proposal.id}`}
    >
      <div className="manifest-sheet">
        <div className="manifest-header-box">
          <div>
            <strong>{t('manifest.chainOfCustody')}</strong>
            <span className="mono">{proposal.id}</span>
          </div>
          <span className="badge stable">{proposal.status.toUpperCase()}</span>
        </div>

        <div className="manifest-meta-grid">
          <div>
            <small>{t('manifest.fromDonor')}</small>
            <strong>{donor ? `${donor.code} — ${donor.name}` : proposal.donor}</strong>
          </div>
          <div>
            <small>{t('manifest.toReceiver')}</small>
            <strong>{receiver ? `${receiver.code} — ${receiver.name}` : proposal.receiver}</strong>
          </div>
          <div>
            <small>{t('workspace.medicine')}</small>
            <strong>{med ? `${med.name} (${med.strength}, ${med.sku})` : proposal.medicineId}</strong>
          </div>
          <div>
            <small>{t('manifest.routeCost')}</small>
            <strong>
              {route ? `${route.distanceKm} km · ${route.storageClass} · ${money(route.cost)}` : proposal.routeId}
            </strong>
          </div>
        </div>

        <table className="manifest-table">
          <thead>
            <tr>
              <th>{t('workspace.lot')}</th>
              <th>{t('manifest.expiryDate')}</th>
              <th>{t('workspace.units3')}</th>
            </tr>
          </thead>
          <tbody>
            {proposal.lines.map((line) => {
              const b = network.batches.find((x) => x.id === line.batchId);
              return (
                <tr key={line.batchId}>
                  <td className="mono">{b?.lot || line.batchId}</td>
                  <td>{b ? date(b.expiryDate) : '—'}</td>
                  <td>{line.quantity}</td>
                </tr>
              );
            })}
            <tr>
              <td colSpan={2}>
                <strong>{t('manifest.totalQuantity')}</strong>
              </td>
              <td>
                <strong>{totalUnits}</strong>
              </td>
            </tr>
          </tbody>
        </table>

        <div className="manifest-signatures">
          <div>
            <small>{t('manifest.donorSignoff')}</small>
            <p>
              {proposal.approvals.find((a) => a.side === 'donor')
                ? `${proposal.approvals.find((a) => a.side === 'donor')!.actor} · ${proposal.approvals.find((a) => a.side === 'donor')!.at.slice(0, 16)}`
                : t('manifest.awaitingSignature')}
            </p>
          </div>
          <div>
            <small>{t('manifest.receiverSignoff')}</small>
            <p>
              {proposal.approvals.find((a) => a.side === 'receiver')
                ? `${proposal.approvals.find((a) => a.side === 'receiver')!.actor} · ${proposal.approvals.find((a) => a.side === 'receiver')!.at.slice(0, 16)}`
                : t('manifest.awaitingSignature')}
            </p>
          </div>
        </div>

        <p className="mono manifest-hash">
          <ShieldCheck size={14} /> SHA-256 Evidence: {proposal.evidenceHash}
        </p>

        <div className="modal-actions no-print">
          <Button variant="ghost" onClick={onClose}>
            {t('workspace.cancel')}
          </Button>
          <Button onClick={() => window.print()}>
            <Printer size={16} />
            {t('manifest.printPdf')}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
