import React, { useState } from 'react';
import {
  AlertCircle,
  BookmarkCheck,
  CheckCircle2,
  Coins,
  Landmark,
  Search,
  Sparkles,
} from 'lucide-react';
import { AISupervisionPanel } from '../components/ai/AISupervisionPanel';
import { useLar } from '../context/LarContext';
import { ACTIVE_GRANTS } from '../data/seedData';
import { callAI } from '../services/aiService';
import type { GrantMatchResult } from '../types/lar';

export const GrantsMatchingPage: React.FC = () => {
  const { activeProfile, appState, isOnline, saveGrantDossier } = useLar();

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

  const selectedStructure =
    appState.agriturismi.find((a) => a.id === selectedStructureId) ?? appState.agriturismi[0];

  const filteredCatalog = ACTIVE_GRANTS.filter((g) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      g.title.toLowerCase().includes(q) ||
      g.program.toLowerCase().includes(q) ||
      g.focusArea.toLowerCase().includes(q) ||
      g.summary.toLowerCase().includes(q)
    );
  });

  const handleRunAiMatching = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoadingAi(true);
    setAiNotice(null);
    setSavedNotice(null);

    const fallbackMatches: GrantMatchResult[] = ACTIVE_GRANTS.map((grant) => {
      const focusLower = investmentFocus.toLowerCase();
      let score = 74;
      if (grant.focusArea === 'Energia & CER' && (focusLower.includes('foto') || focusLower.includes('cer') || selectedStructure.ebikeCharging)) {
        score = 94;
      } else if (grant.focusArea === 'Enoturismo & Ospitalità' && (focusLower.includes('workation') || focusLower.includes('degust') || selectedStructure.workation.enabled)) {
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
    }).sort((a, b) => b.compatibilityPct - a.compatibilityPct);

    const grantsContext = ACTIVE_GRANTS.map(
      (g) =>
        `- ${g.id} (${g.code}): "${g.title}", area ${g.focusArea}, contributo ${g.aidIntensityPct}% fino a €${g.maxGrantEur}, scadenza ${g.deadlineLabel}.`
    ).join('\n');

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
            Ricerca e matching AI tra il profilo aziendale dell’agriturismo e i bandi PR FESR, PSR, transizione ecologica ed enoturismo.
          </p>
        </div>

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
      </div>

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
            className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 font-mono text-sm"
          />
        </div>

        <div className="flex items-end lg:col-span-3">
          <button
            type="submit"
            disabled={loadingAi}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#2e5a27] px-4 py-2.5 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c] disabled:opacity-50"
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

                  <div className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-3 flex items-center justify-between text-xs">
                    <span className="text-[#596157]">Fondo perduto stimato</span>
                    <span className="font-mono text-base font-semibold text-[#1f261e]">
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
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#2e5a27] px-3.5 py-2 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c]"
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
                Bandi Attivi PR FESR, PSR &amp; Transizione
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
            <strong>Catalogo Dimostrativo Statico:</strong> i bandi elencati sono uno snapshot demo locale (nessun feed live OpenCoesione / Regione Emilia-Romagna). Verificare sempre scadenze e massimali sui portali ufficiali.
          </p>

          <div className="space-y-3">
            {filteredCatalog.map((grant) => (
              <article
                key={grant.id}
                className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-mono font-semibold text-[#b85d3b]">{grant.code}</span>
                  <span className="text-[#596157]">Scadenza: {grant.deadlineLabel}</span>
                </div>
                <h3 className="mt-1 font-serif text-base font-semibold text-[#1f261e]">
                  {grant.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#596157]">{grant.summary}</p>
                <div className="mt-3 flex flex-wrap gap-3 font-mono text-xs text-[#2e5a27]">
                  <span>Intensità aiuto: {grant.aidIntensityPct}%</span>
                  <span>· Massimale: € {grant.maxGrantEur.toLocaleString('it-IT')}</span>
                </div>
              </article>
            ))}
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
                    <span className="rounded bg-[#eef3ec] px-2 py-0.5 font-medium text-[#2e5a27]">
                      {dossier.compatibilityPct}% match
                    </span>
                  </div>
                  <p className="mt-1 font-medium text-sm text-[#1f261e]">{dossier.grantTitle}</p>
                  <p className="mt-0.5 text-[#596157]">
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
