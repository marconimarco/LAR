import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Leaf,
  PlusCircle,
  Scale,
  ShieldAlert,
} from 'lucide-react';
import { useLar } from '../context/LarContext';
import type { PrevalenceSourceCategory } from '../types/lar';

const SOURCE_LABELS: Record<PrevalenceSourceCategory, string> = {
  autoprodotto: 'Autoprodotto in azienda',
  soci_lar_dop_igp: 'Soci L.A.R. / DOP-IGP Emilia-Romagna',
  terzi: 'Fornitori terzi extra-filiera',
};

export const RegionalPrevalencePage: React.FC = () => {
  const { activeProfile, appState, addPrevalenceEntry } = useLar();

  const defaultScope =
    activeProfile.role === 'member' && activeProfile.structureId
      ? activeProfile.structureId
      : 'all';

  const [selectedScope, setSelectedScope] = useState<string>(defaultScope);
  const [metricMode, setMetricMode] = useState<'value' | 'weight'>('value');

  // Form nuova registrazione materia prima
  const [agriturismoId, setAgriturismoId] = useState<string>(
    activeProfile.structureId ?? appState.agriturismi[0]?.id ?? 'agri-podere-sg'
  );
  const [date, setDate] = useState<string>('2026-12-10');
  const [ingredientName, setIngredientName] = useState<string>('');
  const [sourceCategory, setSourceCategory] = useState<PrevalenceSourceCategory>('soci_lar_dop_igp');
  const [supplierOrLot, setSupplierOrLot] = useState<string>('');
  const [dopIgpLabel, setDopIgpLabel] = useState<string>('DOP / IGP ER');
  const [quantityKg, setQuantityKg] = useState<number>(25);
  const [valueEur, setValueEur] = useState<number>(220);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const filteredEntries = useMemo(() => {
    if (selectedScope === 'all') {
      return appState.prevalenceEntries;
    }
    return appState.prevalenceEntries.filter((entry) => entry.agriturismoId === selectedScope);
  }, [appState.prevalenceEntries, selectedScope]);

  const totals = useMemo(() => {
    let ownVal = 0;
    let larVal = 0;
    let thirdVal = 0;
    let ownKg = 0;
    let larKg = 0;
    let thirdKg = 0;

    for (const item of filteredEntries) {
      if (item.sourceCategory === 'autoprodotto') {
        ownVal += item.valueEur;
        ownKg += item.quantityKg;
      } else if (item.sourceCategory === 'soci_lar_dop_igp') {
        larVal += item.valueEur;
        larKg += item.quantityKg;
      } else {
        thirdVal += item.valueEur;
        thirdKg += item.quantityKg;
      }
    }

    const totalVal = ownVal + larVal + thirdVal;
    const totalKg = ownKg + larKg + thirdKg;
    const base = metricMode === 'value' ? totalVal : totalKg;

    const ownPct = base > 0 ? ((metricMode === 'value' ? ownVal : ownKg) / base) * 100 : 0;
    const larPct = base > 0 ? ((metricMode === 'value' ? larVal : larKg) / base) * 100 : 0;
    const thirdPct = base > 0 ? ((metricMode === 'value' ? thirdVal : thirdKg) / base) * 100 : 0;
    const regionalCombinedPct = ownPct + larPct;

    return {
      ownVal,
      larVal,
      thirdVal,
      totalVal,
      ownKg,
      larKg,
      thirdKg,
      totalKg,
      ownPct,
      larPct,
      thirdPct,
      regionalCombinedPct,
    };
  }, [filteredEntries, metricMode]);

  // Soglie L.R. Emilia-Romagna 4/2009:
  // - Autoprodotto >= 35% (pre-allarme < 40%)
  // - Autoprodotto + Soci L.A.R. DOP/IGP >= 80% (pre-allarme < 85%)
  // - Terzi <= 20% (pre-allarme >= 15%)
  const complianceState = useMemo(() => {
    if (totals.totalVal === 0 && totals.totalKg === 0) {
      return {
        level: 'warning' as const,
        title: 'Nessun movimento registrato nel periodo selezionato',
        message: 'Inserisci almeno una partita di materie prime per calcolare la prevalenza L.R. 4/2009.',
      };
    }

    if (totals.ownPct < 35 || totals.thirdPct > 20 || totals.regionalCombinedPct < 80) {
      return {
        level: 'critical' as const,
        title: 'Soglia di legge L.R. Emilia-Romagna 4/2009 superata',
        message: `Autoprodotto al ${totals.ownPct.toFixed(1)}% (min. 35%) · Filiera ER/L.A.R. al ${totals.regionalCombinedPct.toFixed(1)}% (min. 80%) · Terzi al ${totals.thirdPct.toFixed(1)}% (max. 20%). Incrementare subito conferimenti propri o acquisti da soci DOP/IGP.`,
      };
    }

    if (totals.ownPct < 40 || totals.thirdPct >= 15 || totals.regionalCombinedPct < 85) {
      return {
        level: 'warning' as const,
        title: 'Pre-allarme soglia regionale Emilia-Romagna',
        message: `La quota da fornitori terzi è al ${totals.thirdPct.toFixed(1)}% (tetto legale 20%) e la quota propria al ${totals.ownPct.toFixed(1)}%. Consigliato spostare almeno € 350 su prodotti DOP/IGP di soci L.A.R.`,
      };
    }

    return {
      level: 'ok' as const,
      title: 'Piena conformità L.R. Emilia-Romagna 4/2009',
      message: `Ottimo equilibrio: ${totals.ownPct.toFixed(1)}% produzione propria, ${totals.larPct.toFixed(1)}% filiera soci L.A.R. DOP/IGP (${totals.regionalCombinedPct.toFixed(1)}% regionale) e solo ${totals.thirdPct.toFixed(1)}% terzi.`,
    };
  }, [totals]);

  const handleCreateEntry = (event: React.FormEvent) => {
    event.preventDefault();
    if (!ingredientName.trim() || !supplierOrLot.trim()) return;

    const created = addPrevalenceEntry({
      agriturismoId,
      date,
      ingredientName,
      sourceCategory,
      supplierOrLot,
      dopIgpLabel: sourceCategory === 'soci_lar_dop_igp' ? dopIgpLabel : undefined,
      quantityKg,
      valueEur,
    });

    setSavedNotice(
      `Partita ${created.id} (${created.ingredientName}) registrata nel Registro Prevalenza.`
    );
    setIngredientName('');
    setSupplierOrLot('');
  };

  const handleDownloadCsv = () => {
    const header = [
      'ID',
      'Data',
      'Struttura',
      'Materia Prima',
      'Categoria Prevalenza',
      'Fornitore / Lotto',
      'Certificazione DOP/IGP',
      'Quantita (kg)',
      'Valore (EUR)',
    ].join(';');

    const rows = filteredEntries.map((item) =>
      [
        item.id,
        item.date,
        item.agriturismoName,
        item.ingredientName.replaceAll(';', ','),
        SOURCE_LABELS[item.sourceCategory],
        item.supplierOrLot.replaceAll(';', ','),
        item.dopIgpLabel ?? '-',
        item.quantityKg.toFixed(1),
        item.valueEur.toFixed(2),
      ].join(';')
    );

    const csvContent = `\uFEFF${header}\n${rows.join('\n')}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `registro-prevalenza-ER-${selectedScope}-${date}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#e4dfd5] pb-5 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-medium text-[#b85d3b]">
            Modulo C · Conformità L.R. Emilia-Romagna n. 4/2009
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-[#1f261e]">
            Registro Prevalenza Agrituristica Regionale
          </h1>
          <p className="mt-1 text-sm text-[#596157]">
            Monitoraggio continuo tra materie prime autoprodotte, forniture DOP/IGP da soci L.A.R. e terzi extra-filiera.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            aria-label="Filtra struttura agrituristica"
            value={selectedScope}
            onChange={(e) => setSelectedScope(e.target.value)}
            className="rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-xs font-medium text-[#1f261e]"
          >
            <option value="all">Tutta la Rete L.A.R. (Aggregato)</option>
            {appState.agriturismi.map((agri) => (
              <option key={agri.id} value={agri.id}>
                {agri.name} ({agri.province})
              </option>
            ))}
          </select>

          <div className="flex rounded-lg border border-[#e4dfd5] bg-white p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setMetricMode('value')}
              className={`rounded-md px-2.5 py-1.5 font-medium ${
                metricMode === 'value' ? 'bg-[#2e5a27] text-[#faf8f5]' : 'text-[#596157]'
              }`}
            >
              Calcolo a Valore (€)
            </button>
            <button
              type="button"
              onClick={() => setMetricMode('weight')}
              className={`rounded-md px-2.5 py-1.5 font-medium ${
                metricMode === 'weight' ? 'bg-[#2e5a27] text-[#faf8f5]' : 'text-[#596157]'
              }`}
            >
              Calcolo a Peso (kg)
            </button>
          </div>

          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-xs font-medium text-[#1f261e] hover:bg-[#f3efe8]"
          >
            <Download className="h-3.5 w-3.5 text-[#2e5a27]" />
            <span>Esporta CSV</span>
          </button>
        </div>
      </div>

      {/* Avviso preventivo soglie Emilia-Romagna */}
      <div
        role="status"
        className={`flex items-start gap-3 rounded-2xl border p-5 ${
          complianceState.level === 'critical'
            ? 'border-[#b85d3b] bg-[#f9efe9] text-[#7c371e]'
            : complianceState.level === 'warning'
              ? 'border-[#d4963a]/50 bg-[#fdf7ec] text-[#735017]'
              : 'border-[#2e5a27]/40 bg-[#eef3ec] text-[#1f421a]'
        }`}
      >
        {complianceState.level === 'critical' ? (
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#b85d3b]" />
        ) : complianceState.level === 'warning' ? (
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#b8731b]" />
        ) : (
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#2e5a27]" />
        )}
        <div>
          <p className="font-serif text-base font-semibold">{complianceState.title}</p>
          <p className="mt-1 text-sm leading-relaxed">{complianceState.message}</p>
        </div>
      </div>

      {/* Indicatori soglie e barra composizione */}
      <div className="rounded-2xl border border-[#e4dfd5] bg-white p-6 space-y-5">
        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#596157]">Autoprodotta Aziendale</span>
              <span className="font-mono text-xs text-[#2e5a27]">Soglia min. 35%</span>
            </div>
            <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#2e5a27]">
              {totals.ownPct.toFixed(1)}%
            </p>
            <p className="mt-1 font-mono text-xs tabular-nums text-[#596157]">
              € {totals.ownVal.toLocaleString('it-IT')} · {totals.ownKg.toLocaleString('it-IT')} kg
            </p>
          </div>

          <div className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#596157]">Soci L.A.R. (DOP / IGP)</span>
              <span className="font-mono text-xs text-[#596157]">
                Proprio+LAR: {totals.regionalCombinedPct.toFixed(1)}% (min. 80%)
              </span>
            </div>
            <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#4a6b3d]">
              {totals.larPct.toFixed(1)}%
            </p>
            <p className="mt-1 font-mono text-xs tabular-nums text-[#596157]">
              € {totals.larVal.toLocaleString('it-IT')} · {totals.larKg.toLocaleString('it-IT')} kg
            </p>
          </div>

          <div className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#596157]">Fornitori Terzi Extra-Rete</span>
              <span className="font-mono text-xs text-[#b85d3b]">Tetto max. 20%</span>
            </div>
            <p
              className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
                totals.thirdPct >= 15 ? 'text-[#b85d3b]' : 'text-[#1f261e]'
              }`}
            >
              {totals.thirdPct.toFixed(1)}%
            </p>
            <p className="mt-1 font-mono text-xs tabular-nums text-[#596157]">
              € {totals.thirdVal.toLocaleString('it-IT')} · {totals.thirdKg.toLocaleString('it-IT')} kg
            </p>
          </div>
        </div>

        {/* Barra visiva composizione */}
        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs text-[#596157]">
            <span>Ripartizione approvvigionamento ({metricMode === 'value' ? 'Valore €' : 'Peso kg'})</span>
            <span className="font-mono tabular-nums">
              Totale periodo: € {totals.totalVal.toLocaleString('it-IT')} · {totals.totalKg.toLocaleString('it-IT')} kg
            </span>
          </div>
          <div className="flex h-4 w-full overflow-hidden rounded-full border border-[#e4dfd5] bg-[#f3efe8]">
            <div
              style={{ width: `${Math.max(0, totals.ownPct)}%` }}
              className="bg-[#2e5a27] transition-all"
              title={`Autoprodotto: ${totals.ownPct.toFixed(1)}%`}
            />
            <div
              style={{ width: `${Math.max(0, totals.larPct)}%` }}
              className="bg-[#7b9e6b] transition-all"
              title={`Soci L.A.R. DOP/IGP: ${totals.larPct.toFixed(1)}%`}
            />
            <div
              style={{ width: `${Math.max(0, totals.thirdPct)}%` }}
              className="bg-[#b85d3b] transition-all"
              title={`Terzi: ${totals.thirdPct.toFixed(1)}%`}
            />
          </div>
          <div className="mt-2 flex flex-wrap gap-4 text-xs text-[#596157]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#2e5a27]" />
              Autoprodotta aziendale
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#7b9e6b]" />
              Soci L.A.R. DOP/IGP (Emilia-Romagna)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#b85d3b]" />
              Fornitori terzi (pre-allarme ≥ 15%)
            </span>
          </div>
        </div>
      </div>

      {/* Form inserimento + Registro */}
      <div className="grid gap-8 lg:grid-cols-12">
        <form
          onSubmit={handleCreateEntry}
          className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-5"
        >
          <div className="flex items-center gap-2 border-b border-[#e4dfd5] pb-3">
            <PlusCircle className="h-4 w-4 text-[#2e5a27]" />
            <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
              Registra Partita Materia Prima
            </h2>
          </div>

          {savedNotice && (
            <div className="rounded-xl border border-[#2e5a27]/30 bg-[#eef3ec] p-3 text-xs text-[#2e5a27]">
              {savedNotice}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#1f261e]">Struttura L.A.R.</label>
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

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Data carico</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Origine filiera</label>
              <select
                value={sourceCategory}
                onChange={(e) => setSourceCategory(e.target.value as PrevalenceSourceCategory)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
              >
                <option value="autoprodotto">Autoprodotto</option>
                <option value="soci_lar_dop_igp">Soci L.A.R. DOP/IGP</option>
                <option value="terzi">Terzi extra-rete</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1f261e]">
              Materia prima o ingrediente
            </label>
            <input
              type="text"
              required
              placeholder="Es. Mortadella Bologna IGP o Uve Pignoletto"
              value={ingredientName}
              onChange={(e) => setIngredientName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1f261e]">
              Fornitore / Particella / Codice Lotto
            </label>
            <input
              type="text"
              required
              placeholder="Es. Tenuta Valle del Reno (Socio FE) · LOT-PR-12"
              value={supplierOrLot}
              onChange={(e) => setSupplierOrLot(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
            />
          </div>

          {sourceCategory === 'soci_lar_dop_igp' && (
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">
                Indicazione DOP / IGP / Bio
              </label>
              <input
                type="text"
                value={dopIgpLabel}
                onChange={(e) => setDopIgpLabel(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Peso (kg)</label>
              <input
                type="number"
                min={0.5}
                step={0.5}
                required
                value={quantityKg}
                onChange={(e) => setQuantityKg(Number(e.target.value) || 0)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Valore (€)</label>
              <input
                type="number"
                min={1}
                step={1}
                required
                value={valueEur}
                onChange={(e) => setValueEur(Number(e.target.value) || 0)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 font-mono text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#2e5a27] px-4 py-2.5 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c]"
          >
            <Scale className="h-4 w-4" />
            Registra e ricalcola prevalenza
          </button>
        </form>

        <section className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[#e4dfd5] pb-3">
            <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
              Movimenti Materie Prime ({filteredEntries.length})
            </h2>
            <span className="inline-flex items-center gap-1 text-xs text-[#2e5a27]">
              <Leaf className="h-3.5 w-3.5" />
              Verifica L.R. ER 4/2009
            </span>
          </div>

          <div className="divide-y divide-[#e4dfd5]">
            {filteredEntries.map((entry) => (
              <div key={entry.id} className="py-3.5 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={`rounded px-2 py-0.5 font-medium ${
                          entry.sourceCategory === 'autoprodotto'
                            ? 'bg-[#eef3ec] text-[#2e5a27]'
                            : entry.sourceCategory === 'soci_lar_dop_igp'
                              ? 'bg-[#f4f1ea] text-[#4a6b3d]'
                              : 'bg-[#f9efe9] text-[#b85d3b]'
                        }`}
                      >
                        {SOURCE_LABELS[entry.sourceCategory]}
                      </span>
                      {entry.dopIgpLabel && (
                        <span className="font-mono text-[11px] font-semibold text-[#2e5a27]">
                          {entry.dopIgpLabel}
                        </span>
                      )}
                      {!entry.synced && (
                        <span className="text-[11px] font-medium text-[#b85d3b]">
                          · In coda sync
                        </span>
                      )}
                    </div>
                    <p className="mt-1 font-medium text-[#1f261e]">{entry.ingredientName}</p>
                    <p className="text-xs text-[#596157]">
                      {entry.agriturismoName} · {entry.supplierOrLot} · {entry.date}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="font-mono text-sm font-semibold tabular-nums text-[#1f261e]">
                      € {entry.valueEur.toLocaleString('it-IT')}
                    </p>
                    <p className="font-mono text-xs tabular-nums text-[#596157]">
                      {entry.quantityKg} kg
                    </p>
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
