import React, { useEffect, useState } from 'react';
import { Check, CheckCheck, KeyRound } from 'lucide-react';
import { useLar } from '../context/LarContext';

export const MemberDashboardPage: React.FC = () => {
  const {
    activeProfile,
    appState,
    updateBookingStatus,
    generateSmartLockPin,
    pendingSyncItems,
  } = useLar();

  const isMemberLocked = activeProfile.role === 'member' && Boolean(activeProfile.structureId);
  const [selectedStructureId, setSelectedStructureId] = useState<string>(
    activeProfile.structureId ?? appState.agriturismi[0]?.id ?? ''
  );

  useEffect(() => {
    const nextId = activeProfile.structureId ?? appState.agriturismi[0]?.id ?? '';
    if (nextId) {
      setSelectedStructureId(nextId);
    }
  }, [activeProfile.structureId, appState.agriturismi]);

  const myStructure =
    appState.agriturismi.find((a) => a.id === selectedStructureId) ??
    appState.agriturismi[0];

  const structureBookings = appState.bookings.filter(
    (b) => b.agriturismoId === myStructure.id
  );
  const pendingCheckIns = structureBookings.filter(
    (b) => b.checkInStatus === 'in_attesa_host' && !b.smartLockPin
  );
  const structureLogs = appState.fieldLogs.filter(
    (l) => l.agriturismoId === myStructure.id
  );

  const occupancyPct = Math.round(
    (myStructure.roomsOccupied / Math.max(1, myStructure.roomsTotal)) * 100
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#e4dfd5] pb-5 sm:flex-row sm:items-end">
        <div>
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

        {!isMemberLocked && (
          <div className="shrink-0">
            <label className="block text-[11px] font-medium text-[#596157]">
              Ispeziona struttura associata
            </label>
            <select
              value={myStructure.id}
              onChange={(e) => setSelectedStructureId(e.target.value)}
              className="mt-1 rounded-xl border border-[#e4dfd5] bg-white px-3 py-2 text-xs font-medium text-[#1f261e]"
            >
              {appState.agriturismi.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.province})
                </option>
              ))}
            </select>
          </div>
        )}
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
            {pendingCheckIns.length} richieste Self Check-in da approvare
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

      {pendingCheckIns.length > 0 && (
        <section className="rounded-2xl border border-[#b85d3b]/40 bg-[#f9efe9] p-5">
          <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
            Richieste Self Check-in in attesa della tua conferma ({pendingCheckIns.length})
          </h2>
          <p className="mt-0.5 text-xs text-[#596157]">
            L’ospite ha inviato il documento d’identità. Approva per generare e trasmettere il PIN Smart-Lock valido 24 ore.
          </p>
          <div className="mt-4 space-y-2.5">
            {pendingCheckIns.map((b) => (
              <div
                key={b.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-[#e4dfd5] bg-white p-4 sm:flex-row sm:items-center"
              >
                <div>
                  <p className="font-mono text-xs text-[#b85d3b]">
                    {b.id} · {b.checkIn} → {b.checkOut}
                  </p>
                  <p className="text-sm font-semibold text-[#1f261e]">{b.guestName}</p>
                  <p className="text-xs text-[#596157]">
                    Documento inviato: {b.checkInDocumentType ?? 'Documento'} ({b.checkInDocumentNumber ?? 'verificato'})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => generateSmartLockPin(b.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#2e5a27] px-4 py-2 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c] whitespace-nowrap"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  Approva e invia PIN
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Gestione Prenotazioni */}
      <section className="rounded-2xl border border-[#e4dfd5] bg-white">
        <div className="border-b border-[#e4dfd5] px-6 py-4">
          <h2 className="font-serif text-xl font-semibold text-[#1f261e]">
            Prenotazioni &amp; Rilascio PIN Smart-Lock
          </h2>
          <p className="mt-0.5 text-xs text-[#596157]">
            Supervisione umana richiesta per confermare l’arrivo degli ospiti, verificare i documenti Self Check-in e rilasciare il PIN della camera.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#e4dfd5] bg-[#faf8f5] text-xs text-[#596157]">
              <tr>
                <th className="px-6 py-3 font-medium">Codice</th>
                <th className="px-6 py-3 font-medium">Ospite</th>
                <th className="px-6 py-3 font-medium">Soggiorno</th>
                <th className="px-6 py-3 font-medium">Check-in / PIN</th>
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
                  <td className="px-6 py-3.5 text-xs">
                    {booking.smartLockPin ? (
                      <span className="font-mono font-semibold text-[#2e5a27]">
                        PIN inviato: {booking.smartLockPin}
                      </span>
                    ) : booking.checkInStatus === 'in_attesa_host' ? (
                      <span className="font-medium text-[#b85d3b]">
                        Doc inviato ({booking.checkInDocumentNumber ?? 'ok'})
                      </span>
                    ) : (
                      <span className="text-[#596157]">Non richiesto</span>
                    )}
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
                    <div className="flex flex-wrap justify-end gap-2">
                      {booking.kind !== 'tavolo' &&
                        !booking.smartLockPin &&
                        booking.status !== 'completata' && (
                          <button
                            type="button"
                            onClick={() => generateSmartLockPin(booking.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#2e5a27]/40 bg-[#eef3ec] px-3 py-1.5 text-xs font-medium text-[#2e5a27] hover:bg-[#e0ebe0] whitespace-nowrap"
                          >
                            <KeyRound className="h-3.5 w-3.5" />
                            Invia PIN
                          </button>
                        )}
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
                    </div>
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
