import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Leaf,
  MapPin,
  Package,
  Play,
  Route,
  Save,
  Timer,
} from 'lucide-react';
import { useLar } from '../context/LarContext';
import {
  getStructureCoords,
  solveQuboSimulatedAnnealing,
  type QuboSolverOutput,
} from '../utils/quboSolver';

function projectToSvg(
  lat: number,
  lng: number,
  bounds: { minLat: number; maxLat: number; minLng: number; maxLng: number }
): { x: number; y: number } {
  const w = 520;
  const h = 230;
  const padX = 52;
  const padY = 30;
  const spanLng = Math.max(0.4, bounds.maxLng - bounds.minLng);
  const spanLat = Math.max(0.25, bounds.maxLat - bounds.minLat);
  const x = padX + ((lng - bounds.minLng) / spanLng) * (w - padX * 2);
  const y = h - padY - ((lat - bounds.minLat) / spanLat) * (h - padY * 2);
  return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) };
}

export const QuantumRoutingPage: React.FC = () => {
  const { activeProfile, appState, saveQuantumRoutePlan } = useLar();

  const defaultDepotId =
    activeProfile.structureId ?? appState.agriturismi[0]?.id ?? 'agri-podere-sg';

  const [depotId, setDepotId] = useState<string>(defaultDepotId);
  const [selectedStopIds, setSelectedStopIds] = useState<string[]>(() =>
    appState.agriturismi
      .filter((a) => a.id !== defaultDepotId)
      .slice(0, 4)
      .map((a) => a.id)
  );
  const [prioritizePerishables, setPrioritizePerishables] = useState<boolean>(true);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const depot =
    appState.agriturismi.find((a) => a.id === depotId) ?? appState.agriturismi[0];

  const candidateStops = useMemo(
    () => appState.agriturismi.filter((a) => a.id !== depot.id),
    [appState.agriturismi, depot.id]
  );

  const activeStops = useMemo(
    () => candidateStops.filter((a) => selectedStopIds.includes(a.id)).slice(0, 5),
    [candidateStops, selectedStopIds]
  );

  const activeExchanges = useMemo(
    () => appState.exchanges.filter((e) => e.status !== 'consegnato'),
    [appState.exchanges]
  );

  const activeSurplus = useMemo(
    () => appState.surplusListings.filter((s) => s.status !== 'completato'),
    [appState.surplusListings]
  );

  const [solverResult, setSolverResult] = useState<QuboSolverOutput | null>(() => {
    const initialStops = appState.agriturismi.filter((a) => a.id !== defaultDepotId).slice(0, 4);
    if (initialStops.length < 2) return null;
    return solveQuboSimulatedAnnealing({
      depot: appState.agriturismi.find((a) => a.id === defaultDepotId) ?? appState.agriturismi[0],
      stops: initialStops,
      initialTemp: 220,
      coolingRate: 0.985,
      iterations: 2400,
      penaltyWeight: 280,
      prioritizePerishables: true,
    });
  });

  const handleToggleStop = (stopId: string) => {
    setSelectedStopIds((prev) => {
      if (prev.includes(stopId)) {
        return prev.length > 2 ? prev.filter((id) => id !== stopId) : prev;
      }
      if (prev.length >= 5) return prev;
      return [...prev, stopId];
    });
  };

  const handleLoadStopsFromExchanges = () => {
    const collectedIds = new Set<string>();

    activeExchanges.forEach((ex) => {
      const fromMatch = appState.agriturismi.find((a) => a.name === ex.fromAgriturismo);
      const toMatch = appState.agriturismi.find((a) => a.name === ex.toAgriturismo);
      if (fromMatch && fromMatch.id !== depot.id) collectedIds.add(fromMatch.id);
      if (toMatch && toMatch.id !== depot.id) collectedIds.add(toMatch.id);
    });

    activeSurplus.forEach((item) => {
      if (item.agriturismoId !== depot.id) collectedIds.add(item.agriturismoId);
    });

    let nextIds = Array.from(collectedIds).slice(0, 5);
    if (nextIds.length < 2) {
      candidateStops.forEach((c) => {
        if (nextIds.length < 2 && !nextIds.includes(c.id)) {
          nextIds.push(c.id);
        }
      });
    }

    setSelectedStopIds(nextIds);
    const nextStops = candidateStops.filter((a) => nextIds.includes(a.id)).slice(0, 5);
    if (nextStops.length >= 2) {
      const result = solveQuboSimulatedAnnealing({
        depot,
        stops: nextStops,
        initialTemp: 220,
        coolingRate: 0.985,
        iterations: 2400,
        penaltyWeight: 280,
        prioritizePerishables,
      });
      setSolverResult(result);
      setSavedNotice(
        `Caricate ${nextStops.length} tappe dagli scambi ed eccedenze attive e ricalcolato il giro.`
      );
    }
  };

  const handleRunSolver = () => {
    if (activeStops.length < 2) return;
    setSavedNotice(null);
    const result = solveQuboSimulatedAnnealing({
      depot,
      stops: activeStops,
      initialTemp: 220,
      coolingRate: 0.985,
      iterations: 2400,
      penaltyWeight: 280,
      prioritizePerishables,
    });
    setSolverResult(result);
  };

  const handleSaveRoute = () => {
    if (!solverResult) return;
    const saved = saveQuantumRoutePlan({
      depotName: depot.name,
      orderedStops: solverResult.orderedStops.map((s) => `${s.name} (${s.province})`),
      totalDistanceKm: solverResult.optimizedDistanceKm,
      baselineDistanceKm: solverResult.baselineDistanceKm,
      quboEnergy: solverResult.bestEnergy,
      iterations: 2400,
    });
    setSavedNotice(
      `Giro salvato (${saved.id} · ${saved.totalDistanceKm} km totali) nel registro consegne L.A.R.`
    );
  };

  const mapVisual = useMemo(() => {
    const plottedFarms = solverResult
      ? [depot, ...solverResult.orderedStops]
      : appState.agriturismi;
    const coordsList = plottedFarms.map(getStructureCoords);
    const lats = coordsList.map((c) => c.lat);
    const lngs = coordsList.map((c) => c.lng);
    const bounds = {
      minLat: (lats.length ? Math.min(...lats) : 44.1) - 0.15,
      maxLat: (lats.length ? Math.max(...lats) : 44.98) + 0.15,
      minLng: (lngs.length ? Math.min(...lngs) : 9.7) - 0.25,
      maxLng: (lngs.length ? Math.max(...lngs) : 12.1) + 0.25,
    };

    const nodes = plottedFarms.map((agri) => {
      const c = getStructureCoords(agri);
      const svg = projectToSvg(c.lat, c.lng, bounds);
      const stopOrder = solverResult
        ? solverResult.orderedStops.findIndex((s) => s.id === agri.id) + 1
        : 0;
      return {
        id: agri.id,
        name: agri.name,
        province: agri.province,
        isDepot: agri.id === depot.id,
        stopOrder,
        ...svg,
      };
    });

    const orderedCoords = solverResult
      ? [depot, ...solverResult.orderedStops, depot].map((agri) => {
          const c = getStructureCoords(agri);
          return projectToSvg(c.lat, c.lng, bounds);
        })
      : [];

    const routePolyline = orderedCoords.map((p) => `${p.x},${p.y}`).join(' ');
    return { nodes, routePolyline };
  }, [appState.agriturismi, depot, solverResult]);

  const timeSavedMinutes = solverResult ? Math.max(8, Math.round(solverResult.kmSaved * 1.35)) : 0;
  const co2SavedKg = solverResult ? Math.round(solverResult.kmSaved * 0.21 * 10) / 10 : 0;

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#e4dfd5] pb-5 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-medium text-[#b85d3b]">
            Modulo Staff &amp; Admin · Logistica Rete tra Agriturismi
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-[#1f261e]">
            Pianificatore Giri &amp; Consegne L.A.R.
          </h1>
          <p className="mt-1 text-sm text-[#596157]">
            Ottimizza il giro furgoni L.A.R. a partire dagli scambi di filiera e dalle eccedenze attive tra i soci in Emilia-Romagna.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Agriturismo di partenza"
            value={depotId}
            onChange={(e) => {
              const nextDepot = e.target.value;
              setDepotId(nextDepot);
              setSelectedStopIds(
                appState.agriturismi
                  .filter((a) => a.id !== nextDepot)
                  .slice(0, 4)
                  .map((a) => a.id)
              );
            }}
            className="rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-xs font-medium text-[#1f261e]"
          >
            {appState.agriturismi.map((a) => (
              <option key={a.id} value={a.id}>
                Partenza: {a.name} ({a.province})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleLoadStopsFromExchanges}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2e5a27] bg-white px-3.5 py-2 text-xs font-medium text-[#2e5a27] hover:bg-[#eef3ec] whitespace-nowrap shrink-0"
          >
            <Package className="h-3.5 w-3.5" />
            Carica tappe da scambi attivi
          </button>

          <button
            type="button"
            onClick={handleRunSolver}
            className="inline-flex items-center gap-2 rounded-lg bg-[#2e5a27] px-4 py-2 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c] whitespace-nowrap shrink-0"
          >
            <Play className="h-3.5 w-3.5" />
            Calcola Giro Migliore
          </button>
        </div>
      </div>

      {/* Richieste & Scambi Attivi da Ritirare */}
      <section className="rounded-2xl border border-[#e4dfd5] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4dfd5] pb-3">
          <div className="flex items-center gap-2">
            <Package className="h-4 w-4 text-[#b85d3b]" />
            <h2 className="font-serif text-base font-semibold text-[#1f261e]">
              Richieste Filiera &amp; Eccedenze Attive ({activeExchanges.length + activeSurplus.length})
            </h2>
          </div>
          <span className="text-xs text-[#596157]">
            Usa il pulsante in alto per importare automaticamente queste strutture nelle tappe del giro.
          </span>
        </div>

        {activeExchanges.length === 0 && activeSurplus.length === 0 ? (
          <p className="mt-3 text-xs text-[#596157]">
            Nessuno scambio o eccedenza aperta in attesa di ritiro al momento.
          </p>
        ) : (
          <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {activeExchanges.map((ex) => (
              <div
                key={ex.id}
                className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-3 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono font-semibold text-[#b85d3b]">{ex.id}</span>
                  <span className="font-medium text-[#2e5a27]">
                    {ex.status === 'in_transito' ? 'In transito' : 'Da ritirare'}
                  </span>
                </div>
                <p className="mt-1 font-medium text-[#1f261e]">
                  {ex.product} ({ex.quantity} {ex.unit})
                </p>
                <p className="mt-0.5 text-[11px] text-[#596157]">
                  {ex.fromAgriturismo} → {ex.toAgriturismo}
                </p>
              </div>
            ))}

            {activeSurplus.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-3 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono font-semibold text-[#2e5a27]">
                    {item.listingType === 'urgenza' ? 'Urgenza' : 'Eccedenza'}
                  </span>
                  <span className="font-mono text-[#596157]">{item.province}</span>
                </div>
                <p className="mt-1 font-medium text-[#1f261e]">
                  {item.productName} ({item.quantity} {item.unit})
                </p>
                <p className="mt-0.5 text-[11px] text-[#596157]">
                  {item.agriturismoName} · Ritiro {item.pickupWindow}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Selezione Tappe + Mappa Visiva Emilia-Romagna */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-5">
          <div className="flex items-center gap-2 border-b border-[#e4dfd5] pb-3">
            <MapPin className="h-4 w-4 text-[#2e5a27]" />
            <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
              1. Scegli gli Agriturismi da Visitare
            </h2>
          </div>

          <p className="text-xs text-[#596157]">
            Seleziona da 2 a 5 strutture per il giro (partenza e rientro presso{' '}
            <strong className="text-[#1f261e]">{depot.name}</strong>):
          </p>

          <div className="space-y-1.5">
            {candidateStops.map((stop) => {
              const checked = selectedStopIds.includes(stop.id);
              return (
                <label
                  key={stop.id}
                  className={`flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2.5 text-xs ${
                    checked
                      ? 'border-[#2e5a27] bg-[#eef3ec] text-[#1f261e]'
                      : 'border-[#e4dfd5] bg-[#faf8f5] text-[#596157]'
                  }`}
                >
                  <span>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => handleToggleStop(stop.id)}
                      className="mr-2 accent-[#2e5a27]"
                    />
                    <strong>{stop.name}</strong> ({stop.province})
                  </span>
                  <span className="text-[11px] text-[#596157]">{stop.municipality}</span>
                </label>
              );
            })}
          </div>

          <label className="flex items-start gap-2 rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-3 text-xs text-[#1f261e]">
            <input
              type="checkbox"
              checked={prioritizePerishables}
              onChange={(e) => setPrioritizePerishables(e.target.checked)}
              className="mt-0.5 accent-[#2e5a27]"
            />
            <span>
              <strong>Dai priorità ai prodotti freschi / deperibili</strong> (anticipa latticini, frutta o ortaggi nella prima parte del giro)
            </span>
          </label>
        </section>

        <section className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[#e4dfd5] pb-3">
            <div className="flex items-center gap-2">
              <Route className="h-4 w-4 text-[#b85d3b]" />
              <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
                2. Mappa Visiva Giro Emilia-Romagna
              </h2>
            </div>
            <span className="text-xs text-[#596157] tabular-nums">
              {activeStops.length} tappe selezionate
            </span>
          </div>

          <div className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-3">
            <svg
              viewBox="0 0 520 230"
              className="h-56 w-full"
              role="img"
              aria-label="Mappa percorso tra agriturismi L.A.R. in Emilia-Romagna"
            >
              <line
                x1="36"
                y1="72"
                x2="484"
                y2="178"
                stroke="#e4dfd5"
                strokeWidth="2"
                strokeDasharray="6 6"
              />
              {mapVisual.routePolyline && (
                <polyline
                  fill="none"
                  stroke="#2e5a27"
                  strokeWidth="3"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  points={mapVisual.routePolyline}
                />
              )}
              {mapVisual.nodes.map((node) => {
                const active = node.isDepot || node.stopOrder > 0;
                return (
                  <g key={node.id}>
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={node.isDepot ? 12 : active ? 10 : 6}
                      fill={node.isDepot ? '#b85d3b' : active ? '#2e5a27' : '#d5cfc3'}
                      stroke="#ffffff"
                      strokeWidth="2"
                    />
                    {(node.isDepot || node.stopOrder > 0) && (
                      <text
                        x={node.x}
                        y={node.y + 3.5}
                        textAnchor="middle"
                        fill="#ffffff"
                        fontSize="10"
                        fontWeight="bold"
                      >
                        {node.isDepot ? 'P' : node.stopOrder}
                      </text>
                    )}
                    <text
                      x={node.x}
                      y={node.y - 16}
                      textAnchor="middle"
                      fill="#1f261e"
                      fontSize="10"
                      fontWeight={active ? '600' : '400'}
                    >
                      {node.province}
                    </text>
                  </g>
                );
              })}
            </svg>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#596157]">
              <span>
                <strong className="text-[#b85d3b]">P</strong> = Partenza/Rientro ({depot.name})
              </span>
              <span>
                <strong className="text-[#2e5a27]">1..{activeStops.length}</strong> = Ordine consigliato delle fermate
              </span>
            </div>
          </div>

          {solverResult && (
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-3.5">
                <p className="text-xs text-[#596157]">Giro standard senza ordine</p>
                <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-[#596157]">
                  {solverResult.baselineDistanceKm} km
                </p>
              </div>
              <div className="rounded-xl border border-[#2e5a27]/40 bg-[#eef3ec] p-3.5">
                <p className="text-xs font-medium text-[#2e5a27]">Giro ottimizzato L.A.R.</p>
                <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-[#2e5a27]">
                  {solverResult.optimizedDistanceKm} km
                </p>
              </div>
              <div className="rounded-xl border border-[#b85d3b]/30 bg-[#f9efe9] p-3.5">
                <p className="text-xs font-medium text-[#b85d3b]">Risparmio stimato</p>
                <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-[#b85d3b]">
                  -{solverResult.kmSaved} km
                </p>
                <div className="mt-1 flex items-center gap-3 text-[11px] text-[#596157] tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <Timer className="h-3 w-3 text-[#b85d3b]" /> ~{timeSavedMinutes} min
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Leaf className="h-3 w-3 text-[#2e5a27]" /> -{co2SavedKg} kg CO₂
                  </span>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Elenco Tratte in Ordine & Piani Salvati */}
      {solverResult && (
        <section className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4dfd5] pb-3">
            <div className="flex items-center gap-2">
              <Route className="h-4 w-4 text-[#2e5a27]" />
              <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
                3. Sequenza Consigliata delle Fermate
              </h2>
            </div>
            <button
              type="button"
              onClick={handleSaveRoute}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#b85d3b] px-3.5 py-2 text-xs font-medium text-[#faf8f5] hover:bg-[#94482c] whitespace-nowrap shrink-0"
            >
              <Save className="h-3.5 w-3.5" />
              Salva Giro Consegne
            </button>
          </div>

          {savedNotice && (
            <div className="flex items-center gap-2 rounded-xl border border-[#2e5a27]/30 bg-[#eef3ec] p-3 text-xs text-[#2e5a27]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{savedNotice}</span>
            </div>
          )}

          <ol className="grid gap-3 md:grid-cols-2">
            {solverResult.legs.map((leg, idx) => (
              <li
                key={idx}
                className="flex items-center justify-between rounded-xl border border-[#e4dfd5] bg-[#faf8f5] px-4 py-3 text-xs"
              >
                <div>
                  <span className="font-mono font-semibold text-[#b85d3b]">
                    Tappa {idx + 1}:
                  </span>{' '}
                  <span className="font-medium text-[#1f261e]">{leg.fromName}</span> →{' '}
                  <span className="font-medium text-[#1f261e]">{leg.toName}</span>
                </div>
                <span className="font-mono font-semibold tabular-nums text-[#2e5a27] whitespace-nowrap">
                  {leg.distanceKm} km
                </span>
              </li>
            ))}
          </ol>

          {appState.quantumRoutes.length > 0 && (
            <div className="border-t border-[#e4dfd5] pt-4">
              <p className="text-xs font-semibold text-[#596157]">
                Giri salvati di recente ({appState.quantumRoutes.length})
              </p>
              <div className="mt-2 grid gap-2 sm:grid-cols-3 text-xs">
                {appState.quantumRoutes.slice(0, 3).map((plan) => (
                  <div
                    key={plan.id}
                    className="flex items-center justify-between rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2"
                  >
                    <span className="truncate">
                      <strong className="font-mono text-[#b85d3b]">{plan.id}</strong> ·{' '}
                      {plan.depotName}
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-[#2e5a27] whitespace-nowrap">
                      {plan.totalDistanceKm} km
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
