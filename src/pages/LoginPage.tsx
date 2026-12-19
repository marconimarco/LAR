import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  Plus,
  ShieldCheck,
  Sprout,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { getDefaultRouteForRole } from '../config/rbac';
import { useAuth } from '../context/AuthContext';
import { useLar } from '../context/LarContext';
import { ITALIAN_REGIONS } from '../data/italyRegionsMap';
import { DEMO_PROFILES } from '../data/seedData';
import { apiFetchJson } from '../services/apiClient';
import type { UserRole } from '../types/lar';
import { withBasePath } from '../utils/assetUrl';

const ROLE_ICONS: Record<UserRole, React.ReactNode> = {
  admin: <ShieldCheck className="h-5 w-5 text-[#2e5a27]" />,
  member: <Sprout className="h-5 w-5 text-[#2e5a27]" />,
  staff: <UserCheck className="h-5 w-5 text-[#b85d3b]" />,
  guest: <Users className="h-5 w-5 text-[#596157]" />,
};

interface DraftStructureForm {
  name: string;
  region: string;
  province: string;
  municipality: string;
  roomsTotal: number;
  pricePerNightEur: number;
  description: string;
}

const createEmptyStructureDraft = (): DraftStructureForm => ({
  name: '',
  region: 'Emilia-Romagna',
  province: 'BO',
  municipality: '',
  roomsTotal: 5,
  pricePerNightEur: 120,
  description: '',
});

export const LoginPage: React.FC = () => {
  const { activeProfile, switchProfile, registerOwnerAccount } = useLar();
  const {
    user,
    isFirebaseConfigured,
    demoNotice,
    mfaPending,
    login,
    verifyTotpSignIn,
    cancelMfaChallenge,
    logout,
    resetPassword,
    enableDemoMode,
  } = useAuth();
  const navigate = useNavigate();

  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [authFeedback, setAuthFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  // Stato registrazione nuovo proprietario (1 o più agriturismi)
  const [regFullName, setRegFullName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regCountMode, setRegCountMode] = useState<'single' | 'multi'>('single');
  const [regStructures, setRegStructures] = useState<DraftStructureForm[]>([
    createEmptyStructureDraft(),
  ]);

  const handleSelectDemoProfile = (profileId: string, role: UserRole) => {
    enableDemoMode();
    switchProfile(profileId);
    navigate(getDefaultRouteForRole(role));
  };

  const resolveSignedInRole = async (fallbackRole: UserRole): Promise<UserRole> => {
    const meRes = await apiFetchJson<{ role?: UserRole }>('/api/users/me');
    if (meRes.ok && meRes.data?.role) {
      return meRes.data.role;
    }
    return fallbackRole;
  };

  const handleEmailLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    setAuthFeedback(null);
    setSubmitting(true);
    try {
      const res = await login(email, password);
      setAuthFeedback({ ok: res.ok, message: res.message });
      if (res.ok) {
        const targetRole = await resolveSignedInRole(activeProfile.role);
        navigate(getDefaultRouteForRole(targetRole));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSwitchRegMode = (mode: 'single' | 'multi') => {
    setRegCountMode(mode);
    if (mode === 'single') {
      setRegStructures((prev) => [prev[0] ?? createEmptyStructureDraft()]);
    } else {
      setRegStructures((prev) =>
        prev.length >= 2 ? prev : [prev[0] ?? createEmptyStructureDraft(), createEmptyStructureDraft()]
      );
    }
  };

  const handleUpdateRegStructure = (
    idx: number,
    patch: Partial<DraftStructureForm>
  ) => {
    setRegStructures((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, ...patch } : item))
    );
  };

  const handleOwnerRegistration = async (event: React.FormEvent) => {
    event.preventDefault();
    setAuthFeedback(null);
    if (!regFullName.trim() || !regEmail.trim()) {
      setAuthFeedback({ ok: false, message: 'Inserisci nome completo ed email.' });
      return;
    }
    if (isFirebaseConfigured && regPassword.length < 8) {
      setAuthFeedback({
        ok: false,
        message: 'La password deve avere almeno 8 caratteri per l’account Firebase/Neon.',
      });
      return;
    }
    const validStructures = regStructures.filter(
      (s) => s.name.trim() && s.municipality.trim()
    );
    if (validStructures.length === 0) {
      setAuthFeedback({
        ok: false,
        message: 'Compila nome e comune di almeno un agriturismo.',
      });
      return;
    }
    setSubmitting(true);
    try {
      const res = await registerOwnerAccount({
        fullName: regFullName.trim(),
        email: regEmail.trim(),
        password: regPassword || undefined,
        structures: validStructures.map((s) => ({
          name: s.name.trim(),
          region: s.region,
          province: s.province.trim().toUpperCase() || 'BO',
          municipality: s.municipality.trim(),
          roomsTotal: Math.max(1, Number(s.roomsTotal) || 4),
          pricePerNightEur: Math.max(30, Number(s.pricePerNightEur) || 110),
          description:
            s.description.trim() ||
            `Agriturismo associato L.A.R. a ${s.municipality.trim()}, ospitalità rurale e filiera corta.`,
        })),
        demoOnly: !isFirebaseConfigured,
      });
      setAuthFeedback(res);
      if (res.ok) {
        if (!isFirebaseConfigured) {
          enableDemoMode();
        }
        navigate('/dashboard');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyMfa = async (event: React.FormEvent) => {
    event.preventDefault();
    setAuthFeedback(null);
    setSubmitting(true);
    try {
      const res = await verifyTotpSignIn(totpCode);
      setAuthFeedback({ ok: res.ok, message: res.message });
      if (res.ok) {
        setTotpCode('');
        const targetRole = await resolveSignedInRole(activeProfile.role);
        navigate(getDefaultRouteForRole(targetRole));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handlePasswordReset = async () => {
    setAuthFeedback(null);
    const res = await resetPassword(email);
    setAuthFeedback(res);
  };

  const handleSignOut = async () => {
    await logout();
    setAuthFeedback({ ok: true, message: 'Disconnessione completata.' });
  };

  return (
    <div className="space-y-8">
      <section className="grid items-stretch gap-8 lg:grid-cols-12">
        <div className="flex flex-col justify-between space-y-6 rounded-2xl border border-[#e4dfd5] bg-white p-6 sm:p-8 lg:col-span-7">
          <div>
            <p className="text-xs font-medium text-[#b85d3b]">
              L.A.R. – Liberi Agriturismi in Rete · San Giorgio di Piano (BO)
            </p>
            <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-[#1f261e] sm:text-4xl">
              Accesso Rete L.A.R. &amp; Registrazione Titolari
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#596157]">
              Autenticazione gestita tramite Firebase Email/Password con secondo fattore TOTP e sincronizzazione Neon PostgreSQL. I proprietari possono registrare subito uno o più agriturismi collegati allo stesso account.
            </p>
          </div>

          {demoNotice && (
            <div className="flex items-start gap-2 rounded-xl border border-[#b85d3b]/35 bg-[#f9efe9] p-3.5 text-xs text-[#94482c]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{demoNotice}</span>
            </div>
          )}

          {/* Accesso o Registrazione Nuovo Proprietario (1 o più agriturismi) */}
          <div className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-5 space-y-4">
            {!user && !mfaPending && (
              <div className="flex gap-1 rounded-xl border border-[#e4dfd5] bg-white p-1">
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('login');
                    setAuthFeedback(null);
                  }}
                  className={`flex-1 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                    authTab === 'login'
                      ? 'bg-[#2e5a27] text-[#faf8f5]'
                      : 'text-[#596157] hover:bg-[#f3efe8]'
                  }`}
                >
                  Accedi con Email/Password
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('register');
                    setAuthFeedback(null);
                  }}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                    authTab === 'register'
                      ? 'bg-[#b85d3b] text-[#faf8f5]'
                      : 'text-[#596157] hover:bg-[#f3efe8]'
                  }`}
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Registra Proprietario Agriturismo
                </button>
              </div>
            )}

            {user ? (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-[#2e5a27]">Sessione Firebase attiva</p>
                  <p className="mt-0.5 text-sm font-medium text-[#1f261e]">{user.email}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#e4dfd5] bg-white px-4 py-2 text-xs font-medium text-[#1f261e] hover:bg-[#f3efe8]"
                >
                  <LogOut className="h-3.5 w-3.5 text-[#b85d3b]" />
                  <span>Esci dall’account</span>
                </button>
              </div>
            ) : mfaPending ? (
              <form onSubmit={handleVerifyMfa} className="space-y-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#2e5a27]">
                  <KeyRound className="h-4 w-4" />
                  <span>Verifica Secondo Fattore 2FA TOTP ({mfaPending.email})</span>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1f261e]">
                    Codice Authenticator (6 cifre)
                  </label>
                  <input
                    required
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value)}
                    placeholder="000000"
                    className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 font-mono text-base tracking-widest"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-lg bg-[#2e5a27] px-4 py-2 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c] disabled:opacity-50"
                  >
                    Verifica Codice TOTP
                  </button>
                  <button
                    type="button"
                    onClick={cancelMfaChallenge}
                    className="rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-xs font-medium text-[#596157]"
                  >
                    Torna indietro
                  </button>
                </div>
              </form>
            ) : authTab === 'login' ? (
              <form onSubmit={handleEmailLogin} className="space-y-3.5">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-[#1f261e]">Email</label>
                    <div className="relative mt-1">
                      <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#596157]" />
                      <input
                        required
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="nome@agriturismo.it"
                        className="w-full rounded-lg border border-[#e4dfd5] bg-white py-2 pl-9 pr-3 text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#1f261e]">Password</label>
                    <div className="relative mt-1">
                      <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#596157]" />
                      <input
                        required
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full rounded-lg border border-[#e4dfd5] bg-white py-2 pl-9 pr-3 text-sm"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <button
                    type="submit"
                    disabled={submitting || !isFirebaseConfigured}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#2e5a27] px-5 py-2.5 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c] disabled:opacity-50"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    <span>{submitting ? 'Accesso...' : 'Accedi con Email e Password'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handlePasswordReset()}
                    className="text-xs font-medium text-[#b85d3b] hover:underline"
                  >
                    Password dimenticata? Invia link di reset
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleOwnerRegistration} className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-medium text-[#1f261e]">Nome Titolare *</label>
                    <input
                      required
                      type="text"
                      value={regFullName}
                      onChange={(e) => setRegFullName(e.target.value)}
                      placeholder="Es. Marco Bellini"
                      className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#1f261e]">Email Titolare *</label>
                    <input
                      required
                      type="email"
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="titolare@podere.it"
                      className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#1f261e]">
                      Password {isFirebaseConfigured ? '(min. 8 car.) *' : '(opzionale in Demo)'}
                    </label>
                    <input
                      type="password"
                      required={isFirebaseConfigured}
                      minLength={isFirebaseConfigured ? 8 : undefined}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="••••••••"
                      className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-xs"
                    />
                  </div>
                </div>

                {/* Domanda: 1 o più agriturismi */}
                <div className="rounded-xl border border-[#e4dfd5] bg-white p-3.5 space-y-2">
                  <label className="block text-xs font-semibold text-[#1f261e]">
                    Quanti agriturismi gestisci con questo profilo?
                  </label>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => handleSwitchRegMode('single')}
                      className={`rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${
                        regCountMode === 'single'
                          ? 'border-[#2e5a27] bg-[#eef3ec] text-[#2e5a27]'
                          : 'border-[#e4dfd5] bg-[#faf8f5] text-[#596157]'
                      }`}
                    >
                      1 Agriturismo (struttura singola)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSwitchRegMode('multi')}
                      className={`rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${
                        regCountMode === 'multi'
                          ? 'border-[#2e5a27] bg-[#eef3ec] text-[#2e5a27]'
                          : 'border-[#e4dfd5] bg-[#faf8f5] text-[#596157]'
                      }`}
                    >
                      Più agriturismi (2 o più tenute)
                    </button>
                  </div>
                </div>

                {/* Schede agriturismi da collegare */}
                <div className="space-y-3">
                  {regStructures.map((st, idx) => {
                    const regObj = ITALIAN_REGIONS.find((r) => r.name === st.region);
                    return (
                      <div
                        key={idx}
                        className="rounded-xl border border-[#e4dfd5] bg-white p-3.5 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#b85d3b]">
                            Agriturismo #{idx + 1}
                          </span>
                          {regCountMode === 'multi' && regStructures.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setRegStructures((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="inline-flex items-center gap-1 text-[11px] text-[#94482c] hover:underline"
                            >
                              <Trash2 className="h-3 w-3" />
                              Rimuovi
                            </button>
                          )}
                        </div>

                        <div className="grid gap-2.5 sm:grid-cols-3">
                          <input
                            required
                            type="text"
                            placeholder="Nome Agriturismo *"
                            value={st.name}
                            onChange={(e) =>
                              handleUpdateRegStructure(idx, { name: e.target.value })
                            }
                            className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2.5 py-1.5 text-xs"
                          />
                          <select
                            aria-label={`Regione struttura ${idx + 1}`}
                            value={st.region}
                            onChange={(e) => {
                              const nextReg = ITALIAN_REGIONS.find(
                                (r) => r.name === e.target.value
                              );
                              handleUpdateRegStructure(idx, {
                                region: e.target.value,
                                province: nextReg?.provinces[0]?.code ?? st.province,
                              });
                            }}
                            className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2.5 py-1.5 text-xs"
                          >
                            {ITALIAN_REGIONS.map((r) => (
                              <option key={r.id} value={r.name}>
                                {r.name}
                              </option>
                            ))}
                          </select>
                          <select
                            aria-label={`Provincia struttura ${idx + 1}`}
                            value={st.province}
                            onChange={(e) =>
                              handleUpdateRegStructure(idx, { province: e.target.value })
                            }
                            className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2.5 py-1.5 text-xs"
                          >
                            {(regObj?.provinces ?? []).map((p) => (
                              <option key={p.code} value={p.code}>
                                {p.name} ({p.code})
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="grid gap-2.5 sm:grid-cols-3">
                          <input
                            required
                            type="text"
                            placeholder="Comune *"
                            value={st.municipality}
                            onChange={(e) =>
                              handleUpdateRegStructure(idx, { municipality: e.target.value })
                            }
                            className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2.5 py-1.5 text-xs"
                          />
                          <input
                            type="number"
                            min={1}
                            max={60}
                            title="Camere totali"
                            placeholder="Camere"
                            value={st.roomsTotal}
                            onChange={(e) =>
                              handleUpdateRegStructure(idx, {
                                roomsTotal: Number(e.target.value),
                              })
                            }
                            className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2.5 py-1.5 text-xs tabular-nums"
                          />
                          <input
                            type="number"
                            min={35}
                            max={900}
                            title="Tariffa camera €/notte"
                            placeholder="€/notte"
                            value={st.pricePerNightEur}
                            onChange={(e) =>
                              handleUpdateRegStructure(idx, {
                                pricePerNightEur: Number(e.target.value),
                              })
                            }
                            className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2.5 py-1.5 text-xs tabular-nums"
                          />
                        </div>

                        <input
                          type="text"
                          placeholder="Descrizione vetrina per Esplora & Workation (opzionale)"
                          value={st.description}
                          onChange={(e) =>
                            handleUpdateRegStructure(idx, { description: e.target.value })
                          }
                          className="w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2.5 py-1.5 text-xs"
                        />
                      </div>
                    );
                  })}

                  {regCountMode === 'multi' && (
                    <button
                      type="button"
                      onClick={() =>
                        setRegStructures((prev) => [...prev, createEmptyStructureDraft()])
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-[#2e5a27]/45 bg-white px-3 py-1.5 text-xs font-medium text-[#2e5a27] hover:bg-[#eef3ec]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Aggiungi un altro agriturismo
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] text-[#596157]">
                    {isFirebaseConfigured
                      ? 'Salvataggio su Firebase Auth + tabelle Neon PostgreSQL.'
                      : 'Registrazione locale immediata (Modalità Demo). Potrai aggiungere o modificare le strutture anche in seguito.'}
                  </span>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#2e5a27] px-5 py-2.5 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c] disabled:opacity-50"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    <span>
                      {submitting
                        ? 'Creazione account...'
                        : `Registra Proprietario (${regStructures.length} ${
                            regStructures.length === 1 ? 'struttura' : 'strutture'
                          })`}
                    </span>
                  </button>
                </div>
              </form>
            )}

            {authFeedback && (
              <div
                className={`mt-3 flex items-start gap-2 rounded-lg p-3 text-xs ${
                  authFeedback.ok
                    ? 'bg-[#eef3ec] text-[#2e5a27]'
                    : 'bg-white border border-[#b85d3b]/35 text-[#94482c]'
                }`}
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{authFeedback.message}</span>
              </div>
            )}
          </div>

          {/* Selettore rapido profili demo offline */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4dfd5] pb-2">
              <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
                Modalità demo (localStorage) — Profili Rapidi RBAC
              </h2>
              <span className="text-[11px] font-medium text-[#596157]">
                Senza credenziali server
              </span>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {DEMO_PROFILES.map((profile) => {
                const isCurrent = activeProfile.id === profile.id;
                return (
                  <button
                    key={profile.id}
                    type="button"
                    onClick={() => handleSelectDemoProfile(profile.id, profile.role)}
                    className={`group flex flex-col justify-between rounded-xl border p-4 text-left transition-colors ${
                      isCurrent
                        ? 'border-[#2e5a27] bg-[#eef3ec]/70'
                        : 'border-[#e4dfd5] bg-[#faf8f5] hover:border-[#2e5a27]/50 hover:bg-white'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#e4dfd5] bg-white">
                          {ROLE_ICONS[profile.role]}
                        </span>
                        <span className="text-xs font-medium text-[#596157]">
                          {isCurrent ? 'Profilo attivo' : 'Modalità demo'}
                        </span>
                      </div>
                      <h3 className="mt-3 font-serif text-base font-semibold text-[#1f261e]">
                        {profile.roleTitle}
                      </h3>
                      <p className="mt-1 text-xs font-medium text-[#2e5a27]">
                        {profile.fullName} · {profile.organization}
                      </p>
                      <p className="mt-2 text-xs leading-relaxed text-[#596157]">
                        {profile.summary}
                      </p>
                    </div>
                    <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#2e5a27]">
                      <span>
                        {profile.role === 'guest'
                          ? 'Entra come Ospite'
                          : 'Entra in Modalità demo (localStorage)'}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-[#e4dfd5] bg-[#2e5a27] lg:col-span-5">
          <img
            src={withBasePath('src/assets/images/agriturismo_podere_san_giorgio_1796928788739.jpg')}
            alt="Podere San Giorgio in Emilia-Romagna al tramonto"
            referrerPolicy="no-referrer"
            className="h-64 w-full object-cover lg:h-full"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#1f261e]/85 via-[#1f261e]/35 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-6 text-[#faf8f5]">
            <p className="text-xs font-medium text-[#f3efe8]/90">
              Rete Territoriale Emilia-Romagna
            </p>
            <p className="mt-1 font-serif text-xl font-semibold">
              Podere San Giorgio e le strutture associate
            </p>
            <p className="mt-2 text-xs leading-relaxed text-[#f3efe8]/85">
              Accesso Email/Password + 2FA TOTP Firebase con fallback locale in localStorage e coda Background Sync lar-sync-queue per le zone rurali senza segnale.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
