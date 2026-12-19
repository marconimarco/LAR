/** Pagina Self Check-in ospite con approvazione titolare (`/checkin-ospite`). */
import React, { useEffect, useMemo, useState } from 'react';
import { Clock, Hourglass, KeyRound, Send, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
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
  const { activeProfile, appState, requestGuestCheckIn, generateSmartLockPin, isOnline } = useLar();
  const isHostOrAdmin = activeProfile.role === 'admin' || activeProfile.role === 'member';

  const stayBookings = useMemo(
    () => appState.bookings.filter((b) => b.kind !== 'tavolo'),
    [appState.bookings]
  );

  const [selectedBookingId, setSelectedBookingId] = useState<string>(
    stayBookings[0]?.id ?? ''
  );
  const [documentType, setDocumentType] = useState('Carta d’Identità');
  const [documentNumber, setDocumentNumber] = useState('');
  const [acceptedRules, setAcceptedRules] = useState(true);
  const [requestNotice, setRequestNotice] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (stayBookings.length > 0 && !stayBookings.some((b) => b.id === selectedBookingId)) {
      setSelectedBookingId(stayBookings[0].id);
    }
  }, [stayBookings, selectedBookingId]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const selectedBooking = stayBookings.find((b) => b.id === selectedBookingId) ?? stayBookings[0];
  const selectedStructure = selectedBooking
    ? appState.agriturismi.find((a) => a.id === selectedBooking.agriturismoId)
    : undefined;

  const handleRequestCheckIn = (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedBooking || !acceptedRules || documentNumber.trim().length < 4) return;
    requestGuestCheckIn(selectedBooking.id, documentType, documentNumber);
    setRequestNotice(
      `Richiesta di Self Check-in inviata a ${selectedBooking.agriturismoName}. Il titolare verificherà il documento e abiliterà il PIN Smart-Lock della camera.`
    );
  };

  const checkInStatus = selectedBooking?.smartLockPin
    ? 'approvato'
    : selectedBooking?.checkInStatus ?? 'non_richiesto';

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#e4dfd5] pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-[#b85d3b]">
            Accesso Autonomo Verificato · Smart-Lock L.A.R.
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-[#1f261e]">
            Self Check-in &amp; Invio Documento per PIN
          </h1>
          <p className="mt-1 text-sm text-[#596157]">
            Invia i dati del documento per il tuo soggiorno in Emilia-Romagna: il titolare dell’agriturismo verificherà la richiesta e rilascerà il codice PIN Smart-Lock valido 24 ore.
          </p>
        </div>
        <Link
          to="/scopri"
          className="inline-flex items-center gap-2 rounded-lg border border-[#e4dfd5] bg-white px-4 py-2 text-xs font-medium text-[#1f261e] hover:bg-[#f3efe8] whitespace-nowrap shrink-0"
        >
          Prenota un’altra città
        </Link>
      </div>

      {isHostOrAdmin && (
        <div className="rounded-xl border border-[#2e5a27]/25 bg-[#eef3ec] px-4 py-3 text-xs text-[#2e5a27]">
          <strong>Anteprima flusso ospite:</strong> stai visualizzando la schermata usata dal cliente per inviare il documento. Puoi approvare e inviare i PIN Smart-Lock sia qui sotto sia direttamente da{' '}
          <Link to="/dashboard" className="font-semibold underline">
            La Mia Struttura
          </Link>{' '}
          e{' '}
          <Link to="/operazioni" className="font-semibold underline">
            Agenda Operativa
          </Link>
          .
        </div>
      )}

      {!selectedBooking ? (
        <div className="rounded-2xl border border-[#e4dfd5] bg-white p-8 text-center text-sm text-[#596157]">
          Nessuna prenotazione camera o workation disponibile. Effettua prima una prenotazione nella sezione Esplora &amp; Workation.
        </div>
      ) : (
        <div className="grid gap-8 lg:grid-cols-12">
          <form
            onSubmit={handleRequestCheckIn}
            className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-6"
          >
            <h2 className="font-serif text-xl font-semibold text-[#1f261e]">
              1. Seleziona soggiorno e invia documento
            </h2>

            <div>
              <label className="block text-xs font-medium text-[#1f261e]">
                Soggiorni attivi ({stayBookings.length} disponibili in Emilia-Romagna)
              </label>
              <select
                value={selectedBooking.id}
                onChange={(e) => {
                  setSelectedBookingId(e.target.value);
                  setRequestNotice(null);
                }}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
              >
                {stayBookings.map((b) => {
                  const struct = appState.agriturismi.find((a) => a.id === b.agriturismoId);
                  return (
                    <option key={b.id} value={b.id}>
                      {b.id} · {b.agriturismoName} · {struct?.municipality ?? ''} ({b.guestName})
                    </option>
                  );
                })}
              </select>
              {selectedStructure && (
                <p className="mt-1 text-[11px] text-[#596157]">
                  Località: {selectedStructure.municipality} · Arrivo {selectedBooking.checkIn} → Partenza {selectedBooking.checkOut} · Recapito PIN:{' '}
                  <span className="font-mono text-[#1f261e]">
                    {selectedBooking.guestPhone || selectedBooking.guestEmail || 'da completare'}
                  </span>
                </p>
              )}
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
                  minLength={4}
                  type="text"
                  value={documentNumber}
                  onChange={(e) => setDocumentNumber(e.target.value)}
                  placeholder="Es. CA842910BO"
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
                Dichiaro la correttezza dei dati del documento ai sensi dell’art. 109 TULPS. L’invio trasmette la richiesta di attivazione chiave al titolare della struttura.
              </span>
            </label>

            {requestNotice && (
              <div className="rounded-lg bg-[#eef3ec] p-3 text-xs text-[#2e5a27]">
                {requestNotice}
              </div>
            )}

            <button
              type="submit"
              disabled={!acceptedRules || checkInStatus === 'approvato'}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#2e5a27] px-5 py-2.5 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c] disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              {checkInStatus === 'approvato'
                ? 'Documento verificato · PIN già rilasciato'
                : checkInStatus === 'in_attesa_host'
                  ? 'Aggiorna invio documento al titolare'
                  : 'Invia richiesta check-in al titolare'}
            </button>

            {!isOnline && (
              <p className="text-xs text-[#b85d3b]">
                Modalità Offline attiva: la richiesta viene accodata in <code className="font-mono">lar-sync-queue</code> e inviata appena torna la connessione.
              </p>
            )}
          </form>

          {/* Stato Approvazione Host & PIN Smart Lock */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-6">
            <div>
              <div className="flex items-center justify-between border-b border-[#e4dfd5] pb-4">
                <div>
                  <p className="text-xs font-medium text-[#b85d3b]">
                    {selectedBooking.agriturismoName}
                  </p>
                  <h2 className="mt-0.5 font-serif text-xl font-semibold text-[#1f261e]">
                    2. Stato Chiave Smart-Lock
                  </h2>
                </div>
                <ShieldCheck className="h-6 w-6 text-[#2e5a27]" />
              </div>

              {selectedBooking.smartLockPin && selectedBooking.smartLockExpiresAt ? (
                <div className="mt-6 flex flex-col items-center justify-between gap-6 rounded-xl border border-[#2e5a27]/25 bg-[#eef3ec]/70 p-6 sm:flex-row">
                  <div>
                    <p className="text-xs font-medium text-[#2e5a27]">
                      PIN rilasciato dal titolare (valido 24h)
                    </p>
                    <p className="mt-1 font-mono text-4xl font-bold tracking-[0.22em] tabular-nums text-[#1f261e]">
                      {selectedBooking.smartLockPin}
                    </p>
                    <p className="mt-3 inline-flex items-center gap-1.5 font-mono text-xs tabular-nums text-[#596157]">
                      <Clock className="h-3.5 w-3.5 text-[#b85d3b]" />
                      Scadenza: {formatCountdown(selectedBooking.smartLockExpiresAt, nowMs)}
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
              ) : checkInStatus === 'in_attesa_host' ? (
                <div className="mt-6 space-y-4 rounded-xl border border-[#b85d3b]/30 bg-[#f9efe9] p-6 text-center">
                  <Hourglass className="mx-auto h-8 w-8 text-[#b85d3b]" />
                  <div>
                    <p className="font-serif text-base font-semibold text-[#1f261e]">
                      Richiesta inviata — In attesa di conferma del titolare
                    </p>
                    <p className="mt-1 text-xs text-[#596157]">
                      Documento ricevuto ({selectedBooking.checkInDocumentType ?? documentType} · {selectedBooking.checkInDocumentNumber ?? 'in verifica'}). Il proprietario dell’agriturismo sta verificando l’identità per rilasciarti il PIN della camera.
                    </p>
                  </div>

                  {isHostOrAdmin && (
                    <button
                      type="button"
                      onClick={() => generateSmartLockPin(selectedBooking.id)}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#2e5a27] px-4 py-2 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c]"
                    >
                      <KeyRound className="h-4 w-4" />
                      Approva e invia PIN Smart-Lock (Vista Titolare)
                    </button>
                  )}
                </div>
              ) : (
                <div className="mt-6 rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-6 text-center">
                  <KeyRound className="mx-auto h-8 w-8 text-[#596157]" />
                  <p className="mt-3 font-serif text-base font-semibold text-[#1f261e]">
                    Nessun PIN ancora rilasciato
                  </p>
                  <p className="mt-1 text-xs text-[#596157]">
                    Per sicurezza l’ospite non può auto-generare il PIN: invia il documento a sinistra. Il titolare dell’agriturismo approverà la richiesta dalla sua area gestionale e ti invierà il codice a 6 cifre.
                  </p>
                </div>
              )}
            </div>

            <div className="mt-6 space-y-1.5 border-t border-[#e4dfd5] pt-4 text-xs text-[#596157]">
              <p>
                Una volta approvato dal titolare, il tastierino all’ingresso accetta il PIN seguito dal tasto <strong className="font-mono text-[#1f261e]">#</strong>.
              </p>
              <p className="text-[11px] text-[#94482c]">
                <strong>Nota tecnica Smart-Lock:</strong> il flusso di invio ospite → approvazione titolare è reale nell’applicazione; l’attuazione hardware sulla serratura fisica in struttura è simulata in assenza di bridge IoT fisico.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
