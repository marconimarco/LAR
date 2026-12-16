import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Leaf,
  Package,
  RefreshCw,
  Route,
  Save,
  Timer,
  Wine,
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
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [recalcSeed, setRecalcSeed] = useState<number>(0);

  const depot =
    appState.agriturismi.find((a) => a.id === depotId) ?? appState.agriturismi[0];

  const activeExchanges = useMemo(
    () => appState.exchanges.filter((e) => e.status !== 'consegnato'),
    [appState.exchanges]
  );

  const activeSurplus = useMemo(
    () => appState.surplusListings.filter((s) => s.status !== 'completato'),
    [appState.surplusListings]
  );

  // Calcola automaticamente le tappe logiche dai prodotti e scambi tra cantine/agriturismi
  const autoStops = useMemo(() => {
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

    const stopsFromNetwork = appState.agriturismi.filter((a) => collectedIds.has(a.id));
    if (stopsFromNetwork.length >= 2) {
      return stopsFromNetwork.slice(0, 5);
    }

    return appState.agriturismi.filter((a) => a.id !== depot.id).slice(0, 4);
  }, [activeExchanges, activeSurplus, appState.agriturismi, depot.id]);

  // Riepilogo carichi e scarichi per tappa (cantine e prodotti)
  const cargoByFarmName = useMemo(() => {
    const map = new Map<string, string[]>();
    activeExchanges.forEach((ex) => {
      const outList = map.get(ex.fromAgriturismo) ?? [];
      outList.push(`Ritiro: ${ex.product} (${ex.quantity} ${ex.unit}) → ${ex.toAgriturismo}`);
      map.set(ex.fromAgriturismo, outList);

      const inList = map.get(ex.toAgriturismo) ?? [];
      inList.push(`Consegna: ${ex.product} (${ex.quantity} ${ex.unit}) ← ${ex.fromAgriturismo}`);
      map.set(ex.toAgriturismo, inList);
    });
    activeSurplus.forEach((item) => {
      const list = map.get(item.agriturismoName) ?? [];
      list.push(
        `${item.listingType === 'urgenza' ? 'Fornitura urgente' : 'Ritiro eccedenza'}: ${item.productName} (${item.quantity} ${item.unit})`
      );
      map.set(item.agriturismoName, list);
    });
    return map;
  }, [activeExchanges, activeSurplus]);

  const solverResult: QuboSolverOutput | null = useMemo(() => {
    if (!depot || autoStops.length < 2) return null;
    return solveQuboSimulatedAnnealing({
      depot,
      stops: autoStops,
      initialTemp: 220,
      coolingRate: 0.985,
      iterations: 2400 + recalcSeed,
      penaltyWeight: 280,
      prioritizePerishables: true,
    });
  }, [autoStops, depot, recalcSeed]);

  useEffect(() => {
    setSavedNotice(null);
  }, [depotId]);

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
      `Giro logistico salvato (${saved.id} · ${saved.totalDistanceKm} km totali) nel registro consegne L.A.R.`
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
            Modulo Staff &amp; Admin · Logistica Rete tra Cantine &amp; Agriturismi
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-[#1f261e]">
            Percorsi Logistici Predefiniti L.A.R.
          </h1>
          <p className="mt-1 text-sm text-[#596157]">
            Itinerari pre-calcolati in automatico in base ai prodotti in scambio tra cantine, caseifici ed eccedenze di rete, con priorità ai freschi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Cantina o agriturismo di partenza"
            value={depotId}
            onChange={(e) => setDepotId(e.target.value)}
            className="rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-xs font-medium text-[#1f261e]"
          >
            {appState.agriturismi.map((a) => (
              <option key={a.id} value={a.id}>
                Base partenza: {a.name} ({a.province})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setRecalcSeed((prev) => (prev === 0 ? 1 : 0))}
            className="inline-flex items-center gap-2 rounded-lg bg-[#2e5a27] px-4 py-2 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c] whitespace-nowrap shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Aggiorna Percorso dai Carichi
          </button>
        </div>
      </div>

      {/* Panoramica Carichi da Cantine e Agriturismi */}
      <section className="rounded-2xl border border-[#e4dfd5] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4dfd5] pb-3">
          <div className="flex items-center gap-2">
            <Package className="h-4 w-4 text-[#b85d3b]" />
            <h2 className="font-serif text-base font-semibold text-[#1f261e]">
              Carichi &amp; Spostamenti Prodotti Attivi ({activeExchanges.length + activeSurplus.length})
            </h2>
          </div>
          <span className="text-xs text-[#596157]">
            Le fermate sotto sono generate automaticamente senza selezione manuale
          </span>
        </div>

        {activeExchanges.length === 0 && activeSurplus.length === 0 ? (
          <p className="mt-3 text-xs text-[#596157]">
            Nessuno scambio o eccedenza aperta in attesa di ritiro: viene mostrato il giro standard tra le cantine e strutture principali.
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

      {/* Percorso Predefinito (Cantine & Carichi) + Mappa Visiva */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-5">
          <div className="flex items-center gap-2 border-b border-[#e4dfd5] pb-3">
            <Wine className="h-4 w-4 text-[#2e5a27]" />
            <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
              Giro Logistico Predefinito dalle Cantine
            </h2>
          </div>

          <p className="text-xs text-[#596157]">
            Ordine prestabilito da <strong className="text-[#1f261e]">{depot.name}</strong> in base ai lotti deperibili e alle consegne tra cantine e agriturismi:
          </p>

          <div className="space-y-2.5">
            {solverResult?.orderedStops.map((stop, idx) => {
              const cargoNotes = cargoByFarmName.get(stop.name) ?? [
                `Raccolta periodica filiera L.A.R. (${stop.specialties[0] ?? 'prodotti locali'})`,
              ];
              return (
                <div
                  key={stop.id}
                  className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-3.5 text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#1f261e]">
                      <span className="mr-1.5 font-mono text-[#b85d3b]">#{idx + 1}</span>
                      {stop.name} ({stop.province})
                    </span>
                    <span className="text-[11px] text-[#596157]">{stop.municipality}</span>
                  </div>
                  <ul className="space-y-0.5 text-[11px] text-[#2e5a27]">
                    {cargoNotes.slice(0, 2).map((line, i) => (
                      <li key={i}>• {line}</li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </section>

        <section className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[#e4dfd5] pb-3">
            <div className="flex items-center gap-2">
              <Route className="h-4 w-4 text-[#b85d3b]" />
              <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
                Mappa Giro Furgoni L.A.R.
              </h2>
            </div>
            <span className="text-xs text-[#596157] tabular-nums">
              {autoStops.length} tappe attive
            </span>
          </div>

          <div className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-3">
            <svg
              viewBox="0 0 520 230"
              className="h-56 w-full"
              role="img"
              aria-label="Mappa percorso logistico tra cantine e agriturismi L.A.R."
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
                <strong className="text-[#2e5a27]">1..{autoStops.length}</strong> = Ordine logico delle fermate
              </span>
            </div>
          </div>

          {solverResult && (
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-3.5">
                <p className="text-xs text-[#596157]">Tratta standard non ordinata</p>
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
                Sequenza Tratte di Ritiro &amp; Consegna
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
