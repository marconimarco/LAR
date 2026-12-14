import React, { useEffect, useState } from 'react';
import { Check, CheckCheck, KeyRound, Plus, RotateCcw, X } from 'lucide-react';
import { useLar } from '../context/LarContext';
import type { BookingKind, BookingRequest } from '../types/lar';

export const MemberDashboardPage: React.FC = () => {
  const {
    activeProfile,
    appState,
    createBooking,
    updateBookingStatus,
    generateSmartLockPin,
    pendingSyncItems,
  } = useLar();

  const isMemberLocked = activeProfile.role === 'member' && Boolean(activeProfile.structureId);
  const [selectedStructureId, setSelectedStructureId] = useState<string>(
    activeProfile.structureId ?? appState.agriturismi[0]?.id ?? ''
  );
  const [pinNotice, setPinNotice] = useState<string | null>(null);
  const [showManualForm, setShowManualForm] = useState(false);

  // Modulo prenotazione manuale (walk-in / telefono)
  const [manualKind, setManualKind] = useState<BookingKind>('camera');
  const [manualGuestName, setManualGuestName] = useState('');
  const [manualGuestEmail, setManualGuestEmail] = useState('');
  const [manualGuestPhone, setManualGuestPhone] = useState('');
  const [manualCheckIn, setManualCheckIn] = useState('2026-12-20');
  const [manualCheckOut, setManualCheckOut] = useState('2026-12-22');
  const [manualGuestsCount, setManualGuestsCount] = useState(2);
  const [manualExperience, setManualExperience] = useState('Soggiorno diretto in struttura');
  const [manualNotice, setManualNotice] = useState<string | null>(null);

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

  const occupancyPct = Math.round(
    (myStructure.roomsOccupied / Math.max(1, myStructure.roomsTotal)) * 100
  );

  const formatContact = (booking: BookingRequest): string => {
    const parts = [booking.guestEmail?.trim(), booking.guestPhone?.trim()].filter(Boolean);
    return parts.join(' · ');
  };

  const handleDispatchPin = (booking: BookingRequest) => {
    const email = booking.guestEmail?.trim();
    const phone = booking.guestPhone?.trim();
    if (!email && !phone) {
      setPinNotice(
        `Impossibile inviare il PIN per ${booking.id} (${booking.guestName}): manca sia l’email sia il numero di cellulare dell’ospite.`
      );
      return;
    }
    const generated = generateSmartLockPin(booking.id);
    if (generated) {
      const target = [email, phone].filter(Boolean).join(' / ');
      setPinNotice(
        `PIN ${generated.pin} generato e associato a ${booking.guestName} (recapito: ${target}). Visibile nella pagina Self Check-in dell’ospite; nessun gateway SMS/email live attivo in demo.`
      );
    }
  };

  const handleManualSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!manualGuestName.trim()) return;
    if (!manualGuestEmail.trim() && !manualGuestPhone.trim()) {
      setManualNotice('Inserisci almeno un recapito dell’ospite (email o cellulare) per poter inviare il PIN.');
      return;
    }
    const created = createBooking({
      kind: manualKind,
      agriturismoId: myStructure.id,
      guestName: manualGuestName.trim(),
      guestEmail: manualGuestEmail.trim(),
      guestPhone: manualGuestPhone.trim(),
      checkIn: manualCheckIn,
      checkOut: manualKind === 'tavolo' ? manualCheckIn : manualCheckOut,
      guestsCount: manualGuestsCount,
      experienceSelected: manualExperience.trim() || 'Prenotazione manuale in reception',
      initialStatus: 'confermata',
    });
    setManualGuestName('');
    setManualGuestEmail('');
    setManualGuestPhone('');
    setManualNotice(
      `Prenotazione manuale ${created.id} registrata e confermata per ${created.guestName}.`
    );
    setShowManualForm(false);
  };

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

      {/* KPI Struttura */}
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
            L’ospite ha inviato il documento d’identità. Approva per generare e rendere disponibile il PIN Smart-Lock valido 24 ore.
          </p>
          <div className="mt-4 space-y-2.5">
            {pendingCheckIns.map((b) => {
              const hasContact = Boolean(b.guestEmail?.trim() || b.guestPhone?.trim());
              return (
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
                    <p className="mt-0.5 text-[11px] text-[#596157]">
                      Recapito PIN:{' '}
                      {hasContact ? (
                        <span className="font-mono text-[#1f261e]">{formatContact(b)}</span>
                      ) : (
                        <span className="font-semibold text-[#94482c]">
                          Nessun recapito email/telefono indicato
                        </span>
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={!hasContact}
                    onClick={() => handleDispatchPin(b)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#2e5a27] px-4 py-2 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c] disabled:opacity-45 whitespace-nowrap"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    Approva e invia PIN
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Gestione Prenotazioni + Inserimento Manuale */}
      <section className="rounded-2xl border border-[#e4dfd5] bg-white">
        <div className="flex flex-col justify-between gap-4 border-b border-[#e4dfd5] px-6 py-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-serif text-xl font-semibold text-[#1f261e]">
              Prenotazioni &amp; Rilascio PIN Smart-Lock
            </h2>
            <p className="mt-0.5 text-xs text-[#596157]">
              Arrivano qui in automatico le prenotazioni online dei clienti oppure puoi registrare arrivi telefonici e diretti. Il check-out è reversibile.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setShowManualForm((prev) => !prev);
              setManualNotice(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2e5a27] px-4 py-2 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c] whitespace-nowrap shrink-0"
          >
            {showManualForm ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
            {showManualForm ? 'Chiudi modulo' : 'Inserisci prenotazione manuale'}
          </button>
        </div>

        {(pinNotice || manualNotice) && (
          <div className="border-b border-[#e4dfd5] bg-[#eef3ec] px-6 py-3 text-xs text-[#1f261e] flex items-center justify-between gap-3">
            <span>{pinNotice ?? manualNotice}</span>
            <button
              type="button"
              onClick={() => {
                setPinNotice(null);
                setManualNotice(null);
              }}
              aria-label="Chiudi avviso"
              className="text-[#596157] hover:text-[#1f261e]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {showManualForm && (
          <form
            onSubmit={handleManualSubmit}
            className="border-b border-[#e4dfd5] bg-[#faf8f5] p-6 space-y-4"
          >
            <h3 className="font-serif text-base font-semibold text-[#1f261e]">
              Nuova prenotazione manuale (telefono, email o reception)
            </h3>
            <div className="grid gap-3 sm:grid-cols-4">
              <div>
                <label className="block text-xs font-medium text-[#1f261e]">Tipologia</label>
                <select
                  value={manualKind}
                  onChange={(e) => setManualKind(e.target.value as BookingKind)}
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-xs"
                >
                  <option value="camera">Camera</option>
                  <option value="workation">Workation</option>
                  <option value="tavolo">Tavolo Osteria</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1f261e]">Nome Ospite *</label>
                <input
                  required
                  type="text"
                  value={manualGuestName}
                  onChange={(e) => setManualGuestName(e.target.value)}
                  placeholder="Es. Paolo Rinaldi"
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1f261e]">Email (o Cellulare)</label>
                <input
                  type="email"
                  value={manualGuestEmail}
                  onChange={(e) => setManualGuestEmail(e.target.value)}
                  placeholder="ospite@esempio.it"
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1f261e]">Cellulare (o Email)</label>
                <input
                  type="tel"
                  value={manualGuestPhone}
                  onChange={(e) => setManualGuestPhone(e.target.value)}
                  placeholder="+39 333 1234567"
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-4">
              <div>
                <label className="block text-xs font-medium text-[#1f261e]">Arrivo</label>
                <input
                  required
                  type="date"
                  value={manualCheckIn}
                  onChange={(e) => setManualCheckIn(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-xs tabular-nums"
                />
              </div>
              {manualKind !== 'tavolo' && (
                <div>
                  <label className="block text-xs font-medium text-[#1f261e]">Partenza</label>
                  <input
                    required
                    type="date"
                    value={manualCheckOut}
                    onChange={(e) => setManualCheckOut(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-xs tabular-nums"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-[#1f261e]">Ospiti</label>
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={manualGuestsCount}
                  onChange={(e) => setManualGuestsCount(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1f261e]">Esperienza / Note</label>
                <input
                  type="text"
                  value={manualExperience}
                  onChange={(e) => setManualExperience(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowManualForm(false)}
                className="rounded-lg border border-[#e4dfd5] bg-white px-4 py-2 text-xs font-medium text-[#596157]"
              >
                Annulla
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#2e5a27] px-4 py-2 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c]"
              >
                Registra prenotazione
              </button>
            </div>
          </form>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#e4dfd5] bg-[#faf8f5] text-xs text-[#596157]">
              <tr>
                <th className="px-6 py-3 font-medium">Codice</th>
                <th className="px-6 py-3 font-medium">Ospite &amp; Recapito</th>
                <th className="px-6 py-3 font-medium">Soggiorno</th>
                <th className="px-6 py-3 font-medium">Check-in / PIN</th>
                <th className="px-6 py-3 text-right font-medium">Importo</th>
                <th className="px-6 py-3 font-medium">Stato</th>
                <th className="px-6 py-3 text-right font-medium">Azione</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e4dfd5]">
              {structureBookings.map((booking) => {
                const hasContact = Boolean(
                  booking.guestEmail?.trim() || booking.guestPhone?.trim()
                );
                return (
                  <tr key={booking.id} className="hover:bg-[#faf8f5]">
                    <td className="px-6 py-3.5 font-mono text-xs text-[#1f261e]">{booking.id}</td>
                    <td className="px-6 py-3.5">
                      <p className="font-medium text-[#1f261e]">{booking.guestName}</p>
                      <p className="text-[11px] text-[#596157]">
                        {hasContact ? (
                          <span className="font-mono">{formatContact(booking)}</span>
                        ) : (
                          <span className="text-[#94482c]">Recapito mancante (no invio PIN)</span>
                        )}
                      </p>
                    </td>
                    <td className="px-6 py-3.5 text-xs tabular-nums text-[#596157]">
                      {booking.checkIn} / {booking.checkOut}
                    </td>
                    <td className="px-6 py-3.5 text-xs">
                      {booking.smartLockPin ? (
                        <div>
                          <span className="font-mono font-semibold text-[#2e5a27]">
                            PIN: {booking.smartLockPin}
                          </span>
                          {hasContact && (
                            <p className="text-[11px] text-[#596157]">
                              Associato a {booking.guestPhone || booking.guestEmail}
                            </p>
                          )}
                        </div>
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
                              onClick={() => handleDispatchPin(booking)}
                              disabled={!hasContact}
                              title={
                                hasContact
                                  ? `Invia PIN a ${formatContact(booking)}`
                                  : 'Richiede email o cellulare ospite'
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-[#2e5a27]/40 bg-[#eef3ec] px-3 py-1.5 text-xs font-medium text-[#2e5a27] hover:bg-[#e0ebe0] disabled:opacity-45 whitespace-nowrap"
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
                          <button
                            type="button"
                            onClick={() => updateBookingStatus(booking.id, 'confermata')}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#b85d3b]/40 bg-[#f9efe9] px-3 py-1.5 text-xs font-medium text-[#94482c] hover:bg-[#f2e2d7] whitespace-nowrap"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Riapri prenotazione
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
