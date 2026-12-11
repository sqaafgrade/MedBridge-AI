'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Building2,
  Check,
  Copy,
  KeyRound,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import { Actor, Facility, Role } from '@/lib/domain';
import { useLocale } from './locale-provider';
import { Button } from './ui/button';

export type OrgMembership = {
  tenantId: string;
  name: string;
  role: Role;
  simulated: boolean;
  publicDemo: boolean;
};

type TeamMember = {
  uid: string;
  email: string;
  displayName: string;
  role: Role;
  facilityIds: string[];
};

type TeamInvite = {
  id: string;
  code: string;
  email: string | null;
  role: Role;
  facilityIds: string[];
  expiresAt: string;
  usedAt: string | null;
  createdAt: string;
};

export function WorkspaceTeamPanel({
  actor,
  facilities,
  organizations,
  onMutated,
  notify,
}: {
  actor: Actor;
  facilities: Facility[];
  organizations: OrgMembership[];
  onMutated: () => Promise<void>;
  notify: (msg: string, error?: boolean) => void;
}) {
  const { t, date } = useLocale();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [invites, setInvites] = useState<TeamInvite[]>([]);
  const [email, setEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<Role>('manager');
  const [inviteFacilities, setInviteFacilities] = useState<string[]>([]);
  const [copiedId, setCopiedId] = useState('');
  const [editingUid, setEditingUid] = useState('');
  const [editRole, setEditRole] = useState<Role>('manager');
  const [editFacilities, setEditFacilities] = useState<string[]>([]);

  const loadTeam = useCallback(async () => {
    if (actor.role !== 'coordinator') return;
    try {
      const res = await fetch('/api/team');
      if (!res.ok) return;
      const json = await res.json();
      setMembers(json.members || []);
      setInvites(json.invites || []);
    } catch {
      /* Ignore transient background team fetch failure. */
    }
  }, [actor.role]);

  useEffect(() => {
    if (actor.role !== 'coordinator') return;
    let active = true;
    fetch('/api/team')
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!active || !json) return;
        setMembers(json.members || []);
        setInvites(json.invites || []);
      })
      .catch(() => {
        /* Ignore transient background team fetch failure. */
      });
    return () => {
      active = false;
    };
  }, [actor.role, actor.tenantId]);

  async function postJson(url: string, body: unknown) {
    setBusy(true);
    try {
      const s = await fetch('/api/auth/session').then((r) => r.json());
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': s.csrf,
          'idempotency-key': crypto.randomUUID(),
        },
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw Error(json.message || t('onboarding.requestFailed'));
      return json;
    } finally {
      setBusy(false);
    }
  }

  function toggleFacility(list: string[], id: string, setter: (next: string[]) => void) {
    setter(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  }

  return (
    <>
      <section className="panel">
        <div className="panel-header">
          <div>
            <h2>
              <Building2 size={18} /> {t('onboarding.organizationsTitle')}
            </h2>
            <p>{t('onboarding.organizationsSubtitle')}</p>
          </div>
          <Link className="btn btn-secondary" href="/access?create=1">
            <Plus size={16} />
            {t('onboarding.newOrJoinOrg')}
          </Link>
        </div>
        <div className="panel-content">
          {organizations.length ? (
            <div className="org-switcher-list">
              {organizations.map((org) => {
                const active = org.tenantId === actor.tenantId;
                return (
                  <div key={org.tenantId} className={`org-switcher-row ${active ? 'active' : ''}`}>
                    <div>
                      <strong>{org.name}</strong>
                      <span>
                        {org.role} · {org.simulated ? t('onboarding.starterMode') : t('onboarding.liveMode')}
                      </span>
                    </div>
                    {active ? (
                      <span className="badge stable">{t('onboarding.activeOrg')}</span>
                    ) : (
                      <Button
                        variant="secondary"
                        disabled={busy}
                        onClick={async () => {
                          try {
                            await postJson('/api/onboarding', {
                              action: 'switch',
                              tenantId: org.tenantId,
                            });
                            await onMutated();
                            router.replace('/workspace');
                            router.refresh();
                          } catch (e) {
                            notify(e instanceof Error ? e.message : t('onboarding.requestFailed'), true);
                          }
                        }}
                      >
                        {t('onboarding.switchOrg')}
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="caption">{actor.tenantId}</p>
          )}
        </div>
      </section>

      {actor.role === 'coordinator' && (
        <section className="panel team-panel">
          <div className="panel-header">
            <div>
              <h2>
                <Users size={18} /> {t('team.title')}
              </h2>
              <p>{t('team.subtitle')}</p>
            </div>
          </div>
          <div className="panel-content team-content">
            <form
              className="team-invite-form"
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  const res = await postJson('/api/team/invite', {
                    email: email.trim(),
                    role: inviteRole,
                    facilityIds: inviteRole === 'coordinator' ? [] : inviteFacilities,
                    expiresInDays: 7,
                  });
                  setEmail('');
                  setInviteFacilities([]);
                  notify(t('team.inviteCreated', { code: res.invite.code }));
                  await loadTeam();
                  await onMutated();
                } catch (err) {
                  notify(err instanceof Error ? err.message : t('onboarding.requestFailed'), true);
                }
              }}
            >
              <h3>
                <KeyRound size={16} /> {t('team.generateInvite')}
              </h3>
              <div className="team-form-grid">
                <label className="field-block">
                  <span>{t('team.optionalEmail')}</span>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="clinician@hospital.org"
                  />
                </label>
                <label className="field-block">
                  <span>{t('workspace.role')}</span>
                  <select value={inviteRole} onChange={(e) => setInviteRole(e.target.value as Role)}>
                    <option value="coordinator">coordinator</option>
                    <option value="manager">manager</option>
                    <option value="viewer">viewer</option>
                  </select>
                </label>
              </div>
              {inviteRole !== 'coordinator' && facilities.length > 0 && (
                <div className="facility-scope-picker">
                  <span>{t('team.facilityScope')}</span>
                  <div className="scope-chips">
                    {facilities.map((f) => (
                      <label key={f.id} className="scope-chip">
                        <input
                          type="checkbox"
                          checked={inviteFacilities.includes(f.id)}
                          onChange={() => toggleFacility(inviteFacilities, f.id, setInviteFacilities)}
                        />
                        <span>
                          {f.code} · {f.name}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
              <Button type="submit" disabled={busy}>
                <Plus size={16} />
                {t('team.createInviteCta')}
              </Button>
            </form>

            {invites.length > 0 && (
              <div className="team-subsection">
                <h3>{t('team.invitesHeading')}</h3>
                <div className="invite-list">
                  {invites.map((inv) => (
                    <div key={inv.id} className="invite-row">
                      <div>
                        <strong className="mono">{inv.code}</strong>
                        <span>
                          {inv.role} {inv.email ? `· ${inv.email}` : `· ${t('team.anyGoogleAccount')}`} ·{' '}
                          {inv.usedAt
                            ? `${t('team.redeemed')} ${date(inv.usedAt.slice(0, 10))}`
                            : `${t('team.expires')} ${date(inv.expiresAt.slice(0, 10))}`}
                        </span>
                      </div>
                      <div className="invite-row-actions">
                        <span className={`badge ${inv.usedAt ? 'stable' : 'monitor'}`}>
                          {inv.usedAt ? t('team.redeemed') : t('team.active')}
                        </span>
                        {!inv.usedAt && (
                          <>
                            <Button
                              variant="ghost"
                              type="button"
                              aria-label={t('team.copyCode')}
                              onClick={() => {
                                void navigator.clipboard?.writeText(inv.code);
                                setCopiedId(inv.id);
                                setTimeout(() => setCopiedId(''), 1800);
                              }}
                            >
                              {copiedId === inv.id ? <Check size={15} /> : <Copy size={15} />}
                            </Button>
                            <Button
                              variant="ghost"
                              type="button"
                              disabled={busy}
                              aria-label={t('team.revokeInvite')}
                              onClick={async () => {
                                try {
                                  await postJson('/api/team/invite/revoke', { inviteId: inv.id });
                                  notify(t('team.inviteRevoked'));
                                  await loadTeam();
                                  await onMutated();
                                } catch (e) {
                                  notify(
                                    e instanceof Error ? e.message : t('onboarding.requestFailed'),
                                    true,
                                  );
                                }
                              }}
                            >
                              <Trash2 size={15} />
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="team-subsection">
              <h3>{t('team.membersHeading')}</h3>
              <div className="member-list">
                {members.map((m) => (
                  <div key={m.uid} className="member-row">
                    <div>
                      <strong>{m.displayName}</strong>
                      <span>
                        {m.email} · {m.role}
                        {m.role !== 'coordinator' && m.facilityIds.length
                          ? ` (${m.facilityIds.join(', ')})`
                          : ''}
                      </span>
                    </div>
                    {editingUid === m.uid ? (
                      <div className="member-editor">
                        <select value={editRole} onChange={(e) => setEditRole(e.target.value as Role)}>
                          <option value="coordinator">coordinator</option>
                          <option value="manager">manager</option>
                          <option value="viewer">viewer</option>
                        </select>
                        {editRole !== 'coordinator' && (
                          <div className="scope-chips">
                            {facilities.map((f) => (
                              <label key={f.id} className="scope-chip">
                                <input
                                  type="checkbox"
                                  checked={editFacilities.includes(f.id)}
                                  onChange={() => toggleFacility(editFacilities, f.id, setEditFacilities)}
                                />
                                <span>{f.code}</span>
                              </label>
                            ))}
                          </div>
                        )}
                        <div className="member-editor-actions">
                          <Button
                            disabled={busy}
                            onClick={async () => {
                              try {
                                await postJson('/api/team/access', {
                                  userId: m.uid,
                                  role: editRole,
                                  facilityIds: editRole === 'coordinator' ? [] : editFacilities,
                                });
                                setEditingUid('');
                                notify(t('team.accessUpdated'));
                                await loadTeam();
                                await onMutated();
                              } catch (e) {
                                notify(
                                  e instanceof Error ? e.message : t('onboarding.requestFailed'),
                                  true,
                                );
                              }
                            }}
                          >
                            {t('workspace.save')}
                          </Button>
                          <Button variant="ghost" onClick={() => setEditingUid('')}>
                            {t('workspace.cancel')}
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <Button
                        variant="secondary"
                        onClick={() => {
                          setEditingUid(m.uid);
                          setEditRole(m.role);
                          setEditFacilities(m.facilityIds);
                        }}
                      >
                        {t('team.editAccess')}
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}
    </>
  );
}
