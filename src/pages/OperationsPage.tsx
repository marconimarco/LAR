import React, { useMemo } from 'react';
import { Building2, Check, CheckCheck, KeyRound, ShieldAlert, Users } from 'lucide-react';
import { useLar } from '../context/LarContext';

export const OperationsPage: React.FC = () => {
  const { activeProfile, appState, updateBookingStatus, generateSmartLockPin } = useLar();
  const isStaff = activeProfile.role === 'staff';
  const showPinAnalytics = isStaff || activeProfile.role === 'admin';

  const relevantBookings =
    activeProfile.structureId && !isStaff
      ? appState.bookings.filter((b) => b.agriturismoId === activeProfile.structureId)
      : appState.bookings;

  const pinMonitoring = useMemo(() => {
    const stayBookings = appState.bookings.filter((b) => b.kind !== 'tavolo');
    const pinsGeneratedList = stayBookings.filter((b) => Boolean(b.smartLockPin));
    const pendingHostList = stayBookings.filter(
      (b) => b.checkInStatus === 'in_attesa_host' && !b.smartLockPin
    );
    const totalClientsWithPin = pinsGeneratedList.reduce((acc, b) => acc + b.guestsCount, 0);

    const perStructure = appState.agriturismi.map((agri) => {
      const farmBookings = stayBookings.filter((b) => b.agriturismoId === agri.id);
      const farmPins = farmBookings.filter((b) => Boolean(b.smartLockPin));
      const farmPending = farmBookings.filter(
        (b) => b.checkInStatus === 'in_attesa_host' && !b.smartLockPin
      );
      const totalClients = farmBookings.reduce((acc, b) => acc + b.guestsCount, 0);
      const clientsWithPin = farmPins.reduce((acc, b) => acc + b.guestsCount, 0);
      return {
        id: agri.id,
        name: agri.name,
        municipality: agri.municipality,
        province: agri.province,
        bookingsCount: farmBookings.length,
        totalClients,
        pinsCount: farmPins.length,
        clientsWithPin,
        pendingCount: farmPending.length,
        usesPinSystem: farmPins.length > 0 || farmPending.length > 0,
      };
    });

    const structuresUsingPin = perStructure.filter((s) => s.pinsCount > 0).length;

    return {
      totalPins: pinsGeneratedList.length,
      totalClientsWithPin,
      pendingHostCount: pendingHostList.length,
      structuresUsingPin,
      totalStructures: appState.agriturismi.length,
      perStructure,
    };
  }, [appState.agriturismi, appState.bookings]);

  return (
    <div className="space-y-8">
      <div className="border-b border-[#e4dfd5] pb-5">
        <p className="text-xs font-medium text-[#b85d3b]">
          Operatività Giornaliera · {activeProfile.organization}
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold text-[#1f261e]">
          {isStaff ? 'Monitoraggio PIN & Affluenza Rete L.A.R.' : 'Agenda Accoglienza & Turni'}
        </h1>
        <p className="mt-1 text-sm text-[#596157]">
          {isStaff
            ? 'Riepilogo statistico di rete su PIN Smart-Lock generati, ospiti con accesso attivo e utilizzo per singolo agriturismo.'
            : 'Coordinamento arrivi ospiti, verifica documenti Self Check-in, rilascio PIN Smart-Lock ed esperienze rurali.'}
        </p>
      </div>

      {isStaff && (
        <div className="flex items-start gap-3 rounded-xl border border-[#2e5a27]/25 bg-[#eef3ec] p-4 text-xs text-[#1f261e]">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#2e5a27]" />
          <p>
            Profilo Staff L.A.R.: vista dedicata al monitoraggio operativo di rete, controllo affluenza Self Check-in e gestione accoglienza. I dati finanziari, i corrispettivi e le quote consortili non sono visibili per questo ruolo.
          </p>
        </div>
      )}

      {showPinAnalytics && (
        <section className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-[#e4dfd5] bg-white p-5">
              <div className="flex items-center justify-between text-xs font-medium text-[#596157]">
                <span>Totale PIN generati</span>
                <KeyRound className="h-4 w-4 text-[#2e5a27]" />
              </div>
              <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#2e5a27]">
                {pinMonitoring.totalPins}
              </p>
              <p className="mt-1 text-xs text-[#596157]">Codici Smart-Lock emessi</p>
            </div>

            <div className="rounded-2xl border border-[#e4dfd5] bg-white p-5">
              <div className="flex items-center justify-between text-xs font-medium text-[#596157]">
                <span>Clienti con PIN attivo</span>
                <Users className="h-4 w-4 text-[#2e5a27]" />
              </div>
              <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#1f261e]">
                {pinMonitoring.totalClientsWithPin}
              </p>
              <p className="mt-1 text-xs text-[#596157]">Ospiti abilitati all’ingresso</p>
            </div>

            <div className="rounded-2xl border border-[#e4dfd5] bg-white p-5">
              <div className="flex items-center justify-between text-xs font-medium text-[#596157]">
                <span>In attesa conferma host</span>
                <ShieldAlert className="h-4 w-4 text-[#b85d3b]" />
              </div>
              <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#b85d3b]">
                {pinMonitoring.pendingHostCount}
              </p>
              <p className="mt-1 text-xs text-[#596157]">Documenti da verificare</p>
            </div>

            <div className="rounded-2xl border border-[#e4dfd5] bg-white p-5">
              <div className="flex items-center justify-between text-xs font-medium text-[#596157]">
                <span>Agriturismi con PIN attivi</span>
                <Building2 className="h-4 w-4 text-[#2e5a27]" />
              </div>
              <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#1f261e]">
                {pinMonitoring.structuresUsingPin}/{pinMonitoring.totalStructures}
              </p>
              <p className="mt-1 text-xs text-[#596157]">Strutture Emilia-Romagna</p>
            </div>
          </div>

          <div className="rounded-2xl border border-[#e4dfd5] bg-white">
            <div className="border-b border-[#e4dfd5] px-6 py-4">
              <h2 className="font-serif text-xl font-semibold text-[#1f261e]">
                Utilizzo Self Check-in PIN per Agriturismo
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#e4dfd5] bg-[#faf8f5] text-xs text-[#596157]">
                  <tr>
                    <th className="px-6 py-3 font-medium">Agriturismo</th>
                    <th className="px-6 py-3 font-medium">Soggiorni</th>
                    <th className="px-6 py-3 font-medium">Ospiti Totali</th>
                    <th className="px-6 py-3 font-medium">PIN Generati</th>
                    <th className="px-6 py-3 font-medium">Clienti con PIN</th>
                    <th className="px-6 py-3 font-medium">Attesa Host</th>
                    <th className="px-6 py-3 font-medium">Adozione Smart-Lock</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e4dfd5]">
                  {pinMonitoring.perStructure.map((row) => (
                    <tr key={row.id} className="hover:bg-[#faf8f5]">
                      <td className="px-6 py-3.5">
                        <p className="font-medium text-[#1f261e]">{row.name}</p>
                        <p className="text-xs text-[#596157]">{row.municipality}</p>
                      </td>
                      <td className="px-6 py-3.5 font-mono text-xs tabular-nums text-[#1f261e]">
                        {row.bookingsCount}
                      </td>
                      <td className="px-6 py-3.5 font-mono text-xs tabular-nums text-[#596157]">
                        {row.totalClients}
                      </td>
                      <td className="px-6 py-3.5 font-mono text-xs font-semibold tabular-nums text-[#2e5a27]">
                        {row.pinsCount}
                      </td>
                      <td className="px-6 py-3.5 font-mono text-xs tabular-nums text-[#1f261e]">
                        {row.clientsWithPin}
                      </td>
                      <td className="px-6 py-3.5 font-mono text-xs tabular-nums text-[#b85d3b]">
                        {row.pendingCount}
                      </td>
                      <td className="px-6 py-3.5 text-xs font-semibold">
                        <span
                          className={
                            row.pinsCount > 0
                              ? 'text-[#2e5a27]'
                              : row.pendingCount > 0
                                ? 'text-[#b85d3b]'
                                : 'text-[#596157]'
                          }
                        >
                          {row.pinsCount > 0
                            ? 'PIN attivi in struttura'
                            : row.pendingCount > 0
                              ? 'Richieste in verifica'
                              : 'Nessun PIN generato finora'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      <section className="rounded-2xl border border-[#e4dfd5] bg-white">
        <div className="border-b border-[#e4dfd5] px-6 py-4">
          <h2 className="font-serif text-xl font-semibold text-[#1f261e]">
            Arrivi, soggiorni &amp; approvazioni Self Check-in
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
                <th className="px-6 py-3 font-medium">Self Check-in / PIN</th>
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
