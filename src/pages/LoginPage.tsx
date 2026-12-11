import React from 'react';
import { ArrowRight, ShieldCheck, Sprout, UserCheck, Users } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { getDefaultRouteForRole } from '../config/rbac';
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
  const navigate = useNavigate();

  const handleSelectProfile = (profileId: string, role: UserRole) => {
    switchProfile(profileId);
    navigate(getDefaultRouteForRole(role));
  };

  return (
    <div className="space-y-8">
      <section className="grid items-stretch gap-8 lg:grid-cols-12">
        <div className="flex flex-col justify-between rounded-2xl border border-[#e4dfd5] bg-white p-6 sm:p-8 lg:col-span-7">
          <div>
            <p className="text-xs font-medium text-[#b85d3b]">
              L.A.R. – Liberi Agriturismi in Rete · San Giorgio di Piano (BO)
            </p>
            <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-[#1f261e] sm:text-4xl">
              Accesso rapido ai profili della rete agrituristica
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#596157] sm:text-base">
              Seleziona uno dei quattro profili dimostrativi per verificare il controllo degli accessi basato sui ruoli (RBAC), la separazione dei dati finanziari e l’operatività offline in campagna o in cantina.
            </p>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {DEMO_PROFILES.map((profile) => {
              const isCurrent = activeProfile.id === profile.id;
              return (
                <button
                  key={profile.id}
                  type="button"
                  onClick={() => handleSelectProfile(profile.id, profile.role)}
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
                        {isCurrent ? 'Profilo attivo' : 'Accedi'}
                      </span>
                    </div>
                    <h2 className="mt-3 font-serif text-lg font-semibold text-[#1f261e]">
                      {profile.roleTitle}
                    </h2>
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
                        ? 'Entra senza registrazione'
                        : 'Entra con questo profilo'}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </div>
                </button>
              );
            })}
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
              Dati salvati localmente nel dispositivo tramite localStorage e coda Background Sync taggata lar-sync-queue.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
