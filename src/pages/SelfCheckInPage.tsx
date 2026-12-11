import React, { useEffect, useMemo, useState } from 'react';
import { Clock, KeyRound, ShieldCheck } from 'lucide-react';
import { QRCodeBlock } from '../components/ui/QRCodeBlock';
import { useLar } from '../context/LarContext';

function formatCountdown(expiresAtIso: string, nowMs: number): string {
  const diff = new Date(expiresAtIso).getTime() - nowMs;
  if (diff <= 0) return 'Scaduto (00:00:00)';
  const totalSeconds = Math.floor(diff / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(
    seconds
  ).padStart(2, '0')}`;
}

export const SelfCheckInPage: React.FC = () => {
  const { appState, generateSmartLockPin, isOnline } = useLar();
  const stayBookings = useMemo(
    () => appState.bookings.filter((b) => b.kind !== 'tavolo'),
    [appState.bookings]
  );

  const [selectedBookingId, setSelectedBookingId] = useState<string>(
    stayBookings[0]?.id ?? ''
  );
  const [documentType, setDocumentType] = useState('Carta d’Identità');
  const [documentNumber, setDocumentNumber] = useState('CA842910BO');
  const [acceptedRules, setAcceptedRules] = useState(true);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const selectedBooking = stayBookings.find((b) => b.id === selectedBookingId) ?? stayBookings[0];

  const handleGeneratePin = (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedBooking || !acceptedRules || !documentNumber.trim()) return;
    generateSmartLockPin(selectedBooking.id);
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-[#e4dfd5] pb-5">
        <p className="text-xs font-medium text-[#b85d3b]">
          Accesso Autonomo in Struttura · Smart-Lock L.A.R.
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold text-[#1f261e]">
          Self Check-in &amp; PIN Temporaneo 24h
        </h1>
        <p className="mt-1 text-sm text-[#596157]">
          Completa la registrazione del documento prima dell’arrivo per generare un codice PIN a 6 cifre valido 24 ore per l’apertura autonoma del cancello e della camera.
        </p>
      </div>

      {!selectedBooking ? (
        <div className="rounded-2xl border border-[#e4dfd5] bg-white p-8 text-center text-sm text-[#596157]">
          Nessuna prenotazione camera o workation disponibile. Effettua prima una prenotazione nella sezione Esplora &amp; Workation.
        </div>
      ) : (
        <div className="grid gap-8 lg:grid-cols-12">
          <form
            onSubmit={handleGeneratePin}
            className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-6"
          >
            <h2 className="font-serif text-xl font-semibold text-[#1f261e]">
              1. Dati prenotazione e documento
            </h2>

            <div>
              <label className="block text-xs font-medium text-[#1f261e]">
                Seleziona soggiorno
              </label>
              <select
                value={selectedBooking.id}
                onChange={(e) => setSelectedBookingId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
              >
                {stayBookings.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.id} · {b.agriturismoName} ({b.guestName})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#1f261e]">
                  Tipo documento
                </label>
                <select
                  value={documentType}
                  onChange={(e) => setDocumentType(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
                >
                  <option value="Carta d’Identità">Carta d’Identità</option>
                  <option value="Passaporto">Passaporto</option>
                  <option value="Patente UE">Patente UE</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1f261e]">
                  Numero documento
                </label>
                <input
                  required
                  type="text"
                  value={documentNumber}
                  onChange={(e) => setDocumentNumber(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 font-mono text-sm uppercase"
                />
              </div>
            </div>

            <label className="flex items-start gap-2.5 rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-3 text-xs text-[#596157]">
              <input
                type="checkbox"
                checked={acceptedRules}
                onChange={(e) => setAcceptedRules(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#2e5a27]"
              />
              <span>
                Dichiaro la correttezza dei dati del documento ai sensi dell’art. 109 TULPS e confermo il consenso al trattamento locale GDPR.
              </span>
            </label>

            <button
              type="submit"
              disabled={!acceptedRules}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#2e5a27] px-5 py-2.5 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c] disabled:opacity-50"
            >
              <KeyRound className="h-4 w-4" />
              {selectedBooking.smartLockPin
                ? 'Rigenera PIN Smart-Lock (24h)'
                : 'Genera PIN Smart-Lock (24h)'}
            </button>

            {!isOnline && (
              <p className="text-xs text-[#b85d3b]">
                Modalità Offline attiva: l’emissione del PIN viene registrata in coda lar-sync-queue e resta comunque disponibile sul telefono.
              </p>
            )}
          </form>

          {/* Scheda PIN Smart Lock */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-6">
            <div>
              <div className="flex items-center justify-between border-b border-[#e4dfd5] pb-4">
                <div>
                  <p className="text-xs font-medium text-[#b85d3b]">
                    {selectedBooking.agriturismoName}
                  </p>
                  <h2 className="mt-0.5 font-serif text-xl font-semibold text-[#1f261e]">
                    Chiave Digitale Smart-Lock
                  </h2>
                </div>
                <ShieldCheck className="h-6 w-6 text-[#2e5a27]" />
              </div>

              {selectedBooking.smartLockPin && selectedBooking.smartLockExpiresAt ? (
                <div className="mt-6 flex flex-col items-center justify-between gap-6 rounded-xl border border-[#2e5a27]/25 bg-[#eef3ec]/70 p-6 sm:flex-row">
                  <div>
                    <p className="text-xs font-medium text-[#2e5a27]">
                      PIN temporaneo a 6 cifre
                    </p>
                    <p className="mt-1 font-mono text-4xl font-bold tracking-[0.22em] tabular-nums text-[#1f261e]">
                      {selectedBooking.smartLockPin}
                    </p>
                    <p className="mt-3 inline-flex items-center gap-1.5 font-mono text-xs tabular-nums text-[#596157]">
                      <Clock className="h-3.5 w-3.5 text-[#b85d3b]" />
                      Scadenza 24h: {formatCountdown(selectedBooking.smartLockExpiresAt, nowMs)}
                    </p>
                    <p className="mt-1 text-xs text-[#596157]">
                      Ospite: {selectedBooking.guestName} · Soggiorno {selectedBooking.checkIn}
                    </p>
                  </div>
                  <QRCodeBlock
                    value={`LAR-LOCK:${selectedBooking.id}:${selectedBooking.smartLockPin}`}
                    size={160}
                    label="QR Tastierino"
                    downloadFileName={`lar-pin-${selectedBooking.id}.png`}
                  />
                </div>
              ) : (
                <div className="mt-6 rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-6 text-center">
                  <KeyRound className="mx-auto h-8 w-8 text-[#596157]" />
                  <p className="mt-3 font-serif text-base font-semibold text-[#1f261e]">
                    PIN non ancora generato
                  </p>
                  <p className="mt-1 text-xs text-[#596157]">
                    Compila i dati del documento a sinistra per ricevere istantaneamente il codice a 6 cifre valido 24 ore.
                  </p>
                </div>
              )}
            </div>

            <div className="mt-6 space-y-1.5 border-t border-[#e4dfd5] pt-4 text-xs text-[#596157]">
              <p>
                Il tastierino all’ingresso accetta il PIN seguito dal tasto <strong className="font-mono text-[#1f261e]">#</strong>. Allo scadere delle 24 ore il codice si disattiva automaticamente.
              </p>
              <p className="text-[11px] text-[#94482c]">
                <strong>Smart-Lock Simulato (Demo Frontend):</strong> la generazione del PIN e la scadenza 24h sono simulate localmente in <code className="font-mono">localStorage</code> senza invio reale a centraline hardware IoT.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
