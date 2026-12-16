import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileCode2,
  Recycle,
  RefreshCw,
  Save,
  Sparkles,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { AISupervisionPanel } from '../components/ai/AISupervisionPanel';
import { ComplianceHubNav } from '../components/compliance/ComplianceHubNav';
import { useLar } from '../context/LarContext';
import { callAI } from '../services/aiService';
import type {
  AuditCheckStatus,
  IsoAuditAiReport,
  IsoChecklistItem,
  IsoStandardCode,
} from '../types/lar';

const STANDARD_META: Record<
  IsoStandardCode,
  { label: string; subtitle: string; focus: string }
> = {
  ISO_21401: {
    label: 'ISO 21401 · Sostenibilità',
    subtitle: 'Sistema di gestione per la sostenibilità nelle strutture ricettive rurali',
    focus: 'Collegata al bilancio Economia Circolare & mobilità dolce',
  },
  ISO_22000: {
    label: 'ISO 22000 / HACCP',
    subtitle: 'Sicurezza alimentare, catena del freddo, allergeni e tracciabilità lotti',
    focus: 'Controlli cucina, cantina, caseificio e Menù QR',
  },
  ISO_9001: {
    label: 'ISO 9001 · Qualità di Rete',
    subtitle: 'Processi uniformi di accoglienza, fornitori L.A.R. e continuità NIS2',
    focus: 'Standard consortile L.A.R. Emilia-Romagna',
  },
};

export const IsoQualityPage: React.FC = () => {
  const {
    activeProfile,
    appState,
    isOnline,
    updateIsoChecklistItem,
    saveIsoAuditRecord,
    markIsoRuleChecked,
  } = useLar();

  const [selectedStandard, setSelectedStandard] = useState<IsoStandardCode>('ISO_21401');
  const [selectedStructureId, setSelectedStructureId] = useState<string>(
    activeProfile.structureId ?? appState.agriturismi[0]?.id ?? 'agri-podere-sg'
  );
  const [loadingAi, setLoadingAi] = useState(false);
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  const [generatedReport, setGeneratedReport] = useState<IsoAuditAiReport | null>(null);
  const [rawJsonPreview, setRawJsonPreview] = useState<string>('');
  const [savedAuditMessage, setSavedAuditMessage] = useState<string | null>(null);

  const [checkingIsoUpdates, setCheckingIsoUpdates] = useState(false);
  const [isoUpdateBanner, setIsoUpdateBanner] = useState<string | null>(null);

  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});
  const [savedNoteId, setSavedNoteId] = useState<string | null>(null);

  const selectedStructure =
    appState.agriturismi.find((a) => a.id === selectedStructureId) ?? appState.agriturismi[0];

  const standardItems = useMemo(
    () => appState.isoChecklist.filter((item) => item.standard === selectedStandard),
    [appState.isoChecklist, selectedStandard]
  );

  // Metriche live dal registro Economia Circolare (collegate a ISO 21401)
  const circularMetrics = useMemo(() => {
    const entries = appState.circularEntries;
    const totalKg = entries.reduce((sum, item) => sum + item.quantityKg, 0);
    const totalCo2Kg = entries.reduce((sum, item) => sum + item.co2SavedKg, 0);
    const internalOrLarKg = entries
      .filter((item) => item.destination !== 'consorzio_recupero')
      .reduce((sum, item) => sum + item.quantityKg, 0);
    const circularSharePct = totalKg > 0 ? Math.round((internalOrLarKg / totalKg) * 100) : 0;
    const isoPoints = Math.min(
      100,
      entries.reduce((sum, item) => sum + item.iso21401ContributionPoints, 0)
    );
    return { totalKg, totalCo2Kg, circularSharePct, isoPoints };
  }, [appState.circularEntries]);

  const checklistScorePct = useMemo(() => {
    if (standardItems.length === 0) return 0;
    const earned = standardItems.reduce((sum, item) => {
      if (item.status === 'conforme') return sum + 1;
      if (item.status === 'parziale') return sum + 0.5;
      return sum;
    }, 0);
    const basePct = Math.round((earned / standardItems.length) * 100);
    if (selectedStandard === 'ISO_21401' && circularMetrics.totalKg > 0) {
      return Math.min(100, Math.round(basePct * 0.85 + (circularMetrics.isoPoints / 100) * 15));
    }
    return basePct;
  }, [circularMetrics.isoPoints, circularMetrics.totalKg, selectedStandard, standardItems]);

  const handleRunAiAudit = async () => {
    setLoadingAi(true);
    setAiNotice(null);
    setSavedAuditMessage(null);

    const partials = standardItems.filter((i) => i.status !== 'conforme');
    const readiness: IsoAuditAiReport['certificationReadiness'] =
      checklistScorePct >= 88
        ? 'Pronto per Audit Ente Terzo'
        : checklistScorePct >= 65
          ? 'Azioni Correttive Richieste'
          : 'Non Conforme';

    const fallbackReport: IsoAuditAiReport = {
      standard: selectedStandard,
      complianceScorePct: checklistScorePct,
      certificationReadiness: readiness,
      strengths: [
        ...standardItems
          .filter((i) => i.status === 'conforme')
          .slice(0, 3)
          .map((i) => `${i.clause}: ${i.requirement}`),
        ...(selectedStandard === 'ISO_21401'
          ? [
              `Bilancio Economia Circolare attivo: ${circularMetrics.totalKg} kg recuperati e ${circularMetrics.totalCo2Kg} kg CO₂ risparmiati.`,
            ]
          : []),
      ],
      correctiveActions:
        partials.length > 0
          ? partials.map((item) => ({
              priority: item.status === 'non_conforme' ? 'Alta' : 'Media',
              action: `Completare evidenza per ${item.clause} (${item.evidenceHint})${
                item.notes ? ` — Nota: ${item.notes}` : ''
              }`,
              ownerRole: selectedStandard === 'ISO_22000' ? 'Staff Cucina & Titolare' : 'Titolare Associato',
            }))
          : [
              {
                priority: 'Bassa',
                action: 'Mantenere il riesame trimestrale della direzione e aggiornare i quiz Academy Interna.',
                ownerRole: 'Responsabile Qualità Rete L.A.R.',
              },
            ],
      manualDraftTitle: `Manuale Operativo ${selectedStandard.replace('_', ' ')} — ${selectedStructure.name}`,
      manualDraftSections: [
        {
          heading: '1. Campo di applicazione e contesto L.A.R. Emilia-Romagna',
          content: `Il presente documento disciplina l’applicazione dello standard ${selectedStandard.replace(
            '_',
            ' '
          )} presso ${selectedStructure.name} (${selectedStructure.municipality}), nodo della rete L.A.R. – Liberi Agriturismi in Rete.`,
        },
        {
          heading: '2. Evidenze operative e controlli periodici',
          content: standardItems
            .map((i) => `- ${i.clause} [${i.status.toUpperCase()}]: ${i.evidenceHint}`)
            .join('\n'),
        },
        {
          heading:
            selectedStandard === 'ISO_21401'
              ? '3. Integrazione con Economia Circolare & Rifiuti Agricoli'
              : '3. Supervisione umana, formazione staff e miglioramento continuo',
          content:
            selectedStandard === 'ISO_21401'
              ? `Il bilancio circolare registra ${circularMetrics.totalKg} kg di scarti valorizzati (${circularMetrics.circularSharePct}% a recupero interno o scambio tra soci L.A.R.) con ${circularMetrics.totalCo2Kg} kg CO₂e evitati.`
              : `Tutti i registri operativi offline (lar-sync-queue) e gli attestati Academy Interna confluiscono nel riesame periodico del titolare con validazione umana obbligatoria.`,
        },
      ],
    };

    const checklistSummary = standardItems
      .map(
        (i) =>
          `- ${i.clause} (${i.status}): ${i.requirement}${i.notes ? ` [Nota: ${i.notes}]` : ''}`
      )
      .join('\n');

    const result = await callAI({
      prompt: `Conduci un pre-audit ${selectedStandard} per l’agriturismo "${selectedStructure.name}" (${selectedStructure.municipality}).
Punteggio checklist attuale: ${checklistScorePct}%.
${
  selectedStandard === 'ISO_21401'
    ? `Dati collegati Economia Circolare: ${circularMetrics.totalKg} kg tracciati, ${circularMetrics.circularSharePct}% recupero interno/soci, ${circularMetrics.totalCo2Kg} kg CO2 risparmiata.`
    : ''
}
Requisiti verificati:
${checklistSummary}

Restituisci ESCLUSIVAMENTE un oggetto JSON valido con schema:
{
  "standard": "${selectedStandard}",
  "complianceScorePct": number,
  "certificationReadiness": "Pronto per Audit Ente Terzo" | "Azioni Correttive Richieste" | "Non Conforme",
  "strengths": string[],
  "correctiveActions": [{ "priority": "Alta" | "Media" | "Bassa", "action": string, "ownerRole": string }],
  "manualDraftTitle": string,
  "manualDraftSections": [{ "heading": string, "content": string }]
}`,
      systemInstruction:
        'Sei un Lead Auditor ISO senior specializzato in agriturismi sostenibili e filiere agroalimentari in Emilia-Romagna. Rispondi esclusivamente in JSON valido.',
      isOnline,
      responseMimeType: 'application/json',
      fallbackGenerator: () => JSON.stringify(fallbackReport, null, 2),
    });

    try {
      const parsed = JSON.parse(result.text) as IsoAuditAiReport;
      if (
        typeof parsed.complianceScorePct === 'number' &&
        Array.isArray(parsed.manualDraftSections)
      ) {
        setGeneratedReport(parsed);
        setRawJsonPreview(JSON.stringify(parsed, null, 2));
      } else {
        setGeneratedReport(fallbackReport);
        setRawJsonPreview(JSON.stringify(fallbackReport, null, 2));
      }
    } catch {
      setGeneratedReport(fallbackReport);
      setRawJsonPreview(JSON.stringify(fallbackReport, null, 2));
    }

    setAiNotice(result.notice);
    setLoadingAi(false);
  };

  const handleSaveAudit = () => {
    if (!generatedReport) return;
    const saved = saveIsoAuditRecord({
      agriturismoId: selectedStructureId,
      standard: selectedStandard,
      reportJson: generatedReport,
    });
    setSavedAuditMessage(
      `Audit ${saved.id} salvato nello storico qualità di rete (${saved.scorePct}%).`
    );
  };

  const handleSaveChecklistNote = (item: IsoChecklistItem) => {
    const value = (draftNotes[item.id] ?? item.notes ?? '').trim();
    updateIsoChecklistItem(item.id, item.status, value);
    setSavedNoteId(item.id);
    window.setTimeout(() => {
      setSavedNoteId((prev) => (prev === item.id ? null : prev));
    }, 2600);
  };

  const handleVerifyIsoUpdates = async () => {
    setCheckingIsoUpdates(true);
    setIsoUpdateBanner(null);

    const candidateClauses: IsoChecklistItem[] = [
      {
        id: 'iso-21401-6',
        standard: 'ISO_21401',
        clause: '8.3 · Riduzione plastica & mobilità dolce',
        requirement:
          'Eliminazione monouso in camera/sala e supporto concreto a ricarica e-bike e cicloturismo di rete.',
        evidenceHint: 'Check-list dotazioni camere e registro ricariche colonnina / borracce',
        status: 'parziale',
      },
      {
        id: 'iso-22000-6',
        standard: 'ISO_22000',
        clause: '8.9 · Tracciabilità allergeni digitale (Reg. UE 1169/2011)',
        requirement:
          'Allineamento tra registro materie prime cucina, schede piatti e Menù QR multilingua.',
        evidenceHint: 'Confronto schede ricetta cucina e allergeni pubblicati su Menù QR',
        status: 'parziale',
      },
      {
        id: 'iso-9001-6',
        standard: 'ISO_9001',
        clause: '7.2 · Competenza & formazione continua Academy Interna',
        requirement:
          'Verifica annuale degli attestati Academy su accoglienza, sicurezza alimentare e procedure NIS2.',
        evidenceHint: 'Registro quiz superati in Academy Interna L.A.R.',
        status: 'parziale',
      },
    ];

    const missingClauses = candidateClauses.filter(
      (cand) =>
        !appState.isoChecklist.some(
          (existing) => existing.id === cand.id || existing.clause === cand.clause
        )
    );

    const result = await callAI({
      prompt: `Verifica gli aggiornamenti normativi 2025/2026 applicabili ad agriturismi italiani per ISO 21401 (sostenibilità ricettiva), ISO 22000/HACCP e ISO 9001. Riassumi in massimo 2 frasi pratiche cosa controllare in struttura.`,
      systemInstruction:
        'Sei un Lead Auditor ISO per ospitalità rurale e filiera agroalimentare. Rispondi in italiano chiaro, massimo 45 parole.',
      isOnline,
      fallbackGenerator: () =>
        'Checklist allineate alle revisioni 2026: focus su riduzione plastica/mobilità e-bike (ISO 21401), allineamento allergeni digitali Reg. UE 1169/2011 (ISO 22000) e formazione continua staff in Academy (ISO 9001).',
    });

    markIsoRuleChecked(result.text, missingClauses);
    setIsoUpdateBanner(
      missingClauses.length > 0
        ? `Checklist ISO aggiornata: aggiunte ${missingClauses.length} nuove clausole operative alle norme ISO 21401, 22000 e 9001.`
        : 'Tutte le clausole ISO 21401, 22000 e 9001 sono già aggiornate alla versione più recente.'
    );
    setCheckingIsoUpdates(false);
  };

  const handleDownloadManual = () => {
    if (!generatedReport) return;
    const body = [
      `# ${generatedReport.manualDraftTitle}`,
      `Data generazione: ${new Date().toLocaleDateString('it-IT')}`,
      `Punteggio conformità stimato: ${generatedReport.complianceScorePct}% (${generatedReport.certificationReadiness})`,
      '',
      ...generatedReport.manualDraftSections.flatMap((sec) => [
        `## ${sec.heading}`,
        sec.content,
        '',
      ]),
      '## Piano Azioni Correttive',
      ...generatedReport.correctiveActions.map(
        (act) => `- [${act.priority}] ${act.action} (Responsabile: ${act.ownerRole})`
      ),
    ].join('\n');

    const blob = new Blob([body], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `manuale-${selectedStandard.toLowerCase()}-${selectedStructureId}.md`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      <ComplianceHubNav />

      <div className="flex flex-col justify-between gap-4 border-b border-[#e4dfd5] pb-5 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-medium text-[#b85d3b]">
            Modulo C · Sistema Qualità Consortile L.A.R.
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-[#1f261e]">
            Assistente ISO &amp; Qualità di Rete
          </h1>
          <p className="mt-1 text-sm text-[#596157]">
            Audit guidato per ISO 21401, ISO 22000/HACCP e ISO 9001 con schema JSON, note verificate e aggiornamento continuo delle checklist.
          </p>
        </div>

        <select
          aria-label="Struttura oggetto di audit"
          value={selectedStructureId}
          onChange={(e) => setSelectedStructureId(e.target.value)}
          disabled={activeProfile.role === 'member' && Boolean(activeProfile.structureId)}
          className="rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-xs font-medium text-[#1f261e] disabled:opacity-75"
        >
          {appState.agriturismi.map((agri) => (
            <option key={agri.id} value={agri.id}>
              {agri.name} ({agri.province})
            </option>
          ))}
        </select>
      </div>

      {/* Monitoraggio & Aggiornamento Normativo Checklist ISO */}
      <section className="rounded-2xl border border-[#2e5a27]/25 bg-white p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <ClipboardCheck className="h-4 w-4 text-[#2e5a27]" />
              <h2 className="font-serif text-base font-semibold text-[#1f261e]">
                Aggiornamento Normative ISO 21401 · ISO 22000 · ISO 9001
              </h2>
            </div>
            <p className="text-xs text-[#596157]">
              {appState.isoRuleCheckSummary ??
                'Verifica le revisioni recenti delle norme ISO per allineare le checklist di tutte le strutture L.A.R.'}
            </p>
            {appState.isoLastRuleCheckAt && (
              <p className="font-mono text-[11px] text-[#2e5a27]">
                Ultimo aggiornamento checklist: {new Date(appState.isoLastRuleCheckAt).toLocaleString('it-IT')}
              </p>
            )}
          </div>

          <button
            type="button"
            disabled={checkingIsoUpdates}
            onClick={() => void handleVerifyIsoUpdates()}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#2e5a27] px-4 py-2 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c] disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${checkingIsoUpdates ? 'animate-spin' : ''}`} />
            {checkingIsoUpdates ? 'Verifica ISO in corso...' : 'Verifica Aggiornamenti ISO'}
          </button>
        </div>

        {isoUpdateBanner && (
          <p className="mt-3 rounded-lg bg-[#eef3ec] px-3 py-2 text-xs text-[#2e5a27]">
            {isoUpdateBanner}
          </p>
        )}
      </section>

      {/* Percorso Guidato 3 Passi + Nota Ente Certificatore */}
      <section className="rounded-2xl border border-[#e4dfd5] bg-white p-5 space-y-3">
        <div className="grid gap-3 md:grid-cols-3">
          <div className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-3.5 text-xs">
            <p className="font-mono font-semibold text-[#2e5a27]">01. Scegli la norma</p>
            <p className="mt-1 text-[#596157]">
              Seleziona ISO 21401 (sostenibilità), ISO 22000 (HACCP) o ISO 9001 (processi di rete).
            </p>
          </div>
          <div className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-3.5 text-xs">
            <p className="font-mono font-semibold text-[#2e5a27]">02. Verifica requisiti &amp; note</p>
            <p className="mt-1 text-[#596157]">
              Aggiorna stato Conforme / Parziale / Non conforme e annota le evidenze trovate in azienda.
            </p>
          </div>
          <div className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-3.5 text-xs">
            <p className="font-mono font-semibold text-[#b85d3b]">03. Genera Pre-Audit &amp; Manuale</p>
            <p className="mt-1 text-[#596157]">
              Ottieni il piano azioni correttive e la bozza manuale scaricabile (.md) prima dell’audit ufficiale.
            </p>
          </div>
        </div>
        <p className="text-[11px] text-[#596157]">
          <strong>Avviso trasparenza:</strong> questo modulo supporta il pre-audit interno e la stesura delle bozze documentali; la certificazione legale è rilasciata esclusivamente da un Ente Terzo accreditato.
        </p>
      </section>

      {/* Selettore Standard ISO */}
      <div className="grid gap-4 md:grid-cols-3">
        {(Object.keys(STANDARD_META) as IsoStandardCode[]).map((code) => {
          const meta = STANDARD_META[code];
          const active = selectedStandard === code;
          return (
            <button
              key={code}
              type="button"
              onClick={() => {
                setSelectedStandard(code);
                setGeneratedReport(null);
                setSavedAuditMessage(null);
              }}
              className={`rounded-2xl border p-5 text-left transition-colors ${
                active
                  ? 'border-[#2e5a27] bg-[#eef3ec]'
                  : 'border-[#e4dfd5] bg-white hover:bg-[#faf8f5]'
              }`}
            >
              <p className="font-serif text-lg font-semibold text-[#1f261e]">{meta.label}</p>
              <p className="mt-1 text-xs leading-relaxed text-[#596157]">{meta.subtitle}</p>
              <p className="mt-2 text-[11px] font-medium text-[#b85d3b]">{meta.focus}</p>
            </button>
          );
        })}
      </div>

      {/* Collegamento live Bilancio Circolare -> ISO 21401 */}
      {selectedStandard === 'ISO_21401' && (
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#2e5a27]/30 bg-[#eef3ec] p-5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <Recycle className="mt-0.5 h-5 w-5 shrink-0 text-[#2e5a27]" />
            <div>
              <p className="text-sm font-semibold text-[#1f261e]">
                Bilancio Economia Circolare collegato a ISO 21401
              </p>
              <p className="mt-0.5 text-xs text-[#3b473a]">
                <span className="font-mono font-semibold tabular-nums">{circularMetrics.totalKg} kg</span> tracciati ·{' '}
                <span className="font-mono font-semibold tabular-nums">{circularMetrics.circularSharePct}%</span> valorizzati in azienda o tra soci L.A.R. ·{' '}
                <span className="font-mono font-semibold tabular-nums">{circularMetrics.totalCo2Kg} kg CO₂e</span> risparmiata
              </p>
            </div>
          </div>
          <Link
            to="/rete-associati"
            className="inline-flex shrink-0 items-center justify-center rounded-lg border border-[#2e5a27] bg-white px-3.5 py-2 text-xs font-medium text-[#2e5a27] hover:bg-[#faf8f5] whitespace-nowrap"
          >
            Apri Scambi &amp; Registro CER
          </Link>
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Checklist Interattiva */}
        <section className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-6">
          <div className="flex items-center justify-between border-b border-[#e4dfd5] pb-3">
            <div className="flex items-center gap-2">
              <ClipboardCheck className="h-4 w-4 text-[#2e5a27]" />
              <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
                Checklist Verifica ({STANDARD_META[selectedStandard].label})
              </h2>
            </div>
            <span className="rounded-lg bg-[#eef3ec] px-2.5 py-1 font-mono text-sm font-semibold tabular-nums text-[#2e5a27]">
              {checklistScorePct}%
            </span>
          </div>

          <div className="space-y-4">
            {standardItems.map((item) => {
              const currentDraft = draftNotes[item.id] ?? item.notes ?? '';
              const hasPendingEdit =
                draftNotes[item.id] !== undefined &&
                draftNotes[item.id].trim() !== (item.notes ?? '').trim();

              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#b85d3b]">{item.clause}</span>
                    <div className="flex gap-1">
                      {(['conforme', 'parziale', 'non_conforme'] as AuditCheckStatus[]).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => updateIsoChecklistItem(item.id, st, currentDraft)}
                          className={`rounded px-2 py-1 text-[11px] font-medium capitalize ${
                            item.status === st
                              ? st === 'conforme'
                                ? 'bg-[#2e5a27] text-[#faf8f5]'
                                : st === 'parziale'
                                  ? 'bg-[#d4963a] text-white'
                                  : 'bg-[#b85d3b] text-[#faf8f5]'
                              : 'border border-[#e4dfd5] bg-white text-[#596157]'
                          }`}
                        >
                          {st.replace('_', ' ')}
                        </button>
                      ))}
                    </div>
                  </div>

                  <p className="text-sm font-medium text-[#1f261e]">{item.requirement}</p>
                  <p className="text-xs text-[#596157]">Evidenza: {item.evidenceHint}</p>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSaveChecklistNote(item);
                    }}
                    className="flex flex-col gap-2 sm:flex-row"
                  >
                    <input
                      type="text"
                      placeholder="Aggiungi nota di verifica o riferimento documentale..."
                      value={currentDraft}
                      onChange={(e) =>
                        setDraftNotes((prev) => ({ ...prev, [item.id]: e.target.value }))
                      }
                      className="flex-1 rounded-lg border border-[#e4dfd5] bg-white px-2.5 py-1.5 text-xs text-[#1f261e]"
                    />
                    <button
                      type="submit"
                      className={`inline-flex items-center justify-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
                        hasPendingEdit
                          ? 'bg-[#2e5a27] text-[#faf8f5] hover:bg-[#22441c]'
                          : 'border border-[#e4dfd5] bg-white text-[#1f261e] hover:bg-[#f3efe8]'
                      }`}
                    >
                      <Save className="h-3 w-3" />
                      Salva nota
                    </button>
                  </form>

                  {savedNoteId === item.id && (
                    <p className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2e5a27]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Nota salvata nel pre-audit e inclusa nel report AI.
                    </p>
                  )}
                  {savedNoteId !== item.id && item.notes?.trim() && (
                    <p className="text-[11px] text-[#2e5a27]">
                      Nota registrata: <strong>{item.notes}</strong>
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          <button
            type="button"
            disabled={loadingAi}
            onClick={() => void handleRunAiAudit()}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#2e5a27] px-4 py-3 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c] disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" />
            {loadingAi
              ? 'Elaborazione audit JSON & manuale...'
              : 'Genera Audit JSON & Bozza Manuale con AI'}
          </button>
        </section>

        {/* Output JSON & Bozza Manuale */}
        <section className="space-y-5 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4dfd5] pb-3">
            <div className="flex items-center gap-2">
              <FileCode2 className="h-4 w-4 text-[#b85d3b]" />
              <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
                Esito Audit JSON &amp; Bozza Manuale
              </h2>
            </div>

            {generatedReport && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadManual}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-1.5 text-xs font-medium text-[#1f261e] hover:bg-[#f3efe8]"
                >
                  <Download className="h-3.5 w-3.5 text-[#2e5a27]" />
                  <span>Manuale (.md)</span>
                </button>
                <button
                  type="button"
                  onClick={handleSaveAudit}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#b85d3b] px-3 py-1.5 text-xs font-medium text-[#faf8f5] hover:bg-[#94482c]"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>Salva Audit</span>
                </button>
              </div>
            )}
          </div>

          {aiNotice && (
            <div className="flex items-center gap-2 rounded-xl border border-[#b85d3b]/30 bg-[#f9efe9] p-3 text-xs text-[#94482c]">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{aiNotice}</span>
            </div>
          )}

          {savedAuditMessage && (
            <div className="flex items-center gap-2 rounded-xl border border-[#2e5a27]/30 bg-[#eef3ec] p-3 text-xs text-[#2e5a27]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{savedAuditMessage}</span>
            </div>
          )}

          {generatedReport ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-4">
                <div>
                  <p className="text-xs text-[#596157]">Stato preparazione ente terzo</p>
                  <p className="font-serif text-lg font-semibold text-[#1f261e]">
                    {generatedReport.certificationReadiness}
                  </p>
                </div>
                <span className="font-mono text-2xl font-semibold tabular-nums text-[#2e5a27]">
                  {generatedReport.complianceScorePct}%
                </span>
              </div>

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-[#596157]">
                  Azioni Correttive Prioritarie
                </h3>
                <div className="mt-2 space-y-2">
                  {generatedReport.correctiveActions.map((act, idx) => (
                    <div
                      key={`${act.priority}-${idx}`}
                      className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-3 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`font-semibold ${
                            act.priority === 'Alta'
                              ? 'text-[#b85d3b]'
                              : act.priority === 'Media'
                                ? 'text-[#9c6b19]'
                                : 'text-[#2e5a27]'
                          }`}
                        >
                          Priorità {act.priority}
                        </span>
                        <span className="text-[#596157]">{act.ownerRole}</span>
                      </div>
                      <p className="mt-1 text-sm text-[#1f261e]">{act.action}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-3 border-t border-[#e4dfd5] pt-4">
                <h3 className="font-serif text-base font-semibold text-[#1f261e]">
                  {generatedReport.manualDraftTitle}
                </h3>
                {generatedReport.manualDraftSections.map((sec, idx) => (
                  <div key={idx} className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-3.5">
                    <p className="text-xs font-semibold text-[#2e5a27]">{sec.heading}</p>
                    <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-[#1f261e]">
                      {sec.content}
                    </p>
                  </div>
                ))}
              </div>

              <details className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-3">
                <summary className="cursor-pointer text-xs font-medium text-[#596157]">
                  Visualizza output JSON strutturato
                </summary>
                <pre className="mt-3 max-h-64 overflow-auto font-mono text-[11px] text-[#1f261e]">
                  {rawJsonPreview}
                </pre>
              </details>

              <AISupervisionPanel
                module={`Audit ISO (${selectedStandard})`}
                prompt={`Pre-audit ${selectedStandard} per ${selectedStructure.name}`}
                output={rawJsonPreview}
              />
            </div>
          ) : (
            <p className="text-sm leading-relaxed text-[#596157]">
              Aggiorna gli stati della checklist a sinistra e avvia l’assistente AI per ottenere il punteggio di conformità, il piano azioni correttive e la bozza del manuale qualità in formato JSON strutturato.
            </p>
          )}

          {appState.isoAudits.length > 0 && (
            <div className="border-t border-[#e4dfd5] pt-4">
              <p className="text-xs font-semibold text-[#596157]">Storico audit salvati</p>
              <div className="mt-2 space-y-2">
                {appState.isoAudits.slice(0, 4).map((aud) => (
                  <div
                    key={aud.id}
                    className="flex items-center justify-between rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-[#1f261e]">
                        {aud.standard.replace('_', ' ')}
                      </span>
                      <span className="text-[#596157]"> · {aud.agriturismoName}</span>
                    </div>
                    <span className="font-mono font-semibold text-[#2e5a27]">{aud.scorePct}%</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
