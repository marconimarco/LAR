import React, { useState } from 'react';
import {
  ArrowRight,
  CloudRainWind,
  Droplets,
  Flame,
  PhoneCall,
  RotateCcw,
  ShieldAlert,
  Siren,
  Snowflake,
  Tractor,
  Users,
  UtensilsCrossed,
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
    subtitle: 'Tutela catena del freddo (+2 °C / +4 °C), abbattitori e produzione casearia',
    targetRoute: '/registro-campagna',
    targetLabel: 'Apri Log HACCP',
    steps: [
      {
        id: 'haccp-1',
        text: 'Tenere chiuse le porte delle celle frigorifere e dei congelatori per preservare l’inerzia termica.',
      },
      {
        id: 'haccp-2',
        text: 'Annotare l’ora esatta del blackout e leggere le temperature iniziali sui display o termometri a sonda.',
      },
      {
        id: 'haccp-3',
        text: 'Verificare l’avvio del gruppo elettrogeno / inverter fotovoltaico con accumulo ed escludere carichi non essenziali.',
      },
      {
        id: 'haccp-4',
        text: 'Segnalare il guasto al gestore di rete (E-Distribuzione 803.500) annotando il codice POD della struttura.',
      },
      {
        id: 'haccp-5',
        text: 'Se l’interruzione supera 2 ore, contattare un socio L.A.R. vicino dotato di rimorchio ATP (+4 °C) per trasferimento lotti deperibili.',
      },
      {
        id: 'haccp-6',
        text: 'Separare e contrassegnare come “Da verificare / Non servire” eventuali preparazioni fresche che hanno superato +8 °C.',
      },
      {
        id: 'haccp-7',
        text: 'Registrare temperatura di ripristino e azioni correttive nel Registro Campagna & Cantina (anche offline).',
      },
    ],
  },
  {
    id: 'ospiti',
    label: 'Emergenza Ospiti & Primo Soccorso',
    subtitle: 'Malore, infortunio in corte/piscina o evacuazione camere in struttura',
    targetRoute: '/operazioni',
    targetLabel: 'Apri Registro Presenze & PIN',
    steps: [
      {
        id: 'osp-1',
        text: 'Chiamare immediatamente il 112 (Numero Unico Emergenza) comunicando indirizzo esatto, coordinate e codice cancello.',
      },
      {
        id: 'osp-2',
        text: 'Recuperare la valigetta di Primo Soccorso (D.M. 388) e, se presente in corte, il defibrillatore DAE.',
      },
      {
        id: 'osp-3',
        text: 'Inviare un addetto all’ingresso stradale o al cancello principale per guidare i soccorsi fino alla corte/camera.',
      },
      {
        id: 'osp-4',
        text: 'Verificare l’elenco degli ospiti presenti tramite registro Check-in e fare l’appello al punto di raccolta sicuro.',
      },
      {
        id: 'osp-5',
        text: 'Se necessario sblocco rapido camere, usare i codici smart-lock attivi o la chiave meccanica master di reception.',
      },
      {
        id: 'osp-6',
        text: 'Informare il referente consortile L.A.R. in caso di necessità di riprotezione notturna presso agriturismo associato.',
      },
      {
        id: 'osp-7',
        text: 'Annotare ora evento, testimoni e interventi prestati nel registro interno struttura per tutela assicurativa RCT.',
      },
    ],
  },
  {
    id: 'incendio_fumo',
    label: 'Incendio / Fumo Cucina o Bosco',
    subtitle: 'Focolai in cucina ristorante, canna fumaria, fienile, sterpaglie o vigneto',
    targetRoute: '/attrezzature-manutenzioni',
    targetLabel: 'Apri Impianti & Estintori',
    steps: [
      {
        id: 'inc-1',
        text: 'Dare allarme vocale immediato, chiamare i Vigili del Fuoco (115) e segnalare se sono presenti bombole GPL o mezzi agricoli.',
      },
      {
        id: 'inc-2',
        text: 'Chiudere immediatamente le valvole generali di intercettazione Gas/GPL e staccare l’interruttore elettrico generale.',
      },
      {
        id: 'inc-3',
        text: 'Solo se il focolaio è iniziale e sicuro, intervenire con estintore CO₂/schiuma o coperta antifiamma (mai acqua su olio/friggitrice).',
      },
      {
        id: 'inc-4',
        text: 'Evacuare ospiti, bambini e personale dalle camere e sala ristorante verso il punto di raccolta esterno sopravento.',
      },
      {
        id: 'inc-5',
        text: 'Aprire i recinti o mettere al sicuro eventuali animali da cortile/stalla solo senza esporre il personale al fumo.',
      },
      {
        id: 'inc-6',
        text: 'Liberare la strada poderale da trattori o auto per garantire accesso immediato alle autopompe 115.',
      },
    ],
  },
  {
    id: 'allergene_tossinfezione',
    label: 'Allergene Grave / Intossicazione',
    subtitle: 'Sospetta reazione allergica in sala o segnalazione tossinfezione alimentare',
    targetRoute: '/menu-qr',
    targetLabel: 'Apri Menù & Allergeni',
    steps: [
      {
        id: 'all-1',
        text: 'In presenza di difficoltà respiratoria, gonfiore o calo di pressione, chiamare subito il 112/118 indicando shock anafilattico.',
      },
      {
        id: 'all-2',
        text: 'Verificare subito con lo chef gli ingredienti esatti, salse e contaminazioni crociate del piatto servito al tavolo.',
      },
      {
        id: 'all-3',
        text: 'Sospendere immediatamente la somministrazione del lotto o della preparazione sospetta a tutti gli altri tavoli.',
      },
      {
        id: 'all-4',
        text: 'Conservare in frigorifero sigillato un campione rappresentativo della pietanza e delle etichette/lotti materie prime.',
      },
      {
        id: 'all-5',
        text: 'Consegnare al personale sanitario e/o ASL la scheda tecnica del piatto e l’elenco allergeni (Reg. UE 1169/2011).',
      },
      {
        id: 'all-6',
        text: 'Verificare eventuali altri ospiti coinvolti nelle ultime 24h e aprire segnalazione interna di tracciabilità lotti.',
      },
    ],
  },
  {
    id: 'infortunio_agricolo',
    label: 'Infortunio Campagna / Mezzo',
    subtitle: 'Incidente con trattore/attrezzatura in cantina, caduta o puntura in apiario',
    targetRoute: '/attrezzature-manutenzioni',
    targetLabel: 'Apri Registro Mezzi',
    steps: [
      {
        id: 'inf-1',
        text: 'Mettere in sicurezza l’area spegnendo il motore del trattore, presa di forza (PTO) o pompa di travaso in cantina.',
      },
      {
        id: 'inf-2',
        text: 'Chiamare il 112 specificando la zona esatta di campagna (filare, particella, strada bianca o ingresso cantina).',
      },
      {
        id: 'inf-3',
        text: 'Non spostare l’infortunato in caso di sospetto trauma vertebrale o schiacciamento, salvo pericolo imminente di incendio/crollo.',
      },
      {
        id: 'inf-4',
        text: 'Applicare le manovre di primo soccorso (compressione emorragie, ghiaccio, lavaggio oculare da prodotti fitosanitari/detergenti).',
      },
      {
        id: 'inf-5',
        text: 'Inviare una persona con gilet alta visibilità sulla strada principale per indirizzare l’ambulanza o l’elisoccorso.',
      },
      {
        id: 'inf-6',
        text: 'Conservare eventuale scheda di sicurezza (SDS) del prodotto usato e segnalare l’evento per denuncia infortunio INAIL entro i termini.',
      },
    ],
  },
  {
    id: 'guasto_idrico_gas',
    label: 'Fuga Gas / Cantina CO₂ / Idrico',
    subtitle: 'Odore di gas GPL/metano, saturazione CO₂ in cantina o rottura tubazione idrica',
    targetRoute: '/smart-energy',
    targetLabel: 'Apri Utenze & Impianti',
    steps: [
      {
        id: 'gas-1',
        text: 'Non accendere né spegnere interruttori elettrici, luci o fiamme libere nei locali interessati da odore di gas.',
      },
      {
        id: 'gas-2',
        text: 'Chiudere la valvola esterna del serbatoio GPL / contatore metano e spalancare porte e finestre per aerare i locali.',
      },
      {
        id: 'gas-3',
        text: 'In cantina durante fermentazione mosto, non entrare da soli nei locali bassi: ventilare forzatamente prima dell’accesso (rischio CO₂).',
      },
      {
        id: 'gas-4',
        text: 'In caso di rottura idrica, chiudere la saracinesca generale dell’acquedotto/pozzo e disalimentare pompe o quadri vicini all’acqua.',
      },
      {
        id: 'gas-5',
        text: 'Chiamare il pronto intervento gas (800.900.999 / fornitore GPL) o Vigili del Fuoco 115 se la perdita non si arresta.',
      },
      {
        id: 'gas-6',
        text: 'Predisporre scorta d’acqua potabile confezionata per ospiti e cucina e verificare i requisiti igienici prima della riapertura.',
      },
    ],
  },
  {
    id: 'meteo_arpae',
    label: 'Allerta Meteo ARPAE / Danni',
    subtitle: 'Grandine, raffiche di vento o allagamento terreni, vigneti e colonnine',
    targetRoute: '/meteo-arpae',
    targetLabel: 'Apri Sportello ARPAE',
    steps: [
      {
        id: 'met-1',
        text: 'Mettere al riparo arredi esterni, gazebo, postazioni Workation in vigna e staccare le colonnine e-bike esposte.',
      },
      {
        id: 'met-2',
        text: 'Avvisare ospiti e cicloturisti in arrivo su strade/sentieri interdetti offrendo sosta sicura in corte coperta.',
      },
      {
        id: 'met-3',
        text: 'Verificare deflusso scoline, griglie di drenaggio, pozzetti cantina e chiusura portoni serre/rimessa mezzi.',
      },
      {
        id: 'met-4',
        text: 'Controllare la sicurezza di tettoie, pannelli fotovoltaici e rami pericolanti prima di riaprire le aree esterne.',
      },
      {
        id: 'met-5',
        text: 'A evento concluso, scattare foto geolocalizzate con marca temporale nello Sportello ARPAE per pratica assicurativa.',
      },
      {
        id: 'met-6',
        text: 'Verificare eventuali danni a colture, recinzioni o impianti e inviare riepilogo a Staff L.A.R. per eventuali bandi calamità.',
      },
    ],
  },
  {
    id: 'cyber_nis2',
    label: 'Incidente Cyber NIS2',
    subtitle: 'Ransomware, sospetto furto credenziali, phishing o blocco gestionale/smart-lock',
    targetRoute: '/nis2-supply-chain',
    targetLabel: 'Apri Incident NIS2 (24h/72h)',
    steps: [
      {
        id: 'cyb-1',
        text: 'Scollegare immediatamente il PC o dispositivo sospetto dal Wi-Fi / cavo LAN senza spegnere la macchina (preserva prove volatile).',
      },
      {
        id: 'cyb-2',
        text: 'Attivare la Modalità Offline (Campagna/Cantina) sui dispositivi operativi sani per proseguire accoglienza e HACCP in locale.',
      },
      {
        id: 'cyb-3',
        text: 'Disabilitare temporaneamente l’account compromesso e revocare accessi remoti o token fornitori ICT coinvolti.',
      },
      {
        id: 'cyb-4',
        text: 'Cambiare le password dei portali critici (Alloggiati Web, PEC, Home Banking, Smart-Lock) da un dispositivo pulito con MFA attiva.',
      },
      {
        id: 'cyb-5',
        text: 'Verificare l’integrità dei backup offline delle prenotazioni e dei registri ospiti prima di qualsiasi ripristino.',
      },
      {
        id: 'cyb-6',
        text: 'Avviare la procedura Incident Response NIS2 verso Staff L.A.R. con timer 24h/72h e preallerta CSIRT Italia.',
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
  const completionPct = Math.round((completedCount / scenario.steps.length) * 100);

  const getScenarioIcon = (id: EmergencyScenarioId) => {
    switch (id) {
      case 'haccp_blackout':
        return <Snowflake className="h-4 w-4 shrink-0" />;
      case 'ospiti':
        return <Users className="h-4 w-4 shrink-0" />;
      case 'incendio_fumo':
        return <Flame className="h-4 w-4 shrink-0" />;
      case 'allergene_tossinfezione':
        return <UtensilsCrossed className="h-4 w-4 shrink-0" />;
      case 'infortunio_agricolo':
        return <Tractor className="h-4 w-4 shrink-0" />;
      case 'guasto_idrico_gas':
        return <Droplets className="h-4 w-4 shrink-0" />;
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
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#8f2d1e]/35 bg-[#faf8f5] p-6 shadow-xl">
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
                8 protocolli operativi per agriturismo disponibili anche in assenza di segnale.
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

        {/* Numeri rapidi */}
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-xs">
            <p className="text-[#596157]">NUE Emergenze / 118</p>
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

        {/* Selettore 8 scenari emergenza */}
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {SCENARIOS.map((sc) => {
            const scCompleted = sc.steps.filter((st) =>
              appState.emergencyCheckedIds.includes(st.id)
            ).length;
            const isActive = selectedId === sc.id;
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => setSelectedId(sc.id)}
                className={`flex flex-col justify-between gap-2 rounded-xl border p-3 text-left text-xs font-medium transition-colors ${
                  isActive
                    ? 'border-[#8f2d1e] bg-[#8f2d1e] text-white'
                    : 'border-[#e4dfd5] bg-white text-[#1f261e] hover:bg-[#f3efe8]'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  {getScenarioIcon(sc.id)}
                  <span
                    className={`font-mono text-[11px] ${
                      isActive
                        ? 'text-white/90'
                        : scCompleted === sc.steps.length
                          ? 'font-semibold text-[#2e5a27]'
                          : 'text-[#596157]'
                    }`}
                  >
                    {scCompleted}/{sc.steps.length}
                  </span>
                </div>
                <span className="leading-snug">{sc.label}</span>
              </button>
            );
          })}
        </div>

        {/* Checklist attiva */}
        <div className="mt-5 rounded-xl border border-[#e4dfd5] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4dfd5] pb-3">
            <div>
              <h3 className="font-serif text-lg font-semibold text-[#1f261e]">{scenario.label}</h3>
              <p className="text-xs text-[#596157]">{scenario.subtitle}</p>
            </div>
            <span className="rounded bg-[#eef3ec] px-2.5 py-1 font-mono text-xs font-semibold text-[#2e5a27]">
              {completedCount} / {scenario.steps.length} flag completati ({completionPct}%)
            </span>
          </div>

          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#f3efe8]">
            <div
              className="h-full bg-[#2e5a27] transition-all duration-300"
              style={{ width: `${completionPct}%` }}
            />
          </div>

          <div className="mt-4 space-y-2.5">
            {scenario.steps.map((step, index) => {
              const checked = appState.emergencyCheckedIds.includes(step.id);
              return (
                <label
                  key={step.id}
                  className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm transition-colors ${
                    checked
                      ? 'border-[#2e5a27]/35 bg-[#eef3ec]/70 text-[#596157] line-through'
                      : 'border-[#e4dfd5] bg-[#faf8f5] text-[#1f261e] hover:border-[#8f2d1e]/35'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleEmergencyStep(step.id)}
                    className="mt-1 h-4 w-4 accent-[#2e5a27]"
                  />
                  <span>
                    <strong className="mr-1.5 font-mono text-xs text-[#596157]">
                      {String(index + 1).padStart(2, '0')}.
                    </strong>
                    {step.text}
                  </span>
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
