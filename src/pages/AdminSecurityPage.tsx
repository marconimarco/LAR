import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Lock,
  RefreshCw,
  Server,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { QRCodeBlock } from '../components/ui/QRCodeBlock';
import { useAuth, type TotpEnrollmentPayload } from '../context/AuthContext';
import { useLar } from '../context/LarContext';
import { DEMO_PROFILES } from '../data/seedData';
import { apiFetchJson } from '../services/apiClient';
import type { IctSupplierStatus, Nis2ControlStatus, UserRole } from '../types/lar';

interface AdminUserRow {
  id: string;
  firebase_uid: string;
  email: string;
  name: string;
  role: UserRole;
  structure_id: string | null;
  two_factor_enabled: boolean;
  two_factor_required: boolean;
}

interface RemoteAuthLog {
  id: string;
  event: string;
  ip: string;
  created_at: string;
}

interface RemoteAiDecisionRow {
  id: string;
  module: string;
  decision: 'approved' | 'edited' | 'rejected';
  final_output: string | null;
  original_output: string;
  reviewer_name: string | null;
  decided_at: string;
}

export const AdminSecurityPage: React.FC = () => {
  const {
    user,
    demoNotice,
    failedAuthLogs,
    startTotpEnrollment,
    completeTotpEnrollment,
  } = useAuth();
  const {
    appState,
    isOnline,
    persistenceNotice,
    updateNis2ChecklistStatus,
    updateIctSupplierStatus,
  } = useLar();

  // Utenti gestiti (DB o fallback demo locale)
  const [users, setUsers] = useState<AdminUserRow[]>(() =>
    DEMO_PROFILES.map((p) => ({
      id: p.id,
      firebase_uid: `demo-${p.id}`,
      email: p.email,
      name: p.fullName,
      role: p.role,
      structure_id: p.structureId ?? null,
      two_factor_enabled: p.role === 'admin',
      two_factor_required: p.role === 'admin' || p.role === 'member',
    }))
  );
  const [remoteLogs, setRemoteLogs] = useState<RemoteAuthLog[]>([]);
  const [remoteAiDecisions, setRemoteAiDecisions] = useState<RemoteAiDecisionRow[]>([]);
  const [loadingRemote, setLoadingRemote] = useState(false);

  // Creazione utente Admin (Firebase Admin + Cloud SQL)
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('member');
  const [newStructureId, setNewStructureId] = useState(appState.agriturismi[0]?.id ?? '');
  const [newStructureIds, setNewStructureIds] = useState<string[]>(() =>
    appState.agriturismi[0]?.id ? [appState.agriturismi[0].id] : []
  );
  const [newTwoFactorRequired, setNewTwoFactorRequired] = useState(true);
  const [createUserStatus, setCreateUserStatus] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [creatingUser, setCreatingUser] = useState(false);

  // Enrollment 2FA TOTP personale
  const [totpPayload, setTotpPayload] = useState<TotpEnrollmentPayload | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [totpStatus, setTotpStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [enrollingTotp, setEnrollingTotp] = useState(false);

  const loadSecurityTelemetry = useCallback(async () => {
    if (!user || !isOnline) return;
    setLoadingRemote(true);
    try {
      const [usersRes, logsRes, decisionsRes] = await Promise.all([
        apiFetchJson<AdminUserRow[]>('/api/admin/users'),
        apiFetchJson<RemoteAuthLog[]>('/api/auth/logs?failed=true'),
        apiFetchJson<RemoteAiDecisionRow[]>('/api/ai-decisions'),
      ]);
      if (usersRes.ok && Array.isArray(usersRes.data) && usersRes.data.length > 0) {
        setUsers(usersRes.data);
      }
      if (logsRes.ok && Array.isArray(logsRes.data)) {
        setRemoteLogs(logsRes.data);
      }
      if (decisionsRes.ok && Array.isArray(decisionsRes.data)) {
        setRemoteAiDecisions(decisionsRes.data);
      }
    } finally {
      setLoadingRemote(false);
    }
  }, [isOnline, user]);

  useEffect(() => {
    void loadSecurityTelemetry();
  }, [loadSecurityTelemetry]);

  const handleCreateUser = async (event: React.FormEvent) => {
    event.preventDefault();
    setCreateUserStatus(null);
    setCreatingUser(true);
    try {
      const resolvedStructureIds =
        newRole === 'member'
          ? newStructureIds.length > 0
            ? newStructureIds
            : newStructureId
            ? [newStructureId]
            : []
          : newRole === 'staff' && newStructureId
          ? [newStructureId]
          : [];
      const res = await apiFetchJson<AdminUserRow>('/api/admin/users', {
        method: 'POST',
        body: JSON.stringify({
          email: newEmail.trim(),
          password: newPassword,
          name: newName.trim(),
          role: newRole,
          structureId: resolvedStructureIds[0] ?? null,
          structureIds: resolvedStructureIds,
          twoFactorRequired: newTwoFactorRequired,
        }),
      });
      if (res.ok && res.data) {
        setUsers((prev) => [res.data!, ...prev]);
        setCreateUserStatus({
          ok: true,
          message: `Utente ${res.data.email} (${res.data.role}) creato correttamente.`,
        });
        setNewEmail('');
        setNewPassword('');
        setNewName('');
      } else {
        setCreateUserStatus({
          ok: false,
          message:
            res.error ??
            'Impossibile creare l’utente su Firebase Admin (verifica sessione Admin attiva).',
        });
      }
    } finally {
      setCreatingUser(false);
    }
  };

  const handleToggleUser2faPolicy = async (row: AdminUserRow) => {
    const nextRequired = !row.two_factor_required;
    setUsers((prev) =>
      prev.map((u) => (u.id === row.id ? { ...u, two_factor_required: nextRequired } : u))
    );
    if (!user || !isOnline) return;
    await apiFetchJson(`/api/admin/users/${encodeURIComponent(row.id)}/two-factor`, {
      method: 'PATCH',
      body: JSON.stringify({ required: nextRequired }),
    });
  };

  const handleStartTotpEnrollment = async () => {
    setTotpStatus(null);
    setEnrollingTotp(true);
    try {
      const payload = await startTotpEnrollment();
      setTotpPayload(payload);
    } catch (error) {
      setTotpStatus({
        ok: false,
        message:
          error instanceof Error
            ? error.message
            : 'Devi accedere con Email/Password Firebase per attivare la 2FA TOTP.',
      });
    } finally {
      setEnrollingTotp(false);
    }
  };

  const handleConfirmTotpEnrollment = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!totpPayload) return;
    setEnrollingTotp(true);
    try {
      const res = await completeTotpEnrollment(totpPayload.secret, totpCode);
      setTotpStatus(res);
      if (res.ok) {
        setTotpPayload(null);
        setTotpCode('');
        void loadSecurityTelemetry();
      }
    } finally {
      setEnrollingTotp(false);
    }
  };

  const mergedAiDecisions = [
    ...remoteAiDecisions.map((d) => ({
      id: d.id,
      module: d.module,
      decision: d.decision,
      reviewerName: d.reviewer_name ?? 'Revisore L.A.R.',
      decidedAt: d.decided_at,
      outputPreview: d.final_output || d.original_output,
      originLabel: 'Cloud SQL',
    })),
    ...appState.aiDecisionAudits.map((d) => ({
      id: d.id,
      module: d.module,
      decision: d.decision,
      reviewerName: d.reviewerName,
      decidedAt: d.decidedAt,
      outputPreview: d.finalOutput || d.originalOutput,
      originLabel: d.synced ? 'Locale / Sincronizzato' : 'Locale (in coda)',
    })),
  ].slice(0, 12);

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#e4dfd5] pb-5 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-semibold tracking-wide text-[#b85d3b] uppercase">
            Console Governance Admin · NIS2 · AI Act · Auth 2FA
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-[#1f261e]">
            Centro Sicurezza, 2FA TOTP &amp; Audit Decisioni AI
          </h1>
          <p className="mt-1 text-sm text-[#596157]">
            Gestione utenze Email/Password Firebase, politica 2FA TOTP per Admin/Associati, checklist NIS2 Art. 21 e registro supervisione AI Act.
          </p>
        </div>

        <button
          type="button"
          disabled={loadingRemote || !user}
          onClick={() => void loadSecurityTelemetry()}
          className="inline-flex items-center gap-2 rounded-lg border border-[#e4dfd5] bg-white px-4 py-2 text-xs font-medium text-[#1f261e] hover:bg-[#f3efe8] disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 text-[#2e5a27] ${loadingRemote ? 'animate-spin' : ''}`} />
          <span>Aggiorna dati server</span>
        </button>
      </div>

      {(demoNotice || persistenceNotice) && (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#b85d3b]/35 bg-[#f9efe9] p-4 text-xs text-[#94482c]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="space-y-1">
            {demoNotice && <p className="font-semibold">{demoNotice}</p>}
            {persistenceNotice && <p>{persistenceNotice}</p>}
          </div>
        </div>
      )}

      {/* Sezione 1: Enrollment 2FA TOTP + Creazione Utente Admin */}
      <div className="grid gap-8 lg:grid-cols-12">
        <section className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-5">
          <div className="flex items-center gap-2 border-b border-[#e4dfd5] pb-3">
            <KeyRound className="h-4 w-4 text-[#2e5a27]" />
            <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
              Attivazione 2FA TOTP Personale
            </h2>
          </div>

          <p className="text-xs leading-relaxed text-[#596157]">
            Obbligatoria per ruoli <strong>Admin</strong> e <strong>Associato</strong>. Genera il segreto TOTP Firebase e inquadra il QR Code con Google Authenticator, FreeOTP o Authy.
          </p>

          {!user ? (
            <div className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-4 text-xs text-[#596157]">
              Nessuna sessione Firebase Email/Password attiva.{' '}
              <Link to="/login" className="font-semibold text-[#2e5a27] underline">
                Accedi con email e password
              </Link>{' '}
              per collegare la tua app Authenticator TOTP.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-3 text-xs">
                Sessione attiva: <strong className="text-[#1f261e]">{user.email}</strong>
              </div>

              {!totpPayload ? (
                <button
                  type="button"
                  disabled={enrollingTotp}
                  onClick={() => void handleStartTotpEnrollment()}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#2e5a27] px-4 py-2.5 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c] disabled:opacity-50"
                >
                  <Lock className="h-4 w-4" />
                  {enrollingTotp ? 'Generazione segreto TOTP...' : 'Genera QR Code 2FA TOTP'}
                </button>
              ) : (
                <form onSubmit={handleConfirmTotpEnrollment} className="space-y-4">
                  <div className="flex justify-center">
                    <QRCodeBlock
                      value={totpPayload.qrCodeUrl}
                      size={200}
                      label="Scansiona con Authenticator"
                      downloadFileName="lar-totp-2fa.png"
                    />
                  </div>
                  <div className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] p-2.5 text-center font-mono text-[11px] break-all text-[#1f261e]">
                    Chiave manuale: {totpPayload.manualKey}
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#1f261e]">
                      Codice a 6 cifre generato dall’app
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]{6}"
                      maxLength={6}
                      required
                      value={totpCode}
                      onChange={(e) => setTotpCode(e.target.value)}
                      placeholder="123456"
                      className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 font-mono text-sm tracking-widest"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={enrollingTotp}
                      className="flex-1 rounded-lg bg-[#2e5a27] px-4 py-2 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c]"
                    >
                      Conferma 2FA
                    </button>
                    <button
                      type="button"
                      onClick={() => setTotpPayload(null)}
                      className="rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-xs font-medium text-[#596157]"
                    >
                      Annulla
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {totpStatus && (
            <div
              className={`flex items-start gap-2 rounded-lg p-3 text-xs ${
                totpStatus.ok
                  ? 'bg-[#eef3ec] text-[#2e5a27]'
                  : 'bg-[#f9efe9] text-[#94482c]'
              }`}
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{totpStatus.message}</span>
            </div>
          )}
        </section>

        {/* Form creazione account Firebase Admin */}
        <form
          onSubmit={handleCreateUser}
          className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-7"
        >
          <div className="flex items-center gap-2 border-b border-[#e4dfd5] pb-3">
            <UserPlus className="h-4 w-4 text-[#b85d3b]" />
            <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
              Provisioning Nuovo Utente (Solo Admin)
            </h2>
          </div>

          <p className="text-xs text-[#596157]">
            Crea un nuovo account con <strong>solo Email e Password</strong> tramite Firebase Admin SDK lato server (<code className="font-mono">POST /api/admin/users</code>) e ne registra ruolo e struttura.
          </p>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Nome e Cognome</label>
              <input
                required
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Es. Lorenzo Bellini"
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Email aziendale</label>
              <input
                required
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="nome@agriturismo.it"
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">
                Password temporanea (min. 8 caratteri)
              </label>
              <input
                required
                type="password"
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Ruolo RBAC</label>
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as UserRole)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
              >
                <option value="admin">Admin Consorzio</option>
                <option value="member">Associato (Titolare)</option>
                <option value="staff">Staff Operativo</option>
                <option value="guest">Ospite</option>
              </select>
            </div>
          </div>

          {newRole === 'member' && (
            <div className="space-y-2">
              <label className="block text-xs font-medium text-[#1f261e]">
                Strutture associate al Titolare (seleziona 1 o più agriturismi)
              </label>
              <div className="grid max-h-40 gap-2 overflow-y-auto rounded-lg border border-[#e4dfd5] bg-[#faf8f5] p-3 sm:grid-cols-2">
                {appState.agriturismi.map((a) => {
                  const checked = newStructureIds.includes(a.id);
                  return (
                    <label
                      key={a.id}
                      className="flex items-center gap-2 text-xs text-[#1f261e] cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setNewStructureIds((prev) =>
                              prev.includes(a.id) ? prev : [...prev, a.id]
                            );
                          } else {
                            setNewStructureIds((prev) => prev.filter((id) => id !== a.id));
                          }
                        }}
                        className="h-3.5 w-3.5 accent-[#2e5a27]"
                      />
                      <span>
                        {a.name} ({a.province})
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {newRole === 'staff' && (
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">
                Struttura associata
              </label>
              <select
                value={newStructureId}
                onChange={(e) => setNewStructureId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
              >
                {appState.agriturismi.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.province})
                  </option>
                ))}
              </select>
            </div>
          )}

          <label className="flex items-center gap-2 text-xs text-[#1f261e]">
            <input
              type="checkbox"
              checked={newTwoFactorRequired}
              onChange={(e) => setNewTwoFactorRequired(e.target.checked)}
              className="h-4 w-4 accent-[#2e5a27]"
            />
            <span>Richiedi 2FA TOTP obbligatoria al primo accesso</span>
          </label>

          {createUserStatus && (
            <div
              className={`rounded-lg p-3 text-xs ${
                createUserStatus.ok
                  ? 'bg-[#eef3ec] text-[#2e5a27]'
                  : 'bg-[#f9efe9] text-[#94482c]'
              }`}
            >
              {createUserStatus.message}
            </div>
          )}

          <button
            type="submit"
            disabled={creatingUser}
            className="inline-flex items-center gap-2 rounded-lg bg-[#b85d3b] px-5 py-2.5 text-xs font-medium text-[#faf8f5] hover:bg-[#94482c] disabled:opacity-50"
          >
            <UserPlus className="h-4 w-4" />
            {creatingUser ? 'Creazione account in corso...' : 'Crea account Email/Password'}
          </button>
        </form>
      </div>

      {/* Sezione 2: Elenco Utenti & Stato 2FA + Log Accessi Falliti */}
      <div className="grid gap-8 lg:grid-cols-12">
        <section className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[#e4dfd5] pb-3">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[#2e5a27]" />
              <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
                Elenco Utenti &amp; Policy 2FA TOTP
              </h2>
            </div>
            <span className="font-mono text-xs text-[#596157]">{users.length} account</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#e4dfd5] text-[#596157]">
                  <th className="py-2 pr-3 font-medium">Utente</th>
                  <th className="py-2 pr-3 font-medium">Ruolo</th>
                  <th className="py-2 pr-3 font-medium">2FA Attiva</th>
                  <th className="py-2 font-medium">Obbligo 2FA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e4dfd5]">
                {users.map((row) => (
                  <tr key={row.id}>
                    <td className="py-3 pr-3">
                      <p className="font-medium text-[#1f261e]">{row.name}</p>
                      <p className="font-mono text-[11px] text-[#596157]">{row.email}</p>
                    </td>
                    <td className="py-3 pr-3 uppercase font-mono text-[11px] text-[#2e5a27]">
                      {row.role}
                    </td>
                    <td className="py-3 pr-3">
                      <span
                        className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                          row.two_factor_enabled
                            ? 'bg-[#eef3ec] text-[#2e5a27]'
                            : 'bg-[#f9efe9] text-[#94482c]'
                        }`}
                      >
                        {row.two_factor_enabled ? 'TOTP Attivo' : 'Non attivo'}
                      </span>
                    </td>
                    <td className="py-3">
                      <button
                        type="button"
                        onClick={() => void handleToggleUser2faPolicy(row)}
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium ${
                          row.two_factor_required
                            ? 'border-[#2e5a27] bg-[#eef3ec] text-[#2e5a27]'
                            : 'border-[#e4dfd5] bg-[#faf8f5] text-[#596157]'
                        }`}
                      >
                        {row.two_factor_required ? 'Obbligatoria' : 'Facoltativa'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-5">
          <div className="flex items-center gap-2 border-b border-[#e4dfd5] pb-3">
            <ShieldAlert className="h-4 w-4 text-[#b85d3b]" />
            <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
              Log Tentativi di Accesso Falliti
            </h2>
          </div>

          {remoteLogs.length === 0 && failedAuthLogs.length === 0 ? (
            <p className="text-xs text-[#596157]">
              Nessun tentativo di login fallito registrato nella sessione corrente.
            </p>
          ) : (
            <div className="max-h-72 space-y-2.5 overflow-y-auto">
              {remoteLogs.map((log) => (
                <div
                  key={log.id}
                  className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] p-3 text-xs"
                >
                  <p className="font-mono text-[11px] font-semibold text-[#94482c]">{log.event}</p>
                  <p className="mt-0.5 text-[11px] text-[#596157]">
                    IP: {log.ip} · {new Date(log.created_at).toLocaleString('it-IT')}
                  </p>
                </div>
              ))}
              {failedAuthLogs.map((log) => (
                <div
                  key={log.id}
                  className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] p-3 text-xs"
                >
                  <p className="font-mono text-[11px] font-semibold text-[#94482c]">
                    {log.event}: {log.email}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#596157]">
                    {log.detail} · {new Date(log.timestamp).toLocaleString('it-IT')}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Sezione 3: Checklist NIS2 Art. 21 + Fornitori ICT (Mock) */}
      <div className="grid gap-8 lg:grid-cols-12">
        <section className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-7">
          <div className="flex items-center gap-2 border-b border-[#e4dfd5] pb-3">
            <ShieldCheck className="h-4 w-4 text-[#2e5a27]" />
            <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
              Checklist Sicurezza NIS2 Art. 21 (Sintesi Admin)
            </h2>
          </div>

          <div className="space-y-3">
            {appState.nis2Checklist.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-4 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-[#b85d3b]">
                    {item.articleRef} · {item.domain}
                  </span>
                  <select
                    aria-label={`Stato ${item.articleRef}`}
                    value={item.status}
                    onChange={(e) =>
                      updateNis2ChecklistStatus(item.id, e.target.value as Nis2ControlStatus)
                    }
                    className="rounded-lg border border-[#e4dfd5] bg-white px-2.5 py-1 text-xs font-medium"
                  >
                    <option value="conforme">Conforme</option>
                    <option value="parziale">Parziale</option>
                    <option value="non_conforme">Non conforme</option>
                  </select>
                </div>
                <p className="mt-1.5 font-medium text-[#1f261e]">{item.requirement}</p>
                <p className="mt-0.5 text-[#596157]">Evidenza: {item.evidenceHint}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-5">
          <div className="flex items-center gap-2 border-b border-[#e4dfd5] pb-3">
            <Server className="h-4 w-4 text-[#b85d3b]" />
            <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
              Stato Fornitori ICT Critici
            </h2>
          </div>

          <p className="rounded-lg border border-[#b85d3b]/30 bg-[#f9efe9] p-3 text-[11px] text-[#94482c]">
            <strong>Dati mock dimostrativi:</strong> lo stato operativo e gli audit ISO 27001 dei fornitori ICT sono simulati localmente (nessun feed live SIEM/SOC esterno).
          </p>

          <div className="space-y-3">
            {appState.ictSuppliers.map((sup) => (
              <div
                key={sup.id}
                className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-3.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#1f261e]">{sup.name}</span>
                  <select
                    aria-label={`Stato fornitore ${sup.name}`}
                    value={sup.status}
                    onChange={(e) =>
                      updateIctSupplierStatus(sup.id, e.target.value as IctSupplierStatus)
                    }
                    className="rounded border border-[#e4dfd5] bg-white px-2 py-1 text-[11px] font-medium"
                  >
                    <option value="operativo">Operativo</option>
                    <option value="attenzione">Attenzione</option>
                    <option value="incidente_attivo">Incidente attivo</option>
                  </select>
                </div>
                <p className="mt-1 text-[#596157]">
                  {sup.serviceCategory} · MFA: {sup.mfaEnforced ? 'Sì' : 'No'} · ISO 27001:{' '}
                  {sup.iso27001Certified ? 'Sì' : 'No'}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Sezione 4: Audit Log Decisioni AI (AI Act Art. 14) */}
      <section className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6">
        <div className="flex items-center justify-between border-b border-[#e4dfd5] pb-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#2e5a27]" />
            <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
              Registro Decisioni Umane su Output AI (AI Act Art. 14)
            </h2>
          </div>
          <span className="font-mono text-xs text-[#596157]">
            {mergedAiDecisions.length} decisioni recenti
          </span>
        </div>

        {mergedAiDecisions.length === 0 ? (
          <p className="text-xs text-[#596157]">
            Nessuna decisione registrata al momento. Approva, modifica o rifiuta un output AI da Concierge, Copilot Gestore, ISO Qualità o Bandi per popolarne il registro.
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {mergedAiDecisions.map((dec) => (
              <article
                key={dec.id}
                className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-4 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-[#2e5a27]">{dec.module}</span>
                  <span className="rounded bg-white px-2 py-0.5 font-mono text-[10px] uppercase text-[#b85d3b]">
                    {dec.decision} · {dec.originLabel}
                  </span>
                </div>
                <p className="mt-2 line-clamp-2 text-[#1f261e]">{dec.outputPreview}</p>
                <p className="mt-2 text-[11px] text-[#596157]">
                  Revisore: {dec.reviewerName} ·{' '}
                  {new Date(dec.decidedAt).toLocaleString('it-IT')}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
