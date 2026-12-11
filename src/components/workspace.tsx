'use client';
import { LanguageSwitcher } from './language-switcher';
import { useLocale } from '@/components/locale-provider';
import { useState, useEffect, useEffectEvent, useRef, type ReactNode } from 'react';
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
  Printer,
  Radio,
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
import { Actor, Batch, Facility, Network, Proposal, DEFAULTS, sum } from '@/lib/domain';
import { subscribeTenantUpdates } from '@/lib/realtime';
import { WorkspaceTeamPanel, type OrgMembership } from './workspace-team-panel';
import {
  ConsumptionModal,
  FacilityModal,
  MedicineModal,
  RouteModal,
  SupplierOfferModal,
  TransferManifestModal,
} from './workspace-ops-modals';
import type { WorkspacePayload } from '@/lib/compute/payload';
import { computeInBrowser } from '@/lib/compute/browser';
import { localizedDecisionBrief } from '@/lib/i18n/decision';
import { Forecast } from '@/lib/compute/stockout';
import { Candidate } from '@/lib/compute/redistribution';
import type { TransferCommand } from '@/lib/services/transfers';
import { type whatIf, type Scenario, scenarioSchema } from '@/lib/compute/simulation';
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
export function Workspace({
  initial,
  mode,
  initialSection = 'overview',
  actor: account,
  organizations = [],
}: {
  initial: WorkspacePayload;
  mode: 'demo' | 'lab' | 'operational';
  initialSection?: string;
  actor?: Actor;
  organizations?: OrgMembership[];
}) {
  const { t, display, language, locale, number, money, date } = useLocale();

  const navigation = [
    { key: 'overview', label: t('workspace.networkOverview'), icon: LayoutDashboard },
    { key: 'risks', label: t('landing.stockoutIntelligence'), icon: Activity },
    { key: 'expiry', label: t('landing.expiryIntelligence'), icon: Clock3 },
    { key: 'redistribution', label: t('landing.smartRedistribution'), icon: ArrowDownUp },
    { key: 'procurement', label: t('landing.procurementPlanning'), icon: Boxes },
    { key: 'intelligence', label: t('workspace.aiDecisionCenter'), icon: BrainCircuit },
    { key: 'facilities', label: t('workspace.facilityNetwork'), icon: Hospital },
    { key: 'inventory', label: t('workspace.medicineInventory'), icon: PackageCheck },
    { key: 'transfers', label: t('workspace.transferProposals'), icon: Truck },
    { key: 'simulator', label: t('workspace.whatIfSimulator'), icon: FlaskConical },
    { key: 'reports', label: t('workspace.reportsAnalytics'), icon: BarChart3 },
    { key: 'notifications', label: t('workspace.notifications'), icon: Bell },
    { key: 'audit', label: t('workspace.auditHistory'), icon: FileClock },
    { key: 'settings', label: t('workspace.settingsProfile'), icon: Settings },
  ];
  const titles: Record<string, [string, string]> = {
    overview: [t('workspace.networkIntelligence'), t('workspace.aClearerViewOfSupplyAHeadStartOn')],
    risks: [
      t('workspace.predictiveStockoutIntelligence'),
      t('workspace.reviewProjectedSupplyGapsForecastEvidenceAndReplenishmentTimelines'),
    ],
    expiry: [
      t('workspace.medicineExpiryIntelligence'),
      t('workspace.findValueAtRiskWithBatchLevelFefoSimulation'),
    ],
    redistribution: [
      t('workspace.aBetterBalanceAcrossTheNetwork'),
      t('workspace.feasibleAllocationsRankedByShortageReductionExpiryPreventionAnd'),
    ],
    procurement: [
      t('workspace.intelligentProcurementPlanning'),
      t('workspace.buyForResidualNeedWithinRealSupplyAndBudget'),
    ],
    intelligence: [
      t('landing.aiDecisionIntelligence'),
      t('workspace.computedFactsFirstEvidenceGroundedExplanationsSecond'),
    ],
    facilities: [
      t('workspace.yourHealthcareNetwork'),
      t('workspace.fictionalFacilitiesStorageConstraintsAndSimulatedTransportationRoutes'),
    ],
    inventory: [
      t('workspace.medicineInventory'),
      t('workspace.batchLevelVisibilityCommitmentsAndUsableSupply'),
    ],
    transfers: [
      t('workspace.transferProposalManagement'),
      t('workspace.humanAuthorizationAtEveryStageAllActionsRemainSimulated'),
    ],
    simulator: [
      t('workspace.whatIfConditionsChange'),
      t('workspace.exploreDisruptionWithoutChangingOperationalInventory'),
    ],
    reports: [
      t('workspace.evidenceOfPotentialImpact'),
      t('workspace.compareModeledOutcomesUsingOneClockDatasetAndDemand'),
    ],
    notifications: [
      t('workspace.yourAttentionWhereItMatters'),
      t('workspace.inventorySignalsAndActionableFacilityUpdates'),
    ],
    audit: [
      t('workspace.decisionHistoryPreserved'),
      t('workspace.whoActedWhatChangedAndTheEvidenceBehindIt'),
    ],
    settings: [
      t('workspace.workspaceSettings'),
      t('workspace.yourProfileAuthorizationDisplayPreferencesAndSimulationControls'),
    ],
  };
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
    [mapOpen, setMapOpen] = useState(false),
    [realtimeStatus, setRealtimeStatus] = useState<'connecting' | 'connected' | 'offline'>('offline'),
    [facilityModalOpen, setFacilityModalOpen] = useState(false),
    [facilityEdit, setFacilityEdit] = useState<Facility | null>(null),
    [medicineModalOpen, setMedicineModalOpen] = useState(false),
    [routeModalOpen, setRouteModalOpen] = useState(false),
    [offerModalOpen, setOfferModalOpen] = useState(false),
    [consumptionModalOpen, setConsumptionModalOpen] = useState(false),
    [manifestProposal, setManifestProposal] = useState<Proposal | null>(null);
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
      displayName: t('workspace.simulatedCoordinator'),
      email: 'coordinator@example.invalid',
    },
    donor: {
      uid: 'sim-donor-manager',
      tenantId: n.tenantId,
      role: 'manager',
      facilityIds: [n.proposals[0]?.donor || 'fac-b'],
      displayName: t('workspace.simulatedDonorManager'),
      email: 'donor@example.invalid',
    },
    receiver: {
      uid: 'sim-receiver-manager',
      tenantId: n.tenantId,
      role: 'manager',
      facilityIds: [n.proposals[0]?.receiver || 'fac-a'],
      displayName: t('workspace.simulatedReceiverManager'),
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
  async function reload(silent = false) {
    const quiet = silent === true;
    if (mode === 'lab') {
      if (!quiet) notify(t('workspace.browserRehearsalIsIsolatedResetItInSettingsTo'));
      return;
    }
    if (!quiet) setBusy(true);
    try {
      const response = await fetch('/api/' + (mode === 'demo' ? 'demo' : 'workspace'));
      const result = await response.json();
      if (!response.ok) throw Error(result.message);
      setData(result);
      if (!quiet) notify(t('workspace.intelligenceRefreshedFromSourceRecords'));
    } catch (e) {
      if (!quiet) notify(e instanceof Error ? e.message : t('workspace.refreshFailed'), true);
    } finally {
      if (!quiet) setBusy(false);
    }
  }
  const onRealtimeBroadcast = useEffectEvent((revision?: number) => {
    if (!revision || revision > n.revision) {
      void reload(true);
    }
  });
  useEffect(() => {
    if (mode !== 'operational') return;
    return subscribeTenantUpdates(
      n.tenantId,
      (payload) => onRealtimeBroadcast(payload.revision),
      setRealtimeStatus,
    );
  }, [mode, n.tenantId]);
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
        if (!response.ok) throw Error(t('workspace.actionSavedButRefreshFailedRetryRefresh'));
        setData(await response.json());
      } else throw Error(t('workspace.thePublicDemoIsReadOnlyOpenTheBrowser'));
      setCandidate(null);
      notify(
        t('workspace.simulatedV0InventoryAndAuditRecalculated', {
          v0: display(
            command.type === 'create' ? 'proposal submitted' : command.type + ' completed',
          ),
        }),
      );
    } catch (e) {
      notify(e instanceof Error ? e.message : t('workspace.actionFailed'), true);
    } finally {
      setBusy(false);
    }
  }
  const explanationActive = useRef(false);
  const explanationGeneration = useRef(0);
  async function explainRisk() {
    explanationActive.current = true;
    const generation = ++explanationGeneration.current;
    const acceptExplanation = (value: Record<string, unknown>) => {
      if (generation === explanationGeneration.current) setExplanation(value);
    };
    setBusy(true);
    setExplanation(null);
    try {
      const r = baseline.risks.find((r) => r.id === aiPair) || risks[0];
      if (!r) throw Error(t('workspace.selectAFacilityAndMedicineWithInventoryEvidence'));
      if (mode === 'lab') {
        const digest = await crypto.subtle.digest(
          'SHA-256',
          new TextEncoder().encode(JSON.stringify({ revision: n.revision, r })),
        );
        acceptExplanation({
          ...localizedDecisionBrief(n, r, language),
          source: 'browser',
          evidenceHash: Array.from(new Uint8Array(digest))
            .map((x) => x.toString(16).padStart(2, '0'))
            .join(''),
        });
      } else if (mode === 'operational') {
        acceptExplanation(
          await request('ai/explain', {
            facilityId: r.facilityId,
            medicineId: r.medicineId,
            language,
          }),
        );
      } else {
        const response = await fetch(
          `/api/demo-explanation?facility=${encodeURIComponent(r.facilityId)}&medicine=${encodeURIComponent(r.medicineId)}&language=${language}`,
        );
        if (!response.ok)
          throw Error(t('workspace.explanationServiceUnavailableReviewTheCanonicalEvidenceBelow'));
        acceptExplanation(await response.json());
      }
    } catch (e) {
      if (generation === explanationGeneration.current)
        notify(e instanceof Error ? e.message : t('workspace.explanationUnavailable'), true);
    } finally {
      if (generation === explanationGeneration.current) setBusy(false);
    }
  }
  const refreshExplanationLanguage = useEffectEvent(() => {
    if (explanationActive.current) void explainRisk();
  });
  useEffect(() => {
    refreshExplanationLanguage();
  }, [language]);
  function exportCsv(kind: string, rows: Record<string, unknown>[]) {
    const localizedReport = kind !== 'inventory';
    const keys = Object.keys(rows[0] || {});
    const escape = (v: unknown) =>
      '"' +
      (/^[=+@\-\t\r]/.test(String(v ?? '')) ? "'" : '') +
      String(v ?? '').replace(/"/g, '""') +
      '"';
    const text = [
      keys.map((key) => escape(localizedReport ? display(key) : key)).join(','),
      ...rows.map((r) =>
        keys
          .map((k) =>
            escape(
              localizedReport && ['risk', 'status', 'action', 'scenario'].includes(k)
                ? display(String(r[k] ?? ''))
                : r[k],
            ),
          )
          .join(','),
      ),
    ].join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF', text], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `medbridge-${kind}-SIMULATED-${n.asOf}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify(t('workspace.syntheticDataExported'));
  }
  function table(headers: string[], rows: ReactNode[][]) {
    return (
      <div
        className="table-scroll responsive-records"
        tabIndex={0}
        aria-label={t('workspace.recordsTable')}
      >
        <table role="table">
          <thead>
            <tr role="row">
              {headers.map((h) => (
                <th key={h} scope="col" role="columnheader">
                  {h || <span className="sr-only">{t('workspace.actions')}</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((cells, i) => (
              <tr key={i} role="row">
                {cells.map((c, j) => (
                  <td key={j} role="cell" data-label={headers[j] || 'Actions'}>
                    {typeof c === 'string' ? display(c) : c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && (
          <Empty
            title={t('workspace.noMatchingRecords')}
            text={t('workspace.adjustTheFacilityOrSearchFiltersToSeeAvailable')}
          />
        )}
      </div>
    );
  }
  function pager(total: number) {
    return (
      <div className="pagination">
        <span>
          {t('workspace.showing')} {total ? Math.min((page - 1) * 10 + 1, total) : 0}–
          {Math.min(page * 10, total)} {t('workspace.of')} {total}
        </span>
        <div>
          <button
            className="icon-button"
            aria-label={t('workspace.previousPage')}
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
            aria-label={t('workspace.nextPage')}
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
          t('workspace.enterValidNonnegativeWholeQuantitiesCommittedInventoryMustRemain'),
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
      notify(t('workspace.batchSavedAndIntelligenceRecalculated'));
    } catch (e) {
      notify(e instanceof Error ? e.message : t('workspace.saveFailed'), true);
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
        if (rows.length > 500) throw Error(t('workspace.maximum500Rows'));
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
            errors.push({ row: i + 2, message: t('workspace.invalidFieldOrUnknownFacilitySku') });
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
      notify(e instanceof Error ? e.message : t('workspace.previewFailed'), true);
    } finally {
      setBusy(false);
    }
  }
  async function csvCommit() {
    if (!preview || preview.errors.length) return;
    setBusy(true);
    try {
      if (mode === 'lab') {
        if (preview.revision !== n.revision)
          throw Error(t('workspace.inventoryChangedPreviewAgain'));
        const ids = new Set(preview.rows.map((b) => b.id));
        if (ids.size !== preview.rows.length) throw Error(t('workspace.duplicateBatchIds'));
        for (const b of preview.rows) {
          const old = n.batches.find((x) => x.id === b.id);
          if (
            old &&
            (old.reserved > 0 ||
              old.facilityId !== b.facilityId ||
              old.medicineId !== b.medicineId ||
              old.lot !== b.lot)
          )
            throw Error(t('workspace.committedInventoryOrBatchIdentityCannotBeOverwritten'));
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
      notify(t('workspace.validatedCsvCommitted'));
    } catch (e) {
      notify(e instanceof Error ? e.message : t('workspace.importFailed'), true);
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
          {t('workspace.skipToMainContent')}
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
              <strong>{t('workspace.westernRegion')}</strong>
              <span>{t('workspace.healthcareNetwork')}</span>
            </div>
            <ChevronDown size={15} />
          </div>
          <span className="nav-label">{t('workspace.intelligence')}</span>
          <nav aria-label={t('workspace.workspaceNavigation')}>
            {navigation.map(({ key, label, icon: Icon }, i) => (
              <div key={key}>
                {i === 6 && <span className="nav-label">{t('workspace.operations')}</span>}
                {i === 11 && <span className="nav-label">{t('workspace.workspace')}</span>}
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
              <strong>{t('workspace.evidenceBeforeAction')}</strong>
              <span>{t('workspace.everyRecommendationIsTraceable')}</span>
            </div>
          </div>
          <button className="sidebar-profile" onClick={() => nav('settings')}>
            <span className="avatar">
              {mode === 'operational' ? actor.displayName.slice(0, 1) : 'D'}
            </span>
            <div>
              <strong>
                {mode === 'operational' ? actor.displayName : t('workspace.demoWorkspace')}
              </strong>
              <span>
                {mode === 'demo'
                  ? t('workspace.readOnlyAccess')
                  : mode === 'lab'
                    ? t('workspace.isolatedBrowserRehearsal')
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
                aria-label={
                  collapsed ? t('workspace.expandSidebar') : t('workspace.collapseSidebar')
                }
                aria-expanded={!collapsed}
                aria-controls="workspace-sidebar"
                onClick={() => setCollapsed(!collapsed)}
              >
                {collapsed ? <PanelLeftOpen size={20} /> : <PanelLeftClose size={20} />}
              </button>
              <button
                className="icon-button sidebar-menu"
                aria-label={t('workspace.openNavigation')}
                onClick={() => setMobileMenu(true)}
              >
                <Menu size={21} />
              </button>
              <span>{t('workspace.workspace2')}</span>
              <ChevronRight size={13} />
              <strong>{navigation.find((x) => x.key === section)?.label}</strong>
            </div>
            <div className="topbar-actions">
              <LanguageSwitcher />
              <button
                className="workspace-search"
                onClick={() => setSearchOpen(true)}
                aria-label={t('workspace.searchWorkspace')}
              >
                <Search size={17} />
                <span>{t('workspace.searchWorkspace2')}</span>
                <kbd>⌕</kbd>
              </button>
              <span className="top-date">{date(n.asOf)}</span>
              <button
                className="icon-button"
                aria-label={t('workspace.toggleColorTheme')}
                aria-pressed={theme === 'dark'}
                onClick={() => changeTheme(theme === 'dark' ? 'light' : 'dark')}
              >
                {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
              </button>
              <button
                className="icon-button notification-button"
                aria-label={t('workspace.openNotifications')}
                onClick={() => nav('notifications')}
              >
                <Bell size={18} />
                {n.notifications.some((x) => !x.readBy.includes(actor.uid)) && <i />}
              </button>
              <button
                className="avatar small"
                aria-label={t('workspace.openProfile')}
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
                  ? t('workspace.browserRehearsal')
                  : mode === 'demo'
                    ? t('workspace.simulatedWorkspace')
                    : n.simulated
                      ? t('workspace.simulatedOperations')
                      : n.name}
              </strong>
              <span className="simulation-description">
                {mode === 'demo'
                  ? t('workspace.syntheticDataReadOnlyNoRealWorldActions')
                  : mode === 'lab'
                    ? t('workspace.disposableSyntheticStateSimulatedActorsNoOperationalAccess')
                    : n.simulated
                      ? t('workspace.allSupplyChainActionsAreSimulated')
                      : t('ops.liveOperationalBanner')}
              </span>
            </span>
            {mode === 'demo' ? (
              <Link href="/lab">
                {t('workspace.tryTheFullWorkflow')} <ChevronRight size={14} />
              </Link>
            ) : mode === 'lab' ? (
              <Link href="/demo">
                {t('landing.readOnlyDemo')} <ChevronRight size={14} />
              </Link>
            ) : (
              <span className="realtime-pill">
                <Radio size={14} />
                {realtimeStatus === 'connected'
                  ? t('ops.realtimeConnected')
                  : t('workspace.humanApprovalRequired')}
              </span>
            )}
          </div>
          <main id="workspace-main" className="workspace-main" tabIndex={-1}>
            <div className="page-heading">
              <div>
                <div className="page-overline">
                  {section === 'overview'
                    ? t('workspace.networkIntelligenceOverview')
                    : section === 'simulator'
                      ? t('workspace.counterfactualPlanning')
                      : t('workspace.medbridgeIntelligence')}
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
                  <SlidersHorizontal size={16} /> {t('workspace.filters')}
                  {facility !== 'all' && <span className="filter-count">1</span>}
                </Button>
                <label className="facility-filter">
                  <Hospital size={16} />
                  <select
                    aria-label={t('workspace.filterByFacility')}
                    value={facility}
                    onChange={(e) => {
                      setFacility(e.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="all">{t('workspace.allFacilities')}</option>
                    {n.facilities.map((f) => (
                      <option key={f.id} value={f.id}>
                        {t('workspace.facility')} {f.code}
                      </option>
                    ))}
                  </select>
                </label>
                <Button
                  variant="secondary"
                  disabled={busy}
                  onClick={() => void reload()}
                  aria-label={t('workspace.refreshIntelligence')}
                >
                  <RefreshCw size={16} className={busy ? 'spin' : ''} />
                  <span className="refresh-label">{t('workspace.refresh')}</span>
                </Button>
              </div>
            </div>
            {feedback && (
              <div
                className={'feedback ' + (feedback.error ? 'error' : 'success')}
                role={feedback.error ? 'alert' : 'status'}
              >
                {feedback.error ? <AlertTriangle size={18} /> : <CheckCircle2 size={18} />}
                <span>{display(feedback.message)}</span>
                <button
                  aria-label={t('workspace.dismissMessage')}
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
                  <ShieldCheck size={17} /> {t('workspace.simulatedActor')}
                </span>
                <select
                  aria-label={t('workspace.simulatedActor')}
                  value={actorKey}
                  onChange={(e) => setActorKey(e.target.value)}
                >
                  <option value="coordinator">{t('workspace.networkCoordinator')}</option>
                  <option value="donor">{t('workspace.donorFacilityManager')}</option>
                  <option value="receiver">{t('workspace.receiverFacilityManager')}</option>
                </select>
                <small>
                  {t('workspace.browserRolePlayOnlyProductionUsesFirebaseIdentitiesAnd')}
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
                      label={t('workspace.criticalSupplyRisks')}
                      value={number(viewedRisks.filter((r) => r.risk === 'critical').length)}
                      icon={<Activity />}
                      color="rose"
                      sub={t('workspace.withinReplenishmentLeadTime')}
                      onClick={() => {
                        nav('risks');
                        setRiskFilter('critical');
                      }}
                    />
                    <Metric
                      label={t('workspace.projectedStockoutPairs')}
                      value={number(viewedRisks.filter((r) => (r.shortage || 0) > 0).length)}
                      icon={<Boxes />}
                      color="amber"
                      sub={t('workspace.acrossTheNext30Days')}
                      onClick={() => nav('risks')}
                    />
                    <Metric
                      label={t('workspace.inventoryValueAtRisk')}
                      value={money(sum(viewedExpiry.map((b) => b.potentialValue)))}
                      icon={<Clock3 />}
                      color="indigo"
                      sub={t('workspace.v0UnitsAtExpiryRisk', {
                        v0: number(sum(viewedExpiry.map((b) => b.potentialWaste))),
                      })}
                      onClick={() => nav('expiry')}
                    />
                    <Metric
                      label={t('workspace.pendingTransferProposals')}
                      value={number(proposals.filter((p) => p.status === 'pending').length)}
                      icon={<ArrowDownUp />}
                      color="teal"
                      sub={t('workspace.v0FeasibleAllocationsAvailable', {
                        v0: data.redistribution.selected.length,
                      })}
                      onClick={() => nav('transfers')}
                    />
                  </div>
                  <div className="overview-grid">
                    <Panel
                      title={t('workspace.supplyOutlook')}
                      subtitle={t('workspace.v0FacilityV1DailyFefoProjection', {
                        v0: focusRisk ? medicineName(focusRisk.medicineId) : 'Medicine',
                        v1: focusRisk ? facilityCode(focusRisk.facilityId) : '—',
                      })}
                      action={
                        <button
                          className="text-link"
                          onClick={() => {
                            setSelectedRisk(focusRisk);
                          }}
                        >
                          {t('shared.viewEvidence')} <ChevronRight size={14} />
                        </button>
                      }
                    >
                      <div className="outlook-heading">
                        <div>
                          <strong>
                            {focusRisk?.demand.daily === null
                              ? t('workspace.unknown')
                              : focusRisk?.daysRemaining === null
                                ? '30+'
                                : number(focusRisk?.daysRemaining)}
                          </strong>
                          <span>{t('workspace.daysToFirstUnmetDemand')}</span>
                        </div>
                        <span className={'badge ' + (focusRisk?.risk || 'unknown')}>
                          {focusRisk?.demand.daily === null
                            ? t('workspace.insufficientHistory')
                            : (focusRisk?.shortage || 0) > 0
                              ? t('workspace.projectedShortage')
                              : t('workspace.noShortageInHorizon')}
                        </span>
                      </div>
                      {focusRisk && <ForecastChart risk={focusRisk} network={n} />}
                    </Panel>
                    <Panel
                      title={t('workspace.connectedFacilityNetwork')}
                      subtitle={t('workspace.selectANodeToExploreFacilityIntelligence')}
                      action={
                        <button
                          className="icon-button"
                          aria-label={t('shared.networkDetail')}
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
                      title={t('workspace.yourNextBestActions')}
                      subtitle={t('workspace.prioritizedFromCalculatedSupplyRisks')}
                      action={
                        <button className="text-link" onClick={() => nav('risks')}>
                          {t('shared.viewAll')} <ChevronRight size={14} />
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
                                <strong>
                                  {t('landing.review')} {medicineName(r.medicineId)}
                                </strong>
                                <span>
                                  {t('workspace.facility')} {facilityCode(r.facilityId)} ·{' '}
                                  {number(r.shortage)} {t('workspace.projectedUnmetUnits')}
                                </span>
                              </div>
                              <span className={'badge ' + r.risk}>
                                {r.daysRemaining} {t('landing.days')}
                              </span>
                              <ChevronRight size={16} />
                            </button>
                          ))}
                      </div>
                    </Panel>
                    <div className="impact-panel">
                      <span className="eyebrow">
                        <Sparkles size={16} />
                        {t('workspace.projectedRedistributionImpact')}
                      </span>
                      <h3>{t('workspace.aBetterBalanceIsPossible')}</h3>
                      <div>
                        <strong>{number(impact.unmetUnitsAvoided)}</strong>
                        <span>{t('workspace.unmetDemandUnitsPotentiallyAvoided')}</span>
                      </div>
                      <div className="impact-mini">
                        <span>
                          <b>{number(impact.expiryUnitsPotentiallySaved)}</b>{' '}
                          {t('workspace.expiryUnitsPotentiallySaved')}
                        </span>
                        <span>
                          <b>
                            {number(impact.coverageImprovement, 1)} {t('landing.days')}
                          </b>{' '}
                          {t('workspace.averageCoverageImprovement')}
                        </span>
                      </div>
                      <button className="text-link" onClick={() => nav('reports')}>
                        {t('workspace.exploreModeledImpact')} <ChevronRight size={14} />
                      </button>
                      <small>{t('workspace.projectedNotCompletedHealthcareOutcomes')}</small>
                    </div>
                  </div>
                </>
              )}
              {(section === 'risks' || section === 'expiry' || section === 'inventory') && (
                <div className="toolbar">
                  <label className="search-field">
                    <Search size={17} />
                    <input
                      aria-label={t('workspace.searchRecords')}
                      value={query}
                      onChange={(e) => {
                        setQuery(e.target.value);
                        setPage(1);
                      }}
                      placeholder={
                        section === 'inventory'
                          ? t('workspace.searchMedicineLotOrFacility')
                          : t('workspace.searchMedicineOrFacility')
                      }
                    />
                  </label>
                  <div>
                    {section === 'risks' && (
                      <>
                        <select
                          aria-label={t('workspace.filterByRisk')}
                          value={riskFilter}
                          onChange={(e) => {
                            setRiskFilter(e.target.value);
                            setPage(1);
                          }}
                        >
                          <option value="all">{t('workspace.allRiskLevels')}</option>
                          {['critical', 'high', 'monitor', 'stable', 'unknown'].map((x) => (
                            <option key={x} value={x}>
                              {display(x)}
                            </option>
                          ))}
                        </select>
                        <select
                          aria-label={t('workspace.sortRiskTable')}
                          value={sort}
                          onChange={(e) => setSort(e.target.value)}
                        >
                          <option value="urgency">{t('workspace.sortByUrgency')}</option>
                          <option value="name">{t('workspace.sortByMedicine')}</option>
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
                          {t('workspace.export')}
                        </Button>
                        {canWrite && (
                          <>
                            {mode === 'operational' && (
                              <Button
                                variant="secondary"
                                disabled={!n.facilities.length || !n.medicines.length}
                                onClick={() => setConsumptionModalOpen(true)}
                              >
                                <Activity size={16} />
                                {t('ops.logConsumption')}
                              </Button>
                            )}
                            {mode === 'operational' && actor.role === 'coordinator' && (
                              <Button
                                variant="secondary"
                                onClick={() => setMedicineModalOpen(true)}
                              >
                                <Plus size={16} />
                                {t('ops.addMedicine')}
                              </Button>
                            )}
                            <Button
                              variant="secondary"
                              onClick={() => {
                                setImportOpen(true);
                                setPreview(null);
                              }}
                            >
                              <Upload size={16} />
                              {t('workspace.importCsv')}
                            </Button>
                            <Button
                              disabled={!n.facilities.length || !n.medicines.length}
                              onClick={() =>
                                setBatchEdit({
                                  id: 'batch-' + crypto.randomUUID(),
                                  tenantId: n.tenantId,
                                  facilityId:
                                    facility === 'all' ? n.facilities[0]?.id || '' : facility,
                                  medicineId: n.medicines[0]?.id || '',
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
                              {t('workspace.addBatch')}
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
                  title={t('workspace.forecastRiskRegister')}
                  subtitle={t('workspace.v0MedicineFacilityPairs30DayHorizonV1Day', {
                    v0: risks.length,
                    v1: DEFAULTS.reserveDays,
                  })}
                >
                  {table(
                    [
                      t('workspace.medicineSku'),
                      t('workspace.facility'),
                      t('workspace.usableStock'),
                      t('workspace.dailyDemand'),
                      t('workspace.projectedStockout'),
                      t('workspace.leadTime'),
                      t('workspace.evidence'),
                      t('workspace.risk'),
                      '',
                    ],
                    risks.slice((page - 1) * 10, page * 10).map((r) => [
                      <MedicineCell key="m" n={n} id={r.medicineId} />,
                      <span key="f">
                        {t('workspace.facility')} {facilityCode(r.facilityId)}
                      </span>,
                      number(r.onHand),
                      number(r.demand.daily, 2),
                      date(r.stockoutDate),
                      r.leadDays === null
                        ? t('workspace.unknown')
                        : t('workspace.v0Days', { v0: r.leadDays }),
                      <span key="c" className="confidence">
                        {display(r.demand.confidence)}
                      </span>,
                      <span key="r" className={'badge ' + r.risk}>
                        {display(r.risk)}
                      </span>,
                      <button
                        key="a"
                        className="icon-button"
                        aria-label={t('workspace.viewEvidenceForV0AtFacilityV1', {
                          v0: medicineName(r.medicineId),
                          v1: facilityCode(r.facilityId),
                        })}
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
                      label={t('workspace.potentiallyWastedUnits')}
                      value={number(
                        sum(expiry.filter((b) => !b.expired).map((b) => b.potentialWaste)),
                      )}
                      icon={<Boxes />}
                      color="amber"
                      sub={t('workspace.remainingUnitsAtModeledExpiry')}
                    />
                    <Metric
                      label={t('workspace.estimatedExpiryValue')}
                      value={money(
                        sum(expiry.filter((b) => !b.expired).map((b) => b.potentialValue)),
                      )}
                      icon={<Clock3 />}
                      color="rose"
                      sub={t('workspace.acquisitionCostIntegerMinorCurrency')}
                    />
                    <Metric
                      label={t('workspace.expiredInventory')}
                      value={number(sum(expiry.filter((b) => b.expired).map((b) => b.onHand)))}
                      icon={<ShieldCheck />}
                      color="indigo"
                      sub={t('workspace.excludedFromUsableInventory')}
                    />
                  </div>
                  <Panel
                    title={t('workspace.batchExpiryAndFefoProjection')}
                    subtitle={t('workspace.expiryDateIsTheFinalUsableDayQuarantinedStock')}
                  >
                    {table(
                      [
                        t('workspace.batchMedicine'),
                        t('workspace.facility'),
                        t('workspace.expiryTimeline'),
                        t('workspace.onHand'),
                        t('workspace.expectedUse'),
                        t('workspace.potentialWaste'),
                        t('workspace.valueAtRisk'),
                        t('workspace.action'),
                      ],
                      expiry.slice((page - 1) * 10, page * 10).map((b) => [
                        <div key="b">
                          <strong>{medicineName(b.medicineId)}</strong>
                          <small>{b.lot}</small>
                        </div>,
                        t('workspace.facilityV0', { v0: facilityCode(b.facilityId) }),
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
                        b.uncertain ? t('workspace.unknown') : number(b.expectedConsumption),
                        b.outsideHorizon ? t('workspace.outsideHorizon') : number(b.potentialWaste),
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
                            ? t('workspace.quarantined')
                            : b.potentialWaste
                              ? t('workspace.reviewTransfer')
                              : t('workspace.monitor')}
                          <ChevronRight size={12} />
                        </button>,
                      ]),
                    )}
                    {pager(expiry.length)}
                  </Panel>
                  <p className="caption">
                    {t('workspace.atRiskEstimatesIncludeAllUnconsumedUnitsWhenDemand')}
                  </p>
                </>
              )}
              {section === 'redistribution' && (
                <>
                  <div className="toolbar">
                    <label className="search-field">
                      <Search size={17} />
                      <input
                        aria-label={t('workspace.searchRedistributionRecommendations')}
                        value={query}
                        onChange={(e) => {
                          setQuery(e.target.value);
                          setPage(1);
                        }}
                        placeholder={t('workspace.searchMedicineRecommendations')}
                      />
                    </label>
                    <span className="caption">
                      {candidates.length} {t('workspace.feasibleAllocations')}
                    </span>
                  </div>
                  <div className="section-alert">
                    <ShieldCheck size={20} />
                    <div>
                      <strong>{t('workspace.safetyAndFeasibilityBeforeMovement')}</strong>
                      <p>
                        {data.redistribution.algorithm}
                        {t(
                          'workspace.proposedAllocationsAreModeledIndependentlyFromConfirmedInventory',
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="redistribution-grid">
                    <Panel
                      title={t('workspace.recommendedAllocations')}
                      subtitle={t('workspace.v0FeasibleCandidatesV1EstimatedRouteCost', {
                        v0: candidates.length,
                        v1: money(data.redistribution.transportCost),
                      })}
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
                                {t('workspace.facility')} {facilityCode(c.donor)}{' '}
                                <ChevronRight size={12} /> {t('workspace.facility')}{' '}
                                {facilityCode(c.receiver)} · {c.distanceKm}{' '}
                                {t('workspace.kmEstimated')}
                              </span>
                            </div>
                            <div className="allocation-quantity">
                              <strong>
                                {c.quantity} {t('workspace.units')}
                              </strong>
                              <span>
                                {c.avoidedShortage} {t('workspace.unmetUnitsAvoided')}
                              </span>
                            </div>
                            <ChevronRight size={17} />
                          </button>
                        ))}
                        {!candidates.length && (
                          <Empty
                            title={t('workspace.noFeasibleAllocations')}
                            text={t(
                              'workspace.reviewTheRejectedAlternativesOrAdjustTheScenarioConstraints',
                            )}
                          />
                        )}
                      </div>
                      {pager(candidates.length)}
                    </Panel>
                    <Panel
                      title={t('workspace.proposedMovementNetwork')}
                      subtitle={t('workspace.syntheticRoutesAndTransportEstimates')}
                    >
                      <NetworkGraph network={n} risks={baseline.risks} candidates={candidates} />
                      <div className="panel-footnote">
                        {t(
                          'workspace.reserveAndDestinationConsumptionCheckedForEverySelectedBatch',
                        )}
                      </div>
                    </Panel>
                  </div>
                  <Panel
                    title={t('workspace.rejectedAlternatives')}
                    subtitle={t('workspace.constraintsRemainVisibleEvenWhenARouteCannotBe')}
                  >
                    {table(
                      [
                        t('workspace.donor'),
                        t('workspace.receiver'),
                        t('workspace.medicine'),
                        t('workspace.constraint'),
                      ],
                      data.redistribution.rejected
                        .filter(
                          (c) =>
                            facility === 'all' || c.donor === facility || c.receiver === facility,
                        )
                        .slice(0, 12)
                        .map((c) => [
                          t('workspace.facilityV0', { v0: facilityCode(c.donor) }),
                          t('workspace.facilityV0', { v0: facilityCode(c.receiver) }),
                          medicineName(c.medicineId),
                          display(c.reason),
                        ]),
                    )}
                  </Panel>
                </>
              )}
              {section === 'procurement' && (
                <>
                  <div className="metrics-row three">
                    <Metric
                      label={t('workspace.baselineProcurementEstimate')}
                      value={money(data.procurement.totalCost)}
                      icon={<Boxes />}
                      color="indigo"
                      sub={t('workspace.confirmedReceiptsAlreadyIncluded')}
                    />
                    <Metric
                      label={t('workspace.afterFeasibleRedistribution')}
                      value={money(data.procurementAfterRedistribution.totalCost)}
                      icon={<ArrowDownUp />}
                      color="teal"
                      sub={t('workspace.counterfactualProposalsNotConfirmed')}
                    />
                    <Metric
                      label={t('workspace.availablePlanningBudget')}
                      value={money(data.procurement.remainingBudget)}
                      icon={<ShieldCheck />}
                      color="amber"
                      sub={t('workspace.syntheticInrBudget')}
                    />
                  </div>
                  <Panel
                    title={t('workspace.residualDemandAndSupplierRecommendations')}
                    subtitle={t('workspace.noRealPurchaseOrdersArePlacedLateSupplyCannot')}
                    action={
                      mode === 'operational' &&
                      actor.role === 'coordinator' &&
                      n.medicines.length > 0 ? (
                        <Button variant="secondary" onClick={() => setOfferModalOpen(true)}>
                          <Plus size={16} />
                          {t('ops.addSupplierOffer')}
                        </Button>
                      ) : undefined
                    }
                  >
                    {table(
                      [
                        t('workspace.medicineFacility'),
                        t('workspace.supplier'),
                        t('workspace.quantityPacks'),
                        t('workspace.leadArrival'),
                        t('workspace.cost'),
                        t('workspace.residualUnmet'),
                        t('workspace.constraints'),
                      ],
                      data.procurement.orders
                        .filter((o) => matches(o.facilityId))
                        .map((o) => [
                          <div key="m">
                            <strong>{medicineName(o.medicineId)}</strong>
                            <small>
                              {t('workspace.facility')} {facilityCode(o.facilityId)}
                            </small>
                          </div>,
                          n.suppliers.find((s) => s.id === o.supplierId)?.name || 'Unavailable',
                          <div key="q">
                            <strong>
                              {o.quantity} {t('workspace.units')}
                            </strong>
                            <small>
                              {t('workspace.pack')} {o.packSize} {t('workspace.moq')} {o.minOrder}{' '}
                              {t('workspace.netNeed')} {o.netRequirement}
                            </small>
                          </div>,
                          <div key="a">
                            {date(o.arrival)}
                            <small>
                              {o.leadDays} {t('workspace.daysNeeded')} {date(o.requiredBy)}
                            </small>
                          </div>,
                          money(o.cost),
                          number(o.residualShortage),
                          <div key="c">
                            <span className={'badge ' + (o.late ? 'high' : 'stable')}>
                              {o.late
                                ? t('workspace.arrivesAfterStockout')
                                : t('workspace.withinWindow')}
                            </span>
                            {o.budgetLimited && (
                              <small>{t('workspace.budgetCapacityConstrained')}</small>
                            )}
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
                      <h2>{t('workspace.evidenceYouCanInspectReasoningYouCanFollow')}</h2>
                      <p>
                        {t(
                          'workspace.geminiExplainsVerifiedCalculationsWhenConfiguredADeterministicExplanation',
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="decision-grid">
                    <Panel
                      title={t('workspace.decisionContext')}
                      subtitle={t('workspace.selectAMedicineFacilityPair')}
                    >
                      <label className="form-label">
                        {t('workspace.evidenceScope')}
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
                                {medicineName(r.medicineId)} {t('workspace.facility2')}{' '}
                                {facilityCode(r.facilityId)} · {display(r.risk)}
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
                              <Fact
                                label={t('workspace.usableStock')}
                                value={`${r.onHand} units`}
                              />
                              <Fact
                                label={t('workspace.dailyDemandMethod')}
                                value={`${number(r.demand.daily, 2)} · ${display(r.demand.method)}`}
                              />
                              <Fact
                                label={t('workspace.projectedUnmetDemand')}
                                value={`${number(r.shortage)} units`}
                              />
                              <Fact
                                label={t('workspace.firstUnmetDemand')}
                                value={date(r.stockoutDate)}
                              />
                              <Fact
                                label={t('workspace.evidenceConfidence')}
                                value={display(r.demand.confidence)}
                              />
                              <Fact
                                label={t('workspace.safetyStock')}
                                value={`${number(r.safetyStock)} units`}
                              />
                              <Fact
                                label={t('workspace.supplierLeadTime')}
                                value={r.leadDays === null ? 'Unavailable' : `${r.leadDays} days`}
                              />
                            </div>
                            <h4>{t('workspace.expectedImpactOfTheFeasibleTransferPlan')}</h4>
                            <div className="evidence-facts">
                              <Fact
                                label={t('workspace.projectedUnmetUnitsAvoided')}
                                value={
                                  r.shortage === null || after?.shortage == null
                                    ? 'Unknown'
                                    : `${Math.max(0, r.shortage - after.shortage)} units`
                                }
                              />
                              <Fact
                                label={t('workspace.projectedExpiryUnitsSaved')}
                                value={`${sum(allocations.map((c) => c.avoidedExpiry))} units`}
                              />
                              <Fact
                                label={t('workspace.estimatedTransportCost')}
                                value={money(sum(allocations.map((c) => c.cost)))}
                              />
                            </div>
                            <h4>{t('workspace.operationalConstraints')}</h4>
                            <ul>
                              {(allocations.length
                                ? [...new Set(allocations.flatMap((c) => c.reasons))]
                                : [
                                    t(
                                      'workspace.noFeasibleTransferIsCurrentlySelectedReviewSupplierOptions',
                                    ),
                                  ]
                              ).map((reason) => (
                                <li key={reason}>{display(reason)}</li>
                              ))}
                            </ul>
                            <p className="caption">
                              {t('workspace.assumptions')} {DEFAULTS.horizon}
                              {t('workspace.dayProjectionAsOf')} {date(n.asOf)},{' '}
                              {DEFAULTS.reserveDays}
                              {t(
                                'workspace.dayDonorReserveUnchangedModeledDemandAndEstimatedTravel',
                              )}
                            </p>
                          </>
                        ) : null;
                      })()}
                      <div className="proposal-actions">
                        <Button disabled={busy} onClick={explainRisk}>
                          {busy ? (
                            <LoaderCircle className="spin" size={17} />
                          ) : (
                            <Sparkles size={17} />
                          )}
                          {t('workspace.explainThisDecision')}
                        </Button>
                        {(() => {
                          const selectedPairRisk = baseline.risks.find((x) => x.id === aiPair) || risks[0];
                          const quickCandidate = selectedPairRisk
                            ? data.redistribution.selected.find(
                                (c) =>
                                  c.receiver === selectedPairRisk.facilityId &&
                                  c.medicineId === selectedPairRisk.medicineId,
                              )
                            : undefined;
                          if (
                            !quickCandidate ||
                            !canWrite ||
                            (mode === 'operational' && actor.role !== 'coordinator')
                          )
                            return null;
                          return (
                            <Button
                              variant="secondary"
                              onClick={() => setCandidate(quickCandidate)}
                            >
                              <Truck size={16} />
                              {t('ops.draftProposalFromAi')}
                            </Button>
                          );
                        })()}
                      </div>
                      <p className="caption">
                        {mode === 'lab'
                          ? t(
                              'workspace.browserRehearsalExplanationsUseTheCurrentSyntheticInventoryAnd',
                            )
                          : t('workspace.theModelCannotApproveActionsOrChangeRecords')}
                      </p>
                    </Panel>
                    <Panel
                      title={t('workspace.decisionExplanation')}
                      subtitle={t('workspace.canonicalNumbersAboveAreAuthoritative')}
                    >
                      <div className="ai-response" aria-live="polite">
                        {busy ? (
                          <div className="ai-skeleton">
                            <div className="skeleton" />
                            <div className="skeleton" />
                            <div className="skeleton" />
                            <span>{t('workspace.checkingEvidenceAndGeneratingExplanation')}</span>
                          </div>
                        ) : explanation ? (
                          <>
                            <span className="badge stable">
                              {String(explanation.source) === 'gemini'
                                ? t('workspace.geminiSchemaValidated')
                                : String(explanation.source) === 'browser'
                                  ? t('workspace.deterministicRehearsalCurrentInventory')
                                  : t('workspace.deterministicFallbackVerifiedInputs')}
                            </span>
                            <h3>{String(explanation.summary)}</h3>
                            <h4>{t('workspace.supportingReasons')}</h4>
                            <ul>
                              {(explanation.causes as string[]).map((s) => (
                                <li key={s}>{display(s)}</li>
                              ))}
                            </ul>
                            <h4>{t('workspace.recommendedNextAction')}</h4>
                            <p>{display(String(explanation.recommendedAction))}</p>
                            <h4>{t('workspace.alternatives')}</h4>
                            <ul>
                              {(explanation.alternatives as string[]).map((s) => (
                                <li key={s}>{display(s)}</li>
                              ))}
                            </ul>
                            <h4>{t('workspace.uncertaintyAndLimitations')}</h4>
                            <p>{String(explanation.uncertainty)}</p>
                            <ul>
                              {(explanation.limitations as string[]).map((s) => (
                                <li key={s}>{display(s)}</li>
                              ))}
                            </ul>
                            <details>
                              <summary>{t('workspace.evidenceReferencesAndIntegrityHash')}</summary>
                              <p className="mono">
                                {(explanation.evidenceIds as string[]).join(' · ')}
                              </p>
                              <p className="mono">{String(explanation.evidenceHash)}</p>
                            </details>
                          </>
                        ) : (
                          <Empty
                            title={t('workspace.startWithTheEvidence')}
                            text={t(
                              'workspace.selectAMedicineAndRequestAnExplanationAiUnavailability',
                            )}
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
                    title={t('workspace.healthcareFacilityNetwork')}
                    subtitle={t(
                      'workspace.locationsAreFictionalAndTransportationEstimatesAreSimulated',
                    )}
                    action={
                      <div className="panel-action-group">
                        {mode === 'operational' && actor.role === 'coordinator' && (
                          <>
                            <Button
                              variant="secondary"
                              onClick={() => {
                                setFacilityEdit(null);
                                setFacilityModalOpen(true);
                              }}
                            >
                              <Plus size={16} />
                              {t('ops.addFacility')}
                            </Button>
                            <Button
                              variant="secondary"
                              disabled={n.facilities.length < 2}
                              onClick={() => setRouteModalOpen(true)}
                            >
                              <Plus size={16} />
                              {t('ops.addRoute')}
                            </Button>
                          </>
                        )}
                        <Button variant="secondary" onClick={() => setMapOpen(!mapOpen)}>
                          <MapPin size={16} />
                          {mapOpen ? t('shared.diagram') : t('shared.map')}
                        </Button>
                      </div>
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
                            <span className="badge stable">{t('workspace.fictionalFacility')}</span>
                          </div>
                          <h3>{f.name}</h3>
                          <p>{display(f.kind)}</p>
                          <Fact
                            label={t('workspace.inventoryStorageCapacity')}
                            value={`${number(sum(n.batches.filter((b) => b.facilityId === f.id).map((b) => b.onHand)))} / ${number(f.storageCapacity)} units`}
                          />
                          <Fact
                            label={t('workspace.coldStorage')}
                            value={f.coldStorage ? 'Available' : t('shared.ambientOnly')}
                          />
                          <Fact
                            label={t('workspace.criticalRisks')}
                            value={number(
                              baseline.risks.filter(
                                (r) => r.facilityId === f.id && r.risk === 'critical',
                              ).length,
                            )}
                          />
                          <div className="facility-card-actions">
                            <button
                              className="text-link"
                              onClick={() => {
                                setFacility(f.id);
                                nav('inventory');
                              }}
                            >
                              {t('workspace.inspectFacilityInventory')} <ChevronRight size={14} />
                            </button>
                            {mode === 'operational' && actor.role === 'coordinator' && (
                              <button
                                className="text-link"
                                onClick={() => {
                                  setFacilityEdit(f);
                                  setFacilityModalOpen(true);
                                }}
                              >
                                {t('ops.edit')}
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                  </div>
                  <Panel
                    title={t('workspace.transportationConstraintMatrix')}
                    subtitle={t('workspace.configuredRouteTableRemainsAvailableIfMapsCannotLoad')}
                  >
                    {table(
                      [
                        t('workspace.from'),
                        t('workspace.to'),
                        t('workspace.distance'),
                        t('workspace.travelTime'),
                        t('workspace.cost'),
                        t('workspace.capacity'),
                        t('workspace.storage'),
                        t('workspace.status'),
                      ],
                      n.routes
                        .filter(
                          (r) =>
                            facility === 'all' ||
                            r.fromFacility === facility ||
                            r.toFacility === facility,
                        )
                        .map((r) => [
                          t('workspace.facilityV0', { v0: facilityCode(r.fromFacility) }),
                          t('workspace.facilityV0', { v0: facilityCode(r.toFacility) }),
                          t('workspace.v0Km', { v0: r.distanceKm }),
                          `${number(r.durationHours, 1)} h`,
                          money(r.cost),
                          t('workspace.v0Units', { v0: r.capacity }),
                          display(r.storageClass),
                          <span
                            key="s"
                            className={'badge ' + (r.available ? 'stable' : 'critical')}
                          >
                            {r.available ? t('workspace.available') : t('workspace.blocked')}
                          </span>,
                        ]),
                    )}
                  </Panel>
                </>
              )}
              {section === 'inventory' && (
                <>
                  <Panel
                    title={t('workspace.batchInventoryRegister')}
                    subtitle={t('workspace.v0BatchesReservedQuantitiesCannotBeDoubleAllocated', {
                      v0: inventory.length,
                    })}
                  >
                    {table(
                      [
                        t('workspace.medicineSku'),
                        t('workspace.facility'),
                        t('workspace.lot'),
                        t('workspace.expiry'),
                        t('workspace.onHand'),
                        t('workspace.reserved'),
                        t('workspace.usable'),
                        t('workspace.status'),
                        '',
                      ],
                      inventory.slice((page - 1) * 10, page * 10).map((b) => [
                        <MedicineCell key="m" n={n} id={b.medicineId} />,
                        t('workspace.facilityV0', { v0: facilityCode(b.facilityId) }),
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
                          {display(b.expiryDate < n.asOf ? 'expired' : b.status)}
                        </span>,
                        canWrite ? (
                          <button key="a" className="text-link" onClick={() => setBatchEdit(b)}>
                            {t('workspace.edit')}
                          </button>
                        ) : (
                          <span key="r" className="caption">
                            {t('workspace.readOnly')}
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
                        {t('workspace.thisPublicDatasetIsReadOnly')}{' '}
                        <Link href="/lab">{t('workspace.openTheIsolatedRehearsal')}</Link>{' '}
                        {t('workspace.toTryEditingAndCsvImport')}
                      </p>
                    </div>
                  )}
                </>
              )}
              {section === 'transfers' && (
                <>
                  <div className="transfer-lifecycle">
                    {[
                      t('workspace.pendingApprovals'),
                      t('workspace.approved'),
                      t('workspace.inTransit'),
                      t('workspace.received'),
                    ].map((label, i) => (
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
                          title={t('workspace.v0V1Units', {
                            v0: medicineName(p.medicineId),
                            v1: sum(p.lines.map((l) => l.quantity)),
                          })}
                          subtitle={t('workspace.facilityV0ToFacilityV1VersionV2', {
                            v0: facilityCode(p.donor),
                            v1: facilityCode(p.receiver),
                            v2: p.version,
                          })}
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
                              {display(p.status)}
                            </span>
                          }
                        >
                          <div className="proposal-detail">
                            <div>
                              <p className="mono">{p.id}</p>
                              <p>
                                {p.approvals.length} {t('workspace.of2DistinctApprovals')}{' '}
                                {money(n.routes.find((r) => r.id === p.routeId)?.cost || 0)}{' '}
                                {t('workspace.estimatedRouteCost')}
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
                                    {t('workspace.approveDonor')}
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
                                    {t('workspace.approveReceiver')}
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
                                  {t('workspace.simulateDispatch')}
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
                                  {t('workspace.simulateReceipt')}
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
                                    {t('workspace.reject')}
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    disabled={busy}
                                    onClick={() =>
                                      mutate({ type: 'cancel', id: p.id, version: p.version })
                                    }
                                  >
                                    {t('workspace.cancel')}
                                  </Button>
                                </>
                              )}
                              {p.status === 'received' && (
                                <Button variant="secondary" onClick={() => nav('audit')}>
                                  {t('workspace.inspectAudit')}
                                </Button>
                              )}
                              <Button
                                variant="secondary"
                                onClick={() => setManifestProposal(p)}
                              >
                                <Printer size={15} />
                                {t('manifest.open')}
                              </Button>
                            </div>
                          </div>
                          <details>
                            <summary>{t('workspace.batchCommitmentsAndTransferEvidence')}</summary>
                            <p className="mono">
                              {t('workspace.evidence2')} {p.evidenceHash}
                            </p>
                            {p.lines.map((l) => (
                              <p key={l.batchId}>
                                {n.batches.find((b) => b.id === l.batchId)?.lot} · {l.quantity}{' '}
                                {t('workspace.units')}
                              </p>
                            ))}
                            <p>
                              {t('workspace.reservationExpires')}{' '}
                              {new Date(p.reservationExpiresAt).toLocaleString(locale, {
                                timeZone: 'Asia/Kolkata',
                              })}{' '}
                              {t('workspace.ist')}
                            </p>
                          </details>
                        </Panel>
                      ))}
                    </div>
                  ) : (
                    <Panel title={t('workspace.noTransferProposalsYet')}>
                      <Empty
                        title={t('workspace.turnAFeasibleAllocationIntoAReviewedDecision')}
                        text={
                          mode === 'demo'
                            ? t('workspace.thePublicDemoCannotWriteProposalsTryTheIsolated')
                            : t('workspace.startInSmartRedistributionInspectAnAllocationAndSubmit')
                        }
                        icon={<Truck size={32} />}
                      />
                      <div className="empty-actions">
                        {mode === 'demo' ? (
                          <Link className="btn btn-primary" href="/lab/redistribution">
                            {t('workspace.openBrowserRehearsal')}
                          </Link>
                        ) : (
                          <Button onClick={() => nav('redistribution')}>
                            {t('workspace.findFeasibleAllocations')}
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
                    title={t('workspace.scenarioAssumptions')}
                    subtitle={t('workspace.controlsNeverAlterOperationalInventory')}
                  >
                    <div className="scenario-controls">
                      {[
                        {
                          key: 'demandMultiplier',
                          label: t('workspace.demandMultiplier'),
                          min: 0,
                          max: 3,
                          step: 0.1,
                          suffix: '×',
                        },
                        {
                          key: 'outbreakMultiplier',
                          label: t('workspace.seasonalOutbreakMultiplier'),
                          min: 1,
                          max: 3,
                          step: 0.1,
                          suffix: '×',
                        },
                        {
                          key: 'supplierDelayDays',
                          label: t('workspace.supplierDelay'),
                          min: 0,
                          max: 30,
                          step: 1,
                          suffix: t('landing.days'),
                        },
                        {
                          key: 'transportDelayHours',
                          label: t('workspace.transportationDisruption'),
                          min: 0,
                          max: 120,
                          step: 4,
                          suffix: t('workspace.hours'),
                        },
                        {
                          key: 'budgetPercent',
                          label: t('workspace.budgetRetained'),
                          min: 0,
                          max: 100,
                          step: 5,
                          suffix: '%',
                        },
                        {
                          key: 'inventoryLossPercent',
                          label: t('workspace.inventoryLoss'),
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
                        {t('workspace.closeAFacility')}
                        <select
                          aria-label={t('workspace.facilityClosure')}
                          value={scenario.closedFacilities[0] || ''}
                          onChange={(e) =>
                            setScenario({
                              ...scenario,
                              closedFacilities: e.target.value ? [e.target.value] : [],
                            })
                          }
                        >
                          <option value="">{t('workspace.allFacilitiesOpen')}</option>
                          {n.facilities.map((f) => (
                            <option key={f.id} value={f.id}>
                              {t('workspace.facility')} {f.code}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="form-label">
                        {t('workspace.blockATransportationRoute')}
                        <select
                          aria-label={t('workspace.blockedRoute')}
                          value={scenario.blockedRoutes[0] || ''}
                          onChange={(e) =>
                            setScenario({
                              ...scenario,
                              blockedRoutes: e.target.value ? [e.target.value] : [],
                            })
                          }
                        >
                          <option value="">{t('workspace.keepConfiguredAvailability')}</option>
                          {n.routes.map((r) => (
                            <option key={r.id} value={r.id}>
                              {facilityCode(r.fromFacility)} {t('workspace.to2')}{' '}
                              {facilityCode(r.toFacility)}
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
                        {busy
                          ? t('workspace.computingScenario')
                          : t('workspace.runScenarioComparison')}
                      </Button>
                    </div>
                  </Panel>
                  <Panel
                    title={t('workspace.beforeAndAfter')}
                    subtitle={t('workspace.sameClockV0DataRevisionV1', {
                      v0: date(n.asOf),
                      v1: n.revision,
                    })}
                  >
                    {scenarioResult ? (
                      <>
                        <div className="scenario-banner">
                          <FlaskConical />
                          {t('workspace.scenarioResultsProjectedNotObserved')}
                        </div>
                        {table(
                          [
                            t('workspace.metric'),
                            t('workspace.baseline'),
                            t('workspace.scenario'),
                            t('workspace.change'),
                          ],
                          [
                            {
                              label: t('workspace.medicineFacilityStockouts'),
                              key: 'stockouts',
                              format: number,
                            },
                            {
                              label: t('workspace.unmetDemandUnits'),
                              key: 'unmetUnits',
                              format: number,
                            },
                            {
                              label: t('workspace.averageInventoryCoverage'),
                              key: 'coverage',
                              format: (v: number) => number(v, 1) + t('landing.days'),
                            },
                            {
                              label: t('workspace.potentialExpiryValue'),
                              key: 'atRiskValue',
                              format: money,
                            },
                            {
                              label: t('workspace.procurementEstimate'),
                              key: 'procurementCost',
                              format: money,
                            },
                            {
                              label: t('workspace.feasibleAllocations2'),
                              key: 'opportunities',
                              format: number,
                            },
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
                        <h4>{t('workspace.assumptionsAndLimitations')}</h4>
                        <ul className="assumption-list">
                          {scenarioResult.assumptions.map((s) => (
                            <li key={s}>{display(s)}</li>
                          ))}
                        </ul>
                      </>
                    ) : (
                      <Empty
                        title={t('workspace.exploreADisruptionSafely')}
                        text={t(
                          'workspace.adjustDemandTransportFacilityAvailabilityBudgetOrLossAssumptions',
                        )}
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
                      label={t('workspace.potentialStockoutsPrevented')}
                      value={number(impact.stockoutsPotentiallyPrevented)}
                      icon={<ShieldCheck />}
                      color="teal"
                      sub={t('workspace.medicineFacilityPairsWithNoRemainingUnmetDemand')}
                    />
                    <Metric
                      label={t('workspace.projectedShortageDaysAvoided')}
                      value={number(impact.shortageDaysAvoided)}
                      icon={<Activity />}
                      color="indigo"
                      sub={t('workspace.summedAcrossMedicineFacilityPairs')}
                    />
                    <Metric
                      label={t('workspace.potentialExpirySavings')}
                      value={money(impact.expiryValuePotentiallySaved)}
                      icon={<Clock3 />}
                      color="amber"
                      sub={t('workspace.beforeTransportCostsSyntheticInr')}
                    />
                  </div>
                  <Panel
                    title={t('workspace.counterfactualInterventionComparison')}
                    subtitle={t('workspace.same30DayHorizonDemandModelClockAndStarting')}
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
                        {t('shared.exportReport')}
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
                        t('workspace.measure'),
                        t('workspace.noAction'),
                        t('workspace.feasibleRedistribution'),
                        t('workspace.redistributionProcurement'),
                      ],
                      [
                        [
                          t('workspace.projectedUnmetUnits2'),
                          number(baseline.unmetUnits),
                          number(data.analytics.after.unmetUnits),
                          number(data.procurementAfterRedistribution.residualUnmet),
                        ],
                        [
                          t('workspace.atRiskExpiryUnits'),
                          number(baseline.atRiskUnits),
                          number(data.analytics.after.atRiskUnits),
                          t('workspace.reviewModelByBatch'),
                        ],
                        [
                          t('workspace.supplyInterventionCost'),
                          money(0),
                          money(impact.transportCost),
                          money(
                            impact.transportCost + data.procurementAfterRedistribution.totalCost,
                          ),
                        ],
                        [
                          t('workspace.procurementOnlyUnmetUnits'),
                          number(data.procurement.residualUnmet),
                          '—',
                          '—',
                        ],
                        [
                          t('workspace.procurementOnlyCost'),
                          money(data.procurement.totalCost),
                          '—',
                          '—',
                        ],
                        [
                          t('workspace.potentialProcurementReduction'),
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
                      {t('workspace.costsIncludeModeledOrderAcquisitionAndRouteCostsSavings')}
                    </p>
                  </Panel>
                  <Panel
                    title={t('workspace.forecastEvaluation')}
                    subtitle={t('workspace.rollingOneDayHistoricalHoldoutsLast14ValidObservations')}
                  >
                    <div className="evaluation-summary">
                      <Fact
                        label={t('workspace.selectedModelMeanMae')}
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
                        label={t('workspace.evaluatedMedicineFacilityPairs')}
                        value={number(
                          baseline.risks.filter((r) => r.demand.observations >= 8).length,
                        )}
                      />
                      <Fact label={t('workspace.algorithmVersion')} value="mb-fefo-1.0.0" />
                    </div>
                    {table(
                      [
                        t('workspace.medicineFacility'),
                        t('workspace.selectedModel'),
                        'MAE',
                        'WAPE',
                        t('workspace.holdouts'),
                        t('workspace.confidence'),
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
                              ? t('workspace.undefinedZeroDemand')
                              : number(s.wape * 100, 2) + '%',
                            number(s.holdouts),
                            r.demand.confidence,
                          ];
                        }),
                    )}
                    <p className="caption">
                      {t('workspace.methodSelectionUsesTheseHoldoutsThisIsInternalValidation')}
                    </p>
                  </Panel>
                </>
              )}
              {section === 'notifications' && (
                <Panel
                  title={t('workspace.facilitySignals')}
                  subtitle={t('workspace.notificationsAreDerivedFromSyntheticSupplyRecords')}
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
                            <h3>{display(notice.title)}</h3>
                            <p>{display(notice.message)}</p>
                            <small>
                              {date(notice.createdAt)} ·{' '}
                              {notice.readBy.includes(actor.uid)
                                ? t('workspace.read')
                                : t('workspace.unread')}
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
                            {mode === 'demo' || !canWrite
                              ? t('workspace.reviewSignal')
                              : t('workspace.markRead')}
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
                              {medicineName(r.medicineId)} {t('workspace.facility2')}{' '}
                              {facilityCode(r.facilityId)}
                            </strong>
                            <span>
                              {t('workspace.firstUnmetDemand')} {date(r.stockoutDate)} ·{' '}
                              {number(r.shortage)} {t('workspace.unitsProjectedUnmet')}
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
                  title={t('workspace.appendOnlyAuditHistory')}
                  subtitle={t(
                    'workspace.actualActorTimestampsSyntheticInventoryActionsPublicSeedHistory',
                  )}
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
                      {t('workspace.export')}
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
                            <strong>{display(event.action).replaceAll('.', ' · ')}</strong>
                            <time>
                              {new Date(event.createdAt).toLocaleString('en-IN', {
                                timeZone: 'Asia/Kolkata',
                              })}{' '}
                              {t('workspace.ist')}
                            </time>
                          </div>
                          <p>
                            {event.actor} <span>·</span>{' '}
                            <span className="mono">{event.entityId}</span>
                          </p>
                          <details>
                            <summary>{t('workspace.inspectRecordedState')}</summary>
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
                    title={t('workspace.profileAuthorization')}
                    subtitle={t('workspace.accessIsResolvedServerSideInTheOperationalWorkspace')}
                  >
                    <div className="profile-heading">
                      <span className="avatar large">{actor.displayName.slice(0, 1)}</span>
                      <div>
                        <h3>
                          {mode === 'demo' ? t('workspace.publicDemoViewer') : actor.displayName}
                        </h3>
                        <p>
                          {mode === 'demo'
                            ? t('workspace.noAuthenticatedOperationalAccess')
                            : actor.email}
                        </p>
                      </div>
                    </div>
                    <Fact label={t('workspace.workspaceMode')} value={mode} />
                    <Fact
                      label={t('workspace.role')}
                      value={mode === 'demo' ? 'Read-only viewer' : actor.role}
                    />
                    <Fact label={t('workspace.tenant')} value={n.tenantId} />
                    <Fact label={t('workspace.source')} value={data.source} />
                    <Fact label={t('workspace.fixedSimulationClock')} value={date(n.asOf)} />
                    <Fact label={t('workspace.dataRevision')} value={String(n.revision)} />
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
                        {t('workspace.signOutSecurely')}
                      </Button>
                    ) : (
                      <Link className="btn btn-secondary" href="/login">
                        {t('workspace.signInWithGoogle')}
                      </Link>
                    )}
                  </Panel>
                  <div>
                    <Panel
                      title={t('workspace.displayPreferences')}
                      subtitle={t('workspace.savedOnlyInThisBrowser')}
                    >
                      <LanguageSwitcher />
                      <div className="theme-choices">
                        <button
                          className={theme === 'dark' ? 'selected' : ''}
                          aria-pressed={theme === 'dark'}
                          onClick={() => changeTheme('dark')}
                        >
                          <Moon />
                          {t('workspace.midnight')}
                        </button>
                        <button
                          className={theme === 'light' ? 'selected' : ''}
                          aria-pressed={theme === 'light'}
                          onClick={() => changeTheme('light')}
                        >
                          <Sun />
                          {t('workspace.light')}
                        </button>
                      </div>
                    </Panel>
                    <Panel
                      title={t('workspace.simulationControls')}
                      subtitle={t('workspace.rehearsalResetNeverAffectsProtectedOperationalData')}
                    >
                      {mode === 'lab' ? (
                        <>
                          <p>
                            {t('workspace.resetBrowserInventoryProposalsAndAuditToTheOriginal')}
                          </p>
                          <Button variant="danger" onClick={() => setResetOpen(true)}>
                            <RefreshCw size={16} />
                            {t('workspace.resetBrowserRehearsal')}
                          </Button>
                        </>
                      ) : (
                        <>
                          <p>{t('workspace.thePublicDemoIsReadOnlyADisposableRehearsal')}</p>
                          <Link className="btn btn-secondary" href="/lab">
                            {t('workspace.openBrowserRehearsal')}
                          </Link>
                        </>
                      )}
                    </Panel>
                    {mode === 'operational' && (
                      <WorkspaceTeamPanel
                        actor={actor}
                        facilities={n.facilities}
                        organizations={organizations}
                        onMutated={() => reload(true)}
                        notify={notify}
                      />
                    )}
                  </div>
                </div>
              )}
            </motion.div>
            <footer className="workspace-footer">
              <span>
                <ShieldCheck size={14} />{' '}
                {t('workspace.supplyChainDecisionSupportNoClinicalGuidance')}
              </span>
              <span>
                {t('workspace.simulatedDataAsOf')} {date(n.asOf)} {t('workspace.revision')}{' '}
                {n.revision}
              </span>
            </footer>
          </main>
        </div>
        <nav className="mobile-bottom-nav" aria-label={t('workspace.mobileNavigation')}>
          {[
            { key: 'overview', label: t('workspace.overview'), icon: LayoutDashboard },
            { key: 'risks', label: t('workspace.risks'), icon: Activity },
            { key: 'inventory', label: t('workspace.inventory'), icon: PackageCheck },
            { key: 'transfers', label: t('workspace.transfers'), icon: Truck },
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
            <span>{t('workspace.more')}</span>
          </button>
        </nav>
        <Modal
          open={mobileMenu}
          onClose={() => setMobileMenu(false)}
          title={t('workspace.yourWorkspace')}
          description={t('workspace.allYourIntelligenceAndOperationsInOnePlace')}
        >
          <nav className="more-navigation" aria-label={t('workspace.allWorkspaceDestinations')}>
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
          title={t('workspace.findYourNextStep')}
          description={t('workspace.searchWorkspacePagesMedicinesAndFacilities')}
        >
          <label className="search-field command-search">
            <Search size={19} />
            <input
              data-autofocus="true"
              aria-label={t('workspace.searchWorkspacePagesAndMedicines')}
              placeholder={t('workspace.tryInventoryMedicineXOrFacilityA')}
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
                  (f.name + t('workspace.facility') + f.code)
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
                      <small>
                        {t('workspace.facility')} {f.code}
                      </small>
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
                (f.name + t('workspace.facility') + f.code)
                  .toLowerCase()
                  .includes(navigationQuery.toLowerCase()),
              ) && (
                <Empty
                  title={t('workspace.noMatchingResults')}
                  text={t('workspace.tryAPageNameMedicineSkuOrFacility')}
                />
              )}
          </div>
        </Modal>
        <Modal
          open={filtersOpen}
          onClose={() => setFiltersOpen(false)}
          title={t('workspace.refineYourView')}
          description={t('workspace.filtersApplyToTheCurrentWorkspaceSection')}
        >
          <label className="form-label">
            {t('workspace.facility')}
            <select
              aria-label={t('workspace.mobileFilterByFacility')}
              value={facility}
              onChange={(e) => {
                setFacility(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">{t('workspace.allFacilities')}</option>
              {n.facilities.map((f) => (
                <option key={f.id} value={f.id}>
                  {t('workspace.facility')} {f.code}
                </option>
              ))}
            </select>
          </label>
          {section === 'risks' && (
            <>
              <label className="form-label">
                {t('workspace.riskLevel')}
                <select
                  value={riskFilter}
                  onChange={(e) => {
                    setRiskFilter(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="all">{t('workspace.allRiskLevels')}</option>
                  {['critical', 'high', 'monitor', 'stable', 'unknown'].map((level) => (
                    <option key={level} value={level}>
                      {display(level)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="form-label">
                {t('workspace.sortBy')}
                <select value={sort} onChange={(e) => setSort(e.target.value)}>
                  <option value="urgency">{t('workspace.urgency')}</option>
                  <option value="name">{t('workspace.medicineName')}</option>
                </select>
              </label>
            </>
          )}
          <div className="modal-actions">
            <Button onClick={() => setFiltersOpen(false)}>
              {t('workspace.showResults')} <Check size={16} />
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
              {t('workspace.resetFilters')}
            </Button>
          </div>
        </Modal>
        <Modal
          open={!!selectedRisk}
          onClose={() => setSelectedRisk(null)}
          title={
            selectedRisk
              ? t('workspace.v0FacilityV1', {
                  v0: medicineName(selectedRisk.medicineId),
                  v1: facilityCode(selectedRisk.facilityId),
                })
              : t('workspace.forecastEvidence')
          }
          description={t('workspace.everyProjectionTracesToObservationsBatchesReceiptsAndExplicit')}
          wide
        >
          {selectedRisk && (
            <>
              <div className="drawer-kpis">
                <Fact label={t('workspace.usableOnHand')} value={number(selectedRisk.onHand)} />
                <Fact
                  label={t('workspace.dailyDemand')}
                  value={number(selectedRisk.demand.daily, 3)}
                />
                <Fact
                  label={t('workspace.projectedStockout')}
                  value={date(selectedRisk.stockoutDate)}
                />
                <Fact
                  label={t('workspace.unmetUnitsSafetyReserve')}
                  value={`${number(selectedRisk.shortage)} / ${number(selectedRisk.safetyStock)}`}
                />
              </div>
              <ForecastChart risk={selectedRisk} network={n} />
              <h3>{t('workspace.observedConsumption')}</h3>
              <DemandHistory risk={selectedRisk} network={n} />
              <div className="evidence-formula">
                <h4>{t('workspace.calculationEvidence')}</h4>
                <p>{t('workspace.ewmaDT035XT065')}</p>
                <Fact
                  label={t('workspace.ewmaSelectedBaseline')}
                  value={`${number(selectedRisk.demand.weightedDaily, 3)} / ${display(selectedRisk.demand.method)}`}
                />
                <Fact
                  label={t('workspace.7Day28DayMeans')}
                  value={`${number(selectedRisk.demand.mean7, 3)} / ${number(selectedRisk.demand.mean28, 3)}`}
                />
                <Fact
                  label={t('workspace.observationsMissingCensored')}
                  value={`${selectedRisk.demand.observations} / ${selectedRisk.demand.missingDays} / ${selectedRisk.demand.censoredDays}`}
                />
                <p>{t('workspace.demandUsesCumulativeIntegerRoundingEachDayConfirmedInbound')}</p>
                <p>
                  {display(selectedRisk.demand.uncertainty.kind)} {t('workspace.dailyLower')}{' '}
                  {number(selectedRisk.demand.uncertainty.low, 2)} {t('workspace.upper')}{' '}
                  {number(selectedRisk.demand.uncertainty.high, 2)}
                  {t('workspace.notAGuaranteedInterval')}
                </p>
              </div>
              <h4>{t('workspace.inboundTimeline')}</h4>
              {n.receipts
                .filter(
                  (r) =>
                    r.facilityId === selectedRisk.facilityId &&
                    r.medicineId === selectedRisk.medicineId,
                )
                .map((r) => (
                  <p key={r.id}>
                    {date(r.expectedAt)} · {r.quantity} {t('workspace.units2')} {display(r.status)}{' '}
                    (
                    {r.status === 'delayed'
                      ? t('workspace.excludedFromBaseline')
                      : t('workspace.confirmedOnly')}
                    )
                  </p>
                ))}
              <details>
                <summary>{t('workspace.inputRecordIdsAndModelValidation')}</summary>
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
                  {t('workspace.reviewFeasibleRedistribution')}
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => {
                    setAiPair(selectedRisk.id);
                    setSelectedRisk(null);
                    nav('intelligence');
                  }}
                >
                  {t('workspace.explainDecision')}
                </Button>
              </div>
            </>
          )}
        </Modal>
        <Modal
          open={!!candidate}
          onClose={() => setCandidate(null)}
          title={t('workspace.reviewProposedAllocation')}
          description={t(
            'workspace.constraintCheckedRecommendationSubmissionReservesStockTwoDistinctApprovals',
          )}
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
                    {medicineName(candidate.medicineId)} · {candidate.quantity}{' '}
                    {t('workspace.units')}
                  </h3>
                  <p>
                    {t('workspace.facility')} {facilityCode(candidate.donor)}{' '}
                    {t('workspace.toFacility')} {facilityCode(candidate.receiver)}
                  </p>
                </div>
                <span className="badge stable">{t('workspace.feasible')}</span>
              </div>
              <div className="candidate-evidence">
                <Fact
                  label={t('workspace.batchLot')}
                  value={
                    n.batches.find((b) => b.id === candidate.batchId)?.lot || candidate.batchId
                  }
                />
                <Fact
                  label={t('workspace.expiryLastUsableDay')}
                  value={date(n.batches.find((b) => b.id === candidate.batchId)?.expiryDate)}
                />
                <Fact
                  label={t('workspace.estimatedArrival')}
                  value={`${date(candidate.arrivalDate)} · ${number(candidate.durationHours, 1)} h`}
                />
                <Fact
                  label={t('workspace.distanceEstimatedCost')}
                  value={`${candidate.distanceKm} km / ${money(candidate.cost)}`}
                />
                <Fact
                  label={t('workspace.donorEndingStockRequiredReserve')}
                  value={`${candidate.donorReserveAfter} / ${candidate.requiredReserve} units`}
                />
                <Fact
                  label={t('workspace.receiverUnmetDemandBeforeAfter')}
                  value={`${candidate.receiverBefore} / ${candidate.receiverAfter} units`}
                />
                <Fact
                  label={t('workspace.potentialExpiryUnitsSaved')}
                  value={String(candidate.avoidedExpiry)}
                />
              </div>
              <ul className="constraint-checks">
                {candidate.reasons.map((r) => (
                  <li key={r}>
                    <CheckCircle2 size={17} />
                    {display(r)}
                  </li>
                ))}
              </ul>
              <p className="caption">
                {t('workspace.arrivalCostAndLocationsAreSimulatedRankingUsesA')}
              </p>
              <div className="modal-actions">
                {mode === 'demo' ? (
                  <Link className="btn btn-primary" href="/lab/redistribution">
                    {t('workspace.tryProposalWorkflowInBrowserRehearsal')}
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
                    {t('workspace.submitForSimulatedApproval')}
                  </Button>
                )}
                <Button variant="secondary" onClick={() => setCandidate(null)}>
                  {t('workspace.closeReview')}
                </Button>
              </div>
            </>
          )}
        </Modal>
        <Modal
          open={!!batchEdit}
          onClose={() => setBatchEdit(null)}
          title={
            batchEdit?.lot ? t('workspace.editInventoryBatch') : t('workspace.addInventoryBatch')
          }
          description={t('workspace.wholeDispensingUnitsAndIntegerMinorCurrencyUnitsExisting')}
        >
          {batchEdit && (
            <form className="batch-form" onSubmit={saveBatch}>
              <label className="form-label">
                {t('workspace.facility')}
                <select
                  name="facilityId"
                  defaultValue={batchEdit.facilityId}
                  disabled={!!batchEdit.lot}
                >
                  {n.facilities.map((f) => (
                    <option key={f.id} value={f.id}>
                      {t('workspace.facility')} {f.code}
                    </option>
                  ))}
                </select>
                {batchEdit.lot && (
                  <input type="hidden" name="facilityId" value={batchEdit.facilityId} />
                )}
              </label>
              <label className="form-label">
                {t('workspace.medicine')}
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
                {t('workspace.lotIdentifier')}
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
                  {t('workspace.onHandUnits')}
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
                  {t('workspace.unitCostPaise')}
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
                {t('workspace.expiryDateLastUsableDay')}
                <input type="date" name="expiryDate" defaultValue={batchEdit.expiryDate} required />
              </label>
              <label className="form-label">
                {t('workspace.status')}
                <select name="status" defaultValue={batchEdit.status}>
                  <option value="usable">{t('workspace.usable')}</option>
                  <option value="quarantined">{t('workspace.quarantined')}</option>
                </select>
              </label>
              <Button type="submit" disabled={busy}>
                {t('workspace.saveBatchAndRecalculate')}
              </Button>
            </form>
          )}
        </Modal>
        <Modal
          open={importOpen}
          onClose={() => setImportOpen(false)}
          title={t('workspace.importBatchInventory')}
          description={t('workspace.previewValidatesFieldsScopeIdentitiesAndRevisionBeforeA')}
          wide
        >
          <p className="caption">
            {t('workspace.columnsIdFacilityidMedicineidLotExpirydateOnhandUnitcostStatus')}
          </p>
          <textarea
            className="csv-input"
            aria-label={t('workspace.csvInventoryData')}
            value={csv}
            onChange={(e) => {
              setCsv(e.target.value);
              setPreview(null);
            }}
            placeholder="id,facilityId,medicineId,lot,expiryDate,onHand,unitCost,status"
          />
          <div className="modal-actions">
            <Button variant="secondary" disabled={busy || !csv.trim()} onClick={csvPreview}>
              {t('workspace.validateAndPreview')}
            </Button>
            {preview && (
              <Button
                disabled={busy || preview.errors.length > 0 || preview.rows.length === 0}
                onClick={csvCommit}
              >
                {t('workspace.commit')} {preview.rows.length} {t('workspace.validatedRows')}
              </Button>
            )}
          </div>
          {preview && (
            <div className="import-results">
              <p>
                {preview.rows.length} {t('workspace.validRows')} {preview.errors.length}{' '}
                {t('workspace.errorsRevision')} {preview.revision}
              </p>
              {preview.errors.map((e) => (
                <p key={e.row} className="text-rose">
                  {t('workspace.row')} {e.row}: {display(e.message)}
                </p>
              ))}
              {table(
                [
                  t('workspace.lot'),
                  t('workspace.facility'),
                  t('workspace.medicine'),
                  t('workspace.units3'),
                ],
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
          title={t('workspace.resetBrowserRehearsal2')}
          description={t('workspace.thisReplacesOnlyDisposableBrowserInventoryProposalsAndAudit')}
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
              {t('workspace.resetRehearsal')}
            </Button>
            <Button variant="secondary" onClick={() => setResetOpen(false)}>
              {t('workspace.keepCurrentRehearsal')}
            </Button>
          </div>
        </Modal>
        <FacilityModal
          key={facilityEdit?.id || (facilityModalOpen ? 'new-fac' : 'closed-fac')}
          open={facilityModalOpen}
          initial={facilityEdit}
          busy={busy}
          onClose={() => {
            setFacilityModalOpen(false);
            setFacilityEdit(null);
          }}
          onSave={async (payload) => {
            setBusy(true);
            try {
              await request('facilities/save', payload);
              await reload(true);
              notify(t('ops.facilitySaved'));
            } catch (e) {
              notify(e instanceof Error ? e.message : t('workspace.actionFailed'), true);
            } finally {
              setBusy(false);
            }
          }}
        />
        <MedicineModal
          open={medicineModalOpen}
          busy={busy}
          onClose={() => setMedicineModalOpen(false)}
          onSave={async (payload) => {
            setBusy(true);
            try {
              await request('medicines/save', payload);
              await reload(true);
              notify(t('ops.medicineSaved'));
            } catch (e) {
              notify(e instanceof Error ? e.message : t('workspace.actionFailed'), true);
            } finally {
              setBusy(false);
            }
          }}
        />
        <RouteModal
          open={routeModalOpen}
          facilities={n.facilities}
          busy={busy}
          onClose={() => setRouteModalOpen(false)}
          onSave={async (payload) => {
            setBusy(true);
            try {
              await request('routes/save', payload);
              await reload(true);
              notify(t('ops.routeSaved'));
            } catch (e) {
              notify(e instanceof Error ? e.message : t('workspace.actionFailed'), true);
            } finally {
              setBusy(false);
            }
          }}
        />
        <SupplierOfferModal
          open={offerModalOpen}
          medicines={n.medicines}
          busy={busy}
          onClose={() => setOfferModalOpen(false)}
          onSave={async (payload) => {
            setBusy(true);
            try {
              await request('suppliers/offer', payload);
              await reload(true);
              notify(t('ops.offerSaved'));
            } catch (e) {
              notify(e instanceof Error ? e.message : t('workspace.actionFailed'), true);
            } finally {
              setBusy(false);
            }
          }}
        />
        <ConsumptionModal
          open={consumptionModalOpen}
          facilities={n.facilities}
          medicines={n.medicines}
          defaultDate={n.asOf}
          busy={busy}
          onClose={() => setConsumptionModalOpen(false)}
          onSave={async (payload) => {
            setBusy(true);
            try {
              await request('consumption/log', payload);
              await reload(true);
              notify(t('ops.consumptionSaved'));
            } catch (e) {
              notify(e instanceof Error ? e.message : t('workspace.actionFailed'), true);
            } finally {
              setBusy(false);
            }
          }}
        />
        <TransferManifestModal
          proposal={manifestProposal}
          network={n}
          onClose={() => setManifestProposal(null)}
        />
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
  const { display } = useLocale();
  return (
    <div className="fact">
      <span>{label}</span>
      <strong>{display(value)}</strong>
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
  const { number } = useLocale();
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
  }, [value, reduced, number]);
  return <span ref={ref}>{value}</span>;
}
