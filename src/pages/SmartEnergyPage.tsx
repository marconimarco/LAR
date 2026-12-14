import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BatteryCharging,
  CheckCircle2,
  Cpu,
  Download,
  PlusCircle,
  Sparkles,
  Sun,
  Upload,
  Zap,
} from 'lucide-react';
import { useLar } from '../context/LarContext';
import { callAI } from '../services/aiService';
import type { EnergyBillAnalysis } from '../types/lar';

export const SmartEnergyPage: React.FC = () => {
  const { activeProfile, appState, isOnline, addEnergyReading } = useLar();

  const isNetworkViewer = activeProfile.role === 'admin' || activeProfile.role === 'staff';
  const myStructure =
    appState.agriturismi.find((a) => a.id === activeProfile.structureId) ?? appState.agriturismi[0];

  const [selectedStructureId, setSelectedStructureId] = useState<string>(myStructure.id);
  const [podCode, setPodCode] = useState<string>('IT001E40291820');
  const [monthLabel, setMonthLabel] = useState<string>('Dicembre 2026');
  const [kwhConsumed, setKwhConsumed] = useState<number>(1920);
  const [kwhProducedSolar, setKwhProducedSolar] = useState<number>(1180);
  const [billTotalEur, setBillTotalEur] = useState<number>(515);
  const [billNotes, setBillNotes] = useState<string>(
    'Consumo elevato in fascia notturna F3 durante la sosta dei compressori cantina.'
  );

  // Allegato bolletta opzionale (multimodale AI)
  const [billImageBase64, setBillImageBase64] = useState<string | undefined>(undefined);
  const [billImageMimeType, setBillImageMimeType] = useState<
    'image/jpeg' | 'image/png' | 'image/webp' | undefined
  >(undefined);
  const [billFileName, setBillFileName] = useState<string | null>(null);

  const [loadingAi, setLoadingAi] = useState(false);
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<EnergyBillAnalysis | null>(null);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  // Simulatore CER L.A.R.
  const [producerId, setProducerId] = useState<string>('agri-podere-sg');
  const [consumerId, setConsumerId] = useState<string>('agri-valle-reno');
  const [installedKwp, setInstalledKwp] = useState<number>(24);
  const [monthlySharedKwh, setMonthlySharedKwh] = useState<number>(680);
  const [ebikeChargers, setEbikeChargers] = useState<number>(4);

  const selectedStructure =
    appState.agriturismi.find((a) => a.id === selectedStructureId) ?? appState.agriturismi[0];
  const producerFarm =
    appState.agriturismi.find((a) => a.id === producerId) ?? appState.agriturismi[0];
  const consumerFarm =
    appState.agriturismi.find((a) => a.id === consumerId) ?? appState.agriturismi[1];

  const structureReadings = useMemo(
    () =>
      isNetworkViewer
        ? appState.energyReadings
        : appState.energyReadings.filter((r) => r.agriturismoId === selectedStructureId),
    [appState.energyReadings, isNetworkViewer, selectedStructureId]
  );

  const kpis = useMemo(() => {
    const totalConsumed = structureReadings.reduce((sum, r) => sum + r.kwhConsumed, 0);
    const totalSolar = structureReadings.reduce((sum, r) => sum + r.kwhProducedSolar, 0);
    const totalCer = structureReadings.reduce((sum, r) => sum + r.kwhSharedCer, 0);
    const activePeaks = structureReadings.filter((r) => r.peakAlert).length;
    return { totalConsumed, totalSolar, totalCer, activePeaks };
  }, [structureReadings]);

  // Benchmark comparativo multi-agriturismo per Staff e Admin
  const benchmarkRows = useMemo(() => {
    if (!isNetworkViewer) return [];
    return appState.agriturismi.map((agri) => {
      const readings = appState.energyReadings.filter((r) => r.agriturismoId === agri.id);
      const consumed = readings.reduce((sum, r) => sum + r.kwhConsumed, 0);
      const solar = readings.reduce((sum, r) => sum + r.kwhProducedSolar, 0);
      const cer = readings.reduce((sum, r) => sum + r.kwhSharedCer, 0);
      const spend = readings.reduce((sum, r) => sum + r.billTotalEur, 0);
      const peaks = readings.filter((r) => r.peakAlert).length;
      const avgTariff = consumed > 0 ? spend / consumed : 0;
      const solarCoveragePct = consumed > 0 ? Math.min(100, Math.round((solar / consumed) * 100)) : 0;
      return {
        id: agri.id,
        name: agri.name,
        province: agri.province,
        readingsCount: readings.length,
        consumed,
        solar,
        cer,
        spend,
        avgTariff,
        solarCoveragePct,
        peaks,
      };
    });
  }, [appState.agriturismi, appState.energyReadings, isNetworkViewer]);

  const cerSimulation = useMemo(() => {
    const annualSharedKwh = monthlySharedKwh * 12;
    const gseIncentiveEur = Math.round(annualSharedKwh * 0.12);
    const billAvoidedEur = Math.round(annualSharedKwh * 0.21 + ebikeChargers * 210);
    const totalBenefitEur = gseIncentiveEur + billAvoidedEur;
    const co2AvoidedKg = Math.round(annualSharedKwh * 0.43 + installedKwp * 110);
    return { annualSharedKwh, gseIncentiveEur, billAvoidedEur, totalBenefitEur, co2AvoidedKg };
  }, [ebikeChargers, installedKwp, monthlySharedKwh]);

  const handleBillFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const allowed: ('image/jpeg' | 'image/png' | 'image/webp')[] = [
      'image/jpeg',
      'image/png',
      'image/webp',
    ];
    if (!allowed.includes(file.type as 'image/jpeg' | 'image/png' | 'image/webp')) {
      setAiNotice('Formato bolletta non supportato: carica un’immagine PNG, JPEG o WebP.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      setBillImageBase64(base64);
      setBillImageMimeType(file.type as 'image/jpeg' | 'image/png' | 'image/webp');
      setBillFileName(file.name);
      setAiNotice(null);
    };
    reader.readAsDataURL(file);
  };

  const handleAnalyzeBill = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoadingAi(true);
    setAiNotice(null);

    const hasHighConsumption = kwhConsumed > 1650 || billNotes.toLowerCase().includes('picco');
    const fallbackObj: EnergyBillAnalysis = {
      detectedAnomaly: hasHighConsumption,
      severity: kwhConsumed > 1850 ? 'critico' : hasHighConsumption ? 'attenzione' : 'normale',
      suspectedCause: hasHighConsumption
        ? 'Assorbimento anomalo in fascia notturna F3 compatibile con compressore cella frigo cantina o pompa pozzo non temporizzata.'
        : 'Profilo energetico coerente con la stagione e il tasso di occupazione camere.',
      estimatedAnnualSavingEur: hasHighConsumption ? 1140 : 480,
      cerPotentialKwhYear: cerSimulation.annualSharedKwh,
      recommendations: [
        'Spostare cicli lavastoviglie cucina e ricarica colonnine e-bike tra le 10:30 e le 15:30 in picco fotovoltaico.',
        'Verificare guarnizioni e sbrinamento della cella frigo cantina per azzerare il +34% di assorbimento in fascia F3.',
        `Conferire il surplus diurno nella CER L.A.R. con ${consumerFarm.name} sotto cabina primaria condivisa.`,
      ],
    };

    const result = await callAI({
      prompt: `Analizza la bolletta/lettura energetica dell'agriturismo "${selectedStructure.name}" (${selectedStructure.municipality}), POD ${podCode}, mese ${monthLabel}:
- Consumi: ${kwhConsumed} kWh
- Produzione Fotovoltaico: ${kwhProducedSolar} kWh
- Importo bolletta: € ${billTotalEur}
- Note operatore: "${billNotes}"
${billImageBase64 ? '- È allegata anche immagine della bolletta.' : ''}

Restituisci ESCLUSIVAMENTE un JSON valido con chiavi:
{
  "detectedAnomaly": boolean,
  "severity": "normale" | "attenzione" | "critico",
  "suspectedCause": string,
  "estimatedAnnualSavingEur": number,
  "cerPotentialKwhYear": number,
  "recommendations": string[]
}`,
      systemInstruction:
        'Sei un Energy Manager EGE per agriturismi e Comunità Energetiche Rinnovabili (CER) in Emilia-Romagna. Rispondi esclusivamente in JSON valido.',
      isOnline,
      responseMimeType: 'application/json',
      imageBase64: billImageBase64,
      imageMimeType: billImageMimeType,
      fallbackGenerator: () => JSON.stringify(fallbackObj, null, 2),
    });

    try {
      const parsed = JSON.parse(result.text) as EnergyBillAnalysis;
      if (typeof parsed.detectedAnomaly === 'boolean' && Array.isArray(parsed.recommendations)) {
        setAnalysis(parsed);
      } else {
        setAnalysis(fallbackObj);
      }
    } catch {
      setAnalysis(fallbackObj);
    }

    setAiNotice(result.notice);
    setLoadingAi(false);
  };

  const handleSaveReading = () => {
    const isPeak = analysis?.detectedAnomaly ?? kwhConsumed > 1650;
    const saved = addEnergyReading({
      agriturismoId: selectedStructureId,
      podCode,
      monthLabel,
      kwhConsumed,
      kwhProducedSolar,
      kwhSharedCer: monthlySharedKwh,
      billTotalEur,
      peakAlert: isPeak,
      peakNote: analysis?.suspectedCause ?? billNotes,
    });
    setSavedBanner(`Lettura ${saved.id} (${saved.monthLabel}) salvata nell'archivio energia.`);
  };

  const handleExportBenchmarkCsv = () => {
    const header = [
      'Struttura',
      'Provincia',
      'Letture',
      'Consumi (kWh)',
      'FV Prodotto (kWh)',
      'Copertura FV (%)',
      'Condivisi CER (kWh)',
      'Spesa Totale (EUR)',
      'Tariffa Media (EUR/kWh)',
      'Picchi Anomali',
    ].join(';');

    const rows = benchmarkRows.map((r) =>
      [
        r.name,
        r.province,
        r.readingsCount,
        r.consumed,
        r.solar,
        r.solarCoveragePct,
        r.cer,
        r.spend,
        r.avgTariff.toFixed(3),
        r.peaks,
      ].join(';')
    );

    const blob = new Blob([`\uFEFF${header}\n${rows.join('\n')}`], {
      type: 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'benchmark-energia-cer-LAR.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#e4dfd5] pb-5 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-medium text-[#b85d3b]">
            Modulo D · Efficienza Energetica &amp; Comunità Energetica Rinnovabile
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-[#1f261e]">
            Smart Energy &amp; Comunità Energetiche (CER)
          </h1>
          <p className="mt-1 text-sm text-[#596157]">
            Analisi AI di bollette e consumi, rilevamento picchi anomali, benchmark tariffe di rete e simulatore condivisione fotovoltaico tra soci L.A.R.
          </p>
        </div>

        <select
          aria-label="Struttura energetica"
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

      {/* KPI energetici */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-[#e4dfd5] bg-white p-5">
          <div className="flex items-center justify-between text-xs text-[#596157]">
            <span>{isNetworkViewer ? 'Consumi Rete Registrati' : 'Consumi Registrati'}</span>
            <Zap className="h-4 w-4 text-[#b85d3b]" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#1f261e]">
            {kpis.totalConsumed.toLocaleString('it-IT')} kWh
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
            <span>Energia Condivisa CER</span>
            <BatteryCharging className="h-4 w-4 text-[#2e5a27]" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#2e5a27]">
            {kpis.totalCer.toLocaleString('it-IT')} kWh
          </p>
        </div>

        <div
          className={`rounded-2xl border p-5 ${
            kpis.activePeaks > 0
              ? 'border-[#b85d3b] bg-[#f9efe9]'
              : 'border-[#e4dfd5] bg-white'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-[#596157]">
            <span>Alert Picchi Anomali</span>
            <AlertTriangle className="h-4 w-4 text-[#b85d3b]" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#b85d3b]">
            {kpis.activePeaks}
          </p>
        </div>
      </div>

      {/* Benchmark Comparativo Multi-Agriturismo (Staff & Admin) */}
      {isNetworkViewer && (
        <section className="rounded-2xl border border-[#e4dfd5] bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e4dfd5] pb-3">
            <div>
              <h2 className="font-serif text-xl font-semibold text-[#1f261e]">
                Benchmark Tariffe &amp; Consumi Multi-Agriturismo
              </h2>
              <p className="text-xs text-[#596157]">
                Confronto diretto costo medio €/kWh, copertura fotovoltaica e scambio CER su tutte le strutture associate.
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportBenchmarkCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs font-medium text-[#1f261e] hover:bg-[#f3efe8] whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5 text-[#2e5a27]" />
              Esporta Benchmark (.csv)
            </button>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#e4dfd5] bg-[#faf8f5] text-[#596157]">
                <tr>
                  <th className="px-4 py-3 font-medium">Agriturismo</th>
                  <th className="px-4 py-3 text-right font-medium">Consumi</th>
                  <th className="px-4 py-3 text-right font-medium">FV / Autoconsumo</th>
                  <th className="px-4 py-3 text-right font-medium">CER Condivisa</th>
                  <th className="px-4 py-3 text-right font-medium">Spesa Totale</th>
                  <th className="px-4 py-3 text-right font-medium">Tariffa Media</th>
                  <th className="px-4 py-3 text-right font-medium">Picchi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e4dfd5]">
                {benchmarkRows.map((row) => (
                  <tr key={row.id} className="hover:bg-[#faf8f5]">
                    <td className="px-4 py-3 font-medium text-[#1f261e]">
                      {row.name} ({row.province})
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[#1f261e]">
                      {row.consumed.toLocaleString('it-IT')} kWh
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[#2e5a27]">
                      {row.solar.toLocaleString('it-IT')} kWh ({row.solarCoveragePct}%)
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[#2e5a27]">
                      {row.cer.toLocaleString('it-IT')} kWh
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[#1f261e]">
                      € {row.spend.toLocaleString('it-IT')}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[#b85d3b]">
                      {row.avgTariff > 0 ? `€ ${row.avgTariff.toFixed(3)}/kWh` : 'N.D.'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      <span className={row.peaks > 0 ? 'font-semibold text-[#b85d3b]' : 'text-[#596157]'}>
                        {row.peaks}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Analisi Bollette AI + Simulatore CER */}
      <div className="grid gap-8 lg:grid-cols-12">
        <form
          onSubmit={handleAnalyzeBill}
          className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-6"
        >
          <div className="flex items-center gap-2 border-b border-[#e4dfd5] pb-3">
            <Cpu className="h-4 w-4 text-[#2e5a27]" />
            <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
              Analisi Bolletta &amp; Rilevamento Picchi AI
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Codice POD</label>
              <input
                type="text"
                required
                value={podCode}
                onChange={(e) => setPodCode(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Periodo fatturazione</label>
              <input
                type="text"
                required
                value={monthLabel}
                onChange={(e) => setMonthLabel(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Consumi (kWh)</label>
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
              <label className="block text-xs font-medium text-[#1f261e]">FV Prodotto (kWh)</label>
              <input
                type="number"
                min={0}
                required
                value={kwhProducedSolar}
                onChange={(e) => setKwhProducedSolar(Number(e.target.value) || 0)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 font-mono text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Totale Bolletta (€)</label>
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

          <div>
            <label className="block text-xs font-medium text-[#1f261e]">
              Carichi critici / note bolletta
            </label>
            <textarea
              rows={2}
              value={billNotes}
              onChange={(e) => setBillNotes(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] p-3 text-sm"
            />
          </div>

          <div className="rounded-xl border border-dashed border-[#e4dfd5] bg-[#faf8f5] p-3">
            <label className="flex cursor-pointer items-center justify-between gap-2 text-xs text-[#596157]">
              <span className="inline-flex items-center gap-2 font-medium text-[#1f261e]">
                <Upload className="h-4 w-4 text-[#b85d3b]" />
                {billFileName
                  ? `Bolletta caricata: ${billFileName}`
                  : 'Allega foto bolletta (opzionale, PNG/JPEG/WebP)'}
              </span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleBillFileUpload}
                className="hidden"
              />
              <span className="rounded border border-[#e4dfd5] bg-white px-2.5 py-1 text-[11px]">
                Scegli file
              </span>
            </label>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={loadingAi}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#2e5a27] px-4 py-2.5 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c] disabled:opacity-50 whitespace-nowrap"
            >
              <Sparkles className="h-4 w-4" />
              {loadingAi ? 'Analisi AI in corso...' : 'Analizza Bolletta con AI'}
            </button>
            <button
              type="button"
              onClick={handleSaveReading}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#2e5a27] bg-white px-4 py-2.5 text-xs font-medium text-[#2e5a27] hover:bg-[#eef3ec] whitespace-nowrap shrink-0"
            >
              <PlusCircle className="h-4 w-4" />
              Salva Lettura
            </button>
          </div>

          {savedBanner && (
            <div className="flex items-center gap-2 rounded-xl border border-[#2e5a27]/30 bg-[#eef3ec] p-3 text-xs text-[#2e5a27]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{savedBanner}</span>
            </div>
          )}

          {aiNotice && <p className="text-xs text-[#b85d3b]">{aiNotice}</p>}

          {analysis && (
            <div
              className={`rounded-xl border p-4 space-y-2.5 ${
                analysis.detectedAnomaly
                  ? 'border-[#b85d3b] bg-[#f9efe9]'
                  : 'border-[#2e5a27]/30 bg-[#eef3ec]'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#b85d3b]">
                  Esito AI · Livello {analysis.severity}
                </span>
                <span className="font-mono text-xs font-semibold tabular-nums text-[#2e5a27]">
                  Risparmio stimato: € {analysis.estimatedAnnualSavingEur}/anno
                </span>
              </div>
              <p className="text-sm font-medium text-[#1f261e]">{analysis.suspectedCause}</p>
              <ul className="list-disc space-y-1 pl-4 text-xs text-[#596157]">
                {analysis.recommendations.map((rec, idx) => (
                  <li key={idx}>{rec}</li>
                ))}
              </ul>
            </div>
          )}
        </form>

        {/* Simulatore CER L.A.R. */}
        <section className="space-y-5 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4dfd5] pb-3">
            <div className="flex items-center gap-2">
              <BatteryCharging className="h-4 w-4 text-[#2e5a27]" />
              <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
                Simulatore Condivisione Energia CER L.A.R.
              </h2>
            </div>
            <span className="font-mono text-[11px] font-medium text-[#94482c]">
              Telemetria Demo · Cabina AC001E00412
            </span>
          </div>

          <p className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-[11px] text-[#596157]">
            <strong>Simulatore Demo Frontend:</strong> i flussi POD e i coefficienti incentivo GSE sono calcoli dimostrativi locali (nessun collegamento live a e-distribuzione o portale GSE).
          </p>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">
                Produttore Rinnovabile (FV)
              </label>
              <select
                value={producerId}
                onChange={(e) => setProducerId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
              >
                {appState.agriturismi.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.province})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">
                Agriturismo Ricevente in Rete
              </label>
              <select
                value={consumerId}
                onChange={(e) => setConsumerId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
              >
                {appState.agriturismi.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.province})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-4 rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-4">
            <div>
              <div className="flex justify-between text-xs font-medium text-[#1f261e]">
                <span>Potenza impianto fotovoltaico condiviso</span>
                <span className="font-mono tabular-nums text-[#2e5a27]">{installedKwp} kWp</span>
              </div>
              <input
                type="range"
                min={6}
                max={60}
                value={installedKwp}
                onChange={(e) => setInstalledKwp(Number(e.target.value))}
                className="mt-2 w-full accent-[#2e5a27]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-medium text-[#1f261e]">
                <span>
                  Energia condivisa mensile tra {producerFarm.name} e {consumerFarm.name}
                </span>
                <span className="font-mono tabular-nums text-[#2e5a27]">
                  {monthlySharedKwh} kWh/mese
                </span>
              </div>
              <input
                type="range"
                min={150}
                max={2400}
                step={20}
                value={monthlySharedKwh}
                onChange={(e) => setMonthlySharedKwh(Number(e.target.value))}
                className="mt-2 w-full accent-[#2e5a27]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-medium text-[#1f261e]">
                <span>Colonnine e-bike / wallbox alimentate in fascia diurna</span>
                <span className="font-mono tabular-nums text-[#2e5a27]">
                  {ebikeChargers} punti
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={10}
                value={ebikeChargers}
                onChange={(e) => setEbikeChargers(Number(e.target.value))}
                className="mt-2 w-full accent-[#2e5a27]"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-[#e4dfd5] bg-[#eef3ec] p-3.5">
              <p className="text-[11px] font-medium text-[#2e5a27]">Energia Condivisa / Anno</p>
              <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#1f261e]">
                {cerSimulation.annualSharedKwh.toLocaleString('it-IT')} kWh
              </p>
            </div>
            <div className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-3.5">
              <p className="text-[11px] font-medium text-[#596157]">Premio GSE + Risparmio</p>
              <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#2e5a27]">
                € {cerSimulation.totalBenefitEur.toLocaleString('it-IT')}/anno
              </p>
            </div>
            <div className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-3.5">
              <p className="text-[11px] font-medium text-[#596157]">CO₂ Evitata</p>
              <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#b85d3b]">
                {cerSimulation.co2AvoidedKg.toLocaleString('it-IT')} kg
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* Storico Letture & Alert Picchi */}
      <section className="rounded-2xl border border-[#e4dfd5] bg-white p-6">
        <h2 className="font-serif text-xl font-semibold text-[#1f261e]">
          Storico Letture POD &amp; Alert Anomalie ({structureReadings.length})
        </h2>
        <div className="mt-4 divide-y divide-[#e4dfd5]">
          {structureReadings.map((reading) => (
            <div
              key={reading.id}
              className="flex flex-col justify-between gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-semibold text-[#1f261e]">{reading.agriturismoName}</span>
                  <span className="font-mono text-[#596157]">· {reading.podCode}</span>
                  <span className="text-[#596157]">· {reading.monthLabel}</span>
                  {reading.peakAlert && (
                    <span className="font-semibold text-[#b85d3b]">
                      · Picco anomalo rilevato
                    </span>
                  )}
                  {!reading.synced && (
                    <span className="font-medium text-[#b85d3b]">· In coda sync</span>
                  )}
                </div>
                <p className="mt-1 text-xs text-[#596157]">{reading.peakNote}</p>
              </div>
              <div className="flex flex-wrap gap-4 font-mono text-xs tabular-nums sm:text-right">
                <div>
                  <span className="block text-[#596157]">Consumo</span>
                  <strong className="text-[#1f261e]">{reading.kwhConsumed} kWh</strong>
                </div>
                <div>
                  <span className="block text-[#596157]">FV / CER</span>
                  <strong className="text-[#2e5a27]">
                    {reading.kwhProducedSolar} / {reading.kwhSharedCer} kWh
                  </strong>
                </div>
                <div>
                  <span className="block text-[#596157]">Bolletta</span>
                  <strong className="text-[#b85d3b]">€ {reading.billTotalEur}</strong>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
