import React from 'react';
import { Check, CheckCheck, ShieldAlert } from 'lucide-react';
import { useLar } from '../context/LarContext';

export const OperationsPage: React.FC = () => {
  const { activeProfile, appState, updateBookingStatus } = useLar();
  const isStaff = activeProfile.role === 'staff';

  const relevantBookings = activeProfile.structureId
    ? appState.bookings.filter((b) => b.agriturismoId === activeProfile.structureId)
    : appState.bookings;

  return (
    <div className="space-y-8">
      <div className="border-b border-[#e4dfd5] pb-5">
        <p className="text-xs font-medium text-[#b85d3b]">
          Operatività Giornaliera · {activeProfile.organization}
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold text-[#1f261e]">
          Agenda Accoglienza &amp; Turni
        </h1>
        <p className="mt-1 text-sm text-[#596157]">
          Coordinamento arrivi ospiti, preparazione camere ed esperienze rurali. Tutte le azioni sono disponibili anche in assenza di copertura dati.
        </p>
      </div>

      {isStaff && (
        <div className="flex items-start gap-3 rounded-xl border border-[#2e5a27]/25 bg-[#eef3ec] p-4 text-xs text-[#1f261e]">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#2e5a27]" />
          <p>
            Profilo Collaboratore / Staff: vista operativa dedicata all’accoglienza e alle attività in campo. I dati finanziari, i corrispettivi e le quote consortili non sono visibili per questo ruolo.
          </p>
        </div>
      )}

      <section className="rounded-2xl border border-[#e4dfd5] bg-white">
        <div className="border-b border-[#e4dfd5] px-6 py-4">
          <h2 className="font-serif text-xl font-semibold text-[#1f261e]">
            Arrivi e soggiorni in programma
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
                <th className="px-6 py-3 font-medium">Esperienza</th>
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
                      {booking.guestsCount} persone
                    </p>
                  </td>
                  <td className="px-6 py-3.5 text-xs tabular-nums text-[#596157]">
                    {booking.checkIn} → {booking.checkOut}
                  </td>
                  <td className="px-6 py-3.5 text-xs text-[#596157]">
                    {booking.experienceSelected}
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
                        ? 'Accoglienza pronta'
                        : booking.status === 'in_attesa'
                          ? 'Da preparare'
                          : 'Concluso'}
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
