import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CalendarClock,
  Check,
  ChevronLeft,
  ChevronRight,
  Plus,
  RefreshCw,
  Users,
} from 'lucide-react';
import { useLar } from '../context/LarContext';
import type { ShiftArea, StaffShift } from '../types/lar';

const AREAS: ShiftArea[] = [
  'Accoglienza & Check-in',
  'Cantina & Degustazioni',
  'Campagna & Orto',
  'Cucina & Colazioni',
  'Pulizie & Camere',
];

const STAFF_SWATCHES = [
  '#2e5a27',
  '#b85d3b',
  '#3b6e8c',
  '#7a5c32',
  '#5a4b7c',
  '#8c4a5e',
];

const DEFAULT_ROSTER = [
  'Giulia Ferri',
  'Davide Neri',
  'Chiara Alberti',
  'Marco Rossi',
  'Elena Conti',
];

const DAY_NAMES_SHORT = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];
const MONTH_NAMES_IT = [
  'Gen',
  'Feb',
  'Mar',
  'Apr',
  'Mag',
  'Giu',
  'Lug',
  'Ago',
  'Set',
  'Ott',
  'Nov',
  'Dic',
];

function parseIsoDateLocal(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
}

function formatIsoDateLocal(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getMondayOfWeek(iso: string): Date {
  const d = parseIsoDateLocal(iso);
  const day = d.getDay(); // 0=Dom .. 6=Sab
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

function addDays(base: Date, days: number): Date {
  const copy = new Date(base.getTime());
  copy.setDate(copy.getDate() + days);
  return copy;
}

function formatWeekRangeLabel(monday: Date): string {
  const sunday = addDays(monday, 6);
  const mStart = MONTH_NAMES_IT[monday.getMonth()];
  const mEnd = MONTH_NAMES_IT[sunday.getMonth()];
  if (monday.getMonth() === sunday.getMonth()) {
    return `${monday.getDate()}–${sunday.getDate()} ${mStart} ${monday.getFullYear()}`;
  }
  return `${monday.getDate()} ${mStart} – ${sunday.getDate()} ${mEnd} ${sunday.getFullYear()}`;
}

export const StaffShiftsPage: React.FC = () => {
  const { activeProfile, appState, addStaffShift, toggleStaffShiftStatus, isOnline } = useLar();

  const isMemberLocked = activeProfile.role === 'member' && Boolean(activeProfile.structureId);
  const [selectedStructureId, setSelectedStructureId] = useState<string>(
    activeProfile.structureId ?? 'ALL'
  );
  const [targetStructureId, setTargetStructureId] = useState<string>(
    activeProfile.structureId ?? appState.agriturismi[0]?.id ?? ''
  );

  // Ancora alla settimana dei dati seed (2026-12-07..13) così i turni sono subito visibili
  const [weekStart, setWeekStart] = useState<Date>(() => getMondayOfWeek('2026-12-11'));
  const [selectedStaffFilter, setSelectedStaffFilter] = useState<string>('ALL');
  const [areaFilter, setAreaFilter] = useState<'ALL' | ShiftArea>('ALL');

  // Form assegnazione rapida turno
  const [staffName, setStaffName] = useState(activeProfile.fullName);
  const [area, setArea] = useState<ShiftArea>('Accoglienza & Check-in');
  const [date, setDate] = useState('2026-12-12');
  const [startTime, setStartTime] = useState('08:30');
  const [endTime, setEndTime] = useState('13:30');
  const [notes, setNotes] = useState('');
  const [showAssignForm, setShowAssignForm] = useState<boolean>(true);

  useEffect(() => {
    setStaffName(activeProfile.fullName);
    setSelectedStructureId(activeProfile.structureId ?? 'ALL');
    setTargetStructureId(activeProfile.structureId ?? appState.agriturismi[0]?.id ?? '');
  }, [activeProfile.fullName, activeProfile.structureId, appState.agriturismi]);

  const weekDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, idx) => {
      const d = addDays(weekStart, idx);
      return {
        iso: formatIsoDateLocal(d),
        dayLabel: DAY_NAMES_SHORT[idx],
        dayNum: d.getDate(),
        monthShort: MONTH_NAMES_IT[d.getMonth()],
      };
    });
  }, [weekStart]);

  const staffRoster = useMemo(() => {
    const names = new Set<string>(DEFAULT_ROSTER);
    if (activeProfile.fullName) names.add(activeProfile.fullName);
    appState.staffShifts.forEach((s) => {
      if (selectedStructureId === 'ALL' || s.agriturismoId === selectedStructureId) {
        names.add(s.staffName);
      }
    });
    return Array.from(names).map((name, idx) => ({
      name,
      color: STAFF_SWATCHES[idx % STAFF_SWATCHES.length],
    }));
  }, [activeProfile.fullName, appState.staffShifts, selectedStructureId]);

  const staffColorMap = useMemo(() => {
    const map = new Map<string, string>();
    staffRoster.forEach((member) => map.set(member.name, member.color));
    return map;
  }, [staffRoster]);

  const visibleShifts = useMemo(() => {
    return appState.staffShifts
      .filter((s) => {
        const matchesStructure =
          selectedStructureId === 'ALL' || s.agriturismoId === selectedStructureId;
        const matchesArea = areaFilter === 'ALL' || s.area === areaFilter;
        const matchesStaff =
          selectedStaffFilter === 'ALL' || s.staffName === selectedStaffFilter;
        return matchesStructure && matchesArea && matchesStaff;
      })
      .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime));
  }, [appState.staffShifts, areaFilter, selectedStaffFilter, selectedStructureId]);

  const shiftsByDay = useMemo(() => {
    const grouped = new Map<string, StaffShift[]>();
    weekDays.forEach((wd) => grouped.set(wd.iso, []));
    visibleShifts.forEach((shift) => {
      const bucket = grouped.get(shift.date);
      if (bucket) {
        bucket.push(shift);
      }
    });
    return grouped;
  }, [visibleShifts, weekDays]);

  const weekSummary = useMemo(() => {
    const weekSet = new Set(weekDays.map((w) => w.iso));
    const inWeek = visibleShifts.filter((s) => weekSet.has(s.date));
    const completed = inWeek.filter((s) => s.status === 'completato').length;
    return { total: inWeek.length, completed };
  }, [visibleShifts, weekDays]);

  const handleCreateShift = (event: React.FormEvent) => {
    event.preventDefault();
    if (!staffName.trim()) return;
    addStaffShift({
      agriturismoId: targetStructureId || appState.agriturismi[0].id,
      staffName: staffName.trim(),
      area,
      date,
      startTime,
      endTime,
      notes: notes.trim() || 'Turno operativo ordinario in struttura.',
    });
    setWeekStart(getMondayOfWeek(date));
    setNotes('');
  };

  return (
    <div className="space-y-6">
      {/* Intestazione + Controlli Settimana */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#e4dfd5] pb-5 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-medium text-[#b85d3b]">
            Planner Settimanale L.A.R. · Sincronizzazione Offline-First
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-[#1f261e]">
            Turni Staff &amp; Calendario Operativo
          </h1>
          <p className="mt-1 text-sm text-[#596157]">
            Vista settimanale stile agenda per turni di accoglienza, cantina, campagna e cucina. Clicca un giorno per programmare un turno rapido.
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          {!isMemberLocked && (
            <div>
              <label className="block text-[11px] font-medium text-[#596157]">
                Filtra struttura
              </label>
              <select
                value={selectedStructureId}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedStructureId(val);
                  if (val !== 'ALL') setTargetStructureId(val);
                }}
                className="mt-1 rounded-xl border border-[#e4dfd5] bg-white px-3 py-2 text-xs font-medium text-[#1f261e]"
              >
                <option value="ALL">Tutte le strutture ({appState.agriturismi.length})</option>
                {appState.agriturismi.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.province})
                  </option>
                ))}
              </select>
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowAssignForm((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#2e5a27] px-4 py-2 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c] whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            {showAssignForm ? 'Nascondi modulo turno' : 'Nuovo turno'}
          </button>
        </div>
      </div>

      {/* Layout stile Google Calendar: Sidebar Collaboratori + Griglia Settimanale Lun-Dom */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Sidebar Sinistra: Elenco Collaboratori & Modulo Rapido */}
        <aside className="space-y-5 lg:col-span-4 xl:col-span-3">
          <div className="rounded-2xl border border-[#e4dfd5] bg-white p-5">
            <div className="flex items-center justify-between border-b border-[#e4dfd5] pb-3">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-[#2e5a27]" />
                <h2 className="font-serif text-base font-semibold text-[#1f261e]">
                  Squadra &amp; Collaboratori
                </h2>
              </div>
              <span className="font-mono text-xs tabular-nums text-[#596157]">
                {staffRoster.length}
              </span>
            </div>

            <div className="mt-3 space-y-1.5">
              <button
                type="button"
                onClick={() => setSelectedStaffFilter('ALL')}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors ${
                  selectedStaffFilter === 'ALL'
                    ? 'bg-[#2e5a27] text-[#faf8f5]'
                    : 'bg-[#faf8f5] text-[#1f261e] hover:bg-[#f3efe8]'
                }`}
              >
                <span>Tutti i collaboratori</span>
                <span className="font-mono tabular-nums">{appState.staffShifts.length}</span>
              </button>

              {staffRoster.map((member) => {
                const count = appState.staffShifts.filter(
                  (s) =>
                    s.staffName === member.name &&
                    (selectedStructureId === 'ALL' || s.agriturismoId === selectedStructureId)
                ).length;
                const active = selectedStaffFilter === member.name;
                return (
                  <button
                    key={member.name}
                    type="button"
                    onClick={() => {
                      setSelectedStaffFilter(active ? 'ALL' : member.name);
                      setStaffName(member.name);
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition-colors ${
                      active
                        ? 'border border-[#2e5a27] bg-[#eef3ec] font-semibold text-[#1f261e]'
                        : 'border border-transparent bg-[#faf8f5] text-[#1f261e] hover:bg-[#f3efe8]'
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-sm"
                        style={{ backgroundColor: member.color }}
                        aria-hidden="true"
                      />
                      <span className="truncate">{member.name}</span>
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-[#596157]">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {showAssignForm && (
            <form
              onSubmit={handleCreateShift}
              className="space-y-3.5 rounded-2xl border border-[#e4dfd5] bg-white p-5"
            >
              <div className="flex items-center gap-2 border-b border-[#e4dfd5] pb-3">
                <CalendarClock className="h-4 w-4 text-[#2e5a27]" />
                <h2 className="font-serif text-base font-semibold text-[#1f261e]">
                  Assegna turno in agenda
                </h2>
              </div>

              {!isMemberLocked && (
                <div>
                  <label className="block text-xs font-medium text-[#1f261e]">Struttura</label>
                  <select
                    value={targetStructureId}
                    onChange={(e) => setTargetStructureId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs"
                  >
                    {appState.agriturismi.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({a.province})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#1f261e]">Collaboratore</label>
                <input
                  required
                  type="text"
                  value={staffName}
                  onChange={(e) => setStaffName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1f261e]">Area operativa</label>
                <select
                  value={area}
                  onChange={(e) => setArea(e.target.value as ShiftArea)}
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs"
                >
                  {AREAS.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1f261e]">Data</label>
                <input
                  required
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs tabular-nums"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-[#1f261e]">Inizio</label>
                  <input
                    required
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2.5 py-2 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1f261e]">Fine</label>
                  <input
                    required
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2.5 py-2 text-xs tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1f261e]">Note operative</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Attività prioritarie del turno..."
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs"
                />
              </div>

              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#2e5a27] px-4 py-2.5 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c]"
              >
                <Plus className="h-4 w-4" />
                {isOnline ? 'Salva turno in calendario' : 'Salva turno in coda offline'}
              </button>
            </form>
          )}
        </aside>

        {/* Pannello Principale: Barra Settimana + Filtri Area + Calendario 7 Giorni */}
        <section className="space-y-4 lg:col-span-8 xl:col-span-9">
          {/* Toolbar Calendario */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e4dfd5] bg-white px-4 py-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setWeekStart((prev) => addDays(prev, -7))}
                aria-label="Settimana precedente"
                className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] p-1.5 text-[#1f261e] hover:bg-[#f3efe8]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setWeekStart(getMondayOfWeek('2026-12-11'))}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-1.5 text-xs font-medium text-[#1f261e] hover:bg-[#f3efe8] whitespace-nowrap shrink-0"
              >
                <Calendar className="h-3.5 w-3.5 text-[#2e5a27]" />
                Settimana corrente
              </button>
              <button
                type="button"
                onClick={() => setWeekStart((prev) => addDays(prev, 7))}
                aria-label="Settimana successiva"
                className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] p-1.5 text-[#1f261e] hover:bg-[#f3efe8]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <span className="ml-2 font-serif text-base font-semibold text-[#1f261e] tabular-nums">
                {formatWeekRangeLabel(weekStart)}
              </span>
            </div>

            <div className="text-xs text-[#596157] tabular-nums">
              <strong className="font-mono text-[#1f261e]">{weekSummary.total}</strong> turni in
              settimana ·{' '}
              <strong className="font-mono text-[#2e5a27]">{weekSummary.completed}</strong>{' '}
              completati
            </div>
          </div>

          {/* Filtri Area */}
          <div className="flex flex-wrap gap-1.5 rounded-xl border border-[#e4dfd5] bg-white p-1">
            <button
              type="button"
              onClick={() => setAreaFilter('ALL')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
                areaFilter === 'ALL' ? 'bg-[#2e5a27] text-[#faf8f5]' : 'text-[#596157]'
              }`}
            >
              Tutte le aree
            </button>
            {AREAS.map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => setAreaFilter(a)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
                  areaFilter === a ? 'bg-[#2e5a27] text-[#faf8f5]' : 'text-[#596157]'
                }`}
              >
                {a}
              </button>
            ))}
          </div>

          {/* Griglia Settimanale Lun -> Dom */}
          <div className="overflow-x-auto rounded-2xl border border-[#e4dfd5] bg-white">
            <div className="grid min-w-[820px] grid-cols-7 divide-x divide-[#e4dfd5]">
              {weekDays.map((wd) => {
                const dayShifts = shiftsByDay.get(wd.iso) ?? [];
                const isSelectedDate = date === wd.iso;
                return (
                  <div key={wd.iso} className="flex min-h-[340px] flex-col">
                    <button
                      type="button"
                      onClick={() => {
                        setDate(wd.iso);
                        setShowAssignForm(true);
                      }}
                      className={`flex items-center justify-between border-b border-[#e4dfd5] px-3 py-2.5 text-left transition-colors ${
                        isSelectedDate ? 'bg-[#eef3ec]' : 'bg-[#faf8f5] hover:bg-[#f3efe8]'
                      }`}
                      title={`Seleziona ${wd.iso} per inserire un nuovo turno`}
                    >
                      <div>
                        <span className="block text-[11px] font-medium text-[#596157]">
                          {wd.dayLabel}
                        </span>
                        <span className="font-mono text-sm font-semibold tabular-nums text-[#1f261e]">
                          {wd.dayNum} {wd.monthShort}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] tabular-nums text-[#596157]">
                        {dayShifts.length}
                      </span>
                    </button>

                    <div className="flex-1 space-y-2 p-2">
                      {dayShifts.length === 0 ? (
                        <button
                          type="button"
                          onClick={() => {
                            setDate(wd.iso);
                            setShowAssignForm(true);
                          }}
                          className="w-full rounded-lg border border-dashed border-[#e4dfd5] px-2 py-4 text-center text-[11px] text-[#596157] hover:border-[#2e5a27] hover:text-[#2e5a27]"
                        >
                          + Aggiungi turno
                        </button>
                      ) : (
                        dayShifts.map((shift) => {
                          const swatch = staffColorMap.get(shift.staffName) ?? '#2e5a27';
                          const agriName =
                            appState.agriturismi.find((a) => a.id === shift.agriturismoId)?.name ??
                            'Struttura';
                          return (
                            <article
                              key={shift.id}
                              className={`rounded-lg border p-2.5 text-xs transition-colors ${
                                shift.status === 'completato'
                                  ? 'border-[#e4dfd5] bg-[#eef3ec]/70'
                                  : 'border-[#e4dfd5] bg-[#faf8f5]'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold tabular-nums text-[#1f261e]">
                                  <span
                                    className="h-2 w-2 shrink-0 rounded-sm"
                                    style={{ backgroundColor: swatch }}
                                    aria-hidden="true"
                                  />
                                  {shift.startTime}–{shift.endTime}
                                </span>
                                {!shift.synced && (
                                  <span className="text-[10px] font-medium text-[#b85d3b]">
                                    Coda
                                  </span>
                                )}
                              </div>

                              <p className="mt-1 font-semibold text-[#1f261e] truncate">
                                {shift.staffName}
                              </p>
                              <p className="text-[11px] font-medium text-[#b85d3b] truncate">
                                {shift.area}
                              </p>
                              {selectedStructureId === 'ALL' && (
                                <p className="mt-0.5 text-[10px] text-[#596157] truncate">
                                  {agriName}
                                </p>
                              )}
                              <p className="mt-1 line-clamp-2 text-[11px] text-[#596157]">
                                {shift.notes}
                              </p>

                              <button
                                type="button"
                                onClick={() => toggleStaffShiftStatus(shift.id)}
                                className={`mt-2 inline-flex w-full items-center justify-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium whitespace-nowrap ${
                                  shift.status === 'completato'
                                    ? 'border border-[#2e5a27]/40 bg-white text-[#2e5a27]'
                                    : 'bg-[#2e5a27] text-[#faf8f5] hover:bg-[#22441c]'
                                }`}
                              >
                                {shift.status === 'completato' ? (
                                  <>
                                    <RefreshCw className="h-3 w-3" />
                                    Completato
                                  </>
                                ) : (
                                  <>
                                    <Check className="h-3 w-3" />
                                    Completa
                                  </>
                                )}
                              </button>
                            </article>
                          );
                        })
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Elenco Turni fuori settimana o vista compatta riepilogo */}
          {visibleShifts.length > 0 && (
            <div className="rounded-2xl border border-[#e4dfd5] bg-white p-5">
              <h3 className="font-serif text-base font-semibold text-[#1f261e]">
                Tutti i turni filtrati ({visibleShifts.length})
              </h3>
              <div className="mt-3 divide-y divide-[#e4dfd5]">
                {visibleShifts.slice(0, 6).map((shift) => (
                  <div
                    key={shift.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono tabular-nums text-[#1f261e]">{shift.date}</span>
                      <span className="font-mono tabular-nums text-[#596157]">
                        {shift.startTime}–{shift.endTime}
                      </span>
                      <span aria-hidden="true">·</span>
                      <strong className="text-[#1f261e]">{shift.staffName}</strong>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#b85d3b]">{shift.area}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleStaffShiftStatus(shift.id)}
                      className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2.5 py-1 text-[11px] font-medium text-[#1f261e] hover:bg-[#eef3ec] whitespace-nowrap shrink-0"
                    >
                      {shift.status === 'completato' ? 'Riapri turno' : 'Segna completato'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
