import React, { useMemo, useState } from 'react';
import { Plus, Sprout } from 'lucide-react';
import { useLar } from '../context/LarContext';
import type { FieldLogCategory } from '../types/lar';

const CATEGORY_LABELS: Record<'all' | FieldLogCategory, string> = {
  all: 'Tutte le attività',
  cantina: 'Cantina & Botti',
  campagna: 'Campagna & Raccolti',
  accoglienza: 'Accoglienza',
  haccp: 'Controlli HACCP',
};

export const FieldCellarLogPage: React.FC = () => {
  const { activeProfile, appState, addFieldLog, isOnline } = useLar();
  const [filter, setFilter] = useState<'all' | FieldLogCategory>('all');
  const [category, setCategory] = useState<FieldLogCategory>('cantina');
  const [agriturismoId, setAgriturismoId] = useState(
    activeProfile.structureId ?? appState.agriturismi[0]?.id ?? 'agri-podere-sg'
  );
  const [title, setTitle] = useState('');
  const [quantityLabel, setQuantityLabel] = useState('');
  const [notes, setNotes] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const visibleLogs = useMemo(() => {
    return appState.fieldLogs.filter((entry) => {
      const matchesStructure =
        !activeProfile.structureId || entry.agriturismoId === activeProfile.structureId;
      const matchesCategory = filter === 'all' || entry.category === filter;
      return matchesStructure && matchesCategory;
    });
  }, [activeProfile.structureId, appState.fieldLogs, filter]);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return;
    const created = addFieldLog({
      agriturismoId,
      category,
      title: title.trim(),
      quantityLabel: quantityLabel.trim() || 'Rilevazione standard',
      notes: notes.trim() || 'Annotazione operativa registrata sul campo.',
    });
    setTitle('');
    setQuantityLabel('');
    setNotes('');
    setFeedback(
      isOnline
        ? `Registrazione ${created.id} salvata e sincronizzata.`
        : `Registrazione ${created.id} salvata in Modalità Offline (Campagna/Cantina) nella coda lar-sync-queue.`
    );
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-[#e4dfd5] pb-5">
        <p className="text-xs font-medium text-[#b85d3b]">
          Registro Operativo Offline-First · Tag sync lar-sync-queue
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold text-[#1f261e]">
          Diario Campagna, Cantina &amp; HACCP
        </h1>
        <p className="mt-1 text-sm text-[#596157]">
          Annota temperature di fermentazione, raccolti in campo e verifiche igienico-sanitarie anche nelle aree prive di segnale cellulare.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Form Nuova Rilevazione */}
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-5"
        >
          <div className="flex items-center gap-2 border-b border-[#e4dfd5] pb-3">
            <Sprout className="h-4 w-4 text-[#2e5a27]" />
            <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
              Nuova annotazione sul campo
            </h2>
          </div>

          {!activeProfile.structureId && (
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Struttura</label>
              <select
                value={agriturismoId}
                onChange={(e) => setAgriturismoId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
              >
                {appState.agriturismi.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#1f261e]">Ambito</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as FieldLogCategory)}
              className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
            >
              <option value="cantina">Cantina &amp; Botti</option>
              <option value="campagna">Campagna &amp; Raccolti</option>
              <option value="haccp">Controlli HACCP</option>
              <option value="accoglienza">Accoglienza</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1f261e]">
              Descrizione operazione
            </label>
            <input
              required
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Es. Travaso botte Lambrusco o Raccolto pomodori"
              className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1f261e]">
              Misura / Quantità rilevata
            </label>
            <input
              type="text"
              value={quantityLabel}
              onChange={(e) => setQuantityLabel(e.target.value)}
              placeholder="Es. 14,0 °C · 8 hl oppure 35 kg"
              className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1f261e]">Note tecniche</label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Osservazioni su maturazione, pulizia o lotti..."
              className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
            />
          </div>

          {feedback && (
            <p className="rounded-lg bg-[#eef3ec] p-3 text-xs text-[#2e5a27]">{feedback}</p>
          )}

          <button
            type="submit"
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#2e5a27] px-4 py-2.5 text-xs font-medium text-[#faf8f5] transition-colors hover:bg-[#22441c]"
          >
            <Plus className="h-4 w-4" />
            {isOnline ? 'Registra operazione' : 'Salva in coda offline'}
          </button>
        </form>

        {/* Elenco Rilevazioni */}
        <div className="space-y-4 lg:col-span-7">
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[#e4dfd5] bg-white p-1">
            {(Object.keys(CATEGORY_LABELS) as Array<'all' | FieldLogCategory>).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  filter === key
                    ? 'bg-[#2e5a27] text-[#faf8f5]'
                    : 'text-[#596157] hover:bg-[#f3efe8]'
                }`}
              >
                {CATEGORY_LABELS[key]}
              </button>
            ))}
          </div>

          <div className="space-y-3">
            {visibleLogs.map((entry) => (
              <article
                key={entry.id}
                className="rounded-xl border border-[#e4dfd5] bg-white p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#596157]">
                  <div>
                    <span className="font-mono font-medium text-[#1f261e]">{entry.id}</span>
                    <span aria-hidden="true"> · </span>
                    <span className="font-semibold uppercase text-[#b85d3b]">
                      {entry.category}
                    </span>
                    <span aria-hidden="true"> · </span>
                    <span>{entry.agriturismoName}</span>
                  </div>
                  <span className="font-mono tabular-nums">
                    {entry.synced ? 'Sincronizzata' : 'In coda offline'}
                  </span>
                </div>

                <div className="mt-2 flex flex-col justify-between gap-2 sm:flex-row sm:items-baseline">
                  <h3 className="font-serif text-lg font-semibold text-[#1f261e]">
                    {entry.title}
                  </h3>
                  <span className="font-mono text-xs font-semibold tabular-nums text-[#2e5a27] shrink-0">
                    {entry.quantityLabel}
                  </span>
                </div>

                <p className="mt-1.5 text-sm leading-relaxed text-[#596157]">{entry.notes}</p>
                <p className="mt-2 text-xs text-[#596157]">
                  Operatore: {entry.authorName} ·{' '}
                  <span className="tabular-nums">
                    {new Date(entry.timestamp).toLocaleString('it-IT')}
                  </span>
                </p>
              </article>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
