import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  CheckCircle2,
  Download,
  Leaf,
  PlusCircle,
  Recycle,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLar } from '../context/LarContext';
import type { CircularDestination, CircularStreamType } from '../types/lar';

const STREAM_METADATA: Record<
  CircularStreamType,
  { label: string; defaultCer: string; defaultExample: string }
> = {
  olio_esausto: {
    label: 'Oli vegetali esausti cucina',
    defaultCer: '20 01 25',
    defaultExample: 'Olio di frittura filtrato cucina ristorante',
  },
  scarti_organici: {
    label: 'Scarti organici & potature',
    defaultCer: '02 01 03',
    defaultExample: 'Sfalci verdi, sarmenti potatura e scarti orto',
  },
  vinacce_fecce: {
    label: 'Vinacce & fecce di cantina',
    defaultCer: '02 07 01',
    defaultExample: 'Vinacce pressate di Pignoletto / Lambrusco',
  },
  siero_caseificio: {
    label: 'Siero & sottoprodotti caseificio',
    defaultCer: '02 05 01',
    defaultExample: 'Siero dolce residuale da lavorazione formaggi',
  },
  potature_vetro: {
    label: 'Vetro a rendere & imballaggi rete',
    defaultCer: '15 01 07',
    defaultExample: 'Bottiglie pesanti lavate e riutilizzabili L.A.R.',
  },
};

const DESTINATION_LABELS: Record<CircularDestination, string> = {
  scambio_socio_lar: 'Scambio sottoprodotto tra soci L.A.R.',
  compostaggio_interno: 'Compostaggio / riutilizzo aziendale',
  consorzio_recupero: 'Conferimento a consorzio recupero autorizzato',
};

export const CircularEconomyPage: React.FC = () => {
  const { activeProfile, appState, addCircularWasteEntry, updateCircularEntryStatus } = useLar();

  const myStructure =
    appState.agriturismi.find((a) => a.id === activeProfile.structureId) ?? appState.agriturismi[0];

  const [filterTab, setFilterTab] = useState<'tutti' | 'scambi' | 'conferimenti'>('tutti');

  // Form registrazione conferimento/sottoprodotto
  const [agriturismoId, setAgriturismoId] = useState<string>(myStructure.id);

  useEffect(() => {
    setAgriturismoId(myStructure.id);
  }, [myStructure.id]);
  const [streamType, setStreamType] = useState<CircularStreamType>('vinacce_fecce');
  const [cerCode, setCerCode] = useState<string>(STREAM_METADATA.vinacce_fecce.defaultCer);
  const [materialLabel, setMaterialLabel] = useState<string>('');
  const [quantityKg, setQuantityKg] = useState<number>(65);
  const [destination, setDestination] = useState<CircularDestination>('scambio_socio_lar');
  const [partnerName, setPartnerName] = useState<string>(
    'Disponibile in bacheca soci L.A.R. Emilia-Romagna'
  );
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  const metrics = useMemo(() => {
    const entries = appState.circularEntries;
    const totalKg = entries.reduce((sum, item) => sum + item.quantityKg, 0);
    const totalCo2Kg = entries.reduce((sum, item) => sum + item.co2SavedKg, 0);
    const exchangeOrInternalKg = entries
      .filter((item) => item.destination !== 'consorzio_recupero')
      .reduce((sum, item) => sum + item.quantityKg, 0);
    const circularIndexPct = totalKg > 0 ? Math.round((exchangeOrInternalKg / totalKg) * 100) : 0;
    const iso21401Score = Math.min(
      100,
      entries.reduce((sum, item) => sum + item.iso21401ContributionPoints, 0)
    );
    return { totalKg, totalCo2Kg, circularIndexPct, iso21401Score };
  }, [appState.circularEntries]);

  const filteredEntries = useMemo(() => {
    if (filterTab === 'scambi') {
      return appState.circularEntries.filter((e) => e.destination === 'scambio_socio_lar');
    }
    if (filterTab === 'conferimenti') {
      return appState.circularEntries.filter((e) => e.destination !== 'scambio_socio_lar');
    }
    return appState.circularEntries;
  }, [appState.circularEntries, filterTab]);

  const handleStreamTypeChange = (next: CircularStreamType) => {
    setStreamType(next);
    setCerCode(STREAM_METADATA[next].defaultCer);
  };

  const handleCreateEntry = (event: React.FormEvent) => {
    event.preventDefault();
    if (!materialLabel.trim() || !partnerName.trim()) return;

    const created = addCircularWasteEntry({
      agriturismoId,
      streamType,
      materialLabel,
      cerCode,
      quantityKg,
      destination,
      partnerName,
    });

    setFeedbackMessage(
      `Registrato ${created.id}: +${created.iso21401ContributionPoints} pt sul bilancio ISO 21401 (${created.co2SavedKg} kg CO₂e risparmiata).`
    );
    setMaterialLabel('');
  };

  const handleDownloadCsv = () => {
    const header = [
      'ID',
      'Struttura',
      'Flusso',
      'CER',
      'Descrizione Materiale',
      'Quantita (kg)',
      'Destinazione',
      'Partner / Destinatario',
      'CO2 Risparmiata (kg)',
      'Punti ISO 21401',
      'Stato',
    ].join(';');

    const rows = appState.circularEntries.map((item) =>
      [
        item.id,
        item.agriturismoName,
        STREAM_METADATA[item.streamType].label,
        item.cerCode,
        item.materialLabel.replaceAll(';', ','),
        item.quantityKg,
        DESTINATION_LABELS[item.destination],
        item.partnerName.replaceAll(';', ','),
        item.co2SavedKg,
        item.iso21401ContributionPoints,
        item.status,
      ].join(';')
    );

    const blob = new Blob([`\uFEFF${header}\n${rows.join('\n')}`], {
      type: 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'economia-circolare-rifiuti-LAR.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#e4dfd5] pb-5 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-medium text-[#b85d3b]">
            Modulo C · Economia Circolare &amp; Bilancio ISO 21401
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-[#1f261e]">
            Economia Circolare &amp; Rifiuti Agricoli
          </h1>
          <p className="mt-1 text-sm text-[#596157]">
            Registro conferimenti (oli esausti, scarti organici, vinacce e siero di caseificio) e scambio sottoprodotti tra soci L.A.R.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/iso-qualita"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2e5a27] bg-[#eef3ec] px-3 py-2 text-xs font-medium text-[#2e5a27] hover:bg-[#e1ebe0]"
          >
            <Leaf className="h-3.5 w-3.5" />
            <span>Apri Audit ISO 21401</span>
          </Link>
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-xs font-medium text-[#1f261e] hover:bg-[#f3efe8]"
          >
            <Download className="h-3.5 w-3.5 text-[#2e5a27]" />
            <span>Registro CER (.csv)</span>
          </button>
        </div>
      </div>

      {/* KPI Bilancio Circolare ISO 21401 */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-[#e4dfd5] bg-white p-5">
          <p className="text-xs font-medium text-[#596157]">Totale Materiali Recuperati</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#1f261e]">
            {metrics.totalKg.toLocaleString('it-IT')} kg
          </p>
          <p className="mt-1 text-xs text-[#596157]">Flussi tracciati in rete L.A.R.</p>
        </div>

        <div className="rounded-2xl border border-[#e4dfd5] bg-white p-5">
          <p className="text-xs font-medium text-[#596157]">Indice Valorizzazione Interna / Soci</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#2e5a27]">
            {metrics.circularIndexPct}%
          </p>
          <p className="mt-1 text-xs text-[#596157]">Sottratti a smaltimento ordinario</p>
        </div>

        <div className="rounded-2xl border border-[#e4dfd5] bg-white p-5">
          <p className="text-xs font-medium text-[#596157]">CO₂ Equivalente Risparmiata</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#2e5a27]">
            {metrics.totalCo2Kg.toLocaleString('it-IT')} kg
          </p>
          <p className="mt-1 text-xs text-[#596157]">Stima impatto netto su filiera corta</p>
        </div>

        <div className="rounded-2xl border border-[#2e5a27]/40 bg-[#eef3ec] p-5">
          <p className="text-xs font-medium text-[#2e5a27]">Contributo Bilancio ISO 21401</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#1f261e]">
            {metrics.iso21401Score} / 100 pt
          </p>
          <p className="mt-1 text-xs text-[#3b473a]">Sincronizzato con checklist sostenibilità</p>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Form Conferimento o Scambio Sottoprodotto */}
        <form
          onSubmit={handleCreateEntry}
          className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-5"
        >
          <div className="flex items-center gap-2 border-b border-[#e4dfd5] pb-3">
            <PlusCircle className="h-4 w-4 text-[#2e5a27]" />
            <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
              Registra Conferimento o Sottoprodotto
            </h2>
          </div>

          {feedbackMessage && (
            <div className="flex items-start gap-2 rounded-xl border border-[#2e5a27]/30 bg-[#eef3ec] p-3 text-xs text-[#2e5a27]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{feedbackMessage}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#1f261e]">Struttura di origine</label>
            <select
              value={agriturismoId}
              onChange={(e) => setAgriturismoId(e.target.value)}
              disabled={activeProfile.role === 'member' && Boolean(activeProfile.structureId)}
              className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm disabled:opacity-75"
            >
              {appState.agriturismi.map((agri) => (
                <option key={agri.id} value={agri.id}>
                  {agri.name} ({agri.province})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-medium text-[#1f261e]">Tipologia rifiuto / scarto</label>
              <select
                value={streamType}
                onChange={(e) => handleStreamTypeChange(e.target.value as CircularStreamType)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
              >
                {(Object.keys(STREAM_METADATA) as CircularStreamType[]).map((key) => (
                  <option key={key} value={key}>
                    {STREAM_METADATA[key].label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Codice CER</label>
              <input
                type="text"
                required
                value={cerCode}
                onChange={(e) => setCerCode(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 font-mono text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1f261e]">Descrizione materiale</label>
            <input
              type="text"
              required
              placeholder={STREAM_METADATA[streamType].defaultExample}
              value={materialLabel}
              onChange={(e) => setMaterialLabel(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Quantità (kg / litri)</label>
              <input
                type="number"
                min={1}
                required
                value={quantityKg}
                onChange={(e) => setQuantityKg(Number(e.target.value) || 0)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Destinazione circolare</label>
              <select
                value={destination}
                onChange={(e) => {
                  const next = e.target.value as CircularDestination;
                  setDestination(next);
                  if (next === 'scambio_socio_lar') {
                    setPartnerName('Disponibile in bacheca soci L.A.R. Emilia-Romagna');
                  } else if (next === 'compostaggio_interno') {
                    setPartnerName(`Compostiera aziendale ${myStructure.name}`);
                  } else {
                    setPartnerName('Consorzio Recupero Emilia Autorizzato');
                  }
                }}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
              >
                <option value="scambio_socio_lar">Scambio tra soci L.A.R.</option>
                <option value="compostaggio_interno">Compostaggio interno</option>
                <option value="consorzio_recupero">Consorzio autorizzato</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1f261e]">
              Destinatario / Consorzio / Note ritiro
            </label>
            <input
              type="text"
              required
              value={partnerName}
              onChange={(e) => setPartnerName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#2e5a27] px-4 py-2.5 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c]"
          >
            <Recycle className="h-4 w-4" />
            Salva nel registro circolare
          </button>
        </form>

        {/* Bacheca Scambi & Conferimenti */}
        <section className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4dfd5] pb-3">
            <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
              Registro Conferimenti &amp; Bacheca Sottoprodotti
            </h2>

            <div className="flex rounded-lg border border-[#e4dfd5] bg-[#faf8f5] p-0.5 text-xs">
              {(
                [
                  { id: 'tutti', label: 'Tutti' },
                  { id: 'scambi', label: 'Scambi Soci L.A.R.' },
                  { id: 'conferimenti', label: 'Conferimenti' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterTab(tab.id)}
                  className={`rounded-md px-2.5 py-1 font-medium ${
                    filterTab === tab.id ? 'bg-[#2e5a27] text-[#faf8f5]' : 'text-[#596157]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            {filteredEntries.map((entry) => (
              <article
                key={entry.id}
                className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-semibold text-[#b85d3b]">
                        CER {entry.cerCode}
                      </span>
                      <span className="text-[#596157]">· {entry.agriturismoName}</span>
                      {!entry.synced && (
                        <span className="font-medium text-[#b85d3b]">· In coda sync</span>
                      )}
                    </div>
                    <h3 className="mt-1 font-medium text-[#1f261e]">{entry.materialLabel}</h3>
                    <p className="mt-0.5 text-xs text-[#596157]">
                      {DESTINATION_LABELS[entry.destination]} →{' '}
                      <strong className="text-[#1f261e]">{entry.partnerName}</strong>
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="font-mono text-sm font-semibold tabular-nums text-[#1f261e]">
                      {entry.quantityKg} kg
                    </p>
                    <p className="font-mono text-xs tabular-nums text-[#2e5a27]">
                      -{entry.co2SavedKg} kg CO₂e · +{entry.iso21401ContributionPoints} pt ISO
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#e4dfd5] pt-3 text-xs">
                  <span
                    className={`rounded px-2 py-0.5 font-medium ${
                      entry.status === 'conferito'
                        ? 'bg-[#eef3ec] text-[#2e5a27]'
                        : entry.status === 'prenotato_socio'
                          ? 'bg-[#fdf7ec] text-[#9c6b19]'
                          : 'bg-[#f9efe9] text-[#b85d3b]'
                    }`}
                  >
                    {entry.status === 'disponibile'
                      ? 'Disponibile per scambio L.A.R.'
                      : entry.status === 'prenotato_socio'
                        ? 'Prenotato da socio L.A.R.'
                        : 'Conferito e valorizzato'}
                  </span>

                  <div className="flex gap-2">
                    {entry.status === 'disponibile' && (
                      <button
                        type="button"
                        onClick={() =>
                          updateCircularEntryStatus(
                            entry.id,
                            'prenotato_socio',
                            `${myStructure.name} (ritiro diretto)`
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#2e5a27] px-3 py-1.5 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c]"
                      >
                        <ArrowRightLeft className="h-3.5 w-3.5" />
                        Prenota ritiro ({myStructure.province})
                      </button>
                    )}
                    {entry.status === 'prenotato_socio' && (
                      <button
                        type="button"
                        onClick={() => updateCircularEntryStatus(entry.id, 'conferito')}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#2e5a27] bg-white px-3 py-1.5 text-xs font-medium text-[#2e5a27] hover:bg-[#eef3ec]"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Conferma conferimento
                      </button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
