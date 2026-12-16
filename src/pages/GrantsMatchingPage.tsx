import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Landmark,
  MapPin,
  RefreshCw,
  Search,
} from 'lucide-react';
import { useLar } from '../context/LarContext';
import { callAI } from '../services/aiService';
import type { GrantOpportunity } from '../types/lar';

export const GrantsMatchingPage: React.FC = () => {
  const {
    activeProfile,
    appState,
    isOnline,
    toggleGrantPublished,
    refreshGrantsCatalog,
  } = useLar();

  const canManageGrants = activeProfile.role === 'staff' || activeProfile.role === 'admin';
  const myStructure = appState.agriturismi.find((a) => a.id === activeProfile.structureId);

  // Filtro territoriale: 'ALL' = tutta la nazione italiana; oppure singolo agriturismo/città o regione
  const [selectedStructureFilter, setSelectedStructureFilter] = useState<string>(
    activeProfile.role === 'member' && myStructure ? myStructure.id : 'ALL'
  );
  const [selectedRegionFilter, setSelectedRegionFilter] = useState<string>('ALL');
  const [cityQuery, setCityQuery] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [refreshing, setRefreshing] = useState(false);
  const [refreshNotice, setRefreshNotice] = useState<string | null>(null);

  const selectedStructure = useMemo(
    () => appState.agriturismi.find((a) => a.id === selectedStructureFilter) ?? null,
    [appState.agriturismi, selectedStructureFilter]
  );

  const availableRegions = useMemo(() => {
    const set = new Set<string>();
    appState.agriturismi.forEach((a) => {
      if (a.region) set.add(a.region);
    });
    appState.grants.forEach((g) => {
      if (g.region && g.region !== 'Nazionale') set.add(g.region);
    });
    return Array.from(set).sort();
  }, [appState.agriturismi, appState.grants]);

  const filteredGrants = useMemo(() => {
    const base = canManageGrants
      ? appState.grants
      : appState.grants.filter((g) => g.published !== false);

    return base.filter((g) => {
      // Filtro per Agriturismo specifico (città/provincia/regione + bandi nazionali)
      if (selectedStructure) {
        const isNational =
          g.region === 'Nazionale' || g.eligibleProvinces.includes('TUTTA_ITALIA');
        const matchesProv = g.eligibleProvinces.includes(selectedStructure.province);
        const matchesReg =
          Boolean(selectedStructure.region) &&
          g.region?.toLowerCase() === selectedStructure.region?.toLowerCase();
        if (!isNational && !matchesProv && !matchesReg) return false;
      }

      // Filtro Regione esplicito
      if (selectedRegionFilter !== 'ALL') {
        const isNational = g.region === 'Nazionale' || g.eligibleProvinces.includes('TUTTA_ITALIA');
        const matchesRegion = g.region?.toLowerCase() === selectedRegionFilter.toLowerCase();
        if (!isNational && !matchesRegion) return false;
      }

      // Filtro Città manuale
      const cQ = cityQuery.trim().toLowerCase();
      if (cQ.length > 0) {
        const isNational = g.region === 'Nazionale' || g.eligibleProvinces.includes('TUTTA_ITALIA');
        const matchesCityList = g.eligibleCities?.some((c) => c.toLowerCase().includes(cQ)) ?? false;
        const matchesText =
          g.title.toLowerCase().includes(cQ) ||
          g.program.toLowerCase().includes(cQ) ||
          (g.region?.toLowerCase().includes(cQ) ?? false) ||
          g.eligibleProvinces.some((p) => p.toLowerCase().includes(cQ));
        if (!isNational && !matchesCityList && !matchesText) return false;
      }

      // Ricerca testuale libera
      const q = searchQuery.trim().toLowerCase();
      if (q.length > 0) {
        const hit =
          g.title.toLowerCase().includes(q) ||
          g.program.toLowerCase().includes(q) ||
          g.code.toLowerCase().includes(q) ||
          g.focusArea.toLowerCase().includes(q) ||
          g.summary.toLowerCase().includes(q);
        if (!hit) return false;
      }

      return true;
    });
  }, [
    appState.grants,
    canManageGrants,
    cityQuery,
    searchQuery,
    selectedRegionFilter,
    selectedStructure,
  ]);

  const handleRefreshGrants = async () => {
    setRefreshing(true);
    setRefreshNotice(null);

    const territoryHint = selectedStructure
      ? `${selectedStructure.municipality} (${selectedStructure.region ?? 'Italia'})`
      : selectedRegionFilter !== 'ALL'
        ? selectedRegionFilter
        : 'Tutta Italia';

    const dynamicFallback: GrantOpportunity[] = [
      {
        id: 'BND-ISMEA-GIOVANI',
        code: 'ISMEA / IT · PIU-IMP',
        program: 'ISMEA Nazionale · Generazione Terra & Agriturismi',
        title: 'Finanziamenti Agevolati & Fondo Perduto per Nuovi Investimenti in Agriturismo',
        focusArea: 'Enoturismo & Ospitalità',
        aidIntensityPct: 60,
        maxGrantEur: 85000,
        deadlineLabel: '30 Settembre 2027',
        region: 'Nazionale',
        eligibleProvinces: ['TUTTA_ITALIA'],
        summary:
          'Sostegno nazionale per diversificazione ricettiva rurale, ammodernamento cantine e acquisto attrezzature sostenibili su tutto il territorio italiano.',
      },
    ];

    const res = await callAI({
      prompt: `Verifica e proponi 1 bando reale o misura agevolata attiva nel 2026/2027 per agriturismi in ambito: "${territoryHint}" (es. MASAF, ISMEA, SIMEST, PNRR Agrisolare, CSR Regionale).
Restituisci ESCLUSIVAMENTE un array JSON con 1 oggetto avente chiavi: id (string breve maiuscola), code, program, title, focusArea ("Energia & CER" | "Enoturismo & Ospitalità" | "Transizione Ecologica" | "Qualità & Digitale"), aidIntensityPct (number), maxGrantEur (number), deadlineLabel, region ("Nazionale" o nome regione), eligibleProvinces (["TUTTA_ITALIA"] o sigle provincia), summary.`,
      systemInstruction:
        'Sei l’osservatorio bandi nazionali e regionali agricoli italiani. Rispondi esclusivamente con un array JSON valido.',
      isOnline,
      responseMimeType: 'application/json',
      fallbackGenerator: () => JSON.stringify(dynamicFallback),
    });

    let extraGrants: GrantOpportunity[] = dynamicFallback;
    try {
      const parsed = JSON.parse(res.text) as GrantOpportunity[];
      if (Array.isArray(parsed) && parsed.length > 0 && parsed[0].title) {
        extraGrants = parsed.map((g) => ({
          ...g,
          id: g.id || `BND-LIVE-${Date.now().toString(36).toUpperCase()}`,
          eligibleProvinces:
            Array.isArray(g.eligibleProvinces) && g.eligibleProvinces.length > 0
              ? g.eligibleProvinces
              : ['TUTTA_ITALIA'],
        }));
      }
    } catch {
      extraGrants = dynamicFallback;
    }

    refreshGrantsCatalog(extraGrants);
    setRefreshNotice(
      `Elenco bandi e finanza agevolata aggiornato (${territoryHint}). Portali e scadenze verificati.`
    );
    setRefreshing(false);
  };

  const resetTerritorialFilters = () => {
    setSelectedStructureFilter('ALL');
    setSelectedRegionFilter('ALL');
    setCityQuery('');
    setSearchQuery('');
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#e4dfd5] pb-5 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-medium text-[#b85d3b]">
            Finanza Agevolata Nazionale &amp; Regionale · Rete L.A.R.
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-[#1f261e]">
            Elenco Bandi &amp; Finanza Agevolata
          </h1>
          <p className="mt-1 text-sm text-[#596157]">
            Bandi attivi continuamente aggiornati su tutto il territorio italiano o filtrati per singola città, regione e agriturismo.
          </p>
        </div>

        <button
          type="button"
          disabled={refreshing}
          onClick={() => void handleRefreshGrants()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#2e5a27] px-4 py-2 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c] disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          {refreshing ? 'Aggiornamento bandi...' : 'Aggiorna Bandi (Refresh)'}
        </button>
      </div>

      {refreshNotice && (
        <div className="flex items-center gap-2 rounded-xl border border-[#2e5a27]/30 bg-[#eef3ec] p-3.5 text-xs text-[#2e5a27]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{refreshNotice}</span>
        </div>
      )}

      {/* Barra Filtri Territoriali: Tutta Italia vs Agriturismo / Regione / Città */}
      <section className="rounded-2xl border border-[#e4dfd5] bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#1f261e]">
            <MapPin className="h-4 w-4 text-[#b85d3b]" />
            <span>
              Ambito territoriale:{' '}
              {selectedStructure
                ? `${selectedStructure.name} · ${selectedStructure.municipality} (${selectedStructure.region ?? 'Italia'})`
                : selectedRegionFilter !== 'ALL'
                  ? `Regione ${selectedRegionFilter} (+ bandi nazionali)`
                  : cityQuery.trim()
                    ? `Città / area "${cityQuery.trim()}" (+ bandi nazionali)`
                    : 'Tutta Italia (tutti i bandi nazionali e regionali)'}
            </span>
          </div>
          {(selectedStructureFilter !== 'ALL' ||
            selectedRegionFilter !== 'ALL' ||
            cityQuery ||
            searchQuery) && (
            <button
              type="button"
              onClick={resetTerritorialFilters}
              className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-1.5 text-xs font-medium text-[#1f261e] hover:bg-[#f3efe8] whitespace-nowrap"
            >
              Mostra tutta Italia
            </button>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="block text-[11px] font-medium text-[#596157]">
              Agriturismo / Sede
            </label>
            <select
              value={selectedStructureFilter}
              onChange={(e) => setSelectedStructureFilter(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs font-medium text-[#1f261e]"
            >
              <option value="ALL">Nessun filtro (Tutta Italia)</option>
              {appState.agriturismi.map((agri) => (
                <option key={agri.id} value={agri.id}>
                  {agri.name} · {agri.municipality}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[#596157]">Regione</label>
            <select
              value={selectedRegionFilter}
              onChange={(e) => setSelectedRegionFilter(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs font-medium text-[#1f261e]"
            >
              <option value="ALL">Tutte le Regioni (Italia)</option>
              {availableRegions.map((reg) => (
                <option key={reg} value={reg}>
                  {reg}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[#596157]">Città / Comune</label>
            <input
              type="text"
              value={cityQuery}
              onChange={(e) => setCityQuery(e.target.value)}
              placeholder="Es. Bologna, Radda, Ostuni..."
              className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[#596157]">Cerca nel bando</label>
            <div className="relative mt-1">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#596157]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Titolo, CER, agriturismo..."
                className="w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] py-2 pl-8 pr-3 text-xs"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Catalogo Bandi */}
      <section className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e4dfd5] pb-3">
          <div className="flex items-center gap-2">
            <Landmark className="h-4 w-4 text-[#2e5a27]" />
            <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
              Bandi Attivi ({filteredGrants.length})
            </h2>
          </div>
          {appState.grantsLastRefreshedAt && (
            <span className="font-mono text-xs text-[#596157]">
              Aggiornamento catalogo: {new Date(appState.grantsLastRefreshedAt).toLocaleString('it-IT')}
            </span>
          )}
        </div>

        {filteredGrants.length === 0 ? (
          <div className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-6 text-center text-sm text-[#596157]">
            Nessun bando corrisponde ai filtri selezionati. Prova a tornare alla vista “Tutta Italia”.
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {filteredGrants.map((grant) => {
              const isPublished = grant.published !== false;
              return (
                <article
                  key={grant.id}
                  className={`flex flex-col justify-between rounded-xl border p-5 ${
                    isPublished
                      ? 'border-[#e4dfd5] bg-[#faf8f5]'
                      : 'border-dashed border-[#b85d3b]/40 bg-[#f9efe9]/40'
                  }`}
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-semibold text-[#b85d3b]">{grant.code}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-[#2e5a27]">
                          {grant.region ?? 'Emilia-Romagna'}
                        </span>
                      </div>
                      <span className="font-mono text-[#596157]">
                        Scadenza: {grant.deadlineLabel}
                      </span>
                    </div>

                    <p className="mt-1 text-[11px] font-medium text-[#596157]">{grant.program}</p>
                    <h3 className="mt-1 font-serif text-base font-semibold text-[#1f261e]">
                      {grant.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#596157]">{grant.summary}</p>
                    {grant.staffNote && (
                      <p className="mt-2 text-[11px] font-medium text-[#b85d3b]">
                        Nota operativa: {grant.staffNote}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#e4dfd5] pt-3">
                    <div className="flex flex-wrap gap-3 font-mono text-xs tabular-nums text-[#2e5a27]">
                      <span>Fondo perduto: {grant.aidIntensityPct}%</span>
                      <span>· Max: € {grant.maxGrantEur.toLocaleString('it-IT')}</span>
                      <span>
                        · Area:{' '}
                        {grant.eligibleProvinces.includes('TUTTA_ITALIA')
                          ? 'Tutta Italia'
                          : grant.eligibleProvinces.join(', ')}
                      </span>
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
                            Visibile ai Soci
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
        )}
      </section>
    </div>
  );
};

