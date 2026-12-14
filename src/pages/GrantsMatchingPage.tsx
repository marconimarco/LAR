import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  BookmarkCheck,
  CheckCircle2,
  Coins,
  Eye,
  EyeOff,
  Landmark,
  Plus,
  Search,
  Sparkles,
} from 'lucide-react';
import { AISupervisionPanel } from '../components/ai/AISupervisionPanel';
import { useLar } from '../context/LarContext';
import { callAI } from '../services/aiService';
import type { EmiliaProvince, GrantMatchResult, GrantOpportunity } from '../types/lar';

const PROVINCES: EmiliaProvince[] = ['BO', 'MO', 'FE', 'RA', 'PR', 'PC'];

export const GrantsMatchingPage: React.FC = () => {
  const {
    activeProfile,
    appState,
    isOnline,
    saveGrantDossier,
    addGrantOpportunity,
    toggleGrantPublished,
  } = useLar();

  const canManageGrants = activeProfile.role === 'staff' || activeProfile.role === 'admin';

  const [selectedStructureId, setSelectedStructureId] = useState<string>(
    activeProfile.structureId ?? appState.agriturismi[0]?.id ?? 'agri-podere-sg'
  );
  const [investmentFocus, setInvestmentFocus] = useState<string>(
    'Fotovoltaico condiviso CER, colonnine e-bike e sala degustazione Workation'
  );
  const [plannedBudgetEur, setPlannedBudgetEur] = useState<number>(48000);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [loadingAi, setLoadingAi] = useState(false);
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  const [matches, setMatches] = useState<GrantMatchResult[] | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // Modulo inserimento nuovo bando per Staff & Admin
  const [showNewGrantForm, setShowNewGrantForm] = useState(false);
  const [grantCode, setGrantCode] = useState('');
  const [grantProgram, setGrantProgram] = useState('PR FESR Emilia-Romagna');
  const [grantTitle, setGrantTitle] = useState('');
  const [grantFocusArea, setGrantFocusArea] =
    useState<GrantOpportunity['focusArea']>('Energia & CER');
  const [grantAidPct, setGrantAidPct] = useState<number>(50);
  const [grantMaxEur, setGrantMaxEur] = useState<number>(80000);
  const [grantDeadline, setGrantDeadline] = useState<string>('30 Settembre 2027');
  const [grantSummary, setGrantSummary] = useState('');
  const [grantStaffNote, setGrantStaffNote] = useState('');
  const [grantProvinces, setGrantProvinces] = useState<EmiliaProvince[]>(PROVINCES);

  const selectedStructure =
    appState.agriturismi.find((a) => a.id === selectedStructureId) ?? appState.agriturismi[0];

  const visibleCatalog = useMemo(() => {
    return canManageGrants
      ? appState.grants
      : appState.grants.filter((g) => g.published !== false);
  }, [appState.grants, canManageGrants]);

  const publishedGrants = useMemo(
    () => appState.grants.filter((g) => g.published !== false),
    [appState.grants]
  );

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return visibleCatalog;
    return visibleCatalog.filter(
      (g) =>
        g.title.toLowerCase().includes(q) ||
        g.program.toLowerCase().includes(q) ||
        g.focusArea.toLowerCase().includes(q) ||
        g.summary.toLowerCase().includes(q)
    );
  }, [searchQuery, visibleCatalog]);

  const handleToggleProvince = (prov: EmiliaProvince) => {
    setGrantProvinces((prev) =>
      prev.includes(prov) ? (prev.length > 1 ? prev.filter((p) => p !== prov) : prev) : [...prev, prov]
    );
  };

  const handleCreateGrant = (event: React.FormEvent) => {
    event.preventDefault();
    if (!canManageGrants || !grantCode.trim() || !grantTitle.trim() || !grantSummary.trim()) return;

    const created = addGrantOpportunity({
      code: grantCode.trim(),
      program: grantProgram.trim() || 'Bando Regionale Emilia-Romagna',
      title: grantTitle.trim(),
      focusArea: grantFocusArea,
      aidIntensityPct: grantAidPct,
      maxGrantEur: grantMaxEur,
      deadlineLabel: grantDeadline.trim(),
      eligibleProvinces: grantProvinces,
      summary: grantSummary.trim(),
      staffNote: grantStaffNote.trim() || undefined,
    });

    setSavedNotice(`Bando "${created.title}" (${created.code}) aggiunto e pubblicato per i soci.`);
    setGrantCode('');
    setGrantTitle('');
    setGrantSummary('');
    setGrantStaffNote('');
    setShowNewGrantForm(false);
  };

  const handleRunAiMatching = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoadingAi(true);
    setAiNotice(null);
    setSavedNotice(null);

    const targetPool = publishedGrants.length > 0 ? publishedGrants : appState.grants;

    const fallbackMatches: GrantMatchResult[] = targetPool
      .map((grant) => {
        const focusLower = investmentFocus.toLowerCase();
        let score = 74;
        if (
          grant.focusArea === 'Energia & CER' &&
          (focusLower.includes('foto') || focusLower.includes('cer') || selectedStructure.ebikeCharging)
        ) {
          score = 94;
        } else if (
          grant.focusArea === 'Enoturismo & Ospitalità' &&
          (focusLower.includes('workation') ||
            focusLower.includes('degust') ||
            selectedStructure.workation.enabled)
        ) {
          score = 91;
        } else if (grant.focusArea === 'Transizione Ecologica' && focusLower.includes('circol')) {
          score = 88;
        } else if (grant.focusArea === 'Qualità & Digitale') {
          score = 84;
        }

        const grantAmount = Math.min(
          grant.maxGrantEur,
          Math.round(plannedBudgetEur * (grant.aidIntensityPct / 100))
        );

        return {
          grantId: grant.id,
          grantTitle: grant.title,
          compatibilityPct: score,
          estimatedNonRepayableEur: grantAmount,
          eligibilityReasons: [
            `Sede operativa in provincia di ${selectedStructure.province} ammessa dal bando ${grant.code}.`,
            `Coerenza con certificazioni attive (${selectedStructure.certifications.join(', ')}).`,
          ],
          missingRequirements: [
            'Preventivi firmati da almeno 2 fornitori qualificati e relazione tecnica asseverata.',
          ],
          nextAction: `Avviare raccolta preventivi entro 15 giorni per la scadenza del ${grant.deadlineLabel}.`,
        };
      })
      .sort((a, b) => b.compatibilityPct - a.compatibilityPct);

    const grantsContext = targetPool
      .map(
        (g) =>
          `- ${g.id} (${g.code}): "${g.title}", area ${g.focusArea}, contributo ${g.aidIntensityPct}% fino a €${g.maxGrantEur}, scadenza ${g.deadlineLabel}.`
      )
      .join('\n');

    const result = await callAI({
      prompt: `Valuta il matching bandi per l'agriturismo "${selectedStructure.name}" (${selectedStructure.municipality}, prov. ${selectedStructure.province}), ${selectedStructure.roomsTotal} camere, specialità: ${selectedStructure.specialties.join(', ')}, certificazioni: ${selectedStructure.certifications.join(', ')}, workation=${selectedStructure.workation.enabled}, colonnine e-bike=${selectedStructure.ebikeCharging}.
Obiettivo investimento dichiarato: "${investmentFocus}" con budget previsto € ${plannedBudgetEur}.

Bandi attivi da valutare:
${grantsContext}

Restituisci ESCLUSIVAMENTE un array JSON valido di oggetti con schema:
[{
  "grantId": string,
  "grantTitle": string,
  "compatibilityPct": number,
  "estimatedNonRepayableEur": number,
  "eligibilityReasons": string[],
  "missingRequirements": string[],
  "nextAction": string
}]`,
      systemInstruction:
        'Sei un consulente di finanza agevolata esperto in PR FESR Emilia-Romagna, PSR/CSR agricolo, CER e bandi enoturismo. Rispondi esclusivamente con un array JSON valido ordinato per compatibilità decrescente.',
      isOnline,
      responseMimeType: 'application/json',
      fallbackGenerator: () => JSON.stringify(fallbackMatches, null, 2),
    });

    try {
      const parsed = JSON.parse(result.text) as GrantMatchResult[];
      if (Array.isArray(parsed) && parsed.length > 0 && typeof parsed[0].compatibilityPct === 'number') {
        setMatches(parsed);
      } else {
        setMatches(fallbackMatches);
      }
    } catch {
      setMatches(fallbackMatches);
    }

    setAiNotice(result.notice);
    setLoadingAi(false);
  };

  const handleSaveDossier = (match: GrantMatchResult) => {
    const saved = saveGrantDossier({
      grantId: match.grantId,
      grantTitle: match.grantTitle,
      agriturismoId: selectedStructureId,
      compatibilityPct: match.compatibilityPct,
      estimatedGrantEur: match.estimatedNonRepayableEur,
    });
    setSavedNotice(
      `Fascicolo ${saved.id} aperto per "${saved.grantTitle}" (€ ${saved.estimatedGrantEur.toLocaleString('it-IT')} stimati).`
    );
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#e4dfd5] pb-5 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-medium text-[#b85d3b]">
            Modulo D · Finanza Agevolata Emilia-Romagna &amp; Nazionale
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-[#1f261e]">
            Motore Bandi &amp; Finanza Agevolata
          </h1>
          <p className="mt-1 text-sm text-[#596157]">
            Ricerca e matching AI tra il profilo aziendale dell’agriturismo e i bandi pubblicati da Staff e Amministrazione L.A.R.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Struttura per matching bandi"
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

          {canManageGrants && (
            <button
              type="button"
              onClick={() => setShowNewGrantForm((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2e5a27] px-3.5 py-2 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c] whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              {showNewGrantForm ? 'Chiudi modulo bando' : 'Pubblica Nuovo Bando'}
            </button>
          )}
        </div>
      </div>

      {/* Form Creazione Nuovo Bando (Staff & Admin) */}
      {canManageGrants && showNewGrantForm && (
        <form
          onSubmit={handleCreateGrant}
          className="space-y-4 rounded-2xl border border-[#2e5a27]/40 bg-white p-6"
        >
          <div className="flex items-center justify-between border-b border-[#e4dfd5] pb-3">
            <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
              Inserisci nuovo bando nel catalogo L.A.R.
            </h2>
            <span className="text-xs text-[#596157]">Visibile subito ai soci nel matching AI</span>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Codice Bando</label>
              <input
                type="text"
                required
                value={grantCode}
                onChange={(e) => setGrantCode(e.target.value)}
                placeholder="Es. CSR-ER-SRD04-2027"
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 font-mono text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Programma / Ente</label>
              <input
                type="text"
                required
                value={grantProgram}
                onChange={(e) => setGrantProgram(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Area Tematica</label>
              <select
                value={grantFocusArea}
                onChange={(e) => setGrantFocusArea(e.target.value as GrantOpportunity['focusArea'])}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs"
              >
                <option value="Energia & CER">Energia &amp; CER</option>
                <option value="Enoturismo & Ospitalità">Enoturismo &amp; Ospitalità</option>
                <option value="Transizione Ecologica">Transizione Ecologica</option>
                <option value="Qualità & Digitale">Qualità &amp; Digitale</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1f261e]">Titolo Bando</label>
            <input
              type="text"
              required
              value={grantTitle}
              onChange={(e) => setGrantTitle(e.target.value)}
              placeholder="Es. Contributo a fondo perduto per stazioni ricarica e-bike e ospitalità rurale"
              className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Intensità Aiuto (%)</label>
              <input
                type="number"
                min={5}
                max={100}
                required
                value={grantAidPct}
                onChange={(e) => setGrantAidPct(Number(e.target.value) || 0)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 font-mono text-xs tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Massimale (€)</label>
              <input
                type="number"
                min={1000}
                step={500}
                required
                value={grantMaxEur}
                onChange={(e) => setGrantMaxEur(Number(e.target.value) || 0)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 font-mono text-xs tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Scadenza</label>
              <input
                type="text"
                required
                value={grantDeadline}
                onChange={(e) => setGrantDeadline(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-[#1f261e]">Province ammesse</span>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {PROVINCES.map((prov) => {
                const selected = grantProvinces.includes(prov);
                return (
                  <button
                    key={prov}
                    type="button"
                    onClick={() => handleToggleProvince(prov)}
                    className={`rounded-lg px-2.5 py-1 font-mono text-xs font-medium ${
                      selected
                        ? 'bg-[#2e5a27] text-[#faf8f5]'
                        : 'border border-[#e4dfd5] bg-[#faf8f5] text-[#596157]'
                    }`}
                  >
                    {prov}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1f261e]">Sintesi &amp; spese ammesse</label>
            <textarea
              rows={2}
              required
              value={grantSummary}
              onChange={(e) => setGrantSummary(e.target.value)}
              placeholder="Descrivi requisiti principali e interventi ammissibili..."
              className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] p-3 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1f261e]">
              Nota istruttoria Staff L.A.R. (opzionale)
            </label>
            <input
              type="text"
              value={grantStaffNote}
              onChange={(e) => setGrantStaffNote(e.target.value)}
              placeholder="Es. Richiede firma digitale legale rappresentante e 2 preventivi comparabili."
              className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs"
            />
          </div>

          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-lg bg-[#2e5a27] px-5 py-2.5 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c]"
          >
            <Plus className="h-4 w-4" />
            Salva e pubblica bando in rete
          </button>
        </form>
      )}

      {/* Form Matching AI */}
      <form
        onSubmit={handleRunAiMatching}
        className="grid gap-4 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:grid-cols-12"
      >
        <div className="lg:col-span-6">
          <label className="block text-xs font-medium text-[#1f261e]">
            Progetto o investimento da finanziare
          </label>
          <input
            type="text"
            required
            value={investmentFocus}
            onChange={(e) => setInvestmentFocus(e.target.value)}
            className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
          />
        </div>

        <div className="lg:col-span-3">
          <label className="block text-xs font-medium text-[#1f261e]">
            Budget investimento (€)
          </label>
          <input
            type="number"
            min={5000}
            step={1000}
            required
            value={plannedBudgetEur}
            onChange={(e) => setPlannedBudgetEur(Number(e.target.value) || 0)}
            className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 font-mono text-sm tabular-nums"
          />
        </div>

        <div className="flex items-end lg:col-span-3">
          <button
            type="submit"
            disabled={loadingAi}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#2e5a27] px-4 py-2.5 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c] disabled:opacity-50 whitespace-nowrap"
          >
            <Sparkles className="h-4 w-4" />
            {loadingAi ? 'Matching AI...' : 'Calcola Matching Bandi AI'}
          </button>
        </div>
      </form>

      {aiNotice && (
        <div className="flex items-center gap-2 rounded-xl border border-[#b85d3b]/30 bg-[#f9efe9] p-3.5 text-xs text-[#94482c]">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{aiNotice}</span>
        </div>
      )}

      {savedNotice && (
        <div className="flex items-center gap-2 rounded-xl border border-[#2e5a27]/30 bg-[#eef3ec] p-3.5 text-xs text-[#2e5a27]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{savedNotice}</span>
        </div>
      )}

      {/* Risultati Matching AI */}
      {matches && (
        <section className="space-y-4">
          <h2 className="font-serif text-xl font-semibold text-[#1f261e]">
            Risultati Matching AI per {selectedStructure.name}
          </h2>
          <div className="grid gap-4 lg:grid-cols-2">
            {matches.map((item) => (
              <article
                key={item.grantId}
                className="flex flex-col justify-between rounded-2xl border border-[#e4dfd5] bg-white p-6"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="font-mono text-xs font-semibold text-[#b85d3b]">
                        {item.grantId}
                      </span>
                      <h3 className="mt-0.5 font-serif text-lg font-semibold text-[#1f261e]">
                        {item.grantTitle}
                      </h3>
                    </div>
                    <div className="rounded-xl bg-[#eef3ec] px-3 py-1.5 text-right shrink-0">
                      <span className="block text-[10px] font-medium text-[#2e5a27]">
                        Compatibilità
                      </span>
                      <span className="font-mono text-lg font-semibold tabular-nums text-[#2e5a27]">
                        {item.compatibilityPct}%
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-3 text-xs">
                    <span className="text-[#596157]">Fondo perduto stimato</span>
                    <span className="font-mono text-base font-semibold tabular-nums text-[#1f261e]">
                      € {item.estimatedNonRepayableEur.toLocaleString('it-IT')}
                    </span>
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-[#2e5a27]">Punti di idoneità:</p>
                    <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-[#596157]">
                      {item.eligibilityReasons.map((reason, idx) => (
                        <li key={idx}>{reason}</li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-[#b85d3b]">Documenti da predisporre:</p>
                    <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-[#596157]">
                      {item.missingRequirements.map((req, idx) => (
                        <li key={idx}>{req}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#e4dfd5] pt-4">
                  <span className="text-xs text-[#596157]">{item.nextAction}</span>
                  <button
                    type="button"
                    onClick={() => handleSaveDossier(item)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#2e5a27] px-3.5 py-2 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c] whitespace-nowrap shrink-0"
                  >
                    <BookmarkCheck className="h-3.5 w-3.5" />
                    Apri Fascicolo
                  </button>
                </div>
              </article>
            ))}
          </div>
          <AISupervisionPanel
            module="Matching Bandi AI"
            prompt={`${selectedStructure.name} (€ ${plannedBudgetEur}): ${investmentFocus}`}
            output={JSON.stringify(matches, null, 2)}
          />
        </section>
      )}

      {/* Catalogo Bandi Attivi + Fascicoli Salvati */}
      <div className="grid gap-8 lg:grid-cols-12">
        <section className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e4dfd5] pb-3">
            <div className="flex items-center gap-2">
              <Landmark className="h-4 w-4 text-[#2e5a27]" />
              <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
                Bandi L.A.R. ({filteredCatalog.length})
              </h2>
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#596157]" />
              <input
                type="search"
                placeholder="Cerca bando..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] py-1.5 pl-8 pr-3 text-xs"
              />
            </div>
          </div>

          <p className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-[11px] text-[#596157]">
            {canManageGrants
              ? 'Gestione Staff/Admin: puoi aggiungere nuovi bandi regionali/nazionali e controllare la visibilità verso i soci agriturismi.'
              : 'Catalogo bandi pubblicati da Staff/Admin L.A.R. Verificare sempre i bandi ufficiali su portali regionali o nazionali prima dell’invio.'}
          </p>

          <div className="space-y-3">
            {filteredCatalog.map((grant) => {
              const isPublished = grant.published !== false;
              return (
                <article
                  key={grant.id}
                  className={`rounded-xl border p-4 ${
                    isPublished
                      ? 'border-[#e4dfd5] bg-[#faf8f5]'
                      : 'border-dashed border-[#b85d3b]/40 bg-[#f9efe9]/40'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-semibold text-[#b85d3b]">{grant.code}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#596157]">{grant.program}</span>
                    </div>
                    <span className="text-[#596157]">Scadenza: {grant.deadlineLabel}</span>
                  </div>
                  <h3 className="mt-1 font-serif text-base font-semibold text-[#1f261e]">
                    {grant.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#596157]">{grant.summary}</p>
                  {grant.staffNote && (
                    <p className="mt-1.5 text-[11px] font-medium text-[#b85d3b]">
                      Nota Staff: {grant.staffNote}
                    </p>
                  )}

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#e4dfd5] pt-2.5">
                    <div className="flex flex-wrap gap-3 font-mono text-xs tabular-nums text-[#2e5a27]">
                      <span>Intensità: {grant.aidIntensityPct}%</span>
                      <span>· Massimale: € {grant.maxGrantEur.toLocaleString('it-IT')}</span>
                      <span>· Prov: {grant.eligibleProvinces.join(', ')}</span>
                    </div>

                    {canManageGrants && (
                      <button
                        type="button"
                        onClick={() => toggleGrantPublished(grant.id)}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 ${
                          isPublished
                            ? 'border border-[#2e5a27]/40 bg-white text-[#2e5a27]'
                            : 'bg-[#b85d3b] text-[#faf8f5]'
                        }`}
                      >
                        {isPublished ? (
                          <>
                            <Eye className="h-3 w-3" />
                            Pubblicato su Soci
                          </>
                        ) : (
                          <>
                            <EyeOff className="h-3 w-3" />
                            Nascosto ai Soci
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <section className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-5">
          <div className="flex items-center gap-2 border-b border-[#e4dfd5] pb-3">
            <Coins className="h-4 w-4 text-[#b85d3b]" />
            <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
              Fascicoli Salvati ({appState.grantDossiers.length})
            </h2>
          </div>

          {appState.grantDossiers.length === 0 ? (
            <p className="text-sm text-[#596157]">
              Avvia il matching AI e clicca “Apri Fascicolo” su uno dei bandi compatibili per monitorare l’istruttoria della tua struttura.
            </p>
          ) : (
            <div className="space-y-3">
              {appState.grantDossiers.map((dossier) => (
                <div
                  key={dossier.id}
                  className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-4 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-semibold text-[#b85d3b]">{dossier.id}</span>
                    <span className="font-mono font-semibold tabular-nums text-[#2e5a27]">
                      {dossier.compatibilityPct}% match
                    </span>
                  </div>
                  <p className="mt-1 font-medium text-sm text-[#1f261e]">{dossier.grantTitle}</p>
                  <p className="mt-0.5 tabular-nums text-[#596157]">
                    {dossier.agriturismoName} · Stimati €{' '}
                    {dossier.estimatedGrantEur.toLocaleString('it-IT')}
                    {!dossier.synced && ' · In coda sync'}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
