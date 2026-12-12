import React, { useEffect, useMemo, useState } from 'react';
import { CalendarClock, Check, Plus, RefreshCw } from 'lucide-react';
import { useLar } from '../context/LarContext';
import type { ShiftArea } from '../types/lar';

const AREAS: ShiftArea[] = [
  'Accoglienza & Check-in',
  'Cantina & Degustazioni',
  'Campagna & Orto',
  'Cucina & Colazioni',
  'Pulizie & Camere',
];

export const StaffShiftsPage: React.FC = () => {
  const { activeProfile, appState, addStaffShift, toggleStaffShiftStatus, isOnline } = useLar();

  const isMemberLocked = activeProfile.role === 'member' && Boolean(activeProfile.structureId);
  const [selectedStructureId, setSelectedStructureId] = useState<string>(
    activeProfile.structureId ?? 'ALL'
  );
  const [targetStructureId, setTargetStructureId] = useState<string>(
    activeProfile.structureId ?? appState.agriturismi[0]?.id ?? ''
  );

  const [areaFilter, setAreaFilter] = useState<'ALL' | ShiftArea>('ALL');
  const [staffName, setStaffName] = useState(activeProfile.fullName);
  const [area, setArea] = useState<ShiftArea>('Accoglienza & Check-in');
  const [date, setDate] = useState('2026-12-12');
  const [startTime, setStartTime] = useState('08:30');
  const [endTime, setEndTime] = useState('13:30');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    setStaffName(activeProfile.fullName);
    setSelectedStructureId(activeProfile.structureId ?? 'ALL');
    setTargetStructureId(activeProfile.structureId ?? appState.agriturismi[0]?.id ?? '');
  }, [activeProfile.fullName, activeProfile.structureId, appState.agriturismi]);

  const visibleShifts = useMemo(() => {
    return appState.staffShifts.filter((s) => {
      const matchesStructure =
        selectedStructureId === 'ALL' || s.agriturismoId === selectedStructureId;
      const matchesArea = areaFilter === 'ALL' || s.area === areaFilter;
      return matchesStructure && matchesArea;
    });
  }, [selectedStructureId, appState.staffShifts, areaFilter]);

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
    setNotes('');
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#e4dfd5] pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-[#b85d3b]">
            Pianificazione Turni Offline-First · Coda lar-sync-queue
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-[#1f261e]">
            Turni Staff &amp; Copertura Operativa
          </h1>
          <p className="mt-1 text-sm text-[#596157]">
            Organizza e aggiorna i turni di accoglienza, cantina, campagna e cucina. Le modifiche offline vengono sincronizzate automaticamente al ripristino della rete.
          </p>
        </div>

        {!isMemberLocked && (
          <div className="shrink-0">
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
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        <form
          onSubmit={handleCreateShift}
          className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-4"
        >
          <div className="flex items-center gap-2 border-b border-[#e4dfd5] pb-3">
            <CalendarClock className="h-4 w-4 text-[#2e5a27]" />
            <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
              Assegna nuovo turno
            </h2>
          </div>

          {!isMemberLocked && (
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Struttura</label>
              <select
                value={targetStructureId}
                onChange={(e) => setTargetStructureId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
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
              className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1f261e]">Area operativa</label>
            <select
              value={area}
              onChange={(e) => setArea(e.target.value as ShiftArea)}
              className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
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
              className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm tabular-nums"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Inizio</label>
              <input
                required
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Fine</label>
              <input
                required
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm tabular-nums"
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
              className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#2e5a27] px-4 py-2.5 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c]"
          >
            <Plus className="h-4 w-4" />
            {isOnline ? 'Salva turno' : 'Salva turno in coda offline'}
          </button>
        </form>

        <div className="space-y-4 lg:col-span-8">
          <div className="flex flex-wrap gap-1.5 rounded-xl border border-[#e4dfd5] bg-white p-1">
            <button
              type="button"
              onClick={() => setAreaFilter('ALL')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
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
                className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                  areaFilter === a ? 'bg-[#2e5a27] text-[#faf8f5]' : 'text-[#596157]'
                }`}
              >
                {a}
              </button>
            ))}
          </div>

          <div className="space-y-3">
            {visibleShifts.map((shift) => (
              <article
                key={shift.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-[#e4dfd5] bg-white p-5 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#596157]">
                    <span className="font-mono font-medium text-[#1f261e]">{shift.id}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-[#b85d3b]">{shift.area}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {shift.date} ({shift.startTime}–{shift.endTime})
                    </span>
                  </div>
                  <h3 className="mt-1 font-serif text-lg font-semibold text-[#1f261e]">
                    {shift.staffName}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#596157]">{shift.notes}</p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono text-[11px] text-[#596157]">
                    {shift.synced ? 'Sincronizzato' : 'In coda offline'}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleStaffShiftStatus(shift.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      shift.status === 'completato'
                        ? 'border border-[#e4dfd5] bg-[#eef3ec] text-[#2e5a27]'
                        : 'bg-[#2e5a27] text-[#faf8f5] hover:bg-[#22441c]'
                    }`}
                  >
                    {shift.status === 'completato' ? (
                      <>
                        <RefreshCw className="h-3.5 w-3.5" />
                        Completato
                      </>
                    ) : (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        Segna completato
                      </>
                    )}
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
