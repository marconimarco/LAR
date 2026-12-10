import React from 'react';
import { Check, CheckCheck } from 'lucide-react';
import { useLar } from '../context/LarContext';

export const MemberDashboardPage: React.FC = () => {
  const { activeProfile, appState, updateBookingStatus, pendingSyncItems } = useLar();

  const myStructure =
    appState.agriturismi.find((a) => a.id === activeProfile.structureId) ??
    appState.agriturismi[0];

  const structureBookings = appState.bookings.filter(
    (b) => b.agriturismoId === myStructure.id
  );
  const structureLogs = appState.fieldLogs.filter(
    (l) => l.agriturismoId === myStructure.id
  );

  const occupancyPct = Math.round(
    (myStructure.roomsOccupied / Math.max(1, myStructure.roomsTotal)) * 100
  );

  return (
    <div className="space-y-8">
      <div className="border-b border-[#e4dfd5] pb-5">
        <p className="text-xs font-medium text-[#b85d3b]">
          Cruscotto Associato L.A.R. · {myStructure.municipality}
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold text-[#1f261e]">
          {myStructure.name}
        </h1>
        <p className="mt-1 text-sm text-[#596157]">
          Titolare: {myStructure.ownerName} · Quota annuale € {myStructure.annualFeeEur} ({myStructure.feePaid ? 'Regolare' : 'Da saldare'})
        </p>
      </div>

      {/* KPI Struttura (4 celle orizzontali) */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[#e4dfd5] bg-white p-5">
          <p className="text-xs text-[#596157]">Occupazione camere</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#2e5a27]">
            {occupancyPct}%
          </p>
          <p className="mt-1 text-xs tabular-nums text-[#596157]">
            {myStructure.roomsOccupied} / {myStructure.roomsTotal} camere occupate
          </p>
        </div>

        <div className="rounded-xl border border-[#e4dfd5] bg-white p-5">
          <p className="text-xs text-[#596157]">Ricavi mese corrente</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#1f261e]">
            € {myStructure.monthlyRevenueEur.toLocaleString('it-IT')}
          </p>
          <p className="mt-1 text-xs text-[#596157]">Ospitalità e vendita diretta</p>
        </div>

        <div className="rounded-xl border border-[#e4dfd5] bg-white p-5">
          <p className="text-xs text-[#596157]">Prenotazioni struttura</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#1f261e]">
            {structureBookings.length}
          </p>
          <p className="mt-1 text-xs text-[#596157]">
            {structureBookings.filter((b) => b.status === 'in_attesa').length} in attesa di conferma
          </p>
        </div>

        <div className="rounded-xl border border-[#e4dfd5] bg-white p-5">
          <p className="text-xs text-[#596157]">Coda lar-sync-queue</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#b85d3b]">
            {pendingSyncItems.length}
          </p>
          <p className="mt-1 text-xs text-[#596157]">Operazioni locali in attesa</p>
        </div>
      </section>

      {/* Gestione Prenotazioni */}
      <section className="rounded-2xl border border-[#e4dfd5] bg-white">
        <div className="border-b border-[#e4dfd5] px-6 py-4">
          <h2 className="font-serif text-xl font-semibold text-[#1f261e]">
            Prenotazioni della struttura
          </h2>
          <p className="mt-0.5 text-xs text-[#596157]">
            Supervisione umana richiesta per confermare l’arrivo degli ospiti e le esperienze in cantina.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#e4dfd5] bg-[#faf8f5] text-xs text-[#596157]">
              <tr>
                <th className="px-6 py-3 font-medium">Codice</th>
                <th className="px-6 py-3 font-medium">Ospite</th>
                <th className="px-6 py-3 font-medium">Soggiorno</th>
                <th className="px-6 py-3 font-medium">Esperienza</th>
                <th className="px-6 py-3 text-right font-medium">Importo</th>
                <th className="px-6 py-3 font-medium">Stato</th>
                <th className="px-6 py-3 text-right font-medium">Azione</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e4dfd5]">
              {structureBookings.map((booking) => (
                <tr key={booking.id} className="hover:bg-[#faf8f5]">
                  <td className="px-6 py-3.5 font-mono text-xs text-[#1f261e]">{booking.id}</td>
                  <td className="px-6 py-3.5 font-medium text-[#1f261e]">{booking.guestName}</td>
                  <td className="px-6 py-3.5 text-xs tabular-nums text-[#596157]">
                    {booking.checkIn} / {booking.checkOut}
                  </td>
                  <td className="px-6 py-3.5 text-xs text-[#596157]">
                    {booking.experienceSelected}
                  </td>
                  <td className="px-6 py-3.5 text-right font-mono tabular-nums text-[#1f261e]">
                    € {booking.totalEur}
                  </td>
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
                        ? 'Confermata'
                        : booking.status === 'in_attesa'
                          ? 'In attesa'
                          : 'Completata'}
                    </span>
                  </td>
                  <td className="px-6 py-3.5 text-right">
                    {booking.status === 'in_attesa' && (
                      <button
                        type="button"
                        onClick={() => updateBookingStatus(booking.id, 'confermata')}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#2e5a27] px-3 py-1.5 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c] whitespace-nowrap"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Conferma
                      </button>
                    )}
                    {booking.status === 'confermata' && (
                      <button
                        type="button"
                        onClick={() => updateBookingStatus(booking.id, 'completata')}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#e4dfd5] bg-white px-3 py-1.5 text-xs font-medium text-[#1f261e] hover:bg-[#f3efe8] whitespace-nowrap"
                      >
                        <CheckCheck className="h-3.5 w-3.5 text-[#2e5a27]" />
                        Check-out
                      </button>
                    )}
                    {booking.status === 'completata' && (
                      <span className="text-xs text-[#596157]">Archiviata</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Ultime registrazioni operative */}
      <section className="rounded-2xl border border-[#e4dfd5] bg-white p-6">
        <h2 className="font-serif text-xl font-semibold text-[#1f261e]">
          Ultime note da Campagna &amp; Cantina
        </h2>
        <div className="mt-4 divide-y divide-[#e4dfd5]">
          {structureLogs.slice(0, 4).map((log) => (
            <div key={log.id} className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center">
              <div>
                <p className="text-xs text-[#596157]">
                  <span className="font-semibold uppercase text-[#b85d3b]">{log.category}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{log.authorName}</span>
                  <span aria-hidden="true"> · </span>
                  <span className="tabular-nums">
                    {new Date(log.timestamp).toLocaleString('it-IT', {
                      day: '2-digit',
                      month: '2-digit',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </p>
                <p className="mt-0.5 text-sm font-medium text-[#1f261e]">{log.title}</p>
              </div>
              <span className="font-mono text-xs tabular-nums text-[#2e5a27]">
                {log.quantityLabel}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
