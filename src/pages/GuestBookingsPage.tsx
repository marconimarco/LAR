/** Pagina riepilogo prenotazioni ospite L.A.R. (`/prenotazioni-ospite`). */
import React from 'react';
import { Calendar, Compass, Gift, HeartHandshake, Hourglass, KeyRound, Luggage, ShoppingBag } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLar } from '../context/LarContext';

export const GuestBookingsPage: React.FC = () => {
  const { appState, pendingSyncItems } = useLar();
  const readyGiftCards = appState.giftCards.filter((gc) => gc.remainingEur > 0);

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#e4dfd5] pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-[#b85d3b]">Area Visitatore B2C</p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-[#1f261e]">
            Le tue richieste, Check-in &amp; Esperienze
          </h1>
          <p className="mt-1 text-sm text-[#596157]">
            Riepilogo di soggiorni, stato verifica documento per il PIN Smart-Lock, adozioni rurali, navetta bagagli e ritiri in Bottega.
          </p>
        </div>
        <Link
          to="/scopri"
          className="inline-flex items-center gap-2 rounded-lg bg-[#2e5a27] px-4 py-2 text-xs font-medium text-[#faf8f5] whitespace-nowrap shrink-0"
        >
          <Compass className="h-4 w-4" />
          Esplora altri agriturismi
        </Link>
      </div>

      {pendingSyncItems.length > 0 && (
        <div className="rounded-xl border border-[#b85d3b]/30 bg-[#f9efe9] p-4 text-xs text-[#94482c]">
          Hai <span className="font-mono font-semibold tabular-nums">{pendingSyncItems.length}</span>{' '}
          operazioni in attesa di sincronizzazione nella coda <span className="font-mono">lar-sync-queue</span>. Verranno inviate automaticamente appena il dispositivo tornerà online.
        </div>
      )}

      {appState.bookings.length === 0 ? (
        <div className="rounded-2xl border border-[#e4dfd5] bg-white p-10 text-center">
          <Calendar className="mx-auto h-8 w-8 text-[#596157]" />
          <h2 className="mt-3 font-serif text-lg font-semibold text-[#1f261e]">
            Nessuna richiesta registrata
          </h2>
          <p className="mt-1 text-sm text-[#596157]">
            Scegli un agriturismo della rete Emilia-Romagna per inviare la tua prima richiesta.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {appState.bookings.map((booking) => (
            <div
              key={booking.id}
              className="flex flex-col justify-between gap-4 rounded-xl border border-[#e4dfd5] bg-white p-5 sm:flex-row sm:items-center"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#596157]">
                  <span className="font-mono font-medium text-[#1f261e]">{booking.id}</span>
                  <span aria-hidden="true">·</span>
                  <span className="uppercase font-semibold text-[#b85d3b]">{booking.kind}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {booking.checkIn} → {booking.checkOut}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{booking.guestsCount} ospiti</span>
                </div>
                <h3 className="mt-1 font-serif text-lg font-semibold text-[#1f261e]">
                  {booking.agriturismoName}
                </h3>
                <p className="mt-0.5 text-xs text-[#596157]">
                  Esperienza: {booking.experienceSelected} · Intestatario: {booking.guestName}
                </p>

                {booking.smartLockPin ? (
                  <p className="mt-1.5 inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#2e5a27]">
                    <KeyRound className="h-3.5 w-3.5" />
                    PIN rilasciato dal titolare: {booking.smartLockPin}
                  </p>
                ) : booking.checkInStatus === 'in_attesa_host' ? (
                  <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-[#b85d3b]">
                    <Hourglass className="h-3.5 w-3.5" />
                    Documento check-in inviato · in attesa conferma del titolare
                  </p>
                ) : booking.kind !== 'tavolo' ? (
                  <Link
                    to="/checkin-ospite"
                    className="mt-1.5 inline-block text-xs font-medium text-[#2e5a27] underline"
                  >
                    Invia documento per Self Check-in →
                  </Link>
                ) : null}
              </div>

              <div className="flex items-center gap-6 sm:text-right">
                <div>
                  <p className="font-mono text-base font-semibold tabular-nums text-[#1f261e]">
                    € {booking.totalEur}
                  </p>
                  <p className="text-xs text-[#596157]">
                    {booking.synced ? 'Sincronizzata' : 'In coda offline'}
                  </p>
                </div>
                <span
                  className={`text-xs font-semibold ${
                    booking.status === 'confermata'
                      ? 'text-[#2e5a27]'
                      : booking.status === 'in_attesa'
                        ? 'text-[#b85d3b]'
                        : 'text-[#596157]'
                  }`}
                >
                  {booking.status === 'confermata'
                    ? 'Confermata'
                    : booking.status === 'in_attesa'
                      ? 'In attesa'
                      : 'Completata'}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {appState.adoptions.length > 0 && (
        <section className="space-y-3">
          <h2 className="flex items-center gap-2 font-serif text-xl font-semibold text-[#1f261e]">
            <HeartHandshake className="h-5 w-5 text-[#2e5a27]" />
            Adozioni Rurali Attive
          </h2>
          {appState.adoptions.map((ado) => (
            <div
              key={ado.id}
              className="flex flex-col justify-between gap-2 rounded-xl border border-[#e4dfd5] bg-white p-4 sm:flex-row sm:items-center"
            >
              <div>
                <p className="font-mono text-xs text-[#b85d3b]">
                  {ado.certificateCode} · {ado.kind}
                </p>
                <p className="text-sm font-medium text-[#1f261e]">
                  {ado.agriturismoName} — {ado.adopterName}
                </p>
                <p className="text-xs text-[#596157]">{ado.rewardIncluded}</p>
              </div>
              <Link
                to={`/esperienze-ciclo?cert=${encodeURIComponent(ado.certificateCode)}`}
                className="text-xs font-semibold text-[#2e5a27] underline whitespace-nowrap"
              >
                Vedi certificato QR
              </Link>
            </div>
          ))}
        </section>
      )}

      {appState.luggageTransfers.length > 0 && (
        <section className="space-y-3">
          <h2 className="flex items-center gap-2 font-serif text-xl font-semibold text-[#1f261e]">
            <Luggage className="h-5 w-5 text-[#b85d3b]" />
            Trasporti Bagagli Cicloturismo
          </h2>
          {appState.luggageTransfers.map((tr) => (
            <div
              key={tr.id}
              className="flex flex-col justify-between gap-2 rounded-xl border border-[#e4dfd5] bg-white p-4 sm:flex-row sm:items-center"
            >
              <div>
                <p className="font-mono text-xs text-[#b85d3b]">
                  {tr.id} · {tr.transferDate} · {tr.bagsCount} colli
                </p>
                <p className="text-sm font-medium text-[#1f261e]">
                  {tr.fromAgriturismo} → {tr.toAgriturismo}
                </p>
              </div>
              <span className="text-xs font-semibold text-[#2e5a27]">Confermato</span>
            </div>
          ))}
        </section>
      )}

      {appState.tableOrders.length > 0 && (
        <section className="space-y-3">
          <h2 className="flex items-center gap-2 font-serif text-xl font-semibold text-[#1f261e]">
            <ShoppingBag className="h-5 w-5 text-[#b85d3b]" />
            Prenotazioni Bottega (ritiro in struttura)
          </h2>
          {appState.tableOrders.map((order) => (
            <div
              key={order.id}
              className="flex flex-col justify-between gap-2 rounded-xl border border-[#e4dfd5] bg-white p-4 sm:flex-row sm:items-center"
            >
              <div>
                <p className="font-mono text-xs text-[#b85d3b]">
                  {order.id} · {order.tableNumber} · Lotto {order.lotCode}
                </p>
                <p className="text-sm font-medium text-[#1f261e]">
                  {order.quantity}x {order.productName} ({order.agriturismoName})
                </p>
              </div>
              <div className="text-left sm:text-right">
                <p className="font-mono text-sm font-semibold tabular-nums text-[#1f261e]">
                  € {order.totalEur}
                </p>
                <p className="text-xs text-[#2e5a27]">
                  +€ {order.cashbackEarnedEur.toFixed(2)} cashback Fidelity
                </p>
              </div>
            </div>
          ))}
        </section>
      )}
      {readyGiftCards.length > 0 && (
        <section className="space-y-3">
          <h2 className="flex items-center gap-2 font-serif text-xl font-semibold text-[#1f261e]">
            <Gift className="h-5 w-5 text-[#2e5a27]" />
            Gift Card L.A.R. Pronte nel Tuo Account ({readyGiftCards.length})
          </h2>
          <div className="grid gap-3 md:grid-cols-2">
            {readyGiftCards.map((gc) => (
              <div
                key={gc.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-[#2e5a27]/30 bg-white p-4 sm:flex-row sm:items-center"
              >
                <div>
                  <p className="font-mono text-xs font-semibold text-[#b85d3b]">
                    {gc.code} · {gc.agriturismoName ?? gc.senderName}
                  </p>
                  <p className="mt-0.5 text-sm font-medium text-[#1f261e]">
                    Intestata a: {gc.recipientName}
                  </p>
                  <p className="text-xs text-[#596157]">{gc.message}</p>
                </div>
                <div className="flex flex-col items-start gap-2 sm:items-end">
                  <span className="font-mono text-base font-semibold tabular-nums text-[#2e5a27]">
                    € {gc.remainingEur}
                  </span>
                  <Link
                    to={`/fidelity-gift?code=${encodeURIComponent(gc.code)}`}
                    className="rounded-lg bg-[#2e5a27] px-3 py-1.5 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c] whitespace-nowrap"
                  >
                    Riscatta nel saldo
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
