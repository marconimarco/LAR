import React, { useMemo, useState } from 'react';
import {
  Atom,
  CheckCircle2,
  Cpu,
  Play,
  Route,
  Save,
} from 'lucide-react';
import { useLar } from '../context/LarContext';
import { solveQuboSimulatedAnnealing, type QuboSolverOutput } from '../utils/quboSolver';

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

  // Parametri didattici Simulated Annealing / QUBO
  const [initialTemp, setInitialTemp] = useState<number>(220);
  const [coolingRate, setCoolingRate] = useState<number>(0.985);
  const [iterations, setIterations] = useState<number>(2400);
  const [penaltyWeight, setPenaltyWeight] = useState<number>(280);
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

  const handleRunSolver = () => {
    if (activeStops.length < 2) return;
    setSavedNotice(null);
    const result = solveQuboSimulatedAnnealing({
      depot,
      stops: activeStops,
      initialTemp,
      coolingRate,
      iterations,
      penaltyWeight,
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
      iterations,
    });
    setSavedNotice(
      `Piano percorso ${saved.id} (${saved.totalDistanceKm} km) salvato nel registro logistica L.A.R.`
    );
  };

  // Costruisce punti SVG per curva di convergenza E(x)
  const chartPoints = useMemo(() => {
    if (!solverResult || solverResult.energyHistory.length < 2) return { currentPath: '', bestPath: '' };
    const samples = solverResult.energyHistory;
    const allValues = samples.flatMap((s) => [s.currentEnergy, s.bestEnergy]);
    const minVal = Math.min(...allValues);
    const maxVal = Math.max(...allValues);
    const span = Math.max(1, maxVal - minVal);
    const w = 520;
    const h = 150;
    const pad = 12;

    const toCoord = (idx: number, val: number) => {
      const x = pad + (idx / (samples.length - 1)) * (w - pad * 2);
      const y = h - pad - ((val - minVal) / span) * (h - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    };

    return {
      currentPath: samples.map((s, i) => toCoord(i, s.currentEnergy)).join(' '),
      bestPath: samples.map((s, i) => toCoord(i, s.bestEnergy)).join(' '),
    };
  }, [solverResult]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#e4dfd5] pb-5 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-medium text-[#b85d3b]">
            Modulo E · Logistica Sostenibile &amp; Ricerca Operativa QUBO
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-[#1f261e]">
            Ottimizzazione Percorsi Quantum-Ready
          </h1>
          <p className="mt-1 text-sm text-[#596157]">
            Simulatore di ritiri e consegne tra soci L.A.R. con formulazione matematica QUBO esplicita e solver Simulated Annealing in TypeScript puro.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Struttura deposito partenza"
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
                Deposito: {a.name} ({a.province})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleRunSolver}
            className="inline-flex items-center gap-2 rounded-lg bg-[#2e5a27] px-4 py-2 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c]"
          >
            <Play className="h-3.5 w-3.5" />
            Esegui Solver QUBO
          </button>
        </div>
      </div>

      {/* Configurazione Tappe & Parametri SA */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-5">
          <div className="flex items-center gap-2 border-b border-[#e4dfd5] pb-3">
            <Cpu className="h-4 w-4 text-[#2e5a27]" />
            <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
              Tappe Rete &amp; Parametri Annealing
            </h2>
          </div>

          <div>
            <p className="text-xs font-medium text-[#1f261e]">
              Seleziona da 2 a 5 agriturismi da visitare (partenza/rientro: {depot.name})
            </p>
            <div className="mt-2 space-y-1.5">
              {candidateStops.map((stop) => {
                const checked = selectedStopIds.includes(stop.id);
                return (
                  <label
                    key={stop.id}
                    className={`flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2 text-xs ${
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
                    <span className="font-mono text-[11px]">{stop.municipality}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 border-t border-[#e4dfd5] pt-4 text-xs">
            <div>
              <label className="block font-medium text-[#1f261e]">Temperatura T₀</label>
              <input
                type="number"
                min={20}
                max={1000}
                value={initialTemp}
                onChange={(e) => setInitialTemp(Number(e.target.value) || 100)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-1.5 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium text-[#1f261e]">Cooling α</label>
              <input
                type="number"
                step={0.005}
                min={0.9}
                max={0.999}
                value={coolingRate}
                onChange={(e) => setCoolingRate(Number(e.target.value) || 0.985)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-1.5 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium text-[#1f261e]">Iterazioni SA</label>
              <input
                type="number"
                min={300}
                max={8000}
                step={200}
                value={iterations}
                onChange={(e) => setIterations(Number(e.target.value) || 2000)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-1.5 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium text-[#1f261e]">Penalità Vincoli λ</label>
              <input
                type="number"
                min={80}
                max={1000}
                step={20}
                value={penaltyWeight}
                onChange={(e) => setPenaltyWeight(Number(e.target.value) || 280)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-1.5 font-mono"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-[#1f261e]">
            <input
              type="checkbox"
              checked={prioritizePerishables}
              onChange={(e) => setPrioritizePerishables(e.target.checked)}
              className="accent-[#2e5a27]"
            />
            <span>Applica peso urgenza (-15%) sulla prima tratta per merci deperibili</span>
          </label>
        </section>

        {/* Formulazione Matematica QUBO */}
        <section className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[#e4dfd5] pb-3">
            <div className="flex items-center gap-2">
              <Atom className="h-4 w-4 text-[#b85d3b]" />
              <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
                Formulazione Matematica QUBO &amp; Matrice Q
              </h2>
            </div>
            {solverResult && (
              <span className="rounded bg-[#eef3ec] px-2.5 py-1 font-mono text-xs font-semibold text-[#2e5a27]">
                {solverResult.qubitCount} qubit binari ({activeStops.length}×{activeStops.length})
              </span>
            )}
          </div>

          <div className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-4 font-mono text-xs leading-relaxed text-[#1f261e] space-y-2">
            <p className="font-semibold text-[#2e5a27]">
              Hamiltoniana QUBO: min H(x) = xᵀ · Q · x + c , con xᵢ,ₜ ∈ &#123;0, 1&#125;
            </p>
            <p>
              H_cost(x) = Σᵢ d(depot, i)·xᵢ,₀ + Σₜ Σᵢ≠ⱼ d(i, j)·xᵢ,ₜ·xⱼ,ₜ₊₁ + Σᵢ d(i, depot)·xᵢ,ₖ₋₁
            </p>
            <p>
              H_vincoli(x) = λ·Σᵢ (1 − Σₜ xᵢ,ₜ)² + λ·Σₜ (1 − Σᵢ xᵢ,ₜ)²   [λ = {penaltyWeight}, c ={' '}
              {solverResult?.constantOffset ?? 0}]
            </p>
          </div>

          {solverResult && (
            <>
              <div>
                <p className="mb-1.5 text-xs font-medium text-[#596157]">
                  Anteprima sottoregione matrice simmetrica superiore Q (primi{' '}
                  {solverResult.quboMatrixPreview.length}×{solverResult.quboMatrixPreview.length}{' '}
                  qubit):
                </p>
                <div className="overflow-x-auto rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-3">
                  <table className="w-full text-center font-mono text-[11px] tabular-nums">
                    <tbody>
                      {solverResult.quboMatrixPreview.map((row, rIdx) => (
                        <tr key={rIdx}>
                          {row.map((cell, cIdx) => (
                            <td
                              key={cIdx}
                              className={`px-2 py-1 ${
                                cell < 0
                                  ? 'font-semibold text-[#2e5a27]'
                                  : cell > 0
                                    ? 'text-[#b85d3b]'
                                    : 'text-[#8c9489]'
                              }`}
                            >
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-3 text-xs">
                <span className="font-medium text-[#596157]">Vettore soluzione x*: </span>
                <span className="font-mono font-semibold text-[#1f261e]">
                  [{solverResult.bestBitstring.join(', ')}]
                </span>
                <span className="ml-3 font-mono text-[#2e5a27]">
                  · Violazioni vincoli: {solverResult.constraintViolations} (
                  {solverResult.feasible ? 'Ammissibile' : 'Non ammissibile'})
                </span>
              </div>
            </>
          )}
        </section>
      </div>

      {/* Output Convergenza SA & Sequenza Percorso */}
      {solverResult && (
        <div className="grid gap-6 lg:grid-cols-12">
          <section className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-6">
            <h2 className="border-b border-[#e4dfd5] pb-3 font-serif text-lg font-semibold text-[#1f261e]">
              Curva di Raffreddamento Simulated Annealing
            </h2>

            <div className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-4">
              <svg
                viewBox="0 0 520 150"
                className="h-40 w-full overflow-visible"
                role="img"
                aria-label="Curva convergenza energia QUBO"
              >
                <polyline
                  fill="none"
                  stroke="#d5cfc3"
                  strokeWidth="1.5"
                  points={chartPoints.currentPath}
                />
                <polyline
                  fill="none"
                  stroke="#2e5a27"
                  strokeWidth="2.5"
                  points={chartPoints.bestPath}
                />
              </svg>
              <div className="mt-2 flex flex-wrap justify-between gap-2 text-[11px] text-[#596157]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-4 bg-[#2e5a27]" /> Miglior Energia H(x*) ={' '}
                  <strong className="font-mono text-[#1f261e]">{solverResult.bestEnergy}</strong>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-4 bg-[#d5cfc3]" /> Energia esplorata (Metropolis)
                </span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-3">
                <p className="text-[11px] text-[#596157]">Ordine base</p>
                <p className="mt-1 font-mono text-lg font-semibold text-[#596157]">
                  {solverResult.baselineDistanceKm} km
                </p>
              </div>
              <div className="rounded-xl border border-[#2e5a27]/40 bg-[#eef3ec] p-3">
                <p className="text-[11px] text-[#2e5a27]">Percorso QUBO</p>
                <p className="mt-1 font-mono text-lg font-semibold text-[#2e5a27]">
                  {solverResult.optimizedDistanceKm} km
                </p>
              </div>
              <div className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-3">
                <p className="text-[11px] text-[#596157]">Risparmio</p>
                <p className="mt-1 font-mono text-lg font-semibold text-[#b85d3b]">
                  -{solverResult.kmSaved} km
                </p>
              </div>
            </div>
          </section>

          <section className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4dfd5] pb-3">
              <div className="flex items-center gap-2">
                <Route className="h-4 w-4 text-[#2e5a27]" />
                <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
                  Sequenza Ottimale Ritiri / Consegne
                </h2>
              </div>
              <button
                type="button"
                onClick={handleSaveRoute}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#b85d3b] px-3 py-1.5 text-xs font-medium text-[#faf8f5] hover:bg-[#94482c]"
              >
                <Save className="h-3.5 w-3.5" />
                Salva Piano
              </button>
            </div>

            {savedNotice && (
              <div className="flex items-center gap-2 rounded-xl border border-[#2e5a27]/30 bg-[#eef3ec] p-3 text-xs text-[#2e5a27]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{savedNotice}</span>
              </div>
            )}

            <ol className="space-y-2.5">
              {solverResult.legs.map((leg, idx) => (
                <li
                  key={idx}
                  className="flex items-center justify-between rounded-xl border border-[#e4dfd5] bg-[#faf8f5] px-4 py-2.5 text-xs"
                >
                  <div>
                    <span className="font-mono font-semibold text-[#b85d3b]">
                      Tratta {idx + 1}:
                    </span>{' '}
                    <span className="font-medium text-[#1f261e]">{leg.fromName}</span> →{' '}
                    <span className="font-medium text-[#1f261e]">{leg.toName}</span>
                  </div>
                  <span className="font-mono font-semibold tabular-nums text-[#2e5a27]">
                    {leg.distanceKm} km
                  </span>
                </li>
              ))}
            </ol>

            {appState.quantumRoutes.length > 0 && (
              <div className="border-t border-[#e4dfd5] pt-3">
                <p className="text-xs font-semibold text-[#596157]">
                  Piani salvati ({appState.quantumRoutes.length})
                </p>
                <div className="mt-2 space-y-1.5 text-xs">
                  {appState.quantumRoutes.slice(0, 3).map((plan) => (
                    <div
                      key={plan.id}
                      className="flex items-center justify-between rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2"
                    >
                      <span>
                        <strong className="font-mono text-[#b85d3b]">{plan.id}</strong> ·{' '}
                        {plan.depotName} ({plan.orderedStops.length} tappe)
                      </span>
                      <span className="font-mono font-semibold text-[#2e5a27]">
                        {plan.totalDistanceKm} km
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
