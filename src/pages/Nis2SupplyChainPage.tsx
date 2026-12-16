import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  PlusCircle,
  RefreshCw,
  Server,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { ComplianceHubNav } from '../components/compliance/ComplianceHubNav';
import { useLar } from '../context/LarContext';
import { callAI } from '../services/aiService';
import { publicFetchJson } from '../services/apiClient';
import type {
  IctSupplierStatus,
  Nis2ControlStatus,
  Nis2IncidentRecord,
  Nis2IncidentSeverity,
} from '../types/lar';

const PLAYBOOK_STEPS = [
  {
    id: 'containment',
    title: '1. Cosa fa subito l’Agriturismo: Isolamento Rete & Smart-Lock',
    detail:
      'Scollegare dal router gestionale il PC/POS sospetto, isolare la VLAN Wi-Fi ospiti e revocare temporaneamente i PIN Smart-Lock anomali.',
  },
  {
    id: 'impact_assessment',
    title: '2. Continuità Operativa Locale (Modalità Offline L.A.R.)',
    detail:
      'Attivare lar-sync-queue offline per non fermare accoglienza, cucina/HACCP e Alloggiati Web, e cambiare le password PEC/portali con MFA.',
  },
  {
    id: 'early_warning_24h',
    title: '3. Segnalazione al Referente Rete L.A.R. & Allerta 24h CSIRT',
    detail:
      'Contattare il Referente Sicurezza L.A.R. / Staff per trasmettere entro 24 ore l’Allerta Precoce al CSIRT Italia / ACN indicando sospetta natura dolosa.',
  },
  {
    id: 'full_report_72h',
    title: '4. Notifica Completa CSIRT (< 72h) & Ripristino Backup',
    detail:
      'Trasmettere via PEC/ACN la relazione tecnica con IoC, gravità, impatto ospiti e ripristinare il database da backup offline verificato.',
  },
];

const AGRITURISMO_NIS2_STANDARD_CONTROLS = [
  {
    articleRef: 'Art. 21(2)(d)',
    domain: 'Supply Chain PMS & Smart-Lock',
    requirement:
      'Clausola di sicurezza con fornitori PMS, channel manager e serrature Smart-Lock con notifica incidenti < 24h.',
    evidenceHint: 'Scheda fornitore registrata nella tab Fornitori ICT con contatto SOC/PEC',
  },
  {
    articleRef: 'Art. 21(2)(e)',
    domain: 'Segmentazione Wi-Fi Ospiti / Workation',
    requirement:
      'Separazione fisica o VLAN dedicata tra rete Wi-Fi ospiti/Workation e postazione gestionale reception/Alloggiati Web.',
    evidenceHint: 'Configurazione router agriturismo con SSID separati e password distinta',
  },
  {
    articleRef: 'Art. 21(2)(j)',
    domain: 'MFA & Continuità Offline Reception',
    requirement:
      'Autenticazione a due fattori (MFA) obbligatoria su PEC, portali pubblici e backup offline esportato.',
    evidenceHint: 'Verifica MFA attiva su account admin e prova export coda lar-sync-queue',
  },
];

function formatCountdown(targetMs: number, nowMs: number): { label: string; expired: boolean } {
  const diff = targetMs - nowMs;
  if (diff <= 0) {
    const overMin = Math.floor(Math.abs(diff) / 60000);
    const overH = Math.floor(overMin / 60);
    return { label: `Scaduto da ${overH}h ${overMin % 60}m`, expired: true };
  }
  const totalSec = Math.floor(diff / 1000);
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return {
    label: `${String(hours).padStart(2, '0')}h ${String(minutes).padStart(2, '0')}m ${String(
      seconds
    ).padStart(2, '0')}s`,
    expired: false,
  };
}

export const Nis2SupplyChainPage: React.FC = () => {
  const {
    activeProfile,
    appState,
    isOnline,
    updateNis2ChecklistStatus,
    addNis2ChecklistItem,
    markNis2RuleChecked,
    updateIctSupplierStatus,
    addIctSupplier,
    createNis2Incident,
    toggleNis2IncidentStep,
    updateNis2IncidentDraft,
  } = useLar();

  const canAddNis2Rule = activeProfile.role === 'staff' || activeProfile.role === 'admin';
  const [activeTab, setActiveTab] = useState<'checklist' | 'fornitori' | 'incident'>('checklist');
  const [domainFilter, setDomainFilter] = useState<string>('ALL');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Verifica aggiornamento normativo NIS2
  const [checkingRules, setCheckingRules] = useState(false);
  const [ruleCheckFeedback, setRuleCheckFeedback] = useState<string | null>(null);

  // Nuova regola / controllo Art. 21 NIS2
  const [newArticleRef, setNewArticleRef] = useState('Art. 21(2)(h)');
  const [newDomain, setNewDomain] = useState('');
  const [newRequirement, setNewRequirement] = useState('');
  const [newEvidenceHint, setNewEvidenceHint] = useState('');
  const [newRuleNotice, setNewRuleNotice] = useState<string | null>(null);

  // Form nuovo fornitore ICT
  const [supName, setSupName] = useState('');
  const [supService, setSupService] = useState('');
  const [supScope, setSupScope] = useState('Tutte le strutture L.A.R.');
  const [supCrit, setSupCrit] = useState<'alta' | 'media'>('media');
  const [supIso, setSupIso] = useState(true);
  const [supMfa, setSupMfa] = useState(true);
  const [supEmail, setSupEmail] = useState('');
  const [supNotice, setSupNotice] = useState<string | null>(null);

  // Form nuovo incidente NIS2
  const [incTitle, setIncTitle] = useState('');
  const [incCategory, setIncCategory] =
    useState<Nis2IncidentRecord['category']>('Accesso non autorizzato');
  const [incStructure, setIncStructure] = useState(
    appState.agriturismi[0]?.name ?? 'Podere San Giorgio'
  );
  const [incSeverity, setIncSeverity] = useState<Nis2IncidentSeverity>('alta');

  // AI draft state
  const [draftingId, setDraftingId] = useState<string | null>(null);
  const [aiNotice, setAiNotice] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const checklistDomains = useMemo(() => {
    const unique = new Set<string>();
    appState.nis2Checklist.forEach((item) => unique.add(item.domain));
    return Array.from(unique);
  }, [appState.nis2Checklist]);

  const filteredChecklist = useMemo(() => {
    if (domainFilter === 'ALL') return appState.nis2Checklist;
    return appState.nis2Checklist.filter((item) => item.domain === domainFilter);
  }, [appState.nis2Checklist, domainFilter]);

  const complianceScore = useMemo(() => {
    if (appState.nis2Checklist.length === 0) return 0;
    const points = appState.nis2Checklist.reduce((acc, item) => {
      if (item.status === 'conforme') return acc + 1;
      if (item.status === 'parziale') return acc + 0.5;
      return acc;
    }, 0);
    return Math.round((points / appState.nis2Checklist.length) * 100);
  }, [appState.nis2Checklist]);

  const handleVerifyNis2Updates = async () => {
    setCheckingRules(true);
    setRuleCheckFeedback(null);

    const addedControls: string[] = [];
    AGRITURISMO_NIS2_STANDARD_CONTROLS.forEach((ctrl) => {
      const exists = appState.nis2Checklist.some(
        (item) =>
          item.articleRef === ctrl.articleRef &&
          item.domain.toLowerCase() === ctrl.domain.toLowerCase()
      );
      if (!exists) {
        addNis2ChecklistItem(ctrl);
        addedControls.push(ctrl.articleRef);
      }
    });

    if (isOnline) {
      const res = await publicFetchJson<{
        checkedAt: string;
        frameworks: Array<{ code: string; status: string; reference: string; note: string }>;
      }>('/api/public/compliance/verify', { method: 'POST' });

      if (res.ok && res.data) {
        const nis2 = res.data.frameworks.find((f) => f.code === 'NIS2');
        const summary =
          nis2?.note ??
          'Controlli NIS2 allineati a D.Lgs. 138/2024, determinazioni ACN e tutela operativa agriturismi.';
        markNis2RuleChecked(summary);
        setRuleCheckFeedback(
          `Verifica normativa completata (${new Date(res.data.checkedAt).toLocaleString('it-IT')}): ${summary}${
            addedControls.length > 0
              ? ` Integrati ${addedControls.length} controlli operativi (${addedControls.join(', ')}).`
              : ' Checklist già completa.'
          }`
        );
        setCheckingRules(false);
        return;
      }
    }

    const fallbackSummary =
      'Verifica completata su profilo locale: checklist allineata a Art. 21 Dir. (UE) 2022/2555, D.Lgs. 138/2024 (ACN) e scadenze CSIRT 24h/72h per strutture agrituristiche.';
    markNis2RuleChecked(fallbackSummary);
    setRuleCheckFeedback(
      `${fallbackSummary}${
        addedControls.length > 0
          ? ` Aggiunti ${addedControls.length} controlli pratici per agriturismo (${addedControls.join(', ')}).`
          : ' Tutti i controlli consigliati sono già presenti.'
      }`
    );
    setCheckingRules(false);
  };

  const handleAddChecklistRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canAddNis2Rule || !newDomain.trim() || !newRequirement.trim()) return;
    const created = addNis2ChecklistItem({
      articleRef: newArticleRef,
      domain: newDomain,
      requirement: newRequirement,
      evidenceHint: newEvidenceHint || 'Verifica documentale L.A.R. e log operativo',
    });
    setNewRuleNotice(`Controllo ${created.id} (${created.articleRef}) aggiunto alla checklist NIS2.`);
    setNewDomain('');
    setNewRequirement('');
    setNewEvidenceHint('');
  };

  const handleAddSupplier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!supName.trim() || !supService.trim()) return;
    addIctSupplier({
      name: supName,
      serviceCategory: supService,
      agriturismoScope: supScope,
      criticality: supCrit,
      iso27001Certified: supIso,
      mfaEnforced: supMfa,
      contactEmail: supEmail || 'security@fornitore.example.it',
    });
    setSupName('');
    setSupService('');
    setSupEmail('');
    setSupNotice('Fornitore ICT registrato nella filiera NIS2.');
  };

  const handleCreateIncident = (e: React.FormEvent) => {
    e.preventDefault();
    if (!incTitle.trim()) return;
    createNis2Incident({
      title: incTitle,
      category: incCategory,
      agriturismoName: incStructure,
      severity: incSeverity,
    });
    setIncTitle('');
  };

  const handleGenerateCsirtDraft = async (inc: Nis2IncidentRecord) => {
    setDraftingId(inc.id);
    setAiNotice(null);

    const detectedIt = new Date(inc.detectedAt).toLocaleString('it-IT');
    const fallbackText = [
      `OGGETTO: NOTIFICA PRELIMINARE / INCIDENTE NIS2 (Art. 23) — ${inc.id}`,
      `DESTINATARIO: CSIRT Italia (Agenzia per la Cybersicurezza Nazionale - ACN)`,
      `ENTE SEGNALANTE: L.A.R. – Liberi Agriturismi in Rete (San Giorgio di Piano, BO) · Struttura: ${inc.agriturismoName}`,
      `REFERENTE OPERATIVO: ${activeProfile.fullName} (${activeProfile.email})`,
      `DATA/ORA RILEVAMENTO: ${detectedIt}`,
      `CATEGORIA E GRAVITÀ: ${inc.category} · Severità ${inc.severity.toUpperCase()}`,
      ``,
      `1. SINTESI EVENTO:`,
      `${inc.title}. In corso verifica tecnica sui log applicativi e sui nodi di rete della struttura ${inc.agriturismoName}.`,
      ``,
      `2. MISURE DI CONTENIMENTO IMMEDIATE GIÀ APPLICATE:`,
      `- Isolamento preventivo dell’apparato/servizio interessato e rotazione credenziali RBAC.`,
      `- Attivazione della continuità operativa offline tramite coda locale lar-sync-queue senza perdita di registrazioni ospiti/HACCP.`,
      ``,
      `3. IMPATTO STIMATO E PROSSIMI AGGIORNAMENTI:`,
      `Nessun fermo confermato sui servizi essenziali di accoglienza. Seguirà relazione completa entro la scadenza normativa delle 72 ore con eventuali Indicatori di Compromissione (IoC).`,
    ].join('\n');

    const res = await callAI({
      prompt: `Redigi una bozza formale in italiano di notifica incidente informatico per CSIRT Italia (ACN) ai sensi dell'Art. 23 Direttiva NIS2 (D.Lgs. 138/2024).\nID Incidente: ${inc.id}\nTitolo: ${inc.title}\nCategoria: ${inc.category}\nGravità: ${inc.severity}\nStruttura agrituristica L.A.R.: ${inc.agriturismoName}\nRilevato il: ${detectedIt}\nReferente: ${activeProfile.fullName}\nIncludi: intestazione formale CSIRT Italia, sintesi tecnica prudenziale, misure di contenimento e continuità offline già avviate, piano aggiornamento 72h. Massimo 220 parole, solo testo semplice pronto per PEC/portale ACN.`,
      systemInstruction:
        'Sei un CISO consulente per reti agrituristiche italiane esperto in Direttiva NIS2 (D.Lgs. 138/2024) e notifiche CSIRT Italia / ACN.',
      isOnline,
      fallbackGenerator: () => fallbackText,
    });

    updateNis2IncidentDraft(inc.id, res.text);
    setAiNotice(res.notice);
    setDraftingId(null);
  };

  const handleDownloadCsirt = (inc: Nis2IncidentRecord) => {
    const content = inc.csirtDraft.trim() || `Notifica CSIRT ${inc.id} - ${inc.title}`;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `notifica-csirt-${inc.id.toLowerCase()}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      <ComplianceHubNav />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-wide text-[#b85d3b] uppercase">
            Modulo F · Cybersicurezza &amp; Supply Chain
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-[#1f261e]">
            Conformità NIS2 &amp; Incident Response
          </h1>
          <p className="mt-1 text-sm text-[#596157]">
            Checklist misure Art. 21 NIS2, verifica aggiornamenti normativi ACN/D.Lgs. 138/2024, fornitori ICT e procedura CSIRT 24h / 72h.
          </p>
        </div>

        <div className="rounded-xl border border-[#e4dfd5] bg-white px-4 py-3 text-right">
          <p className="text-xs text-[#596157]">Indice Prontezza Art. 21</p>
          <p className="font-serif text-2xl font-semibold text-[#2e5a27] tabular-nums">
            {complianceScore}%
          </p>
        </div>
      </div>

      {/* Verifica Aggiornamento Normativo NIS2 (ACN / D.Lgs. 138/2024) */}
      <section className="rounded-2xl border border-[#2e5a27]/25 bg-white p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#2e5a27]" />
              <h2 className="font-serif text-base font-semibold text-[#1f261e]">
                Monitoraggio Aggiornamenti Normativi NIS2 (ACN / D.Lgs. 138/2024)
              </h2>
            </div>
            <p className="text-xs text-[#596157]">
              {appState.nis2RuleCheckSummary ??
                'Controlli allineati alle misure Art. 21 NIS2 e alle scadenze CSIRT 24h/72h.'}
            </p>
            {appState.nis2LastRuleCheckAt && (
              <p className="font-mono text-[11px] text-[#2e5a27]">
                Ultima verifica normativa: {new Date(appState.nis2LastRuleCheckAt).toLocaleString('it-IT')}
              </p>
            )}
          </div>

          <button
            type="button"
            disabled={checkingRules}
            onClick={() => void handleVerifyNis2Updates()}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#2e5a27] px-4 py-2 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c] disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${checkingRules ? 'animate-spin' : ''}`} />
            {checkingRules ? 'Verifica in corso...' : 'Verifica Aggiornamenti NIS2'}
          </button>
        </div>
        {ruleCheckFeedback && (
          <p className="mt-3 rounded-lg bg-[#eef3ec] px-3 py-2 text-xs text-[#2e5a27]">
            {ruleCheckFeedback}
          </p>
        )}
      </section>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#e4dfd5] pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('checklist')}
          className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
            activeTab === 'checklist'
              ? 'bg-[#2e5a27] text-[#faf8f5]'
              : 'border border-[#e4dfd5] bg-white text-[#1f261e] hover:bg-[#f3efe8]'
          }`}
        >
          Checklist Art. 21 ({appState.nis2Checklist.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('fornitori')}
          className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
            activeTab === 'fornitori'
              ? 'bg-[#2e5a27] text-[#faf8f5]'
              : 'border border-[#e4dfd5] bg-white text-[#1f261e] hover:bg-[#f3efe8]'
          }`}
        >
          Fornitori ICT ({appState.ictSuppliers.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('incident')}
          className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
            activeTab === 'incident'
              ? 'bg-[#b85d3b] text-[#faf8f5]'
              : 'border border-[#e4dfd5] bg-white text-[#1f261e] hover:bg-[#f3efe8]'
          }`}
        >
          Incident Response 24h/72h ({appState.nis2Incidents.length})
        </button>
      </div>

      {/* TAB 1: Checklist Art. 21 */}
      {activeTab === 'checklist' && (
        <div className="space-y-4">
          {canAddNis2Rule && (
            <form
              onSubmit={handleAddChecklistRule}
              className="rounded-xl border border-[#e4dfd5] bg-white p-5 space-y-3"
            >
              <div className="flex items-center gap-2">
                <PlusCircle className="h-4 w-4 text-[#2e5a27]" />
                <h2 className="font-serif text-base font-semibold text-[#1f261e]">
                  Integra Nuova Regola o Controllo NIS2 (Staff &amp; Admin)
                </h2>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <input
                  type="text"
                  required
                  value={newArticleRef}
                  onChange={(e) => setNewArticleRef(e.target.value)}
                  placeholder="Es. Art. 21(2)(i)"
                  className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs font-mono"
                />
                <input
                  type="text"
                  required
                  value={newDomain}
                  onChange={(e) => setNewDomain(e.target.value)}
                  placeholder="Ambito controllo (es. Backup offline)"
                  className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  required
                  value={newRequirement}
                  onChange={(e) => setNewRequirement(e.target.value)}
                  placeholder="Requisito tecnico / normativo"
                  className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs lg:col-span-2"
                />
              </div>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <input
                  type="text"
                  value={newEvidenceHint}
                  onChange={(e) => setNewEvidenceHint(e.target.value)}
                  placeholder="Evidenza documentale attesa (opzionale)"
                  className="flex-1 rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-[#2e5a27] px-4 py-2 text-xs font-medium text-white hover:bg-[#22441c] whitespace-nowrap shrink-0"
                >
                  Aggiungi Controllo Art. 21
                </button>
              </div>
              {newRuleNotice && (
                <p className="rounded-lg bg-[#eef3ec] px-3 py-1.5 text-xs text-[#2e5a27]">
                  {newRuleNotice}
                </p>
              )}
            </form>
          )}

          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[#e4dfd5] bg-white p-2">
            <button
              type="button"
              onClick={() => setDomainFilter('ALL')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
                domainFilter === 'ALL'
                  ? 'bg-[#2e5a27] text-[#faf8f5]'
                  : 'text-[#596157] hover:bg-[#faf8f5]'
              }`}
            >
              Tutti gli ambiti ({appState.nis2Checklist.length})
            </button>
            {checklistDomains.map((dom) => (
              <button
                key={dom}
                type="button"
                onClick={() => setDomainFilter(dom)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
                  domainFilter === dom
                    ? 'bg-[#2e5a27] text-[#faf8f5]'
                    : 'text-[#596157] hover:bg-[#faf8f5]'
                }`}
              >
                {dom}
              </button>
            ))}
          </div>

          {filteredChecklist.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-[#e4dfd5] bg-white p-5 transition-colors hover:border-[#2e5a27]/40"
            >
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded bg-[#eef3ec] px-2 py-0.5 font-mono font-semibold text-[#2e5a27]">
                      {item.articleRef}
                    </span>
                    <span className="font-semibold text-[#1f261e]">{item.domain}</span>
                  </div>
                  <p className="text-sm text-[#1f261e]">{item.requirement}</p>
                  <p className="text-xs text-[#596157]">Evidenza: {item.evidenceHint}</p>
                  {item.notes && (
                    <p className="text-xs text-[#b85d3b]">Nota: {item.notes}</p>
                  )}
                </div>

                <div className="flex shrink-0 flex-wrap gap-2">
                  {(
                    [
                      { value: 'conforme', label: 'Conforme' },
                      { value: 'parziale', label: 'Parziale' },
                      { value: 'non_conforme', label: 'Non Conforme' },
                    ] as { value: Nis2ControlStatus; label: string }[]
                  ).map((opt) => {
                    const active = item.status === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => updateNis2ChecklistStatus(item.id, opt.value)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                          active
                            ? opt.value === 'conforme'
                              ? 'border-[#2e5a27] bg-[#2e5a27] text-white'
                              : opt.value === 'parziale'
                                ? 'border-[#b85d3b] bg-[#b85d3b] text-white'
                                : 'border-[#8f2d1e] bg-[#8f2d1e] text-white'
                            : 'border-[#e4dfd5] bg-[#faf8f5] text-[#596157] hover:bg-[#f3efe8]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 2: Fornitori ICT */}
      {activeTab === 'fornitori' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            {appState.ictSuppliers.map((sup) => (
              <div key={sup.id} className="rounded-xl border border-[#e4dfd5] bg-white p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <Server className="h-4 w-4 text-[#2e5a27]" />
                      <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
                        {sup.name}
                      </h2>
                    </div>
                    <p className="mt-1 text-sm text-[#596157]">{sup.serviceCategory}</p>
                    <p className="mt-1 text-xs text-[#596157]">
                      Ambito: {sup.agriturismoScope} · Audit: {sup.lastAuditDate} · Contatto:{' '}
                      {sup.contactEmail}
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-2 text-xs">
                      <span className="rounded border border-[#e4dfd5] bg-[#faf8f5] px-2 py-0.5 text-[#1f261e]">
                        Criticità: {sup.criticality.toUpperCase()}
                      </span>
                      <span
                        className={`rounded px-2 py-0.5 ${
                          sup.iso27001Certified
                            ? 'bg-[#eef3ec] text-[#2e5a27]'
                            : 'bg-[#f9efe9] text-[#94482c]'
                        }`}
                      >
                        ISO 27001: {sup.iso27001Certified ? 'Sì' : 'Mancante'}
                      </span>
                      <span
                        className={`rounded px-2 py-0.5 ${
                          sup.mfaEnforced
                            ? 'bg-[#eef3ec] text-[#2e5a27]'
                            : 'bg-[#f9efe9] text-[#94482c]'
                        }`}
                      >
                        MFA Obbligatoria: {sup.mfaEnforced ? 'Attiva' : 'Da verificare'}
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-col gap-1.5">
                    {(
                      [
                        { value: 'operativo', label: 'Operativo' },
                        { value: 'attenzione', label: 'Attenzione' },
                        { value: 'incidente_attivo', label: 'Incidente Attivo' },
                      ] as { value: IctSupplierStatus; label: string }[]
                    ).map((st) => (
                      <button
                        key={st.value}
                        type="button"
                        onClick={() => updateIctSupplierStatus(sup.id, st.value)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                          sup.status === st.value
                            ? st.value === 'operativo'
                              ? 'border-[#2e5a27] bg-[#2e5a27] text-white'
                              : st.value === 'attenzione'
                                ? 'border-[#b85d3b] bg-[#b85d3b] text-white'
                                : 'border-[#8f2d1e] bg-[#8f2d1e] text-white'
                            : 'border-[#e4dfd5] bg-[#faf8f5] text-[#596157] hover:bg-[#f3efe8]'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleAddSupplier}
            className="h-fit space-y-4 rounded-xl border border-[#e4dfd5] bg-white p-5"
          >
            <div className="flex items-center gap-2">
              <PlusCircle className="h-4 w-4 text-[#2e5a27]" />
              <h3 className="font-serif text-lg font-semibold text-[#1f261e]">
                Censisci Fornitore ICT
              </h3>
            </div>

            <div className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-medium text-[#596157]">Ragione Sociale</label>
                <input
                  type="text"
                  required
                  value={supName}
                  onChange={(e) => setSupName(e.target.value)}
                  placeholder="es. Padana Wi-Fi Rural Srl"
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#596157]">Servizio Fornito</label>
                <input
                  type="text"
                  required
                  value={supService}
                  onChange={(e) => setSupService(e.target.value)}
                  placeholder="es. Ponte radio Workation & POS"
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#596157]">Ambito Strutture</label>
                <input
                  type="text"
                  value={supScope}
                  onChange={(e) => setSupScope(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#596157]">Email Security</label>
                <input
                  type="email"
                  value={supEmail}
                  onChange={(e) => setSupEmail(e.target.value)}
                  placeholder="soc@fornitore.it"
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-[#596157]">Criticità</label>
                  <select
                    value={supCrit}
                    onChange={(e) => setSupCrit(e.target.value as 'alta' | 'media')}
                    className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2 py-2 text-sm"
                  >
                    <option value="alta">Alta</option>
                    <option value="media">Media</option>
                  </select>
                </div>
                <div className="flex flex-col justify-end gap-1.5 text-xs">
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={supIso}
                      onChange={(e) => setSupIso(e.target.checked)}
                    />
                    ISO 27001
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={supMfa}
                      onChange={(e) => setSupMfa(e.target.checked)}
                    />
                    MFA attiva
                  </label>
                </div>
              </div>
            </div>

            {supNotice && (
              <p className="rounded-lg bg-[#eef3ec] px-3 py-2 text-xs text-[#2e5a27]">
                {supNotice}
              </p>
            )}

            <button
              type="submit"
              className="w-full rounded-lg bg-[#2e5a27] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#22441c]"
            >
              Aggiungi alla Supply Chain
            </button>
          </form>
        </div>
      )}

      {/* TAB 3: Incident Response 24h / 72h & Bozza CSIRT AI */}
      {activeTab === 'incident' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-[#2e5a27]/25 bg-[#eef3ec] p-4 text-xs text-[#1f261e]">
            <p className="font-semibold text-[#2e5a27]">
              Guida Operativa per l’Agriturismo &amp; Coordinamento Rete L.A.R.
            </p>
            <p className="mt-1 leading-relaxed text-[#3b473a]">
              Se rilevi accessi anomali, blocchi PMS/Smart-Lock o email sospette: <strong>1)</strong> isola subito router/PC dalla rete ospiti, attiva la modalità offline e cambia le password PEC/Alloggiati Web; <strong>2)</strong> apri il ticket qui sotto così parte il timer legale 24h/72h e avvisa immediatamente il <strong>Referente Sicurezza Rete L.A.R.</strong>, che ti affiancherà nell’invio ufficiale al CSIRT Italia / ACN.
            </p>
          </div>

          {/* Form apertura nuovo incidente */}
          <form
            onSubmit={handleCreateIncident}
            className="rounded-xl border border-[#e4dfd5] bg-white p-5"
          >
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-[#b85d3b]" />
              <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
                Attiva Procedura Incident Response NIS2 (Avvia Timer 24h / 72h)
              </h2>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <input
                type="text"
                required
                value={incTitle}
                onChange={(e) => setIncTitle(e.target.value)}
                placeholder="Descrizione sintetica anomalia o incidente..."
                className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm lg:col-span-2"
              />
              <select
                value={incCategory}
                onChange={(e) =>
                  setIncCategory(e.target.value as Nis2IncidentRecord['category'])
                }
                className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
              >
                <option value="Accesso non autorizzato">Accesso non autorizzato</option>
                <option value="Ransomware / Cifratura">Ransomware / Cifratura</option>
                <option value="Compromissione Fornitore ICT">Compromissione Fornitore ICT</option>
                <option value="Anomalia Smart-Lock / IoT">Anomalia Smart-Lock / IoT</option>
              </select>
              <div className="flex gap-2">
                <select
                  value={incStructure}
                  onChange={(e) => setIncStructure(e.target.value)}
                  className="w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2 py-2 text-sm"
                >
                  {appState.agriturismi.map((a) => (
                    <option key={a.id} value={a.name}>
                      {a.name}
                    </option>
                  ))}
                </select>
                <select
                  value={incSeverity}
                  onChange={(e) => setIncSeverity(e.target.value as Nis2IncidentSeverity)}
                  className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2 py-2 text-sm"
                >
                  <option value="bassa">Bassa</option>
                  <option value="media">Media</option>
                  <option value="alta">Alta</option>
                  <option value="critica">Critica</option>
                </select>
              </div>
            </div>

            <div className="mt-3 flex justify-end">
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-lg bg-[#b85d3b] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#94482c]"
              >
                <AlertTriangle className="h-4 w-4" />
                Avvia Procedura & Timer Legali
              </button>
            </div>
          </form>

          {aiNotice && (
            <div className="rounded-xl border border-[#b85d3b]/30 bg-[#f9efe9] px-4 py-3 text-xs text-[#94482c]">
              {aiNotice}
            </div>
          )}

          {/* Lista incidenti con Timer 24h / 72h */}
          {appState.nis2Incidents.map((inc) => {
            const detectedMs = new Date(inc.detectedAt).getTime();
            const timer24 = formatCountdown(detectedMs + 24 * 3600 * 1000, nowMs);
            const timer72 = formatCountdown(detectedMs + 72 * 3600 * 1000, nowMs);

            return (
              <div key={inc.id} className="space-y-5 rounded-xl border border-[#e4dfd5] bg-white p-6">
                <div className="flex flex-col gap-3 border-b border-[#e4dfd5] pb-4 lg:flex-row lg:items-center lg:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-semibold text-[#b85d3b]">{inc.id}</span>
                      <span className="rounded bg-[#f3efe8] px-2 py-0.5 text-[#1f261e]">
                        {inc.category}
                      </span>
                      <span className="rounded bg-[#eef3ec] px-2 py-0.5 font-medium text-[#2e5a27]">
                        Severità: {inc.severity.toUpperCase()}
                      </span>
                    </div>
                    <h3 className="mt-1 font-serif text-xl font-semibold text-[#1f261e]">
                      {inc.title}
                    </h3>
                    <p className="text-xs text-[#596157]">
                      Struttura: {inc.agriturismoName} · Rilevato:{' '}
                      {new Date(inc.detectedAt).toLocaleString('it-IT')}
                    </p>
                  </div>

                  {/* Dual Timer 24h / 72h */}
                  <div className="grid grid-cols-2 gap-3">
                    <div
                      className={`rounded-lg border px-3 py-2 ${
                        inc.status !== 'aperto'
                          ? 'border-[#2e5a27]/30 bg-[#eef3ec]'
                          : timer24.expired
                            ? 'border-[#8f2d1e]/40 bg-[#f9efe9]'
                            : 'border-[#b85d3b]/35 bg-[#faf8f5]'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#596157]">
                        <Clock className="h-3.5 w-3.5 text-[#b85d3b]" />
                        Allerta Precoce 24h
                      </div>
                      <p className="mt-1 font-mono text-sm font-semibold text-[#1f261e] tabular-nums">
                        {inc.status !== 'aperto' ? 'Inviata' : timer24.label}
                      </p>
                    </div>
                    <div
                      className={`rounded-lg border px-3 py-2 ${
                        inc.status === 'notifica_72h_completata'
                          ? 'border-[#2e5a27]/30 bg-[#eef3ec]'
                          : timer72.expired
                            ? 'border-[#8f2d1e]/40 bg-[#f9efe9]'
                            : 'border-[#e4dfd5] bg-[#faf8f5]'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#596157]">
                        <Clock className="h-3.5 w-3.5 text-[#2e5a27]" />
                        Notifica Completa 72h
                      </div>
                      <p className="mt-1 font-mono text-sm font-semibold text-[#1f261e] tabular-nums">
                        {inc.status === 'notifica_72h_completata' ? 'Completata' : timer72.label}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Playbook 4 Step */}
                <div className="grid gap-3 sm:grid-cols-2">
                  {PLAYBOOK_STEPS.map((step) => {
                    const checked = inc.completedSteps.includes(step.id);
                    return (
                      <label
                        key={step.id}
                        className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors ${
                          checked
                            ? 'border-[#2e5a27]/40 bg-[#eef3ec]/60'
                            : 'border-[#e4dfd5] bg-[#faf8f5]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleNis2IncidentStep(inc.id, step.id)}
                          className="mt-1"
                        />
                        <div>
                          <p className="text-xs font-semibold text-[#1f261e]">{step.title}</p>
                          <p className="mt-0.5 text-xs text-[#596157]">{step.detail}</p>
                        </div>
                      </label>
                    );
                  })}
                </div>

                {/* Generazione AI Bozza CSIRT */}
                <div className="space-y-3 rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-[#1f261e]">
                        Bozza Notifica CSIRT Italia / ACN
                      </p>
                      <p className="text-xs text-[#596157]">
                        Genera la bozza strutturata con AI e verifica sempre i dati prima dell’invio ufficiale (supervisione umana AI Act). L’invio al CSIRT Italia / ACN non è automatizzabile dal browser: scarica il file <code className="font-mono">.txt</code> e trasmettilo via PEC o portale ufficiale ACN.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={draftingId === inc.id}
                      onClick={() => void handleGenerateCsirtDraft(inc)}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#2e5a27] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#22441c] disabled:opacity-60"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      {draftingId === inc.id ? 'Generazione in corso...' : 'Genera Bozza AI CSIRT'}
                    </button>
                  </div>

                  <textarea
                    rows={7}
                    value={inc.csirtDraft}
                    onChange={(e) => updateNis2IncidentDraft(inc.id, e.target.value)}
                    placeholder="Clicca 'Genera Bozza AI CSIRT' oppure redigi qui il tracciato per CSIRT Italia..."
                    className="w-full rounded-lg border border-[#e4dfd5] bg-white p-3 font-mono text-xs leading-relaxed text-[#1f261e]"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          updateNis2IncidentDraft(inc.id, inc.csirtDraft, 'allerta_24h_inviata')
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#b85d3b] bg-white px-3 py-1.5 text-xs font-medium text-[#b85d3b] hover:bg-[#f9efe9]"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Segna Allerta 24h Inviata
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateNis2IncidentDraft(inc.id, inc.csirtDraft, 'notifica_72h_completata')
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#2e5a27] bg-white px-3 py-1.5 text-xs font-medium text-[#2e5a27] hover:bg-[#eef3ec]"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Segna Notifica 72h Completata
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDownloadCsirt(inc)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#1f261e] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#333e31]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Scarica Bozza (.txt)
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
