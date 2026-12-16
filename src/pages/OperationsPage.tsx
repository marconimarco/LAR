import React, { useMemo, useState } from 'react';
import { BarChart3, Building2, CalendarCheck, Check, CheckCheck, KeyRound, Users } from 'lucide-react';
import { useLar } from '../context/LarContext';

export const OperationsPage: React.FC = () => {
  const { activeProfile, appState, updateBookingStatus, generateSmartLockPin } = useLar();
  const isStaff = activeProfile.role === 'staff';
  const [staffStructureFilter, setStaffStructureFilter] = useState<string>('ALL');

  const relevantBookings = useMemo(() => {
    if (isStaff) {
      if (staffStructureFilter === 'ALL') return appState.bookings;
      return appState.bookings.filter((b) => b.agriturismoId === staffStructureFilter);
    }
    if (activeProfile.structureId) {
      return appState.bookings.filter((b) => b.agriturismoId === activeProfile.structureId);
    }
    return appState.bookings;
  }, [activeProfile.structureId, appState.bookings, isStaff, staffStructureFilter]);

  const stayMetrics = useMemo(() => {
    const stayBookings = relevantBookings.filter((b) => b.kind !== 'tavolo');
    const activeStays = stayBookings.filter((b) => b.status !== 'completata').length;
    const totalGuests = stayBookings.reduce((sum, b) => sum + b.guestsCount, 0);
    const totalBookings = relevantBookings.length;

    const perStructure = appState.agriturismi
      .filter((agri) => staffStructureFilter === 'ALL' || agri.id === staffStructureFilter)
      .map((agri) => {
        const farmBookings = appState.bookings.filter((b) => b.agriturismoId === agri.id);
        const farmStays = farmBookings.filter((b) => b.kind !== 'tavolo');
        const guests = farmStays.reduce((sum, b) => sum + b.guestsCount, 0);
        const confirmed = farmStays.filter((b) => b.status === 'confermata').length;
        const pending = farmStays.filter((b) => b.status === 'in_attesa').length;
        const completed = farmStays.filter((b) => b.status === 'completata').length;
        return {
          id: agri.id,
          name: agri.name,
          municipality: agri.municipality,
          province: agri.province,
          staysCount: farmStays.length,
          guestsCount: guests,
          confirmed,
          pending,
          completed,
        };
      });

    const maxGuests = Math.max(1, ...perStructure.map((p) => p.guestsCount));

    return {
      activeStays,
      totalGuests,
      totalBookings,
      monitoredStructures: perStructure.length,
      perStructure,
      maxGuests,
    };
  }, [appState.agriturismi, appState.bookings, relevantBookings, staffStructureFilter]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#e4dfd5] pb-5 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-medium text-[#b85d3b]">
            Operatività Giornaliera · {activeProfile.organization}
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-[#1f261e]">
            {isStaff
              ? 'Monitoraggio Soggiorni & Affluenza Ospiti'
              : 'Agenda Accoglienza & Turni'}
          </h1>
          <p className="mt-1 text-sm text-[#596157]">
            {isStaff
              ? 'Andamento di soggiorni, prenotazioni e numero di ospiti per singolo agriturismo o su tutta la rete.'
              : 'Coordinamento arrivi ospiti, verifica documenti Self Check-in, rilascio PIN Smart-Lock ed esperienze rurali.'}
          </p>
        </div>

        {isStaff && (
          <div className="flex items-center gap-2">
            <select
              aria-label="Filtra agriturismo in agenda operativa"
              value={staffStructureFilter}
              onChange={(e) => setStaffStructureFilter(e.target.value)}
              className="rounded-xl border border-[#e4dfd5] bg-white px-3.5 py-2 text-xs font-medium text-[#1f261e]"
            >
              <option value="ALL">
                Tutti gli agriturismi ({appState.agriturismi.length})
              </option>
              {appState.agriturismi.map((agri) => (
                <option key={agri.id} value={agri.id}>
                  {agri.name} ({agri.province})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Staff L.A.R.: KPI Soggiorni & Grafico Affluenza Ospiti (zero PIN Smart-Lock) */}
      {isStaff && (
        <section className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-[#e4dfd5] bg-white p-5">
              <div className="flex items-center justify-between text-xs font-medium text-[#596157]">
                <span>Ospiti nei Soggiorni</span>
                <Users className="h-4 w-4 text-[#2e5a27]" />
              </div>
              <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#2e5a27]">
                {stayMetrics.totalGuests}
              </p>
              <p className="mt-1 text-xs text-[#596157]">Persone registrate in soggiorno</p>
            </div>

            <div className="rounded-2xl border border-[#e4dfd5] bg-white p-5">
              <div className="flex items-center justify-between text-xs font-medium text-[#596157]">
                <span>Soggiorni Attivi</span>
                <CalendarCheck className="h-4 w-4 text-[#b85d3b]" />
              </div>
              <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#1f261e]">
                {stayMetrics.activeStays}
              </p>
              <p className="mt-1 text-xs text-[#596157]">Confermati o in arrivo</p>
            </div>

            <div className="rounded-2xl border border-[#e4dfd5] bg-white p-5">
              <div className="flex items-center justify-between text-xs font-medium text-[#596157]">
                <span>Prenotazioni Totali</span>
                <BarChart3 className="h-4 w-4 text-[#2e5a27]" />
              </div>
              <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#1f261e]">
                {stayMetrics.totalBookings}
              </p>
              <p className="mt-1 text-xs text-[#596157]">Camere, workation e tavoli</p>
            </div>

            <div className="rounded-2xl border border-[#e4dfd5] bg-white p-5">
              <div className="flex items-center justify-between text-xs font-medium text-[#596157]">
                <span>Agriturismi Monitorati</span>
                <Building2 className="h-4 w-4 text-[#2e5a27]" />
              </div>
              <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#1f261e]">
                {stayMetrics.monitoredStructures}
              </p>
              <p className="mt-1 text-xs text-[#596157]">
                {staffStructureFilter === 'ALL' ? 'Vista intera rete' : 'Singola struttura'}
              </p>
            </div>
          </div>

          {/* Grafico Andamento Soggiorni & Ospiti per Agriturismo */}
          <div className="rounded-2xl border border-[#e4dfd5] bg-white p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4dfd5] pb-3">
              <div>
                <h2 className="font-serif text-xl font-semibold text-[#1f261e]">
                  Andamento Soggiorni &amp; Ospiti per Agriturismo
                </h2>
                <p className="text-xs text-[#596157]">
                  Confronto rapido degli ospiti ospitati e dello stato prenotazioni per struttura (clicca una barra per filtrare).
                </p>
              </div>
              {staffStructureFilter !== 'ALL' && (
                <button
                  type="button"
                  onClick={() => setStaffStructureFilter('ALL')}
                  className="rounded-lg border border-[#2e5a27]/30 bg-[#eef3ec] px-3 py-1.5 text-xs font-medium text-[#2e5a27]"
                >
                  Mostra tutti gli agriturismi
                </button>
              )}
            </div>

            <div className="space-y-3">
              {stayMetrics.perStructure.map((row) => {
                const widthPct = Math.max(6, Math.round((row.guestsCount / stayMetrics.maxGuests) * 100));
                return (
                  <button
                    key={row.id}
                    type="button"
                    onClick={() =>
                      setStaffStructureFilter((prev) => (prev === row.id ? 'ALL' : row.id))
                    }
                    className="w-full rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-3.5 text-left transition-colors hover:border-[#2e5a27]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div>
                        <span className="font-semibold text-[#1f261e]">{row.name}</span>
                        <span className="text-[#596157]">
                          {' '}
                          · {row.municipality} ({row.province})
                        </span>
                      </div>
                      <div className="flex items-center gap-3 font-mono tabular-nums">
                        <span className="font-semibold text-[#2e5a27]">
                          {row.guestsCount} ospiti
                        </span>
                        <span className="text-[#596157]">{row.staysCount} soggiorni</span>
                      </div>
                    </div>

                    <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#e9e4da]">
                      <div
                        className="h-full rounded-full bg-[#2e5a27] transition-all"
                        style={{ width: `${row.guestsCount === 0 ? 3 : widthPct}%` }}
                      />
                    </div>

                    <div className="mt-2 flex flex-wrap gap-4 text-[11px] text-[#596157] tabular-nums">
                      <span>Confermati: <strong className="text-[#2e5a27]">{row.confirmed}</strong></span>
                      <span>In attesa: <strong className="text-[#b85d3b]">{row.pending}</strong></span>
                      <span>Conclusi: <strong className="text-[#1f261e]">{row.completed}</strong></span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      <section className="rounded-2xl border border-[#e4dfd5] bg-white">
        <div className="border-b border-[#e4dfd5] px-6 py-4">
          <h2 className="font-serif text-xl font-semibold text-[#1f261e]">
            {isStaff ? 'Elenco Soggiorni & Prenotazioni' : 'Arrivi, soggiorni & approvazioni Self Check-in'}
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#e4dfd5] bg-[#faf8f5] text-xs text-[#596157]">
              <tr>
                <th className="px-6 py-3 font-medium">Riferimento</th>
                <th className="px-6 py-3 font-medium">Struttura</th>
                <th className="px-6 py-3 font-medium">Ospiti</th>
                <th className="px-6 py-3 font-medium">Date</th>
                {!isStaff && (
                  <th className="px-6 py-3 font-medium">Self Check-in / PIN</th>
                )}
                <th className="px-6 py-3 font-medium">Stato</th>
                <th className="px-6 py-3 text-right font-medium">Operazione</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e4dfd5]">
              {relevantBookings.map((booking) => (
                <tr key={booking.id} className="hover:bg-[#faf8f5]">
                  <td className="px-6 py-3.5 font-mono text-xs text-[#1f261e]">{booking.id}</td>
                  <td className="px-6 py-3.5 text-xs text-[#596157]">{booking.agriturismoName}</td>
                  <td className="px-6 py-3.5">
                    <p className="font-medium text-[#1f261e]">{booking.guestName}</p>
                    <p className="text-xs tabular-nums text-[#596157]">
                      {booking.guestsCount} persone · <span className="uppercase">{booking.kind}</span>
                    </p>
                  </td>
                  <td className="px-6 py-3.5 text-xs tabular-nums text-[#596157]">
                    {booking.checkIn} → {booking.checkOut}
                  </td>
                  {!isStaff && (
                    <td className="px-6 py-3.5 text-xs">
                      {booking.smartLockPin ? (
                        <span className="font-mono font-semibold text-[#2e5a27]">
                          PIN: {booking.smartLockPin}
                        </span>
                      ) : booking.checkInStatus === 'in_attesa_host' ? (
                        <span className="font-medium text-[#b85d3b]">
                          Doc inviato ({booking.checkInDocumentNumber ?? 'in verifica'})
                        </span>
                      ) : (
                        <span className="text-[#596157]">In attesa ospite</span>
                      )}
                    </td>
                  )}
                  <td className="px-6 py-3.5 text-xs font-semibold">
                    <span
                      className={
                        booking.status === 'confermata'
                          ? 'text-[#2e5a27]'
                          : booking.status === 'in_attesa'
                            ? 'text-[#b85d3b]'
                            : 'text-[#596157]'
                      }
                    >
                      {booking.status === 'confermata'
                        ? 'Accoglienza pronta'
                        : booking.status === 'in_attesa'
                          ? 'Da preparare'
                          : 'Concluso'}
                    </span>
                  </td>
                  <td className="px-6 py-3.5 text-right">
                    <div className="flex flex-wrap justify-end gap-2">
                      {!isStaff &&
                        booking.kind !== 'tavolo' &&
                        !booking.smartLockPin &&
                        booking.status !== 'completata' && (
                          <button
                            type="button"
                            onClick={() => generateSmartLockPin(booking.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#2e5a27]/40 bg-[#eef3ec] px-3 py-1.5 text-xs font-medium text-[#2e5a27] hover:bg-[#e0ebe0] whitespace-nowrap"
                          >
                            <KeyRound className="h-3.5 w-3.5" />
                            Approva PIN
                          </button>
                        )}
                      {booking.status === 'in_attesa' && (
                        <button
                          type="button"
                          onClick={() => updateBookingStatus(booking.id, 'confermata')}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#2e5a27] px-3 py-1.5 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c] whitespace-nowrap"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Registra Check-in
                        </button>
                      )}
                      {booking.status === 'confermata' && (
                        <button
                          type="button"
                          onClick={() => updateBookingStatus(booking.id, 'completata')}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#e4dfd5] bg-white px-3 py-1.5 text-xs font-medium text-[#1f261e] hover:bg-[#f3efe8] whitespace-nowrap"
                        >
                          <CheckCheck className="h-3.5 w-3.5 text-[#2e5a27]" />
                          Chiudi soggiorno
                        </button>
                      )}
                      {booking.status === 'completata' && (
                        <span className="text-xs text-[#596157]">Completato</span>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
