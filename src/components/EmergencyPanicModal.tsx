import React, { useState } from 'react';
import {
  ArrowRight,
  CloudRainWind,
  PhoneCall,
  RotateCcw,
  ShieldAlert,
  Siren,
  Snowflake,
  Users,
  X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useLar } from '../context/LarContext';
import type { EmergencyScenarioId } from '../types/lar';

interface EmergencyPanicModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface ScenarioConfig {
  id: EmergencyScenarioId;
  label: string;
  subtitle: string;
  targetRoute: string;
  targetLabel: string;
  steps: { id: string; text: string }[];
}

const SCENARIOS: ScenarioConfig[] = [
  {
    id: 'haccp_blackout',
    label: 'Blackout / Celle Frigo HACCP',
    subtitle: 'Tutela catena del freddo (+2 °C / +4 °C) e abbattitori',
    targetRoute: '/registro-campagna',
    targetLabel: 'Apri Log HACCP',
    steps: [
      {
        id: 'haccp-1',
        text: 'Tenere chiuse le porte delle celle frigorifere e dei congelatori per preservare l’inerzia termica.',
      },
      {
        id: 'haccp-2',
        text: 'Verificare gruppo elettrogeno / inverter CER e annotare l’ora esatta di interruzione alimentazione.',
      },
      {
        id: 'haccp-3',
        text: 'Se l’interruzione supera 2 ore, contattare un socio L.A.R. vicino dotato di rimorchio ATP (+4 °C) per trasferimento lotti deperibili.',
      },
      {
        id: 'haccp-4',
        text: 'Registrare temperatura di ripristino e lotti verificati nel Registro Campagna & Cantina (anche offline).',
      },
    ],
  },
  {
    id: 'ospiti',
    label: 'Emergenza Ospiti',
    subtitle: 'Malore, evacuazione camere o emergenza sanitaria in struttura',
    targetRoute: '/operazioni',
    targetLabel: 'Apri Registro Presenze & PIN',
    steps: [
      {
        id: 'osp-1',
        text: 'Chiamare immediatamente il 112 (Numero Unico Emergenza) comunicando indirizzo esatto e codice accesso cancello.',
      },
      {
        id: 'osp-2',
        text: 'Verificare l’elenco degli ospiti presenti in struttura tramite registro Check-in e guidarli al punto di raccolta in corte.',
      },
      {
        id: 'osp-3',
        text: 'Se necessario sblocco rapido camere, verificare i codici smart-lock o usare la chiave meccanica master di reception.',
      },
      {
        id: 'osp-4',
        text: 'Informare il referente consortile L.A.R. in caso di necessità di riprotezione notturna presso agriturismo associato.',
      },
    ],
  },
  {
    id: 'meteo_arpae',
    label: 'Allerta Meteo ARPAE',
    subtitle: 'Grandine, raffiche di vento o allagamento terreni e colonnine',
    targetRoute: '/meteo-arpae',
    targetLabel: 'Apri Sportello ARPAE',
    steps: [
      {
        id: 'met-1',
        text: 'Mettere al riparo arredi esterni, postazioni Workation in vigna e disattivare temporaneamente le colonnine e-bike esposte.',
      },
      {
        id: 'met-2',
        text: 'Avvisare ospiti e cicloturisti in arrivo su percorsi interdetti e offrire sosta sicura in corte coperta.',
      },
      {
        id: 'met-3',
        text: 'Verificare deflusso scoline, pozzetti cantina e tenuta coperture serre/rimessa mezzi.',
      },
      {
        id: 'met-4',
        text: 'A evento concluso, scattare foto geolocalizzate con marca temporale nello Sportello ARPAE per pratica assicurativa.',
      },
    ],
  },
  {
    id: 'cyber_nis2',
    label: 'Incidente Cyber NIS2',
    subtitle: 'Ransomware, sospetto furto credenziali o blocco gestionale/smart-lock',
    targetRoute: '/nis2-supply-chain',
    targetLabel: 'Apri Incident NIS2 (24h/72h)',
    steps: [
      {
        id: 'cyb-1',
        text: 'Scollegare immediatamente il PC o dispositivo sospetto dal Wi-Fi / rete locale senza spegnere la macchina (preserva memoria volatile).',
      },
      {
        id: 'cyb-2',
        text: 'Attivare la Modalità Offline (Campagna/Cantina) sui dispositivi operativi sani per proseguire accoglienza e HACCP in locale.',
      },
      {
        id: 'cyb-3',
        text: 'Cambiare le password dei gestionali critici (Alloggiati Web, PEC, Smart-Lock) da dispositivo sicuro.',
      },
      {
        id: 'cyb-4',
        text: 'Avviare la procedura Incident Response NIS2 con timer 24h/72h e bozza notifica CSIRT Italia.',
      },
    ],
  },
];

export const EmergencyPanicModal: React.FC<EmergencyPanicModalProps> = ({ isOpen, onClose }) => {
  const { appState, toggleEmergencyStep, resetEmergencyChecklist, isOnline, toggleSimulatedOffline } =
    useLar();
  const navigate = useNavigate();
  const [selectedId, setSelectedId] = useState<EmergencyScenarioId>('haccp_blackout');

  if (!isOpen) return null;

  const scenario = SCENARIOS.find((s) => s.id === selectedId) ?? SCENARIOS[0];
  const completedCount = scenario.steps.filter((st) =>
    appState.emergencyCheckedIds.includes(st.id)
  ).length;

  const getScenarioIcon = (id: EmergencyScenarioId) => {
    switch (id) {
      case 'haccp_blackout':
        return <Snowflake className="h-4 w-4 shrink-0" />;
      case 'ospiti':
        return <Users className="h-4 w-4 shrink-0" />;
      case 'meteo_arpae':
        return <CloudRainWind className="h-4 w-4 shrink-0" />;
      case 'cyber_nis2':
        return <ShieldAlert className="h-4 w-4 shrink-0" />;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1f261e]/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="emergency-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#8f2d1e]/35 bg-[#faf8f5] p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#e4dfd5] pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#8f2d1e] text-white">
              <Siren className="h-5 w-5" />
            </div>
            <div>
              <h2 id="emergency-modal-title" className="font-serif text-xl font-semibold text-[#1f261e]">
                Modalità Emergenza / Panico L.A.R.
              </h2>
              <p className="text-xs text-[#596157]">
                Procedure operative rapide disponibili anche in assenza di segnale.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi modalità emergenza"
            className="rounded-lg p-2 text-[#596157] hover:bg-[#f3efe8]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Numeri rapidi Emilia-Romagna */}
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-xs">
            <p className="text-[#596157]">NUE Emergenze</p>
            <p className="mt-0.5 flex items-center gap-1 font-mono font-bold text-[#8f2d1e]">
              <PhoneCall className="h-3 w-3" /> 112
            </p>
          </div>
          <div className="rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-xs">
            <p className="text-[#596157]">Vigili del Fuoco</p>
            <p className="mt-0.5 font-mono font-bold text-[#1f261e]">115</p>
          </div>
          <div className="rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-xs">
            <p className="text-[#596157]">CSIRT Italia (ACN)</p>
            <p className="mt-0.5 font-mono font-semibold text-[#1f261e]">24h / 72h</p>
          </div>
          <div className="rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-xs">
            <p className="text-[#596157]">Reperibilità L.A.R.</p>
            <p className="mt-0.5 font-mono font-semibold text-[#2e5a27]">+39 051 897000</p>
          </div>
        </div>

        {/* Selettore 4 emergenze */}
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {SCENARIOS.map((sc) => (
            <button
              key={sc.id}
              type="button"
              onClick={() => setSelectedId(sc.id)}
              className={`flex flex-col items-start gap-1.5 rounded-xl border p-3 text-left text-xs font-medium transition-colors ${
                selectedId === sc.id
                  ? 'border-[#8f2d1e] bg-[#8f2d1e] text-white'
                  : 'border-[#e4dfd5] bg-white text-[#1f261e] hover:bg-[#f3efe8]'
              }`}
            >
              {getScenarioIcon(sc.id)}
              <span>{sc.label}</span>
            </button>
          ))}
        </div>

        {/* Checklist attiva */}
        <div className="mt-5 rounded-xl border border-[#e4dfd5] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4dfd5] pb-3">
            <div>
              <h3 className="font-serif text-lg font-semibold text-[#1f261e]">{scenario.label}</h3>
              <p className="text-xs text-[#596157]">{scenario.subtitle}</p>
            </div>
            <span className="rounded bg-[#eef3ec] px-2.5 py-1 font-mono text-xs font-semibold text-[#2e5a27]">
              {completedCount} / {scenario.steps.length} completati
            </span>
          </div>

          <div className="mt-4 space-y-2.5">
            {scenario.steps.map((step) => {
              const checked = appState.emergencyCheckedIds.includes(step.id);
              return (
                <label
                  key={step.id}
                  className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm transition-colors ${
                    checked
                      ? 'border-[#2e5a27]/35 bg-[#eef3ec]/70 text-[#596157] line-through'
                      : 'border-[#e4dfd5] bg-[#faf8f5] text-[#1f261e]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleEmergencyStep(step.id)}
                    className="mt-1"
                  />
                  <span>{step.text}</span>
                </label>
              );
            })}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#e4dfd5] pt-4">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={resetEmergencyChecklist}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs font-medium text-[#596157] hover:bg-[#f3efe8]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Azzera spunte
              </button>
              {isOnline && (
                <button
                  type="button"
                  onClick={() => toggleSimulatedOffline()}
                  className="rounded-lg border border-[#b85d3b]/40 bg-[#f9efe9] px-3 py-2 text-xs font-medium text-[#94482c] hover:bg-[#f3e3da]"
                >
                  Isola in Modalità Offline
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                onClose();
                navigate(scenario.targetRoute);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2e5a27] px-4 py-2 text-xs font-medium text-white hover:bg-[#22441c]"
            >
              <span>{scenario.targetLabel}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
