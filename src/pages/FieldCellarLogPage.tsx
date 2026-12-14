import React, { useMemo, useState } from 'react';
import { Calendar as CalendarIcon, CheckCircle2, ChevronLeft, ChevronRight, Circle, Plus, Sprout } from 'lucide-react';
import { useLar } from '../context/LarContext';
import type { FieldLogCategory } from '../types/lar';

const CATEGORY_LABELS: Record<'all' | FieldLogCategory, string> = {
  all: 'Tutte le attività',
  cantina: 'Cantina & Botti',
  campagna: 'Campagna & Raccolti',
  accoglienza: 'Accoglienza',
  haccp: 'Controlli HACCP',
};

const WEEK_DAYS = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];
const MONTH_NAMES_IT = [
  'Gennaio',
  'Febbraio',
  'Marzo',
  'Aprile',
  'Maggio',
  'Giugno',
  'Luglio',
  'Agosto',
  'Settembre',
  'Ottobre',
  'Novembre',
  'Dicembre',
];

function pad2(val: number): string {
  return String(val).padStart(2, '0');
}

export const FieldCellarLogPage: React.FC = () => {
  const { activeProfile, appState, addFieldLog, toggleFieldLogCompletion, isOnline } = useLar();
  const [filter, setFilter] = useState<'all' | FieldLogCategory>('all');
  const [category, setCategory] = useState<FieldLogCategory>('cantina');
  const [agriturismoId, setAgriturismoId] = useState(
    activeProfile.structureId ?? appState.agriturismi[0]?.id ?? 'agri-podere-sg'
  );
  const [scheduledDate, setScheduledDate] = useState('2026-12-14');
  const [title, setTitle] = useState('');
  const [quantityLabel, setQuantityLabel] = useState('');
  const [notes, setNotes] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  // Stato calendario mensile (default Dicembre 2026 coerente con dati dimostrativi)
  const [calendarYear, setCalendarYear] = useState(2026);
  const [calendarMonth, setCalendarMonth] = useState(11); // 0-indexed (11 = Dicembre)
  const [selectedDayIso, setSelectedDayIso] = useState<string | null>(null);

  const visibleLogs = useMemo(() => {
    return appState.fieldLogs.filter((entry) => {
      const matchesStructure =
        !activeProfile.structureId || entry.agriturismoId === activeProfile.structureId;
      const matchesCategory = filter === 'all' || entry.category === filter;
      const entryDate = entry.scheduledDate || entry.timestamp.slice(0, 10);
      const matchesDate = !selectedDayIso || entryDate === selectedDayIso;
      return matchesStructure && matchesCategory && matchesDate;
    });
  }, [activeProfile.structureId, appState.fieldLogs, filter, selectedDayIso]);

  // Tutti i log visibili per struttura (indipendentemente dal giorno selezionato, per popolare i pallini calendario)
  const structureScopedLogs = useMemo(() => {
    return appState.fieldLogs.filter(
      (entry) => !activeProfile.structureId || entry.agriturismoId === activeProfile.structureId
    );
  }, [activeProfile.structureId, appState.fieldLogs]);

  const logsByDateMap = useMemo(() => {
    const map = new Map<string, { total: number; pending: number }>();
    for (const entry of structureScopedLogs) {
      const dayKey = entry.scheduledDate || entry.timestamp.slice(0, 10);
      const current = map.get(dayKey) ?? { total: 0, pending: 0 };
      current.total += 1;
      if (!entry.completed) current.pending += 1;
      map.set(dayKey, current);
    }
    return map;
  }, [structureScopedLogs]);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(calendarYear, calendarMonth, 1);
    const daysInMonth = new Date(calendarYear, calendarMonth + 1, 0).getDate();
    // Convert Sunday=0..Saturday=6 into Monday=0..Sunday=6
    const startOffset = (firstDay.getDay() + 6) % 7;
    const cells: Array<{ day: number | null; iso: string | null }> = [];
    for (let i = 0; i < startOffset; i += 1) {
      cells.push({ day: null, iso: null });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      cells.push({
        day: d,
        iso: `${calendarYear}-${pad2(calendarMonth + 1)}-${pad2(d)}`,
      });
    }
    return cells;
  }, [calendarYear, calendarMonth]);

  const changeMonth = (delta: number) => {
    const next = new Date(calendarYear, calendarMonth + delta, 1);
    setCalendarYear(next.getFullYear());
    setCalendarMonth(next.getMonth());
    setSelectedDayIso(null);
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return;
    const created = addFieldLog({
      agriturismoId,
      category,
      title: title.trim(),
      quantityLabel: quantityLabel.trim() || 'Promemoria programmato',
      notes: notes.trim() || 'Attività pianificata nello scadenzario operativo.',
      scheduledDate,
    });
    setTitle('');
    setQuantityLabel('');
    setNotes('');
    setSelectedDayIso(scheduledDate);
    setFeedback(
      isOnline
        ? `Attività ${created.id} pianificata per il ${scheduledDate} e sincronizzata.`
        : `Attività ${created.id} salvata in Modalità Offline nella coda lar-sync-queue.`
    );
  };

  const pendingCount = structureScopedLogs.filter((l) => !l.completed).length;

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#e4dfd5] pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-[#b85d3b]">
            Scadenzario Operativo Offline-First · Tag sync lar-sync-queue
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-[#1f261e]">
            Campagna, Cantina &amp; Scadenzario HACCP
          </h1>
          <p className="mt-1 text-sm text-[#596157]">
            Organizza per giorno lavorazioni in vigna/cantina, raccolti e verifiche frigo HACCP, filtrando rapidamente il calendario anche in assenza di rete.
          </p>
        </div>
        <div className="rounded-xl border border-[#e4dfd5] bg-white px-4 py-2 text-xs">
          <span className="text-[#596157]">Da completare: </span>
          <strong className="font-mono tabular-nums text-[#b85d3b]">{pendingCount}</strong>
          <span className="text-[#596157]"> / {structureScopedLogs.length} attività</span>
        </div>
      </div>

      {/* Vista Calendario Mensile */}
      <section className="rounded-2xl border border-[#e4dfd5] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#e4dfd5] pb-4">
          <div className="flex items-center gap-2">
            <CalendarIcon className="h-4 w-4 text-[#2e5a27]" />
            <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
              Calendario Attività · {MONTH_NAMES_IT[calendarMonth]} {calendarYear}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            {selectedDayIso && (
              <button
                type="button"
                onClick={() => setSelectedDayIso(null)}
                className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-1.5 text-xs font-medium text-[#1f261e] hover:bg-[#f3efe8]"
              >
                Vedi tutto il mese
              </button>
            )}
            <button
              type="button"
              onClick={() => changeMonth(-1)}
              aria-label="Mese precedente"
              className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] p-1.5 text-[#1f261e] hover:bg-[#f3efe8]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => changeMonth(1)}
              aria-label="Mese successivo"
              className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] p-1.5 text-[#1f261e] hover:bg-[#f3efe8]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold text-[#596157]">
          {WEEK_DAYS.map((d) => (
            <div key={d} className="py-1">
              {d}
            </div>
          ))}
        </div>

        <div className="mt-1 grid grid-cols-7 gap-1.5">
          {calendarCells.map((cell, idx) => {
            if (!cell.day || !cell.iso) {
              return <div key={`empty-${idx}`} className="h-16 rounded-lg bg-[#faf8f5]/40" />;
            }
            const stats = logsByDateMap.get(cell.iso);
            const isSelected = selectedDayIso === cell.iso;

            return (
              <button
                key={cell.iso}
                type="button"
                onClick={() => {
                  setSelectedDayIso(isSelected ? null : cell.iso);
                  setScheduledDate(cell.iso!);
                }}
                className={`flex h-16 flex-col justify-between rounded-xl border p-2 text-left transition-colors ${
                  isSelected
                    ? 'border-[#2e5a27] bg-[#eef3ec]'
                    : stats
                      ? 'border-[#b85d3b]/35 bg-[#faf8f5] hover:bg-white'
                      : 'border-[#e4dfd5] bg-white hover:bg-[#faf8f5]'
                }`}
              >
                <span className="font-mono text-xs font-semibold tabular-nums text-[#1f261e]">
                  {cell.day}
                </span>
                {stats && (
                  <span
                    className={`font-mono text-[10px] font-semibold tabular-nums ${
                      stats.pending > 0 ? 'text-[#b85d3b]' : 'text-[#2e5a27]'
                    }`}
                  >
                    {stats.pending > 0
                      ? `${stats.pending} da fare`
                      : `${stats.total} ok`}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Form Nuova Rilevazione */}
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-5"
        >
          <div className="flex items-center gap-2 border-b border-[#e4dfd5] pb-3">
            <Sprout className="h-4 w-4 text-[#2e5a27]" />
            <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
              Aggiungi attività allo scadenzario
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

          <div className="grid gap-3 sm:grid-cols-2">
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
              <label className="block text-xs font-medium text-[#1f261e]">Data prevista</label>
              <input
                required
                type="date"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1f261e]">
              Descrizione operazione o promemoria
            </label>
            <input
              required
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Es. Travaso botte Lambrusco o Controllo frigo"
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
            {isOnline ? 'Pianifica in scadenzario' : 'Salva in coda offline'}
          </button>
        </form>

        {/* Elenco Rilevazioni / Attività filtrate */}
        <div className="space-y-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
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
            {selectedDayIso && (
              <span className="font-mono text-xs font-semibold text-[#b85d3b]">
                Giorno: {selectedDayIso}
              </span>
            )}
          </div>

          <div className="space-y-3">
            {visibleLogs.length === 0 ? (
              <div className="rounded-xl border border-[#e4dfd5] bg-white p-6 text-center text-sm text-[#596157]">
                Nessuna attività registrata per i filtri o la data selezionata. Clicca su una data nel calendario o aggiungi un nuovo promemoria a sinistra.
              </div>
            ) : (
              visibleLogs.map((entry) => (
                <article
                  key={entry.id}
                  className={`rounded-xl border p-5 transition-colors ${
                    entry.completed
                      ? 'border-[#e4dfd5] bg-[#faf8f5]/80 opacity-85'
                      : 'border-[#e4dfd5] bg-white'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#596157]">
                    <div>
                      <span className="font-mono font-medium text-[#1f261e]">{entry.id}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="font-semibold uppercase text-[#b85d3b]">
                        {entry.category}
                      </span>
                      <span aria-hidden="true"> · </span>
                      <span className="font-mono tabular-nums">
                        {entry.scheduledDate || entry.timestamp.slice(0, 10)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleFieldLogCompletion(entry.id)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium ${
                        entry.completed
                          ? 'bg-[#eef3ec] text-[#2e5a27]'
                          : 'border border-[#e4dfd5] bg-[#faf8f5] text-[#1f261e] hover:bg-[#f3efe8]'
                      }`}
                    >
                      {entry.completed ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#2e5a27]" />
                          Completata
                        </>
                      ) : (
                        <>
                          <Circle className="h-3.5 w-3.5 text-[#596157]" />
                          Segna completata
                        </>
                      )}
                    </button>
                  </div>

                  <div className="mt-2 flex flex-col justify-between gap-2 sm:flex-row sm:items-baseline">
                    <h3
                      className={`font-serif text-lg font-semibold ${
                        entry.completed ? 'line-through text-[#596157]' : 'text-[#1f261e]'
                      }`}
                    >
                      {entry.title}
                    </h3>
                    <span className="font-mono text-xs font-semibold tabular-nums text-[#2e5a27] shrink-0">
                      {entry.quantityLabel}
                    </span>
                  </div>

                  <p className="mt-1.5 text-sm leading-relaxed text-[#596157]">{entry.notes}</p>
                  <p className="mt-2 text-xs text-[#596157]">
                    Operatore: {entry.authorName} ·{' '}
                    <span className="font-mono">
                      {entry.synced ? 'Sincronizzata' : 'In coda offline'}
                    </span>
                  </p>
                </article>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
