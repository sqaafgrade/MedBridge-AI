'use client';
import { useState, useEffect, useRef, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Activity,
  ArrowDownUp,
  ArrowUpRight,
  BarChart3,
  Bell,
  Boxes,
  BrainCircuit,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Download,
  FileClock,
  FlaskConical,
  Hospital,
  LayoutDashboard,
  LoaderCircle,
  LogOut,
  Menu,
  Moon,
  MoreHorizontal,
  PackageCheck,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  Truck,
  Upload,
  X,
  AlertTriangle,
  MapPin,
  Eye,
  PanelLeftClose,
  PanelLeftOpen,
  SlidersHorizontal,
} from 'lucide-react';
import { motion, MotionConfig, useReducedMotion } from 'motion/react';
import { Actor, Batch, Network, DEFAULTS, sum } from '@/lib/domain';
import type { WorkspacePayload } from '@/lib/compute/payload';
import { computeInBrowser } from '@/lib/compute/browser';
import { decisionBrief } from '@/lib/compute/decision';
import { Forecast } from '@/lib/compute/stockout';
import { Candidate } from '@/lib/compute/redistribution';
import type { TransferCommand } from '@/lib/services/transfers';
import { type whatIf, type Scenario, scenarioSchema } from '@/lib/compute/simulation';
import { date, number, money } from '@/lib/format';
import { Brand } from './brand';
import { Button } from './ui/button';
import { Modal } from './ui/dialog';
import { NetworkGraph } from './network';
import { ForecastChart, DemandHistory, ImpactComparison } from './charts';
import dynamic from 'next/dynamic';
const FacilityMap = dynamic(() => import('./facility-map'), {
  ssr: false,
  loading: () => <div className="skeleton map-skeleton" />,
});
const navigation = [
  { key: 'overview', label: 'Network overview', icon: LayoutDashboard },
  { key: 'risks', label: 'Stockout intelligence', icon: Activity },
  { key: 'expiry', label: 'Expiry intelligence', icon: Clock3 },
  { key: 'redistribution', label: 'Smart redistribution', icon: ArrowDownUp },
  { key: 'procurement', label: 'Procurement planning', icon: Boxes },
  { key: 'intelligence', label: 'AI decision center', icon: BrainCircuit },
  { key: 'facilities', label: 'Facility network', icon: Hospital },
  { key: 'inventory', label: 'Medicine inventory', icon: PackageCheck },
  { key: 'transfers', label: 'Transfer proposals', icon: Truck },
  { key: 'simulator', label: 'What-if simulator', icon: FlaskConical },
  { key: 'reports', label: 'Reports & analytics', icon: BarChart3 },
  { key: 'notifications', label: 'Notifications', icon: Bell },
  { key: 'audit', label: 'Audit history', icon: FileClock },
  { key: 'settings', label: 'Settings & profile', icon: Settings },
];
const titles: Record<string, [string, string]> = {
  overview: ['Network intelligence', 'A clearer view of supply. A head start on what matters.'],
  risks: [
    'Predictive stockout intelligence',
    'Review projected supply gaps, forecast evidence and replenishment timelines.',
  ],
  expiry: ['Medicine expiry intelligence', 'Find value at risk with batch-level FEFO simulation.'],
  redistribution: [
    'A better balance, across the network',
    'Feasible allocations ranked by shortage reduction, expiry prevention and cost.',
  ],
  procurement: [
    'Intelligent procurement planning',
    'Buy for residual need, within real supply and budget constraints.',
  ],
  intelligence: [
    'AI decision intelligence',
    'Computed facts first. Evidence-grounded explanations second.',
  ],
  facilities: [
    'Your healthcare network',
    'Fictional facilities, storage constraints and simulated transportation routes.',
  ],
  inventory: ['Medicine inventory', 'Batch-level visibility, commitments and usable supply.'],
  transfers: [
    'Transfer proposal management',
    'Human authorization at every stage. All actions remain simulated.',
  ],
  simulator: [
    'What if conditions change?',
    'Explore disruption without changing operational inventory.',
  ],
  reports: [
    'Evidence of potential impact',
    'Compare modeled outcomes using one clock, dataset and demand model.',
  ],
  notifications: [
    'Your attention, where it matters',
    'Inventory signals and actionable facility updates.',
  ],
  audit: ['Decision history, preserved', 'Who acted, what changed, and the evidence behind it.'],
  settings: [
    'Workspace settings',
    'Your profile, authorization, display preferences and simulation controls.',
  ],
};
export function Workspace({
  initial,
  mode,
  initialSection = 'overview',
  actor: account,
}: {
  initial: WorkspacePayload;
  mode: 'demo' | 'lab' | 'operational';
  initialSection?: string;
  actor?: Actor;
}) {
  const [data, setData] = useState(initial),
    [section, setSection] = useState(titles[initialSection] ? initialSection : 'overview'),
    [facility, setFacility] = useState('all'),
    [query, setQuery] = useState(''),
    [riskFilter, setRiskFilter] = useState('all'),
    [sort, setSort] = useState('urgency'),
    [page, setPage] = useState(1),
    [mobileMenu, setMobileMenu] = useState(false),
    [collapsed, setCollapsed] = useState(false),
    [searchOpen, setSearchOpen] = useState(false),
    [navigationQuery, setNavigationQuery] = useState(''),
    [filtersOpen, setFiltersOpen] = useState(false),
    [theme, setTheme] = useState('light'),
    [selectedRisk, setSelectedRisk] = useState<Forecast | null>(null),
    [candidate, setCandidate] = useState<Candidate | null>(null),
    [busy, setBusy] = useState(false),
    [feedback, setFeedback] = useState<{ message: string; error?: boolean } | null>(null),
    [actorKey, setActorKey] = useState('coordinator'),
    [batchEdit, setBatchEdit] = useState<Batch | null>(null),
    [importOpen, setImportOpen] = useState(false),
    [csv, setCsv] = useState(''),
    [preview, setPreview] = useState<{
      rows: Batch[];
      errors: { row: number; message: string }[];
      token?: string;
      revision: number;
    } | null>(null),
    [scenario, setScenario] = useState<Scenario>(scenarioSchema.parse({})),
    [scenarioResult, setScenarioResult] = useState<ReturnType<typeof whatIf> | null>(null),
    [explanation, setExplanation] = useState<Record<string, unknown> | null>(null),
    [aiPair, setAiPair] = useState('fac-a:med-x'),
    [resetOpen, setResetOpen] = useState(false),
    [mapOpen, setMapOpen] = useState(false);
  const router = useRouter(),
    n = data.network,
    baseline = data.analytics.baseline,
    impact = data.analytics.impact;
  const labActors: Record<string, Actor> = {
    coordinator: {
      uid: 'sim-coordinator',
      tenantId: n.tenantId,
      role: 'coordinator',
      facilityIds: [],
      displayName: 'Simulated coordinator',
      email: 'coordinator@example.invalid',
    },
    donor: {
      uid: 'sim-donor-manager',
      tenantId: n.tenantId,
      role: 'manager',
      facilityIds: [n.proposals[0]?.donor || 'fac-b'],
      displayName: 'Simulated donor manager',
      email: 'donor@example.invalid',
    },
    receiver: {
      uid: 'sim-receiver-manager',
      tenantId: n.tenantId,
      role: 'manager',
      facilityIds: [n.proposals[0]?.receiver || 'fac-a'],
      displayName: 'Simulated receiver manager',
      email: 'receiver@example.invalid',
    },
  };
  const actor = account || labActors[actorKey];
  const canWrite = mode === 'lab' || (mode === 'operational' && actor.role !== 'viewer');
  const facilityName = (id: string) => n.facilities.find((f) => f.id === id)?.name || id,
    facilityCode = (id: string) => n.facilities.find((f) => f.id === id)?.code || id,
    medicineName = (id: string) => n.medicines.find((m) => m.id === id)?.name || id;
  const matches = (f: string) => facility === 'all' || f === facility;
  const risks = baseline.risks
    .filter(
      (r) =>
        matches(r.facilityId) &&
        (!query ||
          (medicineName(r.medicineId) + ' ' + facilityName(r.facilityId))
            .toLowerCase()
            .includes(query.toLowerCase())) &&
        (riskFilter === 'all' || r.risk === riskFilter),
    )
    .sort((a, b) =>
      sort === 'name'
        ? medicineName(a.medicineId).localeCompare(medicineName(b.medicineId))
        : (a.daysRemaining ?? 999) - (b.daysRemaining ?? 999) || a.id.localeCompare(b.id),
    );
  const expiry = baseline.expiry
    .filter(
      (b) =>
        matches(b.facilityId) &&
        (!query ||
          (medicineName(b.medicineId) + ' ' + b.lot).toLowerCase().includes(query.toLowerCase())),
    )
    .sort(
      (a, b) => b.potentialValue - a.potentialValue || a.expiryDate.localeCompare(b.expiryDate),
    );
  const candidates = data.redistribution.selected.filter(
    (c) =>
      (facility === 'all' || c.donor === facility || c.receiver === facility) &&
      (!query || medicineName(c.medicineId).toLowerCase().includes(query.toLowerCase())),
  );
  const inventory = n.batches.filter(
    (b) =>
      matches(b.facilityId) &&
      (!query ||
        (medicineName(b.medicineId) + ' ' + b.lot + ' ' + facilityName(b.facilityId))
          .toLowerCase()
          .includes(query.toLowerCase())),
  );
  const proposals = n.proposals.filter(
    (p) => facility === 'all' || p.donor === facility || p.receiver === facility,
  );
  function nav(next: string) {
    setSection(next);
    setQuery('');
    setPage(1);
    setMobileMenu(false);
    setFeedback(null);
    window.history.replaceState(
      null,
      '',
      `/${mode === 'operational' ? 'workspace' : mode}/${next === 'overview' ? '' : next}`,
    );
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  useEffect(() => {
    const saved = localStorage.getItem('medbridge-theme');
    if (saved === 'light' || saved === 'dark') setTheme(saved);
    setCollapsed(window.innerWidth < 1100);
  }, []);
  function changeTheme(next: string) {
    setTheme(next);
    localStorage.setItem('medbridge-theme', next);
  }
  function notify(message: string, error = false) {
    setFeedback({ message, error });
  }
  async function request(path: string, body: unknown) {
    const session = await fetch('/api/auth/session').then((r) => r.json());
    const response = await fetch('/api/' + path, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-csrf-token': session.csrf,
        'idempotency-key': crypto.randomUUID(),
      },
      body: JSON.stringify(body),
    });
    const result = await response.json();
    if (!response.ok) throw Error(result.message || 'Request failed.');
    return result;
  }
  async function reload() {
    if (mode === 'lab') {
      notify('Browser rehearsal is isolated. Reset it in Settings to reload the original fixture.');
      return;
    }
    setBusy(true);
    try {
      const response = await fetch('/api/' + (mode === 'demo' ? 'demo' : 'workspace'));
      const result = await response.json();
      if (!response.ok) throw Error(result.message);
      setData(result);
      notify('Intelligence refreshed from source records.');
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Refresh failed.', true);
    } finally {
      setBusy(false);
    }
  }
  async function mutate(command: TransferCommand) {
    setBusy(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 30));
      if (mode === 'lab') {
        setData(
          await computeInBrowser('transfer', {
            network: n,
            actor,
            command,
            now: new Date().toISOString(),
          }),
        );
      } else if (mode === 'operational') {
        if (command.type === 'create') {
          const { type: ignoredType, id: ignoredId, ...body } = command;
          void ignoredType;
          void ignoredId;
          await request('proposals', body);
        } else {
          await request(`proposals/${command.id}/${command.type}`, {
            version: command.version,
            ...(command.side ? { side: command.side } : {}),
          });
        }
        const response = await fetch('/api/workspace');
        if (!response.ok) throw Error('Action saved but refresh failed; retry refresh.');
        setData(await response.json());
      } else
        throw Error(
          'The public demo is read-only. Open the browser rehearsal to simulate actions.',
        );
      setCandidate(null);
      notify(
        `Simulated ${command.type === 'create' ? 'proposal submitted' : command.type + ' completed'}. Inventory and audit recalculated.`,
      );
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Action failed.', true);
    } finally {
      setBusy(false);
    }
  }
  async function explainRisk() {
    setBusy(true);
    setExplanation(null);
    try {
      const r = baseline.risks.find((r) => r.id === aiPair) || risks[0];
      if (!r) throw Error('Select a facility and medicine with inventory evidence.');
      if (mode === 'lab') {
        const digest = await crypto.subtle.digest(
          'SHA-256',
          new TextEncoder().encode(JSON.stringify({ revision: n.revision, r })),
        );
        setExplanation({
          ...decisionBrief(n, r),
          source: 'browser',
          evidenceHash: Array.from(new Uint8Array(digest))
            .map((x) => x.toString(16).padStart(2, '0'))
            .join(''),
        });
      } else if (mode === 'operational') {
        setExplanation(
          await request('ai/explain', { facilityId: r.facilityId, medicineId: r.medicineId }),
        );
      } else {
        const response = await fetch(
          `/api/demo-explanation?facility=${encodeURIComponent(r.facilityId)}&medicine=${encodeURIComponent(r.medicineId)}`,
        );
        if (!response.ok)
          throw Error('Explanation service unavailable. Review the canonical evidence below.');
        setExplanation(await response.json());
      }
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Explanation unavailable.', true);
    } finally {
      setBusy(false);
    }
  }
  function exportCsv(kind: string, rows: Record<string, unknown>[]) {
    const keys = Object.keys(rows[0] || {});
    const escape = (v: unknown) =>
      '"' +
      (/^[=+@\-\t\r]/.test(String(v ?? '')) ? "'" : '') +
      String(v ?? '').replace(/"/g, '""') +
      '"';
    const text = [
      keys.map(escape).join(','),
      ...rows.map((r) => keys.map((k) => escape(r[k])).join(',')),
    ].join('\r\n');
    const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `medbridge-${kind}-SIMULATED-${n.asOf}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Synthetic data exported.');
  }
  function table(headers: string[], rows: ReactNode[][]) {
    return (
      <div className="table-scroll responsive-records" tabIndex={0} aria-label="Records table">
        <table role="table">
          <thead>
            <tr role="row">
              {headers.map((h) => (
                <th key={h} scope="col" role="columnheader">
                  {h || <span className="sr-only">Actions</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((cells, i) => (
              <tr key={i} role="row">
                {cells.map((c, j) => (
                  <td key={j} role="cell" data-label={headers[j] || 'Actions'}>
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && (
          <Empty
            title="No matching records"
            text="Adjust the facility or search filters to see available data."
          />
        )}
      </div>
    );
  }
  function pager(total: number) {
    return (
      <div className="pagination">
        <span>
          Showing {total ? Math.min((page - 1) * 10 + 1, total) : 0}–{Math.min(page * 10, total)} of{' '}
          {total}
        </span>
        <div>
          <button
            className="icon-button"
            aria-label="Previous page"
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
          >
            <ChevronLeft size={17} />
          </button>
          <span>
            {page} / {Math.max(1, Math.ceil(total / 10))}
          </span>
          <button
            className="icon-button"
            aria-label="Next page"
            disabled={page * 10 >= total}
            onClick={() => setPage(page + 1)}
          >
            <ChevronRight size={17} />
          </button>
        </div>
      </div>
    );
  }
  const batchForm = (b: Batch) => {
    const { tenantId: ignoredTenant, reserved: ignoredReserved, ...row } = b;
    void ignoredTenant;
    void ignoredReserved;
    return row;
  };
  async function saveBatch(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!batchEdit) return;
    setBusy(true);
    try {
      const f = new FormData(e.currentTarget),
        row = {
          ...batchForm(batchEdit),
          facilityId: String(f.get('facilityId')),
          medicineId: String(f.get('medicineId')),
          lot: String(f.get('lot')),
          onHand: Number(f.get('onHand')),
          unitCost: Number(f.get('unitCost')),
          expiryDate: String(f.get('expiryDate')),
          status: String(f.get('status')) as Batch['status'],
        };
      if (
        !Number.isInteger(row.onHand) ||
        row.onHand < batchEdit.reserved ||
        !Number.isInteger(row.unitCost) ||
        row.unitCost < 0 ||
        !row.lot
      )
        throw Error(
          'Enter valid nonnegative whole quantities; committed inventory must remain reserved.',
        );
      if (mode === 'lab') {
        const changed = { ...row, tenantId: n.tenantId, reserved: batchEdit.reserved };
        const next = {
          ...n,
          batches: [...n.batches.filter((b) => b.id !== row.id), changed],
          revision: n.revision + 1,
          audit: [
            {
              id: crypto.randomUUID(),
              tenantId: n.tenantId,
              actor: actor.uid,
              action: 'inventory.saved',
              entityId: row.id,
              metadata: { facilityId: row.facilityId },
              createdAt: new Date().toISOString(),
            },
            ...n.audit,
          ],
        };
        setData(await computeInBrowser('payload', { network: next, source: data.source }));
      } else {
        await request('inventory/save', { batch: row, revision: n.revision });
        const response = await fetch('/api/workspace');
        setData(await response.json());
      }
      setBatchEdit(null);
      notify('Batch saved and intelligence recalculated.');
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Save failed.', true);
    } finally {
      setBusy(false);
    }
  }
  async function csvPreview() {
    setBusy(true);
    try {
      if (mode === 'lab') {
        const { parse } = await import('csv-parse/browser/esm/sync');
        const rows = parse(csv, { columns: true, skip_empty_lines: true, trim: true }) as Record<
          string,
          string
        >[];
        const errors: { row: number; message: string }[] = [];
        const valid: Batch[] = [];
        if (rows.length > 500) throw Error('Maximum 500 rows.');
        for (const [i, r] of rows.entries()) {
          const onHand = Number(r.onHand),
            unitCost = Number(r.unitCost);
          if (
            !r.id ||
            !r.lot ||
            !n.facilities.some((f) => f.id === r.facilityId) ||
            !n.medicines.some((m) => m.id === r.medicineId) ||
            !/^\d{4}-\d{2}-\d{2}$/.test(r.expiryDate) ||
            !Number.isInteger(onHand) ||
            onHand < 0 ||
            !Number.isInteger(unitCost) ||
            unitCost < 0 ||
            !['usable', 'quarantined'].includes(r.status)
          ) {
            errors.push({ row: i + 2, message: 'Invalid field or unknown facility/SKU.' });
            continue;
          }
          valid.push({
            id: r.id,
            tenantId: n.tenantId,
            facilityId: r.facilityId,
            medicineId: r.medicineId,
            lot: r.lot,
            expiryDate: r.expiryDate,
            onHand,
            reserved: 0,
            unitCost,
            status: r.status as Batch['status'],
          });
        }
        setPreview({ rows: valid, errors, revision: n.revision });
      } else setPreview(await request('inventory/import/preview', { csv }));
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Preview failed.', true);
    } finally {
      setBusy(false);
    }
  }
  async function csvCommit() {
    if (!preview || preview.errors.length) return;
    setBusy(true);
    try {
      if (mode === 'lab') {
        if (preview.revision !== n.revision) throw Error('Inventory changed. Preview again.');
        const ids = new Set(preview.rows.map((b) => b.id));
        if (ids.size !== preview.rows.length) throw Error('Duplicate batch IDs.');
        for (const b of preview.rows) {
          const old = n.batches.find((x) => x.id === b.id);
          if (
            old &&
            (old.reserved > 0 ||
              old.facilityId !== b.facilityId ||
              old.medicineId !== b.medicineId ||
              old.lot !== b.lot)
          )
            throw Error('Committed inventory or batch identity cannot be overwritten.');
        }
        setData(
          await computeInBrowser('payload', {
            network: {
              ...n,
              batches: [...n.batches.filter((b) => !ids.has(b.id)), ...preview.rows],
              revision: n.revision + 1,
              audit: [
                {
                  id: crypto.randomUUID(),
                  tenantId: n.tenantId,
                  actor: actor.uid,
                  action: 'inventory.imported',
                  entityId: n.tenantId,
                  metadata: { rows: preview.rows.length },
                  createdAt: new Date().toISOString(),
                },
                ...n.audit,
              ],
            },
            source: data.source,
          }),
        );
      } else {
        await request('inventory/import/commit', { token: preview.token });
        const response = await fetch('/api/workspace');
        setData(await response.json());
      }
      setImportOpen(false);
      setPreview(null);
      notify('Validated CSV committed.');
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Import failed.', true);
    } finally {
      setBusy(false);
    }
  }
  const focusRisk =
    baseline.risks.find(
      (r) => r.facilityId === (facility === 'all' ? 'fac-a' : facility) && r.medicineId === 'med-x',
    ) || risks[0];
  const viewedRisks = baseline.risks.filter((r) => matches(r.facilityId));
  const viewedExpiry = baseline.expiry.filter((b) => matches(b.facilityId) && !b.expired);
  const heading = titles[section] || titles.overview;
  return (
    <MotionConfig reducedMotion="user">
      <div className={'workspace theme-' + theme + (collapsed ? ' sidebar-collapsed' : '')}>
        <a className="skip-link" href="#workspace-main">
          Skip to main content
        </a>
        <aside className="sidebar" id="workspace-sidebar">
          <div className="sidebar-brand">
            <Brand compact={collapsed} />
          </div>
          <div className="workspace-selector">
            <span className="workspace-emblem">
              <Hospital size={17} />
            </span>
            <div>
              <strong>Western Region</strong>
              <span>Healthcare network</span>
            </div>
            <ChevronDown size={15} />
          </div>
          <span className="nav-label">INTELLIGENCE</span>
          <nav aria-label="Workspace navigation">
            {navigation.map(({ key, label, icon: Icon }, i) => (
              <div key={key}>
                {i === 6 && <span className="nav-label">OPERATIONS</span>}
                {i === 11 && <span className="nav-label">WORKSPACE</span>}
                <button
                  className={'nav-item ' + (section === key ? 'active' : '')}
                  onClick={() => nav(key)}
                  aria-label={label}
                  title={collapsed ? label : undefined}
                  aria-current={section === key ? 'page' : undefined}
                >
                  <Icon size={18} />
                  <span>{label}</span>
                  {key === 'risks' && <em>{baseline.critical}</em>}
                  {key === 'transfers' && baseline.pending > 0 && <em>{baseline.pending}</em>}
                </button>
              </div>
            ))}
          </nav>
          <div className="sidebar-bottom">
            <ShieldCheck size={18} />
            <div>
              <strong>Evidence, before action.</strong>
              <span>Every recommendation is traceable.</span>
            </div>
          </div>
          <button className="sidebar-profile" onClick={() => nav('settings')}>
            <span className="avatar">
              {mode === 'operational' ? actor.displayName.slice(0, 1) : 'D'}
            </span>
            <div>
              <strong>{mode === 'operational' ? actor.displayName : 'Demo workspace'}</strong>
              <span>
                {mode === 'demo'
                  ? 'Read-only access'
                  : mode === 'lab'
                    ? 'Isolated browser rehearsal'
                    : actor.role}
              </span>
            </div>
            <MoreHorizontal size={18} />
          </button>
        </aside>
        <div className="workspace-body">
          <header className="topbar">
            <div className="breadcrumbs">
              <button
                className="icon-button sidebar-collapse"
                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                aria-expanded={!collapsed}
                aria-controls="workspace-sidebar"
                onClick={() => setCollapsed(!collapsed)}
              >
                {collapsed ? <PanelLeftOpen size={20} /> : <PanelLeftClose size={20} />}
              </button>
              <button
                className="icon-button sidebar-menu"
                aria-label="Open navigation"
                onClick={() => setMobileMenu(true)}
              >
                <Menu size={21} />
              </button>
              <span>Workspace</span>
              <ChevronRight size={13} />
              <strong>{navigation.find((x) => x.key === section)?.label}</strong>
            </div>
            <div className="topbar-actions">
              <button
                className="workspace-search"
                onClick={() => setSearchOpen(true)}
                aria-label="Search workspace"
              >
                <Search size={17} />
                <span>Search workspace…</span>
                <kbd>⌕</kbd>
              </button>
              <span className="top-date">{date(n.asOf)}</span>
              <button
                className="icon-button"
                aria-label="Toggle color theme"
                aria-pressed={theme === 'dark'}
                onClick={() => changeTheme(theme === 'dark' ? 'light' : 'dark')}
              >
                {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
              </button>
              <button
                className="icon-button notification-button"
                aria-label="Open notifications"
                onClick={() => nav('notifications')}
              >
                <Bell size={18} />
                {n.notifications.some((x) => !x.readBy.includes(actor.uid)) && <i />}
              </button>
              <button
                className="avatar small"
                aria-label="Open profile"
                onClick={() => nav('settings')}
              >
                {mode === 'operational' ? actor.displayName.slice(0, 1) : 'D'}
              </button>
            </div>
          </header>
          <div className="simulation-bar">
            <span>
              <FlaskConical size={15} />
              <strong>
                {mode === 'lab'
                  ? 'BROWSER REHEARSAL'
                  : mode === 'demo'
                    ? 'SIMULATED WORKSPACE'
                    : 'SIMULATED OPERATIONS'}
              </strong>
              <span className="simulation-description">
                {mode === 'demo'
                  ? 'Synthetic data · read-only · no real-world actions'
                  : mode === 'lab'
                    ? 'Disposable synthetic state · simulated actors · no operational access'
                    : 'All supply-chain actions are simulated'}
              </span>
            </span>
            {mode === 'demo' ? (
              <Link href="/lab">
                Try the full workflow <ChevronRight size={14} />
              </Link>
            ) : mode === 'lab' ? (
              <Link href="/demo">
                Read-only demo <ChevronRight size={14} />
              </Link>
            ) : (
              <span>Human approval required</span>
            )}
          </div>
          <main id="workspace-main" className="workspace-main" tabIndex={-1}>
            <div className="page-heading">
              <div>
                <div className="page-overline">
                  {section === 'overview'
                    ? 'NETWORK INTELLIGENCE OVERVIEW'
                    : section === 'simulator'
                      ? 'COUNTERFACTUAL PLANNING'
                      : 'MEDBRIDGE INTELLIGENCE'}
                </div>
                <h1>{heading[0]}</h1>
                <p>{heading[1]}</p>
              </div>
              <div className="heading-actions">
                <Button
                  className="mobile-filter-button"
                  variant="secondary"
                  onClick={() => setFiltersOpen(true)}
                >
                  <SlidersHorizontal size={16} /> Filters
                  {facility !== 'all' && <span className="filter-count">1</span>}
                </Button>
                <label className="facility-filter">
                  <Hospital size={16} />
                  <select
                    aria-label="Filter by facility"
                    value={facility}
                    onChange={(e) => {
                      setFacility(e.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="all">All facilities</option>
                    {n.facilities.map((f) => (
                      <option key={f.id} value={f.id}>
                        Facility {f.code}
                      </option>
                    ))}
                  </select>
                </label>
                <Button
                  variant="secondary"
                  disabled={busy}
                  onClick={reload}
                  aria-label="Refresh intelligence"
                >
                  <RefreshCw size={16} className={busy ? 'spin' : ''} />
                  <span className="refresh-label">Refresh</span>
                </Button>
              </div>
            </div>
            {feedback && (
              <div
                className={'feedback ' + (feedback.error ? 'error' : 'success')}
                role={feedback.error ? 'alert' : 'status'}
              >
                {feedback.error ? <AlertTriangle size={18} /> : <CheckCircle2 size={18} />}
                <span>{feedback.message}</span>
                <button
                  aria-label="Dismiss message"
                  className="icon-button"
                  onClick={() => setFeedback(null)}
                >
                  <X size={16} />
                </button>
              </div>
            )}
            {mode === 'lab' && (
              <div className="actor-bar">
                <span>
                  <ShieldCheck size={17} /> Simulated actor
                </span>
                <select
                  aria-label="Simulated actor"
                  value={actorKey}
                  onChange={(e) => setActorKey(e.target.value)}
                >
                  <option value="coordinator">Network coordinator</option>
                  <option value="donor">Donor facility manager</option>
                  <option value="receiver">Receiver facility manager</option>
                </select>
                <small>
                  Browser role-play only. Production uses Firebase identities and facility scope.
                </small>
              </div>
            )}
            <motion.div
              className="section-transition"
              key={section}
              initial={{ opacity: 1, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24 }}
            >
              {section === 'overview' && (
                <>
                  <div className="metrics-row">
                    <Metric
                      label="Critical supply risks"
                      value={number(viewedRisks.filter((r) => r.risk === 'critical').length)}
                      icon={<Activity />}
                      color="rose"
                      sub="Within replenishment lead time"
                      onClick={() => {
                        nav('risks');
                        setRiskFilter('critical');
                      }}
                    />
                    <Metric
                      label="Projected stockout pairs"
                      value={number(viewedRisks.filter((r) => (r.shortage || 0) > 0).length)}
                      icon={<Boxes />}
                      color="amber"
                      sub="Across the next 30 days"
                      onClick={() => nav('risks')}
                    />
                    <Metric
                      label="Inventory value at risk"
                      value={money(sum(viewedExpiry.map((b) => b.potentialValue)))}
                      icon={<Clock3 />}
                      color="indigo"
                      sub={`${number(sum(viewedExpiry.map((b) => b.potentialWaste)))} units at expiry risk`}
                      onClick={() => nav('expiry')}
                    />
                    <Metric
                      label="Pending transfer proposals"
                      value={number(proposals.filter((p) => p.status === 'pending').length)}
                      icon={<ArrowDownUp />}
                      color="teal"
                      sub={`${data.redistribution.selected.length} feasible allocations available`}
                      onClick={() => nav('transfers')}
                    />
                  </div>
                  <div className="overview-grid">
                    <Panel
                      title="Supply outlook"
                      subtitle={`${focusRisk ? medicineName(focusRisk.medicineId) : 'Medicine'} · Facility ${focusRisk ? facilityCode(focusRisk.facilityId) : '—'} · daily FEFO projection`}
                      action={
                        <button
                          className="text-link"
                          onClick={() => {
                            setSelectedRisk(focusRisk);
                          }}
                        >
                          View evidence <ChevronRight size={14} />
                        </button>
                      }
                    >
                      <div className="outlook-heading">
                        <div>
                          <strong>
                            {focusRisk?.demand.daily === null
                              ? 'Unknown'
                              : focusRisk?.daysRemaining === null
                                ? '30+'
                                : number(focusRisk?.daysRemaining)}
                          </strong>
                          <span>days to first unmet demand</span>
                        </div>
                        <span className={'badge ' + (focusRisk?.risk || 'unknown')}>
                          {focusRisk?.demand.daily === null
                            ? 'Insufficient history'
                            : (focusRisk?.shortage || 0) > 0
                              ? 'Projected shortage'
                              : 'No shortage in horizon'}
                        </span>
                      </div>
                      {focusRisk && <ForecastChart risk={focusRisk} network={n} />}
                    </Panel>
                    <Panel
                      title="Connected facility network"
                      subtitle="Select a node to explore facility intelligence"
                      action={
                        <button
                          className="icon-button"
                          aria-label="Open network detail"
                          onClick={() => nav('facilities')}
                        >
                          <ArrowUpRight size={18} />
                        </button>
                      }
                    >
                      <NetworkGraph
                        network={n}
                        risks={baseline.risks}
                        candidates={data.redistribution.selected}
                        onSelect={(id) => {
                          setFacility(id);
                          nav('facilities');
                        }}
                      />
                    </Panel>
                  </div>
                  <div className="overview-bottom">
                    <Panel
                      title="Your next best actions"
                      subtitle="Prioritized from calculated supply risks"
                      action={
                        <button className="text-link" onClick={() => nav('risks')}>
                          View all <ChevronRight size={14} />
                        </button>
                      }
                    >
                      <div className="action-list">
                        {baseline.risks
                          .filter((r) => matches(r.facilityId) && (r.shortage || 0) > 0)
                          .sort((a, b) => (a.daysRemaining || 99) - (b.daysRemaining || 99))
                          .slice(0, 4)
                          .map((r) => (
                            <button
                              key={r.id}
                              className="action-row"
                              onClick={() => setSelectedRisk(r)}
                            >
                              <span className={'action-status ' + r.risk}>
                                <Activity size={17} />
                              </span>
                              <div>
                                <strong>Review {medicineName(r.medicineId)}</strong>
                                <span>
                                  Facility {facilityCode(r.facilityId)} · {number(r.shortage)}{' '}
                                  projected unmet units
                                </span>
                              </div>
                              <span className={'badge ' + r.risk}>{r.daysRemaining} days</span>
                              <ChevronRight size={16} />
                            </button>
                          ))}
                      </div>
                    </Panel>
                    <div className="impact-panel">
                      <span className="eyebrow">
                        <Sparkles size={16} />
                        PROJECTED REDISTRIBUTION IMPACT
                      </span>
                      <h3>A better balance is possible.</h3>
                      <div>
                        <strong>{number(impact.unmetUnitsAvoided)}</strong>
                        <span>unmet demand units potentially avoided</span>
                      </div>
                      <div className="impact-mini">
                        <span>
                          <b>{number(impact.expiryUnitsPotentiallySaved)}</b> expiry units
                          potentially saved
                        </span>
                        <span>
                          <b>{number(impact.coverageImprovement, 1)} days</b> average coverage
                          improvement
                        </span>
                      </div>
                      <button className="text-link" onClick={() => nav('reports')}>
                        Explore modeled impact <ChevronRight size={14} />
                      </button>
                      <small>Projected, not completed healthcare outcomes.</small>
                    </div>
                  </div>
                </>
              )}
              {(section === 'risks' || section === 'expiry' || section === 'inventory') && (
                <div className="toolbar">
                  <label className="search-field">
                    <Search size={17} />
                    <input
                      aria-label="Search records"
                      value={query}
                      onChange={(e) => {
                        setQuery(e.target.value);
                        setPage(1);
                      }}
                      placeholder={
                        section === 'inventory'
                          ? 'Search medicine, lot or facility…'
                          : 'Search medicine or facility…'
                      }
                    />
                  </label>
                  <div>
                    {section === 'risks' && (
                      <>
                        <select
                          aria-label="Filter by risk"
                          value={riskFilter}
                          onChange={(e) => {
                            setRiskFilter(e.target.value);
                            setPage(1);
                          }}
                        >
                          <option value="all">All risk levels</option>
                          {['critical', 'high', 'monitor', 'stable', 'unknown'].map((x) => (
                            <option key={x}>{x}</option>
                          ))}
                        </select>
                        <select
                          aria-label="Sort risk table"
                          value={sort}
                          onChange={(e) => setSort(e.target.value)}
                        >
                          <option value="urgency">Sort by urgency</option>
                          <option value="name">Sort by medicine</option>
                        </select>
                      </>
                    )}
                    {section === 'inventory' && (
                      <>
                        <Button
                          variant="secondary"
                          onClick={() => exportCsv('inventory', inventory.map(batchForm))}
                        >
                          <Download size={16} />
                          Export
                        </Button>
                        {canWrite && (
                          <>
                            <Button
                              variant="secondary"
                              onClick={() => {
                                setImportOpen(true);
                                setPreview(null);
                              }}
                            >
                              <Upload size={16} />
                              Import CSV
                            </Button>
                            <Button
                              onClick={() =>
                                setBatchEdit({
                                  id: 'batch-' + crypto.randomUUID(),
                                  tenantId: n.tenantId,
                                  facilityId: facility === 'all' ? n.facilities[0].id : facility,
                                  medicineId: n.medicines[0].id,
                                  lot: '',
                                  expiryDate: '2027-12-05',
                                  onHand: 0,
                                  reserved: 0,
                                  unitCost: 0,
                                  status: 'usable',
                                })
                              }
                            >
                              <Plus size={16} />
                              Add batch
                            </Button>
                          </>
                        )}
                      </>
                    )}
                  </div>
                </div>
              )}
              {section === 'risks' && (
                <Panel
                  title="Forecast risk register"
                  subtitle={`${risks.length} medicine–facility pairs · 30-day horizon · ${DEFAULTS.reserveDays}-day safety reserve`}
                >
                  {table(
                    [
                      'Medicine / SKU',
                      'Facility',
                      'Usable stock',
                      'Daily demand',
                      'Projected stockout',
                      'Lead time',
                      'Evidence',
                      'Risk',
                      '',
                    ],
                    risks.slice((page - 1) * 10, page * 10).map((r) => [
                      <MedicineCell key="m" n={n} id={r.medicineId} />,
                      <span key="f">Facility {facilityCode(r.facilityId)}</span>,
                      number(r.onHand),
                      number(r.demand.daily, 2),
                      date(r.stockoutDate),
                      r.leadDays === null ? 'Unknown' : `${r.leadDays} days`,
                      <span key="c" className="confidence">
                        {r.demand.confidence}
                      </span>,
                      <span key="r" className={'badge ' + r.risk}>
                        {r.risk}
                      </span>,
                      <button
                        key="a"
                        className="icon-button"
                        aria-label={`View evidence for ${medicineName(r.medicineId)} at Facility ${facilityCode(r.facilityId)}`}
                        onClick={() => setSelectedRisk(r)}
                      >
                        <Eye size={17} />
                      </button>,
                    ]),
                  )}
                  {pager(risks.length)}
                </Panel>
              )}
              {section === 'expiry' && (
                <>
                  <div className="metrics-row three">
                    <Metric
                      label="Potentially wasted units"
                      value={number(
                        sum(expiry.filter((b) => !b.expired).map((b) => b.potentialWaste)),
                      )}
                      icon={<Boxes />}
                      color="amber"
                      sub="Remaining units at modeled expiry"
                    />
                    <Metric
                      label="Estimated expiry value"
                      value={money(
                        sum(expiry.filter((b) => !b.expired).map((b) => b.potentialValue)),
                      )}
                      icon={<Clock3 />}
                      color="rose"
                      sub="Acquisition cost · integer minor currency"
                    />
                    <Metric
                      label="Expired inventory"
                      value={number(sum(expiry.filter((b) => b.expired).map((b) => b.onHand)))}
                      icon={<ShieldCheck />}
                      color="indigo"
                      sub="Excluded from usable inventory"
                    />
                  </div>
                  <Panel
                    title="Batch expiry and FEFO projection"
                    subtitle="Expiry date is the final usable day. Quarantined stock is excluded."
                  >
                    {table(
                      [
                        'Batch / medicine',
                        'Facility',
                        'Expiry / timeline',
                        'On hand',
                        'Expected use',
                        'Potential waste',
                        'Value at risk',
                        'Action',
                      ],
                      expiry.slice((page - 1) * 10, page * 10).map((b) => [
                        <div key="b">
                          <strong>{medicineName(b.medicineId)}</strong>
                          <small>{b.lot}</small>
                        </div>,
                        `Facility ${facilityCode(b.facilityId)}`,
                        <div key="d" className="expiry-time">
                          <span>{date(b.expiryDate)}</span>
                          <div className="expiry-track">
                            <i
                              style={{
                                width: `${Math.max(4, Math.min(100, 100 - b.daysToExpiry / 3))}%`,
                              }}
                            />
                          </div>
                        </div>,
                        number(b.onHand),
                        b.uncertain ? 'Unknown' : number(b.expectedConsumption),
                        b.outsideHorizon ? 'Outside horizon' : number(b.potentialWaste),
                        money(b.potentialValue),
                        <button
                          key="a"
                          className={
                            'badge ' +
                            (b.expired ? 'critical' : b.potentialWaste ? 'high' : 'stable')
                          }
                          onClick={() => {
                            nav('redistribution');
                            setFacility(b.facilityId);
                          }}
                        >
                          {b.expired
                            ? 'Quarantined'
                            : b.potentialWaste
                              ? 'Review transfer'
                              : 'Monitor'}
                          <ChevronRight size={12} />
                        </button>,
                      ]),
                    )}
                    {pager(expiry.length)}
                  </Panel>
                  <p className="caption">
                    At-risk estimates include all unconsumed units when demand is unknown; review
                    missing history before making an allocation.
                  </p>
                </>
              )}
              {section === 'redistribution' && (
                <>
                  <div className="toolbar">
                    <label className="search-field">
                      <Search size={17} />
                      <input
                        aria-label="Search redistribution recommendations"
                        value={query}
                        onChange={(e) => {
                          setQuery(e.target.value);
                          setPage(1);
                        }}
                        placeholder="Search medicine recommendations…"
                      />
                    </label>
                    <span className="caption">{candidates.length} feasible allocations</span>
                  </div>
                  <div className="section-alert">
                    <ShieldCheck size={20} />
                    <div>
                      <strong>Safety and feasibility before movement.</strong>
                      <p>
                        {data.redistribution.algorithm}. Proposed allocations are modeled
                        independently from confirmed inventory.
                      </p>
                    </div>
                  </div>
                  <div className="redistribution-grid">
                    <Panel
                      title="Recommended allocations"
                      subtitle={`${candidates.length} feasible candidates · ${money(data.redistribution.transportCost)} estimated route cost`}
                    >
                      <div className="allocation-list">
                        {candidates.slice((page - 1) * 10, page * 10).map((c) => (
                          <button
                            className="allocation-row"
                            key={c.id}
                            onClick={() => setCandidate(c)}
                          >
                            <span className="transfer-icon">
                              <Truck size={20} />
                            </span>
                            <div>
                              <strong>{medicineName(c.medicineId)}</strong>
                              <span>
                                Facility {facilityCode(c.donor)} <ChevronRight size={12} /> Facility{' '}
                                {facilityCode(c.receiver)} · {c.distanceKm} km estimated
                              </span>
                            </div>
                            <div className="allocation-quantity">
                              <strong>{c.quantity} units</strong>
                              <span>{c.avoidedShortage} unmet units avoided</span>
                            </div>
                            <ChevronRight size={17} />
                          </button>
                        ))}
                        {!candidates.length && (
                          <Empty
                            title="No feasible allocations"
                            text="Review the rejected alternatives or adjust the scenario constraints."
                          />
                        )}
                      </div>
                      {pager(candidates.length)}
                    </Panel>
                    <Panel
                      title="Proposed movement network"
                      subtitle="Synthetic routes and transport estimates"
                    >
                      <NetworkGraph network={n} risks={baseline.risks} candidates={candidates} />
                      <div className="panel-footnote">
                        Reserve and destination consumption checked for every selected batch.
                      </div>
                    </Panel>
                  </div>
                  <Panel
                    title="Rejected alternatives"
                    subtitle="Constraints remain visible even when a route cannot be recommended."
                  >
                    {table(
                      ['Donor', 'Receiver', 'Medicine', 'Constraint'],
                      data.redistribution.rejected
                        .filter(
                          (c) =>
                            facility === 'all' || c.donor === facility || c.receiver === facility,
                        )
                        .slice(0, 12)
                        .map((c) => [
                          `Facility ${facilityCode(c.donor)}`,
                          `Facility ${facilityCode(c.receiver)}`,
                          medicineName(c.medicineId),
                          c.reason,
                        ]),
                    )}
                  </Panel>
                </>
              )}
              {section === 'procurement' && (
                <>
                  <div className="metrics-row three">
                    <Metric
                      label="Baseline procurement estimate"
                      value={money(data.procurement.totalCost)}
                      icon={<Boxes />}
                      color="indigo"
                      sub="Confirmed receipts already included"
                    />
                    <Metric
                      label="After feasible redistribution"
                      value={money(data.procurementAfterRedistribution.totalCost)}
                      icon={<ArrowDownUp />}
                      color="teal"
                      sub="Counterfactual · proposals not confirmed"
                    />
                    <Metric
                      label="Available planning budget"
                      value={money(data.procurement.remainingBudget)}
                      icon={<ShieldCheck />}
                      color="amber"
                      sub="Synthetic INR budget"
                    />
                  </div>
                  <Panel
                    title="Residual demand and supplier recommendations"
                    subtitle="No real purchase orders are placed. Late supply cannot prevent earlier shortage."
                  >
                    {table(
                      [
                        'Medicine / facility',
                        'Supplier',
                        'Quantity / packs',
                        'Lead / arrival',
                        'Cost',
                        'Residual unmet',
                        'Constraints',
                      ],
                      data.procurement.orders
                        .filter((o) => matches(o.facilityId))
                        .map((o) => [
                          <div key="m">
                            <strong>{medicineName(o.medicineId)}</strong>
                            <small>Facility {facilityCode(o.facilityId)}</small>
                          </div>,
                          n.suppliers.find((s) => s.id === o.supplierId)?.name || 'Unavailable',
                          <div key="q">
                            <strong>{o.quantity} units</strong>
                            <small>
                              Pack {o.packSize} · MOQ {o.minOrder} · net need {o.netRequirement}
                            </small>
                          </div>,
                          <div key="a">
                            {date(o.arrival)}
                            <small>
                              {o.leadDays} days · needed {date(o.requiredBy)}
                            </small>
                          </div>,
                          money(o.cost),
                          number(o.residualShortage),
                          <div key="c">
                            <span className={'badge ' + (o.late ? 'high' : 'stable')}>
                              {o.late ? 'Arrives after stockout' : 'Within window'}
                            </span>
                            {o.budgetLimited && <small>Budget / capacity constrained</small>}
                          </div>,
                        ]),
                    )}
                  </Panel>
                </>
              )}
              {section === 'intelligence' && (
                <>
                  <div className="decision-header">
                    <span className="decision-emblem">
                      <BrainCircuit size={28} />
                    </span>
                    <div>
                      <h2>Evidence you can inspect. Reasoning you can follow.</h2>
                      <p>
                        Gemini explains verified calculations when configured. A deterministic
                        explanation is always available.
                      </p>
                    </div>
                  </div>
                  <div className="decision-grid">
                    <Panel title="Decision context" subtitle="Select a medicine–facility pair">
                      <label className="form-label">
                        Evidence scope
                        <select
                          value={aiPair}
                          onChange={(e) => {
                            setAiPair(e.target.value);
                            setExplanation(null);
                          }}
                        >
                          {baseline.risks
                            .filter((r) => matches(r.facilityId))
                            .map((r) => (
                              <option key={r.id} value={r.id}>
                                {medicineName(r.medicineId)} · Facility {facilityCode(r.facilityId)}{' '}
                                · {r.risk}
                              </option>
                            ))}
                        </select>
                      </label>
                      {(() => {
                        const r = baseline.risks.find((r) => r.id === aiPair) || risks[0];
                        const allocations = data.redistribution.selected.filter(
                          (c) => c.receiver === r?.facilityId && c.medicineId === r?.medicineId,
                        );
                        const after = data.analytics.after.risks.find((x) => x.id === r?.id);
                        return r ? (
                          <>
                            <div className="evidence-facts">
                              <Fact label="Usable stock" value={`${r.onHand} units`} />
                              <Fact
                                label="Daily demand / method"
                                value={`${number(r.demand.daily, 2)} · ${r.demand.method}`}
                              />
                              <Fact
                                label="Projected unmet demand"
                                value={`${number(r.shortage)} units`}
                              />
                              <Fact label="First unmet demand" value={date(r.stockoutDate)} />
                              <Fact label="Evidence confidence" value={r.demand.confidence} />
                              <Fact label="Safety stock" value={`${number(r.safetyStock)} units`} />
                              <Fact
                                label="Supplier lead time"
                                value={r.leadDays === null ? 'Unavailable' : `${r.leadDays} days`}
                              />
                            </div>
                            <h4>Expected impact of the feasible transfer plan</h4>
                            <div className="evidence-facts">
                              <Fact
                                label="Projected unmet units avoided"
                                value={
                                  r.shortage === null || after?.shortage == null
                                    ? 'Unknown'
                                    : `${Math.max(0, r.shortage - after.shortage)} units`
                                }
                              />
                              <Fact
                                label="Projected expiry units saved"
                                value={`${sum(allocations.map((c) => c.avoidedExpiry))} units`}
                              />
                              <Fact
                                label="Estimated transport cost"
                                value={money(sum(allocations.map((c) => c.cost)))}
                              />
                            </div>
                            <h4>Operational constraints</h4>
                            <ul>
                              {(allocations.length
                                ? [...new Set(allocations.flatMap((c) => c.reasons))]
                                : [
                                    'No feasible transfer is currently selected. Review supplier options and confirm demand history.',
                                  ]
                              ).map((reason) => (
                                <li key={reason}>{reason}</li>
                              ))}
                            </ul>
                            <p className="caption">
                              Assumptions: {DEFAULTS.horizon}-day projection as of {date(n.asOf)},{' '}
                              {DEFAULTS.reserveDays}-day donor reserve, unchanged modeled demand and
                              estimated travel conditions. Pending actions require revalidation.
                              Impacts are projected, not completed outcomes.
                            </p>
                          </>
                        ) : null;
                      })()}
                      <Button disabled={busy} onClick={explainRisk}>
                        {busy ? (
                          <LoaderCircle className="spin" size={17} />
                        ) : (
                          <Sparkles size={17} />
                        )}
                        Explain this decision
                      </Button>
                      <p className="caption">
                        {mode === 'lab'
                          ? 'Browser rehearsal explanations use the current synthetic inventory and deterministic calculations.'
                          : 'The model cannot approve actions or change records.'}
                      </p>
                    </Panel>
                    <Panel
                      title="Decision explanation"
                      subtitle="Canonical numbers above are authoritative"
                    >
                      <div className="ai-response" aria-live="polite">
                        {busy ? (
                          <div className="ai-skeleton">
                            <div className="skeleton" />
                            <div className="skeleton" />
                            <div className="skeleton" />
                            <span>Checking evidence and generating explanation…</span>
                          </div>
                        ) : explanation ? (
                          <>
                            <span className="badge stable">
                              {String(explanation.source) === 'gemini'
                                ? 'Gemini · schema validated'
                                : String(explanation.source) === 'browser'
                                  ? 'Deterministic rehearsal · current inventory'
                                  : 'Deterministic fallback · verified inputs'}
                            </span>
                            <h3>{String(explanation.summary)}</h3>
                            <h4>Supporting reasons</h4>
                            <ul>
                              {(explanation.causes as string[]).map((s) => (
                                <li key={s}>{s}</li>
                              ))}
                            </ul>
                            <h4>Recommended next action</h4>
                            <p>{String(explanation.recommendedAction).replaceAll('_', ' ')}</p>
                            <h4>Alternatives</h4>
                            <ul>
                              {(explanation.alternatives as string[]).map((s) => (
                                <li key={s}>{s}</li>
                              ))}
                            </ul>
                            <h4>Uncertainty and limitations</h4>
                            <p>{String(explanation.uncertainty)}</p>
                            <ul>
                              {(explanation.limitations as string[]).map((s) => (
                                <li key={s}>{s}</li>
                              ))}
                            </ul>
                            <details>
                              <summary>Evidence references and integrity hash</summary>
                              <p className="mono">
                                {(explanation.evidenceIds as string[]).join(' · ')}
                              </p>
                              <p className="mono">{String(explanation.evidenceHash)}</p>
                            </details>
                          </>
                        ) : (
                          <Empty
                            title="Start with the evidence"
                            text="Select a medicine and request an explanation. AI unavailability never disables the deterministic engines."
                            icon={<BrainCircuit size={32} />}
                          />
                        )}
                      </div>
                    </Panel>
                  </div>
                </>
              )}
              {section === 'facilities' && (
                <>
                  <Panel
                    title="Healthcare facility network"
                    subtitle="Locations are fictional and transportation estimates are simulated."
                    action={
                      <Button variant="secondary" onClick={() => setMapOpen(!mapOpen)}>
                        <MapPin size={16} />
                        {mapOpen ? 'Network diagram' : 'Geographic map'}
                      </Button>
                    }
                  >
                    {mapOpen ? (
                      <FacilityMap network={n} risks={baseline.risks} candidates={candidates} />
                    ) : (
                      <NetworkGraph
                        network={n}
                        risks={baseline.risks}
                        candidates={candidates}
                        onSelect={setFacility}
                      />
                    )}
                  </Panel>
                  <div className="facility-grid">
                    {n.facilities
                      .filter((f) => matches(f.id))
                      .map((f) => (
                        <div className="facility-card" key={f.id}>
                          <div className="facility-card-head">
                            <span className="facility-letter">{f.code}</span>
                            <span className="badge stable">Fictional facility</span>
                          </div>
                          <h3>{f.name}</h3>
                          <p>{f.kind}</p>
                          <Fact
                            label="Inventory / storage capacity"
                            value={`${number(sum(n.batches.filter((b) => b.facilityId === f.id).map((b) => b.onHand)))} / ${number(f.storageCapacity)} units`}
                          />
                          <Fact
                            label="Cold storage"
                            value={f.coldStorage ? 'Available' : 'Ambient only'}
                          />
                          <Fact
                            label="Critical risks"
                            value={number(
                              baseline.risks.filter(
                                (r) => r.facilityId === f.id && r.risk === 'critical',
                              ).length,
                            )}
                          />
                          <button
                            className="text-link"
                            onClick={() => {
                              setFacility(f.id);
                              nav('inventory');
                            }}
                          >
                            Inspect facility inventory <ChevronRight size={14} />
                          </button>
                        </div>
                      ))}
                  </div>
                  <Panel
                    title="Transportation constraint matrix"
                    subtitle="Configured route table remains available if maps cannot load."
                  >
                    {table(
                      [
                        'From',
                        'To',
                        'Distance',
                        'Travel time',
                        'Cost',
                        'Capacity',
                        'Storage',
                        'Status',
                      ],
                      n.routes
                        .filter(
                          (r) =>
                            facility === 'all' ||
                            r.fromFacility === facility ||
                            r.toFacility === facility,
                        )
                        .map((r) => [
                          `Facility ${facilityCode(r.fromFacility)}`,
                          `Facility ${facilityCode(r.toFacility)}`,
                          `${r.distanceKm} km`,
                          `${number(r.durationHours, 1)} h`,
                          money(r.cost),
                          `${r.capacity} units`,
                          r.storageClass,
                          <span
                            key="s"
                            className={'badge ' + (r.available ? 'stable' : 'critical')}
                          >
                            {r.available ? 'Available' : 'Blocked'}
                          </span>,
                        ]),
                    )}
                  </Panel>
                </>
              )}
              {section === 'inventory' && (
                <>
                  <Panel
                    title="Batch inventory register"
                    subtitle={`${inventory.length} batches · reserved quantities cannot be double allocated`}
                  >
                    {table(
                      [
                        'Medicine / SKU',
                        'Facility',
                        'Lot',
                        'Expiry',
                        'On hand',
                        'Reserved',
                        'Usable',
                        'Status',
                        '',
                      ],
                      inventory.slice((page - 1) * 10, page * 10).map((b) => [
                        <MedicineCell key="m" n={n} id={b.medicineId} />,
                        `Facility ${facilityCode(b.facilityId)}`,
                        b.lot,
                        date(b.expiryDate),
                        number(b.onHand),
                        number(b.reserved),
                        number(
                          b.expiryDate >= n.asOf && b.status === 'usable'
                            ? b.onHand - b.reserved
                            : 0,
                        ),
                        <span
                          key="s"
                          className={
                            'badge ' +
                            (b.expiryDate < n.asOf
                              ? 'critical'
                              : b.status === 'quarantined'
                                ? 'high'
                                : 'stable')
                          }
                        >
                          {b.expiryDate < n.asOf ? 'expired' : b.status}
                        </span>,
                        canWrite ? (
                          <button key="a" className="text-link" onClick={() => setBatchEdit(b)}>
                            Edit
                          </button>
                        ) : (
                          <span key="r" className="caption">
                            Read-only
                          </span>
                        ),
                      ]),
                    )}
                    {pager(inventory.length)}
                  </Panel>
                  {mode === 'demo' && (
                    <div className="section-alert">
                      <Eye size={18} />
                      <p>
                        This public dataset is read-only.{' '}
                        <Link href="/lab">Open the isolated rehearsal</Link> to try editing and CSV
                        import.
                      </p>
                    </div>
                  )}
                </>
              )}
              {section === 'transfers' && (
                <>
                  <div className="transfer-lifecycle">
                    {['Pending approvals', 'Approved', 'In transit', 'Received'].map((label, i) => (
                      <div key={label}>
                        <span>{i + 1}</span>
                        {label}
                        {i < 3 && <ChevronRight size={16} />}
                      </div>
                    ))}
                  </div>
                  {proposals.length ? (
                    <div className="proposal-list">
                      {proposals.map((p) => (
                        <Panel
                          key={p.id}
                          title={`${medicineName(p.medicineId)} · ${sum(p.lines.map((l) => l.quantity))} units`}
                          subtitle={`Facility ${facilityCode(p.donor)} to Facility ${facilityCode(p.receiver)} · version ${p.version}`}
                          action={
                            <span
                              className={
                                'badge ' +
                                (p.status === 'received'
                                  ? 'stable'
                                  : p.status === 'rejected'
                                    ? 'critical'
                                    : 'high')
                              }
                            >
                              {p.status.replace('_', ' ')}
                            </span>
                          }
                        >
                          <div className="proposal-detail">
                            <div>
                              <p className="mono">{p.id}</p>
                              <p>
                                {p.approvals.length} of 2 distinct approvals ·{' '}
                                {money(n.routes.find((r) => r.id === p.routeId)?.cost || 0)}{' '}
                                estimated route cost
                              </p>
                              <div className="approval-list">
                                {['donor', 'receiver'].map((side) => (
                                  <span
                                    key={side}
                                    className={
                                      'badge ' +
                                      (p.approvals.some((a) => a.side === side)
                                        ? 'stable'
                                        : 'monitor')
                                    }
                                  >
                                    {p.approvals.some((a) => a.side === side) ? (
                                      <Check size={14} />
                                    ) : (
                                      <Clock3 size={14} />
                                    )}{' '}
                                    {side}{' '}
                                    {p.approvals.some((a) => a.side === side)
                                      ? 'approved'
                                      : 'pending'}
                                  </span>
                                ))}
                              </div>
                            </div>
                            <div className="proposal-actions">
                              {canWrite && p.status === 'pending' && (
                                <>
                                  <Button
                                    variant="secondary"
                                    disabled={busy}
                                    onClick={() =>
                                      mutate({
                                        type: 'approve',
                                        id: p.id,
                                        version: p.version,
                                        side: 'donor',
                                      })
                                    }
                                  >
                                    Approve donor
                                  </Button>
                                  <Button
                                    variant="secondary"
                                    disabled={busy}
                                    onClick={() =>
                                      mutate({
                                        type: 'approve',
                                        id: p.id,
                                        version: p.version,
                                        side: 'receiver',
                                      })
                                    }
                                  >
                                    Approve receiver
                                  </Button>
                                </>
                              )}
                              {canWrite && p.status === 'approved' && (
                                <Button
                                  disabled={busy}
                                  onClick={() =>
                                    mutate({ type: 'dispatch', id: p.id, version: p.version })
                                  }
                                >
                                  <Truck size={16} />
                                  Simulate dispatch
                                </Button>
                              )}
                              {canWrite && p.status === 'in_transit' && (
                                <Button
                                  disabled={busy}
                                  onClick={() =>
                                    mutate({ type: 'receive', id: p.id, version: p.version })
                                  }
                                >
                                  <PackageCheck size={16} />
                                  Simulate receipt
                                </Button>
                              )}
                              {canWrite && ['pending', 'approved'].includes(p.status) && (
                                <>
                                  <Button
                                    variant="ghost"
                                    disabled={busy}
                                    onClick={() =>
                                      mutate({ type: 'reject', id: p.id, version: p.version })
                                    }
                                  >
                                    Reject
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    disabled={busy}
                                    onClick={() =>
                                      mutate({ type: 'cancel', id: p.id, version: p.version })
                                    }
                                  >
                                    Cancel
                                  </Button>
                                </>
                              )}
                              {p.status === 'received' && (
                                <Button variant="secondary" onClick={() => nav('audit')}>
                                  Inspect audit
                                </Button>
                              )}
                            </div>
                          </div>
                          <details>
                            <summary>Batch commitments and transfer evidence</summary>
                            <p className="mono">Evidence: {p.evidenceHash}</p>
                            {p.lines.map((l) => (
                              <p key={l.batchId}>
                                {n.batches.find((b) => b.id === l.batchId)?.lot} · {l.quantity}{' '}
                                units
                              </p>
                            ))}
                            <p>
                              Reservation expires:{' '}
                              {new Date(p.reservationExpiresAt).toLocaleString('en-IN', {
                                timeZone: 'Asia/Kolkata',
                              })}{' '}
                              IST
                            </p>
                          </details>
                        </Panel>
                      ))}
                    </div>
                  ) : (
                    <Panel title="No transfer proposals yet">
                      <Empty
                        title="Turn a feasible allocation into a reviewed decision"
                        text={
                          mode === 'demo'
                            ? 'The public demo cannot write proposals. Try the isolated browser rehearsal.'
                            : 'Start in Smart Redistribution, inspect an allocation and submit it for authorized review.'
                        }
                        icon={<Truck size={32} />}
                      />
                      <div className="empty-actions">
                        {mode === 'demo' ? (
                          <Link className="btn btn-primary" href="/lab/redistribution">
                            Open browser rehearsal
                          </Link>
                        ) : (
                          <Button onClick={() => nav('redistribution')}>
                            Find feasible allocations
                          </Button>
                        )}
                      </div>
                    </Panel>
                  )}
                </>
              )}
              {section === 'simulator' && (
                <div className="scenario-layout">
                  <Panel
                    title="Scenario assumptions"
                    subtitle="Controls never alter operational inventory"
                  >
                    <div className="scenario-controls">
                      {[
                        {
                          key: 'demandMultiplier',
                          label: 'Demand multiplier',
                          min: 0,
                          max: 3,
                          step: 0.1,
                          suffix: '×',
                        },
                        {
                          key: 'outbreakMultiplier',
                          label: 'Seasonal outbreak multiplier',
                          min: 1,
                          max: 3,
                          step: 0.1,
                          suffix: '×',
                        },
                        {
                          key: 'supplierDelayDays',
                          label: 'Supplier delay',
                          min: 0,
                          max: 30,
                          step: 1,
                          suffix: ' days',
                        },
                        {
                          key: 'transportDelayHours',
                          label: 'Transportation disruption',
                          min: 0,
                          max: 120,
                          step: 4,
                          suffix: ' hours',
                        },
                        {
                          key: 'budgetPercent',
                          label: 'Budget retained',
                          min: 0,
                          max: 100,
                          step: 5,
                          suffix: '%',
                        },
                        {
                          key: 'inventoryLossPercent',
                          label: 'Inventory loss',
                          min: 0,
                          max: 100,
                          step: 5,
                          suffix: '%',
                        },
                      ].map((c) => (
                        <label key={c.key} className="range-field">
                          <span>
                            {c.label}
                            <strong>
                              {scenario[c.key as keyof Scenario]}
                              {c.suffix}
                            </strong>
                          </span>
                          <input
                            type="range"
                            aria-label={c.label}
                            min={c.min}
                            max={c.max}
                            step={c.step}
                            value={scenario[c.key as keyof Scenario] as number}
                            onChange={(e) =>
                              setScenario({ ...scenario, [c.key]: Number(e.target.value) })
                            }
                          />
                        </label>
                      ))}
                      <label className="form-label">
                        Close a facility
                        <select
                          aria-label="Facility closure"
                          value={scenario.closedFacilities[0] || ''}
                          onChange={(e) =>
                            setScenario({
                              ...scenario,
                              closedFacilities: e.target.value ? [e.target.value] : [],
                            })
                          }
                        >
                          <option value="">All facilities open</option>
                          {n.facilities.map((f) => (
                            <option key={f.id} value={f.id}>
                              Facility {f.code}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="form-label">
                        Block a transportation route
                        <select
                          aria-label="Blocked route"
                          value={scenario.blockedRoutes[0] || ''}
                          onChange={(e) =>
                            setScenario({
                              ...scenario,
                              blockedRoutes: e.target.value ? [e.target.value] : [],
                            })
                          }
                        >
                          <option value="">Keep configured availability</option>
                          {n.routes.map((r) => (
                            <option key={r.id} value={r.id}>
                              {facilityCode(r.fromFacility)} to {facilityCode(r.toFacility)}
                            </option>
                          ))}
                        </select>
                      </label>
                      <Button
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            await new Promise((r) => setTimeout(r, 30));
                            const result =
                              mode === 'operational'
                                ? await request('simulations', scenario)
                                : await computeInBrowser('scenario', {
                                    network: n,
                                    config: scenario,
                                  });
                            setScenarioResult(result);
                            notify('Scenario computed. Operational inventory unchanged.');
                          } catch (e) {
                            notify(e instanceof Error ? e.message : 'Simulation failed.', true);
                          } finally {
                            setBusy(false);
                          }
                        }}
                      >
                        <FlaskConical size={16} />
                        {busy ? 'Computing scenario…' : 'Run scenario comparison'}
                      </Button>
                    </div>
                  </Panel>
                  <Panel
                    title="Before and after"
                    subtitle={`Same clock: ${date(n.asOf)} · data revision ${n.revision}`}
                  >
                    {scenarioResult ? (
                      <>
                        <div className="scenario-banner">
                          <FlaskConical />
                          Scenario results · projected, not observed
                        </div>
                        {table(
                          ['Metric', 'Baseline', 'Scenario', 'Change'],
                          [
                            {
                              label: 'Medicine–facility stockouts',
                              key: 'stockouts',
                              format: number,
                            },
                            { label: 'Unmet demand units', key: 'unmetUnits', format: number },
                            {
                              label: 'Average inventory coverage',
                              key: 'coverage',
                              format: (v: number) => number(v, 1) + ' days',
                            },
                            { label: 'Potential expiry value', key: 'atRiskValue', format: money },
                            {
                              label: 'Procurement estimate',
                              key: 'procurementCost',
                              format: money,
                            },
                            { label: 'Feasible allocations', key: 'opportunities', format: number },
                          ].map((row) => {
                            const b = Number(
                                scenarioResult.baseline[
                                  row.key as keyof typeof scenarioResult.baseline
                                ],
                              ),
                              s = Number(
                                scenarioResult.scenario[
                                  row.key as keyof typeof scenarioResult.scenario
                                ],
                              );
                            return [
                              row.label,
                              row.format(b),
                              row.format(s),
                              <span key="d" className={s > b ? 'text-amber' : 'text-teal'}>
                                {s - b > 0 ? '+' : ''}
                                {row.format(s - b)}
                              </span>,
                            ];
                          }),
                        )}
                        <h4>Assumptions and limitations</h4>
                        <ul className="assumption-list">
                          {scenarioResult.assumptions.map((s) => (
                            <li key={s}>{s}</li>
                          ))}
                        </ul>
                      </>
                    ) : (
                      <Empty
                        title="Explore a disruption, safely"
                        text="Adjust demand, transport, facility availability, budget or loss assumptions. Compare against exactly the same baseline."
                        icon={<FlaskConical size={36} />}
                      />
                    )}
                  </Panel>
                </div>
              )}
              {section === 'reports' && (
                <>
                  <div className="metrics-row three">
                    <Metric
                      label="Potential stockouts prevented"
                      value={number(impact.stockoutsPotentiallyPrevented)}
                      icon={<ShieldCheck />}
                      color="teal"
                      sub="Medicine–facility pairs with no remaining unmet demand"
                    />
                    <Metric
                      label="Projected shortage-days avoided"
                      value={number(impact.shortageDaysAvoided)}
                      icon={<Activity />}
                      color="indigo"
                      sub="Summed across medicine–facility pairs"
                    />
                    <Metric
                      label="Potential expiry savings"
                      value={money(impact.expiryValuePotentiallySaved)}
                      icon={<Clock3 />}
                      color="amber"
                      sub="Before transport costs · synthetic INR"
                    />
                  </div>
                  <Panel
                    title="Counterfactual intervention comparison"
                    subtitle="Same 30-day horizon, demand model, clock and starting inventory."
                    action={
                      <Button
                        variant="secondary"
                        onClick={() =>
                          exportCsv('impact', [
                            {
                              scenario: 'No action',
                              unmet: baseline.unmetUnits,
                              expiryUnits: baseline.atRiskUnits,
                            },
                            {
                              scenario: 'Redistribution',
                              unmet: data.analytics.after.unmetUnits,
                              expiryUnits: data.analytics.after.atRiskUnits,
                              transportCost: impact.transportCost,
                            },
                          ])
                        }
                      >
                        <Download size={16} />
                        Export report
                      </Button>
                    }
                  >
                    <ImpactComparison
                      baseline={baseline.unmetUnits}
                      redistributed={data.analytics.after.unmetUnits}
                      combined={data.procurementAfterRedistribution.residualUnmet}
                    />
                    {table(
                      [
                        'Measure',
                        'No action',
                        'Feasible redistribution',
                        'Redistribution + procurement',
                      ],
                      [
                        [
                          'Projected unmet units',
                          number(baseline.unmetUnits),
                          number(data.analytics.after.unmetUnits),
                          number(data.procurementAfterRedistribution.residualUnmet),
                        ],
                        [
                          'At-risk expiry units',
                          number(baseline.atRiskUnits),
                          number(data.analytics.after.atRiskUnits),
                          'Review model by batch',
                        ],
                        [
                          'Supply intervention cost',
                          money(0),
                          money(impact.transportCost),
                          money(
                            impact.transportCost + data.procurementAfterRedistribution.totalCost,
                          ),
                        ],
                        [
                          'Procurement-only unmet units',
                          number(data.procurement.residualUnmet),
                          '—',
                          '—',
                        ],
                        ['Procurement-only cost', money(data.procurement.totalCost), '—', '—'],
                        [
                          'Potential procurement reduction',
                          '—',
                          money(
                            data.procurement.totalCost -
                              data.procurementAfterRedistribution.totalCost,
                          ),
                          '—',
                        ],
                      ],
                    )}
                    <p className="caption">
                      Costs include modeled order acquisition and route costs. Savings do not imply
                      clinical outcomes. Pending proposals are not confirmed stock. Combined actions
                      are a counterfactual scenario.
                    </p>
                  </Panel>
                  <Panel
                    title="Forecast evaluation"
                    subtitle="Rolling one-day historical holdouts · last 14 valid observations, minimum training window 7"
                  >
                    <div className="evaluation-summary">
                      <Fact
                        label="Selected-model mean MAE"
                        value={number(
                          sum(
                            baseline.risks.map(
                              (r) =>
                                r.demand.scores.find((s) => s.method === r.demand.method)?.mae || 0,
                            ),
                          ) /
                            Math.max(
                              1,
                              baseline.risks.filter((r) => r.demand.observations >= 8).length,
                            ),
                          3,
                        )}
                      />
                      <Fact
                        label="Evaluated medicine–facility pairs"
                        value={number(
                          baseline.risks.filter((r) => r.demand.observations >= 8).length,
                        )}
                      />
                      <Fact label="Algorithm version" value="mb-fefo-1.0.0" />
                    </div>
                    {table(
                      [
                        'Medicine / facility',
                        'Selected model',
                        'MAE',
                        'WAPE',
                        'Holdouts',
                        'Confidence',
                      ],
                      baseline.risks
                        .filter((r) => matches(r.facilityId) && r.demand.observations >= 8)
                        .slice(0, 12)
                        .map((r) => {
                          const s = r.demand.scores.find((s) => s.method === r.demand.method)!;
                          return [
                            `${medicineName(r.medicineId)} · ${facilityCode(r.facilityId)}`,
                            s.method,
                            number(s.mae, 3),
                            s.wape === null
                              ? 'Undefined (zero demand)'
                              : number(s.wape * 100, 2) + '%',
                            number(s.holdouts),
                            r.demand.confidence,
                          ];
                        }),
                    )}
                    <p className="caption">
                      Method selection uses these holdouts; this is internal validation, not an
                      independent prospective accuracy estimate. Missing and censored observations
                      are excluded and flagged.
                    </p>
                  </Panel>
                </>
              )}
              {section === 'notifications' && (
                <Panel
                  title="Facility signals"
                  subtitle="Notifications are derived from synthetic supply records."
                >
                  <div className="notification-list">
                    {n.notifications
                      .filter((x) => !x.facilityId || matches(x.facilityId))
                      .map((notice) => (
                        <div key={notice.id} className="notification-row">
                          <span className="action-status high">
                            <Bell size={19} />
                          </span>
                          <div>
                            <h3>{notice.title}</h3>
                            <p>{notice.message}</p>
                            <small>
                              {date(notice.createdAt)} ·{' '}
                              {notice.readBy.includes(actor.uid) ? 'Read' : 'Unread'}
                            </small>
                          </div>
                          <Button
                            variant="secondary"
                            onClick={() => {
                              if (mode === 'demo' || !canWrite) {
                                nav('risks');
                                return;
                              }
                              if (mode === 'lab') {
                                setData({
                                  ...data,
                                  network: {
                                    ...n,
                                    notifications: n.notifications.map((x) =>
                                      x.id === notice.id
                                        ? { ...x, readBy: [...new Set([...x.readBy, actor.uid])] }
                                        : x,
                                    ),
                                  },
                                });
                                notify('Notification marked read in browser rehearsal.');
                              } else
                                request('notifications/read', { id: notice.id })
                                  .then(() => reload())
                                  .catch((e) => notify(e.message, true));
                            }}
                          >
                            {mode === 'demo' || !canWrite ? 'Review signal' : 'Mark read'}
                          </Button>
                        </div>
                      ))}
                    {baseline.risks
                      .filter((r) => r.risk === 'critical' && matches(r.facilityId))
                      .slice(0, 5)
                      .map((r) => (
                        <button
                          key={r.id}
                          className="action-row"
                          onClick={() => setSelectedRisk(r)}
                        >
                          <Activity size={18} />
                          <div>
                            <strong>
                              {medicineName(r.medicineId)} · Facility {facilityCode(r.facilityId)}
                            </strong>
                            <span>
                              First unmet demand {date(r.stockoutDate)} · {number(r.shortage)} units
                              projected unmet
                            </span>
                          </div>
                          <ChevronRight size={16} />
                        </button>
                      ))}
                  </div>
                </Panel>
              )}
              {section === 'audit' && (
                <Panel
                  title="Append-only audit history"
                  subtitle="Actual actor timestamps; synthetic inventory actions. Public seed history cannot be modified."
                  action={
                    <Button
                      variant="secondary"
                      onClick={() =>
                        exportCsv(
                          'audit',
                          n.audit.map((e) => ({ ...e, metadata: JSON.stringify(e.metadata) })),
                        )
                      }
                    >
                      <Download size={16} />
                      Export
                    </Button>
                  }
                >
                  <div className="audit-timeline">
                    {n.audit.map((event) => (
                      <div className="audit-event" key={event.id}>
                        <span className="audit-dot">
                          <FileClock size={17} />
                        </span>
                        <div>
                          <div>
                            <strong>{event.action.replaceAll('.', ' · ')}</strong>
                            <time>
                              {new Date(event.createdAt).toLocaleString('en-IN', {
                                timeZone: 'Asia/Kolkata',
                              })}{' '}
                              IST
                            </time>
                          </div>
                          <p>
                            {event.actor} <span>·</span>{' '}
                            <span className="mono">{event.entityId}</span>
                          </p>
                          <details>
                            <summary>Inspect recorded state</summary>
                            <pre>{JSON.stringify(event.metadata, null, 2)}</pre>
                          </details>
                        </div>
                      </div>
                    ))}
                  </div>
                </Panel>
              )}
              {section === 'settings' && (
                <div className="settings-grid">
                  <Panel
                    title="Profile & authorization"
                    subtitle="Access is resolved server-side in the operational workspace."
                  >
                    <div className="profile-heading">
                      <span className="avatar large">{actor.displayName.slice(0, 1)}</span>
                      <div>
                        <h3>{mode === 'demo' ? 'Public demo viewer' : actor.displayName}</h3>
                        <p>
                          {mode === 'demo' ? 'No authenticated operational access' : actor.email}
                        </p>
                      </div>
                    </div>
                    <Fact label="Workspace mode" value={mode} />
                    <Fact label="Role" value={mode === 'demo' ? 'Read-only viewer' : actor.role} />
                    <Fact label="Tenant" value={n.tenantId} />
                    <Fact label="Source" value={data.source} />
                    <Fact label="Fixed simulation clock" value={date(n.asOf)} />
                    <Fact label="Data revision" value={String(n.revision)} />
                    {mode === 'operational' ? (
                      <Button
                        variant="secondary"
                        onClick={async () => {
                          try {
                            const s = await fetch('/api/auth/session').then((r) => r.json());
                            await fetch('/api/auth/session', {
                              method: 'DELETE',
                              headers: { 'x-csrf-token': s.csrf },
                            });
                            const { firebaseClient } = await import('@/lib/auth/client');
                            const { signOut } = await import('firebase/auth');
                            await signOut(await firebaseClient());
                            router.replace('/');
                            router.refresh();
                          } catch {
                            notify('Logout failed. Retry when online.', true);
                          }
                        }}
                      >
                        <LogOut size={16} />
                        Sign out securely
                      </Button>
                    ) : (
                      <Link className="btn btn-secondary" href="/login">
                        Sign in with Google
                      </Link>
                    )}
                  </Panel>
                  <div>
                    <Panel title="Display preferences" subtitle="Saved only in this browser.">
                      <div className="theme-choices">
                        <button
                          className={theme === 'dark' ? 'selected' : ''}
                          aria-pressed={theme === 'dark'}
                        onClick={() => changeTheme('dark')}
                        >
                          <Moon />
                          Midnight
                        </button>
                        <button
                          className={theme === 'light' ? 'selected' : ''}
                          aria-pressed={theme === 'light'}
                        onClick={() => changeTheme('light')}
                        >
                          <Sun />
                          Light
                        </button>
                      </div>
                    </Panel>
                    <Panel
                      title="Simulation controls"
                      subtitle="Rehearsal reset never affects protected operational data."
                    >
                      {mode === 'lab' ? (
                        <>
                          <p>
                            Reset browser inventory, proposals and audit to the original fixture.
                            This cannot be undone in this rehearsal.
                          </p>
                          <Button variant="danger" onClick={() => setResetOpen(true)}>
                            <RefreshCw size={16} />
                            Reset browser rehearsal
                          </Button>
                        </>
                      ) : (
                        <>
                          <p>
                            The public demo is read-only. A disposable rehearsal supports isolated
                            inventory and actor workflows.
                          </p>
                          <Link className="btn btn-secondary" href="/lab">
                            Open browser rehearsal
                          </Link>
                        </>
                      )}
                    </Panel>
                  </div>
                </div>
              )}
            </motion.div>
            <footer className="workspace-footer">
              <span>
                <ShieldCheck size={14} /> Supply-chain decision support. No clinical guidance.
              </span>
              <span>
                Simulated data · as of {date(n.asOf)} · revision {n.revision}
              </span>
            </footer>
          </main>
        </div>
        <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
          {[
            { key: 'overview', label: 'Overview', icon: LayoutDashboard },
            { key: 'risks', label: 'Risks', icon: Activity },
            { key: 'inventory', label: 'Inventory', icon: PackageCheck },
            { key: 'transfers', label: 'Transfers', icon: Truck },
          ].map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              className={section === key ? 'active' : ''}
              aria-current={section === key ? 'page' : undefined}
              onClick={() => nav(key)}
            >
              <Icon size={20} />
              <span>{label}</span>
            </button>
          ))}
          <button
            onClick={() => setMobileMenu(true)}
            aria-haspopup="dialog"
            aria-expanded={mobileMenu}
            className={
              !['overview', 'risks', 'inventory', 'transfers'].includes(section) ? 'active' : ''
            }
          >
            <MoreHorizontal size={20} />
            <span>More</span>
          </button>
        </nav>
        <Modal
          open={mobileMenu}
          onClose={() => setMobileMenu(false)}
          title="Your workspace"
          description="All your intelligence and operations, in one place."
        >
          <nav className="more-navigation" aria-label="All workspace destinations">
            {navigation.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                className={section === key ? 'active' : ''}
                onClick={() => nav(key)}
                aria-current={section === key ? 'page' : undefined}
              >
                <Icon size={22} />
                <span>{label}</span>
                <ChevronRight size={16} />
              </button>
            ))}
          </nav>
        </Modal>
        <Modal
          open={searchOpen}
          onClose={() => setSearchOpen(false)}
          title="Find your next step"
          description="Search workspace pages, medicines and facilities."
        >
          <label className="search-field command-search">
            <Search size={19} />
            <input
              data-autofocus="true"
              aria-label="Search workspace pages and medicines"
              placeholder="Try inventory, Medicine X, or Facility A…"
              value={navigationQuery}
              onChange={(e) => setNavigationQuery(e.target.value)}
            />
          </label>
          <div className="search-results">
            {navigation
              .filter((item) => item.label.toLowerCase().includes(navigationQuery.toLowerCase()))
              .map(({ key, label, icon: Icon }) => (
                <button
                  key={key}
                  onClick={() => {
                    nav(key);
                    setSearchOpen(false);
                  }}
                >
                  <Icon size={19} />
                  <span>{label}</span>
                  <ArrowUpRight size={16} />
                </button>
              ))}
            {navigationQuery.trim() &&
              n.medicines
                .filter((m) =>
                  (m.name + ' ' + m.sku).toLowerCase().includes(navigationQuery.toLowerCase()),
                )
                .slice(0, 6)
                .map((m) => (
                  <button
                    key={m.id}
                    onClick={() => {
                      nav('inventory');
                      setQuery(m.name);
                      setSearchOpen(false);
                    }}
                  >
                    <PackageCheck size={19} />
                    <span>
                      {m.name}
                      <small>
                        {m.strength} · {m.sku}
                      </small>
                    </span>
                    <ArrowUpRight size={16} />
                  </button>
                ))}
            {navigationQuery.trim() &&
              n.facilities
                .filter((f) =>
                  (f.name + ' Facility ' + f.code)
                    .toLowerCase()
                    .includes(navigationQuery.toLowerCase()),
                )
                .map((f) => (
                  <button
                    key={f.id}
                    onClick={() => {
                      nav('facilities');
                      setFacility(f.id);
                      setSearchOpen(false);
                    }}
                  >
                    <Hospital size={19} />
                    <span>
                      {f.name}
                      <small>Facility {f.code}</small>
                    </span>
                    <ArrowUpRight size={16} />
                  </button>
                ))}
            {navigationQuery.trim() &&
              !navigation.some((item) =>
                item.label.toLowerCase().includes(navigationQuery.toLowerCase()),
              ) &&
              !n.medicines.some((m) =>
                (m.name + ' ' + m.sku).toLowerCase().includes(navigationQuery.toLowerCase()),
              ) &&
              !n.facilities.some((f) =>
                (f.name + ' Facility ' + f.code)
                  .toLowerCase()
                  .includes(navigationQuery.toLowerCase()),
              ) && (
                <Empty
                  title="No matching results"
                  text="Try a page name, medicine, SKU or facility."
                />
              )}
          </div>
        </Modal>
        <Modal
          open={filtersOpen}
          onClose={() => setFiltersOpen(false)}
          title="Refine your view"
          description="Filters apply to the current workspace section."
        >
          <label className="form-label">
            Facility
            <select
              aria-label="Mobile filter by facility"
              value={facility}
              onChange={(e) => {
                setFacility(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">All facilities</option>
              {n.facilities.map((f) => (
                <option key={f.id} value={f.id}>
                  Facility {f.code}
                </option>
              ))}
            </select>
          </label>
          {section === 'risks' && (
            <>
              <label className="form-label">
                Risk level
                <select
                  value={riskFilter}
                  onChange={(e) => {
                    setRiskFilter(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="all">All risk levels</option>
                  {['critical', 'high', 'monitor', 'stable', 'unknown'].map((level) => (
                    <option key={level}>{level}</option>
                  ))}
                </select>
              </label>
              <label className="form-label">
                Sort by
                <select value={sort} onChange={(e) => setSort(e.target.value)}>
                  <option value="urgency">Urgency</option>
                  <option value="name">Medicine name</option>
                </select>
              </label>
            </>
          )}
          <div className="modal-actions">
            <Button onClick={() => setFiltersOpen(false)}>
              Show results <Check size={16} />
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setFacility('all');
                setRiskFilter('all');
                setSort('urgency');
                setPage(1);
              }}
            >
              Reset filters
            </Button>
          </div>
        </Modal>
        <Modal
          open={!!selectedRisk}
          onClose={() => setSelectedRisk(null)}
          title={
            selectedRisk
              ? `${medicineName(selectedRisk.medicineId)} · Facility ${facilityCode(selectedRisk.facilityId)}`
              : 'Forecast evidence'
          }
          description="Every projection traces to observations, batches, receipts and explicit assumptions."
          wide
        >
          {selectedRisk && (
            <>
              <div className="drawer-kpis">
                <Fact label="Usable on hand" value={number(selectedRisk.onHand)} />
                <Fact label="Daily demand" value={number(selectedRisk.demand.daily, 3)} />
                <Fact label="Projected stockout" value={date(selectedRisk.stockoutDate)} />
                <Fact
                  label="Unmet units / safety reserve"
                  value={`${number(selectedRisk.shortage)} / ${number(selectedRisk.safetyStock)}`}
                />
              </div>
              <ForecastChart risk={selectedRisk} network={n} />
              <h3>Observed consumption</h3>
              <DemandHistory risk={selectedRisk} network={n} />
              <div className="evidence-formula">
                <h4>Calculation evidence</h4>
                <p>
                  EWMA: d[t] = 0.35 × x[t] + 0.65 × d[t−1]. Initial value is the first valid
                  observation.
                </p>
                <Fact
                  label="EWMA / selected baseline"
                  value={`${number(selectedRisk.demand.weightedDaily, 3)} / ${selectedRisk.demand.method}`}
                />
                <Fact
                  label="7-day / 28-day means"
                  value={`${number(selectedRisk.demand.mean7, 3)} / ${number(selectedRisk.demand.mean28, 3)}`}
                />
                <Fact
                  label="Observations / missing / censored"
                  value={`${selectedRisk.demand.observations} / ${selectedRisk.demand.missingDays} / ${selectedRisk.demand.censoredDays}`}
                />
                <p>
                  Demand uses cumulative integer rounding. Each day: confirmed inbound, remove
                  expired stock, consume earliest-expiry batches, record unmet demand. Expiry date
                  is the last usable day. Reserved stock is excluded from available supply.
                </p>
                <p>
                  {selectedRisk.demand.uncertainty.kind} · daily lower{' '}
                  {number(selectedRisk.demand.uncertainty.low, 2)} / upper{' '}
                  {number(selectedRisk.demand.uncertainty.high, 2)}. Not a guaranteed interval.
                </p>
              </div>
              <h4>Inbound timeline</h4>
              {n.receipts
                .filter(
                  (r) =>
                    r.facilityId === selectedRisk.facilityId &&
                    r.medicineId === selectedRisk.medicineId,
                )
                .map((r) => (
                  <p key={r.id}>
                    {date(r.expectedAt)} · {r.quantity} units · {r.status} (
                    {r.status === 'delayed' ? 'excluded from baseline' : 'confirmed only'})
                  </p>
                ))}
              <details>
                <summary>Input record IDs and model validation</summary>
                <p className="mono">{selectedRisk.evidenceIds.join(' · ')}</p>
                <pre>{JSON.stringify(selectedRisk.demand.scores, null, 2)}</pre>
              </details>
              <div className="modal-actions">
                <Button
                  onClick={() => {
                    setSelectedRisk(null);
                    nav('redistribution');
                  }}
                >
                  Review feasible redistribution
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => {
                    setAiPair(selectedRisk.id);
                    setSelectedRisk(null);
                    nav('intelligence');
                  }}
                >
                  Explain decision
                </Button>
              </div>
            </>
          )}
        </Modal>
        <Modal
          open={!!candidate}
          onClose={() => setCandidate(null)}
          title="Review proposed allocation"
          description="Constraint-checked recommendation. Submission reserves stock; two distinct approvals are required."
          wide
        >
          {candidate && (
            <>
              <div className="candidate-title">
                <span className="transfer-icon">
                  <Truck />
                </span>
                <div>
                  <h3>
                    {medicineName(candidate.medicineId)} · {candidate.quantity} units
                  </h3>
                  <p>
                    Facility {facilityCode(candidate.donor)} to Facility{' '}
                    {facilityCode(candidate.receiver)}
                  </p>
                </div>
                <span className="badge stable">Feasible</span>
              </div>
              <div className="candidate-evidence">
                <Fact
                  label="Batch lot"
                  value={
                    n.batches.find((b) => b.id === candidate.batchId)?.lot || candidate.batchId
                  }
                />
                <Fact
                  label="Expiry · last usable day"
                  value={date(n.batches.find((b) => b.id === candidate.batchId)?.expiryDate)}
                />
                <Fact
                  label="Estimated arrival"
                  value={`${date(candidate.arrivalDate)} · ${number(candidate.durationHours, 1)} h`}
                />
                <Fact
                  label="Distance / estimated cost"
                  value={`${candidate.distanceKm} km / ${money(candidate.cost)}`}
                />
                <Fact
                  label="Donor ending stock / required reserve"
                  value={`${candidate.donorReserveAfter} / ${candidate.requiredReserve} units`}
                />
                <Fact
                  label="Receiver unmet demand before / after"
                  value={`${candidate.receiverBefore} / ${candidate.receiverAfter} units`}
                />
                <Fact
                  label="Potential expiry units saved"
                  value={String(candidate.avoidedExpiry)}
                />
              </div>
              <ul className="constraint-checks">
                {candidate.reasons.map((r) => (
                  <li key={r}>
                    <CheckCircle2 size={17} />
                    {r}
                  </li>
                ))}
              </ul>
              <p className="caption">
                Arrival, cost and locations are simulated. Ranking uses a greedy heuristic. All
                constraints are revalidated at submission, approval and dispatch.
              </p>
              <div className="modal-actions">
                {mode === 'demo' ? (
                  <Link className="btn btn-primary" href="/lab/redistribution">
                    Try proposal workflow in browser rehearsal
                  </Link>
                ) : (
                  <Button
                    disabled={busy}
                    onClick={() =>
                      mutate({
                        type: 'create',
                        id: crypto.randomUUID(),
                        donor: candidate.donor,
                        receiver: candidate.receiver,
                        medicineId: candidate.medicineId,
                        batchId: candidate.batchId,
                        routeId: candidate.routeId,
                        quantity: candidate.quantity,
                        revision: n.revision,
                        evidenceHash: `${candidate.id}:revision-${n.revision}`,
                      })
                    }
                  >
                    {busy ? <LoaderCircle className="spin" size={16} /> : <ShieldCheck size={16} />}
                    Submit for simulated approval
                  </Button>
                )}
                <Button variant="secondary" onClick={() => setCandidate(null)}>
                  Close review
                </Button>
              </div>
            </>
          )}
        </Modal>
        <Modal
          open={!!batchEdit}
          onClose={() => setBatchEdit(null)}
          title={batchEdit?.lot ? 'Edit inventory batch' : 'Add inventory batch'}
          description="Whole dispensing units and integer minor currency units. Existing lot identity is fixed."
        >
          {batchEdit && (
            <form className="batch-form" onSubmit={saveBatch}>
              <label className="form-label">
                Facility
                <select
                  name="facilityId"
                  defaultValue={batchEdit.facilityId}
                  disabled={!!batchEdit.lot}
                >
                  {n.facilities.map((f) => (
                    <option key={f.id} value={f.id}>
                      Facility {f.code}
                    </option>
                  ))}
                </select>
                {batchEdit.lot && (
                  <input type="hidden" name="facilityId" value={batchEdit.facilityId} />
                )}
              </label>
              <label className="form-label">
                Medicine
                <select
                  name="medicineId"
                  defaultValue={batchEdit.medicineId}
                  disabled={!!batchEdit.lot}
                >
                  {n.medicines.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} {m.strength}
                    </option>
                  ))}
                </select>
                {batchEdit.lot && (
                  <input type="hidden" name="medicineId" value={batchEdit.medicineId} />
                )}
              </label>
              <label className="form-label">
                Lot identifier
                <input
                  name="lot"
                  defaultValue={batchEdit.lot}
                  required
                  maxLength={100}
                  readOnly={!!batchEdit.lot}
                />
              </label>
              <div className="form-grid">
                <label className="form-label">
                  On-hand units
                  <input
                    name="onHand"
                    type="number"
                    min={batchEdit.reserved}
                    step="1"
                    defaultValue={batchEdit.onHand}
                    required
                  />
                </label>
                <label className="form-label">
                  Unit cost (paise)
                  <input
                    name="unitCost"
                    type="number"
                    min="0"
                    step="1"
                    defaultValue={batchEdit.unitCost}
                    required
                  />
                </label>
              </div>
              <label className="form-label">
                Expiry date (last usable day)
                <input type="date" name="expiryDate" defaultValue={batchEdit.expiryDate} required />
              </label>
              <label className="form-label">
                Status
                <select name="status" defaultValue={batchEdit.status}>
                  <option value="usable">Usable</option>
                  <option value="quarantined">Quarantined</option>
                </select>
              </label>
              <Button type="submit" disabled={busy}>
                Save batch and recalculate
              </Button>
            </form>
          )}
        </Modal>
        <Modal
          open={importOpen}
          onClose={() => setImportOpen(false)}
          title="Import batch inventory"
          description="Preview validates fields, scope, identities and revision before a commit. Maximum 500 rows."
          wide
        >
          <p className="caption">
            Columns: id,facilityId,medicineId,lot,expiryDate,onHand,unitCost,status
          </p>
          <textarea
            className="csv-input"
            aria-label="CSV inventory data"
            value={csv}
            onChange={(e) => {
              setCsv(e.target.value);
              setPreview(null);
            }}
            placeholder="id,facilityId,medicineId,lot,expiryDate,onHand,unitCost,status"
          />
          <div className="modal-actions">
            <Button variant="secondary" disabled={busy || !csv.trim()} onClick={csvPreview}>
              Validate and preview
            </Button>
            {preview && (
              <Button
                disabled={busy || preview.errors.length > 0 || preview.rows.length === 0}
                onClick={csvCommit}
              >
                Commit {preview.rows.length} validated rows
              </Button>
            )}
          </div>
          {preview && (
            <div className="import-results">
              <p>
                {preview.rows.length} valid rows · {preview.errors.length} errors · revision{' '}
                {preview.revision}
              </p>
              {preview.errors.map((e) => (
                <p key={e.row} className="text-rose">
                  Row {e.row}: {e.message}
                </p>
              ))}
              {table(
                ['Lot', 'Facility', 'Medicine', 'Units'],
                preview.rows
                  .slice(0, 10)
                  .map((b) => [b.lot, b.facilityId, b.medicineId, String(b.onHand)]),
              )}
            </div>
          )}
        </Modal>
        <Modal
          open={resetOpen}
          onClose={() => setResetOpen(false)}
          title="Reset browser rehearsal?"
          description="This replaces only disposable browser inventory, proposals and audit with the original synthetic fixture."
        >
          <div className="modal-actions">
            <Button
              variant="danger"
              onClick={() => {
                setData(initial);
                setScenarioResult(null);
                setResetOpen(false);
                setActorKey('coordinator');
                notify('Browser rehearsal reset to the original fixture.');
              }}
            >
              Reset rehearsal
            </Button>
            <Button variant="secondary" onClick={() => setResetOpen(false)}>
              Keep current rehearsal
            </Button>
          </div>
        </Modal>
      </div>
    </MotionConfig>
  );
}
function Panel({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {action}
      </div>
      <div className="panel-content">{children}</div>
    </section>
  );
}
function Metric({
  label,
  value,
  icon,
  color,
  sub,
  onClick,
}: {
  label: string;
  value: string;
  icon: ReactNode;
  color: string;
  sub: string;
  onClick?: () => void;
}) {
  const content = (
    <>
      <div className="metric-top">
        <span>{label}</span>
        <span className={'metric-icon ' + color}>{icon}</span>
      </div>
      <strong className="metric-value">
        <Counter value={value} />
      </strong>
      <span className="metric-sub">{sub}</span>
    </>
  );
  return onClick ? (
    <button className={'metric-card metric-' + color} onClick={onClick}>
      {content}
    </button>
  ) : (
    <div className={'metric-card metric-' + color}>{content}</div>
  );
}
function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="fact">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}
function MedicineCell({ n, id }: { n: Network; id: string }) {
  const m = n.medicines.find((m) => m.id === id);
  return (
    <div className="medicine-cell">
      <strong>{m?.name || id}</strong>
      <small>
        {m?.strength} · {m?.form} <span>{m?.sku}</span>
      </small>
    </div>
  );
}
function Empty({ title, text, icon }: { title: string; text: string; icon?: ReactNode }) {
  return (
    <div className="empty-state">
      {icon || <Search size={28} />}
      <h3>{title}</h3>
      <p>{text}</p>
    </div>
  );
}

function Counter({ value }: { value: string }) {
  const ref = useRef<HTMLSpanElement>(null),
    reduced = useReducedMotion();
  useEffect(() => {
    const target = Number(value.replace(/[^0-9.-]/g, ''));
    if (reduced || !Number.isFinite(target)) return;
    const start = performance.now();
    let frame = 0;
    const tick = () => {
      const progress = Math.min(1, (performance.now() - start) / 220);
      if (ref.current)
        ref.current.textContent =
          progress === 1
            ? value
            : (value.includes('₹') ? '₹' : '') +
              number(Math.round(target * (1 - (1 - progress) ** 3)));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, reduced]);
  return <span ref={ref}>{value}</span>;
}
