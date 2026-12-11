import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  ShieldCheck,
  Sprout,
  UserCheck,
  Users,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { getDefaultRouteForRole } from '../config/rbac';
import { useAuth } from '../context/AuthContext';
import { useLar } from '../context/LarContext';
import { DEMO_PROFILES } from '../data/seedData';
import type { UserRole } from '../types/lar';
import { withBasePath } from '../utils/assetUrl';

const ROLE_ICONS: Record<UserRole, React.ReactNode> = {
  admin: <ShieldCheck className="h-5 w-5 text-[#2e5a27]" />,
  member: <Sprout className="h-5 w-5 text-[#2e5a27]" />,
  staff: <UserCheck className="h-5 w-5 text-[#b85d3b]" />,
  guest: <Users className="h-5 w-5 text-[#596157]" />,
};

export const LoginPage: React.FC = () => {
  const { activeProfile, switchProfile } = useLar();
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

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [authFeedback, setAuthFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  const handleSelectDemoProfile = (profileId: string, role: UserRole) => {
    enableDemoMode();
    switchProfile(profileId);
    navigate(getDefaultRouteForRole(role));
  };

  const handleEmailLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    setAuthFeedback(null);
    setSubmitting(true);
    try {
      const res = await login(email, password);
      setAuthFeedback({ ok: res.ok, message: res.message });
      if (res.ok) {
        navigate(getDefaultRouteForRole(activeProfile.role));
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
        navigate(getDefaultRouteForRole(activeProfile.role));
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
              Accesso Rete L.A.R. (Email/Password + 2FA TOTP)
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#596157]">
              Autenticazione gestita tramite Firebase Email/Password con secondo fattore TOTP. Nessun login social o Google Sign-In è abilitato a tutela dei dati consortili.
            </p>
          </div>

          {demoNotice && (
            <div className="flex items-start gap-2 rounded-xl border border-[#b85d3b]/35 bg-[#f9efe9] p-3.5 text-xs text-[#94482c]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{demoNotice}</span>
            </div>
          )}

          {/* Accesso Firebase Email / Password & TOTP */}
          <div className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-5">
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
            ) : (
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
