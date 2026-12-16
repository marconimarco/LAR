import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BatteryCharging,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  PlusCircle,
  Sparkles,
  Sun,
  Zap,
} from 'lucide-react';
import { AISupervisionPanel } from '../components/ai/AISupervisionPanel';
import { useLar } from '../context/LarContext';
import { callAI } from '../services/aiService';
import type { EnergyUtilityType } from '../types/lar';

const UNIT_BY_UTILITY: Record<EnergyUtilityType, 'kWh' | 'Smc' | 'mc'> = {
  Elettricità: 'kWh',
  Gas: 'Smc',
  Acqua: 'mc',
  Altro: 'kWh',
};

export const SmartEnergyPage: React.FC = () => {
  const { activeProfile, appState, isOnline, addEnergyReading } = useLar();

  const isNetworkViewer = activeProfile.role === 'admin' || activeProfile.role === 'staff';
  const myStructure =
    appState.agriturismi.find((a) => a.id === activeProfile.structureId) ?? appState.agriturismi[0];

  const [selectedStructureId, setSelectedStructureId] = useState<string>(myStructure.id);
  const [utilityType, setUtilityType] = useState<EnergyUtilityType>('Elettricità');
  const [podCode, setPodCode] = useState<string>('IT001E40291820');
  const [monthLabel, setMonthLabel] = useState<string>('Dicembre 2026');
  const [kwhConsumed, setKwhConsumed] = useState<number>(1920);
  const [kwhProducedSolar, setKwhProducedSolar] = useState<number>(1180);
  const [billTotalEur, setBillTotalEur] = useState<number>(515);
  const [billNotes, setBillNotes] = useState<string>('');
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  // Negoziazione Collettiva AI (Staff & Admin)
  const [tenderScopeId, setTenderScopeId] = useState<string>('ALL');
  const [tenderUtility, setTenderUtility] = useState<'Tutte le utenze' | EnergyUtilityType>('Tutte le utenze');
  const [loadingTenderAi, setLoadingTenderAi] = useState(false);
  const [tenderDraft, setTenderDraft] = useState<string>('');
  const [tenderNotice, setTenderNotice] = useState<string | null>(null);

  const structureReadings = useMemo(
    () =>
      isNetworkViewer
        ? appState.energyReadings
        : appState.energyReadings.filter((r) => r.agriturismoId === myStructure.id),
    [appState.energyReadings, isNetworkViewer, myStructure.id]
  );

  const kpis = useMemo(() => {
    const electricityKwh = structureReadings
      .filter((r) => (r.utilityType ?? 'Elettricità') === 'Elettricità')
      .reduce((sum, r) => sum + r.kwhConsumed, 0);
    const totalSolar = structureReadings.reduce((sum, r) => sum + r.kwhProducedSolar, 0);
    const totalSpend = structureReadings.reduce((sum, r) => sum + r.billTotalEur, 0);
    const billsCount = structureReadings.length;
    return { electricityKwh, totalSolar, totalSpend, billsCount };
  }, [structureReadings]);

  const benchmarkRows = useMemo(() => {
    if (!isNetworkViewer) return [];
    return appState.agriturismi.map((agri) => {
      const readings = appState.energyReadings.filter((r) => r.agriturismoId === agri.id);
      const elec = readings
        .filter((r) => (r.utilityType ?? 'Elettricità') === 'Elettricità')
        .reduce((sum, r) => sum + r.kwhConsumed, 0);
      const gas = readings
        .filter((r) => r.utilityType === 'Gas')
        .reduce((sum, r) => sum + r.kwhConsumed, 0);
      const water = readings
        .filter((r) => r.utilityType === 'Acqua')
        .reduce((sum, r) => sum + r.kwhConsumed, 0);
      const solar = readings.reduce((sum, r) => sum + r.kwhProducedSolar, 0);
      const spend = readings.reduce((sum, r) => sum + r.billTotalEur, 0);
      const avgTariff = elec > 0 ? spend / elec : 0;
      return {
        id: agri.id,
        name: agri.name,
        province: agri.province,
        readingsCount: readings.length,
        elec,
        gas,
        water,
        solar,
        spend,
        avgTariff,
      };
    });
  }, [appState.agriturismi, appState.energyReadings, isNetworkViewer]);

  const handleSaveReading = (event: React.FormEvent) => {
    event.preventDefault();
    const targetId = isNetworkViewer ? selectedStructureId : myStructure.id;
    const saved = addEnergyReading({
      agriturismoId: targetId,
      podCode,
      monthLabel,
      utilityType,
      consumptionUnit: UNIT_BY_UTILITY[utilityType],
      kwhConsumed,
      kwhProducedSolar: utilityType === 'Elettricità' ? kwhProducedSolar : 0,
      kwhSharedCer: 0,
      billTotalEur,
      peakAlert: false,
      peakNote: billNotes.trim() || `Bolletta ${utilityType} registrata dal titolare (${monthLabel}).`,
    });
    setSavedBanner(
      `Lettura ${saved.id} (${saved.utilityType ?? 'Elettricità'} · ${saved.monthLabel}) inviata alla panoramica consortile L.A.R.`
    );
    setBillNotes('');
  };

  const handleGenerateSupplierTender = async () => {
    setLoadingTenderAi(true);
    setTenderNotice(null);

    const scopedRows =
      tenderScopeId === 'ALL'
        ? benchmarkRows.filter((r) => r.readingsCount > 0)
        : benchmarkRows.filter((r) => r.id === tenderScopeId);

    const totalElec = scopedRows.reduce((s, r) => s + r.elec, 0);
    const totalGas = scopedRows.reduce((s, r) => s + r.gas, 0);
    const totalWater = scopedRows.reduce((s, r) => s + r.water, 0);
    const totalSpend = scopedRows.reduce((s, r) => s + r.spend, 0);
    const farmsCount = Math.max(1, scopedRows.length);

    const fallbackText = [
      `RICHIESTA OFFERTA FORNITURA AGGREGATA L.A.R. (${tenderUtility.toUpperCase()})`,
      `Perimetro: ${farmsCount} agriturismi · Volumi rilevati: ${totalElec.toLocaleString('it-IT')} kWh elettricità, ${totalGas.toLocaleString('it-IT')} Smc gas, ${totalWater.toLocaleString('it-IT')} mc acqua.`,
      `Spesa attuale complessiva nel periodo: € ${totalSpend.toLocaleString('it-IT')}.`,
      '',
      'Richiesta commerciale ai fornitori:',
      '1. Tariffa indicizzata PUN/PSV a spread fisso agevolato per gruppo d’acquisto consortile agriturismi.',
      '2. Opzione 100% energia certificata da fonti rinnovabili (Garanzia d’Origine) coerente con ISO 21401.',
      '3. Azzeramento costi fissi di commercializzazione duplicati sui POD/PDR secondari di cantina e camere.',
      '4. Richiesta riscontro comparativo entro 10 giorni lavorativi per valutazione Staff L.A.R.',
    ].join('\n');

    const res = await callAI({
      prompt: `Prepara una bozza formale di Richiesta Miglior Tariffa / Gara Fornitori per ${tenderUtility} destinata a compagnie energetiche e idriche sulla base dei consumi reali inviati dagli agriturismi L.A.R.:
Strutture coinvolte (${farmsCount}): ${scopedRows.map((r) => `${r.name} (${r.province}): ${r.elec} kWh, ${r.gas} Smc, ${r.water} mc, € ${r.spend}`).join(' | ')}.
Totale aggregato periodo: Elettricità ${totalElec} kWh, Gas ${totalGas} Smc, Acqua ${totalWater} mc, Spesa € ${totalSpend}.
Scrivi un testo strutturato con: 1) Oggetto della gara aggregata, 2) Dati volumetrici medi e target di sconto richiesto, 3) Clausole verdi ISO 21401, 4) Domande da inviare ai fornitori.`,
      systemInstruction:
        'Sei il referente acquisti energia e utility del Consorzio agrituristico L.A.R. Scrivi una richiesta offerta chiara e pronta da inviare ai fornitori luce/gas/acqua.',
      isOnline,
      fallbackGenerator: () => fallbackText,
    });

    setTenderDraft(res.text);
    setTenderNotice(res.notice);
    setLoadingTenderAi(false);
  };

  const handleExportBenchmarkCsv = () => {
    const header = [
      'Struttura',
      'Provincia',
      'Letture',
      'Elettricita (kWh)',
      'Gas (Smc)',
      'Acqua (mc)',
      'FV Prodotto (kWh)',
      'Spesa Totale (EUR)',
    ].join(';');

    const rows = benchmarkRows.map((r) =>
      [r.name, r.province, r.readingsCount, r.elec, r.gas, r.water, r.solar, r.spend].join(';')
    );

    const blob = new Blob([`\uFEFF${header}\n${rows.join('\n')}`], {
      type: 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'consumi-utenze-LAR.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#e4dfd5] pb-5 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-medium text-[#b85d3b]">
            {isNetworkViewer
              ? 'Gruppo d’Acquisto Rete · Consumi & Contrattazione Fornitori'
              : 'Raccolta Consumi Struttura · Trasmissione a Staff L.A.R.'}
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-[#1f261e]">
            {isNetworkViewer ? 'Smart Energy, Utenze & Offerte Fornitori' : 'Consumi Energetici & Bollette'}
          </h1>
          <p className="mt-1 text-sm text-[#596157]">
            {isNetworkViewer
              ? 'Panoramica aggregata delle bollette inviate dagli agriturismi (luce, gas, acqua) con strumento AI per negoziare tariffe migliori con i fornitori.'
              : `Inserisci esclusivamente i consumi reali e la spesa delle bollette di ${myStructure.name}: i dati confluiscono nella panoramica L.A.R. per ottenere tariffe agevolate di rete.`}
          </p>
        </div>

        {isNetworkViewer && (
          <select
            aria-label="Struttura energetica"
            value={selectedStructureId}
            onChange={(e) => setSelectedStructureId(e.target.value)}
            className="rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-xs font-medium text-[#1f261e]"
          >
            {appState.agriturismi.map((agri) => (
              <option key={agri.id} value={agri.id}>
                {agri.name} ({agri.province})
              </option>
            ))}
          </select>
        )}
      </div>

      {/* KPI essenziali */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-[#e4dfd5] bg-white p-5">
          <div className="flex items-center justify-between text-xs text-[#596157]">
            <span>{isNetworkViewer ? 'Elettricità Rete' : 'Consumo Elettrico'}</span>
            <Zap className="h-4 w-4 text-[#b85d3b]" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#1f261e]">
            {kpis.electricityKwh.toLocaleString('it-IT')} kWh
          </p>
        </div>

        <div className="rounded-2xl border border-[#e4dfd5] bg-white p-5">
          <div className="flex items-center justify-between text-xs text-[#596157]">
            <span>Produzione Fotovoltaica</span>
            <Sun className="h-4 w-4 text-[#2e5a27]" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#2e5a27]">
            {kpis.totalSolar.toLocaleString('it-IT')} kWh
          </p>
        </div>

        <div className="rounded-2xl border border-[#e4dfd5] bg-white p-5">
          <div className="flex items-center justify-between text-xs text-[#596157]">
            <span>Spesa Bollette Registrata</span>
            <FileSpreadsheet className="h-4 w-4 text-[#b85d3b]" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#b85d3b]">
            € {kpis.totalSpend.toLocaleString('it-IT')}
          </p>
        </div>

        <div className="rounded-2xl border border-[#e4dfd5] bg-white p-5">
          <div className="flex items-center justify-between text-xs text-[#596157]">
            <span>Bollette Inserite</span>
            <BatteryCharging className="h-4 w-4 text-[#2e5a27]" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#1f261e]">
            {kpis.billsCount}
          </p>
        </div>
      </div>

      {/* VISTA STAFF / ADMIN: Panoramica Multi-Agriturismo + Negoziazione Miglior Tariffa AI */}
      {isNetworkViewer && (
        <div className="grid gap-8 lg:grid-cols-12">
          <section className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e4dfd5] pb-3">
              <div>
                <h2 className="font-serif text-xl font-semibold text-[#1f261e]">
                  Consumi Ricevuti dagli Agriturismi
                </h2>
                <p className="text-xs text-[#596157]">
                  Dati aggregati di elettricità, gas, acqua e spesa complessiva per struttura.
                </p>
              </div>
              <button
                type="button"
                onClick={handleExportBenchmarkCsv}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs font-medium text-[#1f261e] hover:bg-[#f3efe8] whitespace-nowrap shrink-0"
              >
                <Download className="h-3.5 w-3.5 text-[#2e5a27]" />
                Esporta Consumi (.csv)
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#e4dfd5] bg-[#faf8f5] text-[#596157]">
                  <tr>
                    <th className="px-3 py-2.5 font-medium">Agriturismo</th>
                    <th className="px-3 py-2.5 text-right font-medium">Luce (kWh)</th>
                    <th className="px-3 py-2.5 text-right font-medium">Gas (Smc)</th>
                    <th className="px-3 py-2.5 text-right font-medium">Acqua (mc)</th>
                    <th className="px-3 py-2.5 text-right font-medium">Spesa (€)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e4dfd5]">
                  {benchmarkRows.map((row) => (
                    <tr key={row.id} className="hover:bg-[#faf8f5]">
                      <td className="px-3 py-2.5 font-medium text-[#1f261e]">
                        {row.name} ({row.province})
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#1f261e]">
                        {row.elec.toLocaleString('it-IT')}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#596157]">
                        {row.gas.toLocaleString('it-IT')}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#596157]">
                        {row.water.toLocaleString('it-IT')}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-[#b85d3b]">
                        € {row.spend.toLocaleString('it-IT')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-5">
            <div className="border-b border-[#e4dfd5] pb-3">
              <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
                AI Trattativa Miglior Tariffa Fornitori
              </h2>
              <p className="text-xs text-[#596157]">
                Usa i consumi aggregati della rete per generare una richiesta di miglior prezzo verso compagnie luce, gas e acqua.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#1f261e]">Perimetro strutture</label>
                <select
                  value={tenderScopeId}
                  onChange={(e) => setTenderScopeId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2.5 py-2 text-xs"
                >
                  <option value="ALL">Tutta la rete L.A.R.</option>
                  {appState.agriturismi.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1f261e]">Tipologia utenza</label>
                <select
                  value={tenderUtility}
                  onChange={(e) =>
                    setTenderUtility(e.target.value as 'Tutte le utenze' | EnergyUtilityType)
                  }
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2.5 py-2 text-xs"
                >
                  <option value="Tutte le utenze">Luce + Gas + Acqua</option>
                  <option value="Elettricità">Solo Elettricità</option>
                  <option value="Gas">Solo Gas</option>
                  <option value="Acqua">Solo Acqua</option>
                </select>
              </div>
            </div>

            <button
              type="button"
              disabled={loadingTenderAi}
              onClick={() => void handleGenerateSupplierTender()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#2e5a27] px-4 py-2.5 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c] disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" />
              {loadingTenderAi
                ? 'Elaborazione dossier fornitori...'
                : 'Genera Richiesta Miglior Prezzo AI'}
            </button>

            {tenderNotice && (
              <p className="flex items-center gap-1.5 text-xs text-[#b85d3b]">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span>{tenderNotice}</span>
              </p>
            )}

            {tenderDraft && (
              <div className="space-y-3">
                <div className="whitespace-pre-line rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-4 text-xs leading-relaxed text-[#1f261e]">
                  {tenderDraft}
                </div>
                <AISupervisionPanel
                  module="Negoziazione Fornitori Energia AI"
                  prompt={`${tenderScopeId} · ${tenderUtility}`}
                  output={tenderDraft}
                />
              </div>
            )}
          </section>
        </div>
      )}

      {/* FORM INSERIMENTO SEMPLIFICATO PROPRIETARIO (e archivio personale) */}
      <div className="grid gap-8 lg:grid-cols-12">
        {!isNetworkViewer && (
          <form
            onSubmit={handleSaveReading}
            className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-5"
          >
            <div className="border-b border-[#e4dfd5] pb-3">
              <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
                Inserisci Consumo &amp; Spesa Bolletta
              </h2>
              <p className="text-xs text-[#596157]">
                Registra i dati della bolletta per trasmetterli automaticamente allo Staff L.A.R.
              </p>
            </div>

            {savedBanner && (
              <div className="flex items-center gap-2 rounded-xl border border-[#2e5a27]/30 bg-[#eef3ec] p-3 text-xs text-[#2e5a27]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{savedBanner}</span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#1f261e]">Utenza</label>
                <select
                  value={utilityType}
                  onChange={(e) => setUtilityType(e.target.value as EnergyUtilityType)}
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
                >
                  <option value="Elettricità">Elettricità (kWh)</option>
                  <option value="Gas">Gas / Metano (Smc)</option>
                  <option value="Acqua">Acqua (mc)</option>
                  <option value="Altro">Altra fornitura</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1f261e]">Periodo bolletta</label>
                <input
                  type="text"
                  required
                  value={monthLabel}
                  onChange={(e) => setMonthLabel(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1f261e]">
                Codice POD / PDR / Contatore
              </label>
              <input
                type="text"
                required
                value={podCode}
                onChange={(e) => setPodCode(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 font-mono text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#1f261e]">
                  Consumo ({UNIT_BY_UTILITY[utilityType]})
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={kwhConsumed}
                  onChange={(e) => setKwhConsumed(Number(e.target.value) || 0)}
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 font-mono text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1f261e]">
                  Totale Spesa Bolletta (€)
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={billTotalEur}
                  onChange={(e) => setBillTotalEur(Number(e.target.value) || 0)}
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 font-mono text-sm tabular-nums"
                />
              </div>
            </div>

            {utilityType === 'Elettricità' && (
              <div>
                <label className="block text-xs font-medium text-[#1f261e]">
                  Fotovoltaico Prodotto (kWh, opzionale)
                </label>
                <input
                  type="number"
                  min={0}
                  value={kwhProducedSolar}
                  onChange={(e) => setKwhProducedSolar(Number(e.target.value) || 0)}
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 font-mono text-sm tabular-nums"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Note opzionali</label>
              <input
                type="text"
                value={billNotes}
                onChange={(e) => setBillNotes(e.target.value)}
                placeholder="Es. Periodo vendemmia, picco celle cantina..."
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#2e5a27] px-4 py-2.5 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c]"
            >
              <PlusCircle className="h-4 w-4" />
              Registra Consumi &amp; Bolletta
            </button>
          </form>
        )}

        {/* Storico Letture */}
        <section
          className={`rounded-2xl border border-[#e4dfd5] bg-white p-6 ${
            isNetworkViewer ? 'lg:col-span-12' : 'lg:col-span-7'
          }`}
        >
          <h2 className="font-serif text-xl font-semibold text-[#1f261e]">
            {isNetworkViewer
              ? `Storico Completo Bollette di Rete (${structureReadings.length})`
              : `Le Tue Bollette Registrate (${structureReadings.length})`}
          </h2>
          <div className="mt-4 divide-y divide-[#e4dfd5]">
            {structureReadings.map((reading) => (
              <div
                key={reading.id}
                className="flex flex-col justify-between gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold text-[#1f261e]">
                      {reading.agriturismoName}
                    </span>
                    <span className="font-semibold text-[#2e5a27]">
                      · {reading.utilityType ?? 'Elettricità'}
                    </span>
                    <span className="font-mono text-[#596157]">· {reading.podCode}</span>
                    <span className="text-[#596157]">· {reading.monthLabel}</span>
                    {!reading.synced && (
                      <span className="font-medium text-[#b85d3b]">· In coda sync</span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[#596157]">{reading.peakNote}</p>
                </div>
                <div className="flex flex-wrap gap-4 font-mono text-xs tabular-nums sm:text-right">
                  <div>
                    <span className="block text-[#596157]">Consumo</span>
                    <strong className="text-[#1f261e]">
                      {reading.kwhConsumed} {reading.consumptionUnit ?? 'kWh'}
                    </strong>
                  </div>
                  {reading.kwhProducedSolar > 0 && (
                    <div>
                      <span className="block text-[#596157]">FV Prodotto</span>
                      <strong className="text-[#2e5a27]">{reading.kwhProducedSolar} kWh</strong>
                    </div>
                  )}
                  <div>
                    <span className="block text-[#596157]">Spesa</span>
                    <strong className="text-[#b85d3b]">€ {reading.billTotalEur}</strong>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};

