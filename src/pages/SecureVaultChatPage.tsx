import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Clock,
  Eye,
  EyeOff,
  Flame,
  Lock,
  Send,
  ShieldAlert,
} from 'lucide-react';
import { useLar } from '../context/LarContext';

export const SecureVaultChatPage: React.FC = () => {
  const {
    activeProfile,
    appState,
    addSecureVaultMessage,
    purgeExpiredVaultMessages,
  } = useLar();

  const [draft, setDraft] = useState('');
  const [ttlSeconds, setTtlSeconds] = useState<number>(90);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [windowBlurred, setWindowBlurred] = useState<boolean>(false);
  const [manualPrivacyShield, setManualPrivacyShield] = useState<boolean>(false);
  const [focusedReadingMode, setFocusedReadingMode] = useState<boolean>(false);
  const [activeFocusedMsgId, setActiveFocusedMsgId] = useState<string | null>(null);
  const [securityAlert, setSecurityAlert] = useState<string | null>(null);

  const seededRef = useRef(false);

  // Calcolo IP simulato coerente per sessione forense
  const simulatedIp = useMemo(() => {
    const tail = (activeProfile.fullName.length * 17 + 41) % 240;
    return `10.84.21.${Math.max(12, tail)}`;
  }, [activeProfile.fullName]);

  // Seed iniziale messaggi effimeri se il vault è vuoto
  useEffect(() => {
    if (!seededRef.current && appState.secureVaultMessages.length === 0) {
      seededRef.current = true;
      addSecureVaultMessage(
        'Direttivo BO: confermata la bozza di accordo inter-podere per il trasporto refrigerato estivo. Non inoltrare fuori dal Vault.',
        120
      );
      addSecureVaultMessage(
        'Aggiornamento audit fornitori ICT: richiesto MFA obbligatorio entro 7 giorni al fornitore gateway smart-lock.',
        150
      );
    }
  }, [addSecureVaultMessage, appState.secureVaultMessages.length]);

  // Tick 1s per timestamp watermark, countdown messaggi effimeri e autodistruzione
  useEffect(() => {
    const interval = window.setInterval(() => {
      setNowMs(Date.now());
      purgeExpiredVaultMessages();
    }, 1000);
    return () => window.clearInterval(interval);
  }, [purgeExpiredVaultMessages]);

  // Blur automatico su blur / visibilitychange della finestra
  useEffect(() => {
    const handleBlur = () => setWindowBlurred(true);
    const handleFocus = () => setWindowBlurred(false);
    const handleVisibility = () => {
      if (document.hidden) {
        setWindowBlurred(true);
      }
    };

    window.addEventListener('blur', handleBlur);
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  // Rilevamento tasti cattura schermo (PrintScreen, Meta+Shift+3/4/5/S, Ctrl+P)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isPrintScreen = e.key === 'PrintScreen' || e.code === 'PrintScreen';
      const isMacScreenshot =
        (e.metaKey || e.ctrlKey) &&
        e.shiftKey &&
        (['3', '4', '5'].includes(e.key) || ['Digit3', 'Digit4', 'Digit5'].includes(e.code));
      const isWinSnip =
        e.metaKey && e.shiftKey && (e.key.toLowerCase() === 's' || e.code === 'KeyS');
      const isPrintShortcut =
        (e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'p' || e.code === 'KeyP');

      if (isPrintScreen || isMacScreenshot || isWinSnip || isPrintShortcut) {
        if (isPrintShortcut) {
          e.preventDefault();
        }
        setManualPrivacyShield(true);
        setSecurityAlert(
          `Rilevata combinazione cattura schermo/stampa (${e.code || e.key}) alle ${new Date().toLocaleTimeString(
            'it-IT'
          )}. Area oscurata automaticamente.`
        );
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    addSecureVaultMessage(draft, ttlSeconds);
    setDraft('');
  };

  const handleLoadDemoThread = () => {
    addSecureVaultMessage(
      'Nota riservata Titolari: verifica soglia prevalenza 65% prima del picco prenotazioni primaverili.',
      90
    );
    addSecureVaultMessage(
      'Conferma ricezione chiave AES-256 di sessione tramite canale fuori banda.',
      75
    );
  };

  const isVaultObscured = windowBlurred || manualPrivacyShield;
  const liveTimestamp = new Date(nowMs).toLocaleString('it-IT');
  const watermarkLabel = `${activeProfile.fullName} · ${activeProfile.role.toUpperCase()} · ${
    activeProfile.structureId ?? 'DIRETTIVO-BO'
  } · ${liveTimestamp} · IP ${simulatedIp}`;

  const blockClipboardAction = (e: React.SyntheticEvent, actionName: string) => {
    e.preventDefault();
    setSecurityAlert(
      `Azione "${actionName}" bloccata dal criterio anti-esfiltrazione del L.A.R. Secure Vault.`
    );
  };

  return (
    <div className="space-y-6">
      {/* Banner stampabile solo in @media print quando la stampa viene bloccata */}
      <div className="lar-print-blocked-notice">
        L.A.R. SMART NETWORK — STAMPA NON AUTORIZZATA: i contenuti del L.A.R. Secure Vault sono
        oscurati nei tracciati di stampa a tutela della riservatezza del Direttivo.
      </div>

      <div className="lar-no-print space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold tracking-wide text-[#b85d3b] uppercase">
              Modulo F · Riservato Direttivo, Titolari &amp; Staff L.A.R.
            </p>
            <h1 className="mt-1 font-serif text-3xl font-semibold text-[#1f261e]">
              L.A.R. Secure Vault (Chat Effimera Anti-Screenshot)
            </h1>
            <p className="mt-1 text-sm text-[#596157]">
              Canale riservato con watermark forense dinamico, autodistruzione TTL e blur su
              cambio finestra.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setFocusedReadingMode((prev) => !prev)}
              className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                focusedReadingMode
                  ? 'border-[#2e5a27] bg-[#2e5a27] text-white'
                  : 'border-[#e4dfd5] bg-white text-[#1f261e] hover:bg-[#f3efe8]'
              }`}
            >
              {focusedReadingMode ? (
                <Eye className="h-3.5 w-3.5" />
              ) : (
                <EyeOff className="h-3.5 w-3.5" />
              )}
              Lettura focalizzata riga per riga: {focusedReadingMode ? 'ON' : 'OFF'}
            </button>

            <button
              type="button"
              onClick={() => setManualPrivacyShield((prev) => !prev)}
              className="inline-flex items-center gap-2 rounded-lg border border-[#b85d3b]/40 bg-[#f9efe9] px-3 py-2 text-xs font-medium text-[#94482c] hover:bg-[#f3e3da]"
            >
              <Lock className="h-3.5 w-3.5" />
              {manualPrivacyShield ? 'Sblocca Schermo' : 'Oscura Ora'}
            </button>
          </div>
        </div>

        {/* Nota esplicita limiti tecnici browser */}
        <div className="rounded-xl border border-[#b85d3b]/35 bg-[#f9efe9] p-4 text-xs leading-relaxed text-[#596157]">
          <strong className="text-[#94482c]">Nota Tecnica di Trasparenza Anti-Screenshot:</strong>{' '}
          Il rilevamento di PrintScreen / ⌘⇧3-4-5 è un deterrente. Non copre Snipping Tool, registrazione schermo, fotocamera esterna o tool a livello OS. Il browser non può bloccare la cattura di sistema. Le protezioni attive in questa schermata (watermark dinamico con identità/IP/timestamp, blur automatico su perdita di focus, blocco copia/stampa{' '}
          <code className="font-mono">@media print</code> e lettura focalizzata riga per riga) costituiscono misure <strong>deterrenti e forensi</strong>.
        </div>

        {securityAlert && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[#8f2d1e]/40 bg-[#f9efe9] px-4 py-3 text-xs text-[#8f2d1e]">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>{securityAlert}</span>
            </div>
            <button
              type="button"
              onClick={() => setSecurityAlert(null)}
              className="font-semibold underline"
            >
              Chiudi
            </button>
          </div>
        )}

        {/* Area Chat Protetta con Watermark Forense Dinamico */}
        <div
          onCopy={(e) => blockClipboardAction(e, 'Copia')}
          onCut={(e) => blockClipboardAction(e, 'Taglio')}
          onContextMenu={(e) => blockClipboardAction(e, 'Menu contestuale')}
          className="relative min-h-[420px] select-none overflow-hidden rounded-2xl border border-[#e4dfd5] bg-white p-5"
        >
          {/* Watermark dinamico trasparente ripetuto */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 grid grid-cols-2 gap-8 overflow-hidden p-4 opacity-20 select-none sm:grid-cols-3"
          >
            {Array.from({ length: 12 }).map((_, idx) => (
              <div
                key={idx}
                className="-rotate-12 font-mono text-[10px] leading-snug font-semibold text-[#596157] whitespace-nowrap"
              >
                {watermarkLabel}
              </div>
            ))}
          </div>

          {/* Overlay Blur automatico su perdita focus / visibilitychange */}
          {isVaultObscured && (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#1f261e]/80 p-6 text-center text-[#faf8f5] backdrop-blur-md">
              <Lock className="h-10 w-10 text-[#b85d3b]" />
              <h2 className="mt-3 font-serif text-xl font-semibold">
                Schermata Oscurata per Protezione Privacy
              </h2>
              <p className="mt-1 max-w-md text-xs text-[#e4dfd5]">
                È stata rilevata una perdita di focus della finestra, cambio tab o combinazione di
                cattura schermo.
              </p>
              <button
                type="button"
                onClick={() => {
                  setWindowBlurred(false);
                  setManualPrivacyShield(false);
                }}
                className="mt-4 rounded-lg bg-[#2e5a27] px-4 py-2 text-xs font-medium text-white hover:bg-[#22441c]"
              >
                Ripristina Visione Sicura
              </button>
            </div>
          )}

          {/* Lista Messaggi Effimeri */}
          <div
            className={`relative z-20 space-y-3 transition-all ${
              isVaultObscured ? 'blur-xl opacity-10' : ''
            }`}
          >
            {appState.secureVaultMessages.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <Flame className="h-8 w-8 text-[#b85d3b]" />
                <p className="mt-2 text-sm font-medium text-[#1f261e]">
                  Tutti i messaggi effimeri si sono autodistrutti.
                </p>
                <p className="mt-1 text-xs text-[#596157]">
                  Invia un nuovo messaggio protetto qui sotto o carica un thread dimostrativo.
                </p>
                <button
                  type="button"
                  onClick={handleLoadDemoThread}
                  className="mt-3 rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-1.5 text-xs font-medium text-[#1f261e] hover:bg-[#f3efe8]"
                >
                  Carica thread effimero demo (90s)
                </button>
              </div>
            ) : (
              appState.secureVaultMessages.map((msg) => {
                const remainingSec = Math.max(
                  0,
                  Math.ceil((new Date(msg.expiresAt).getTime() - nowMs) / 1000)
                );
                const isFocusedLine = activeFocusedMsgId === msg.id;
                const shouldBlurLine = focusedReadingMode && !isFocusedLine;

                return (
                  <div
                    key={msg.id}
                    tabIndex={0}
                    onMouseEnter={() => setActiveFocusedMsgId(msg.id)}
                    onMouseLeave={() => setActiveFocusedMsgId(null)}
                    onFocus={() => setActiveFocusedMsgId(msg.id)}
                    onClick={() =>
                      setActiveFocusedMsgId((prev) => (prev === msg.id ? null : msg.id))
                    }
                    className={`cursor-pointer rounded-xl border p-4 transition-all ${
                      shouldBlurLine
                        ? 'border-[#e4dfd5] bg-[#faf8f5]/60 opacity-40 blur-md'
                        : 'border-[#e4dfd5] bg-[#faf8f5]/95'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[#1f261e]">{msg.senderName}</span>
                        <span className="rounded bg-[#eef3ec] px-2 py-0.5 text-[11px] font-medium text-[#2e5a27]">
                          {msg.senderRole.toUpperCase()} · {msg.structureId}
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded bg-[#f9efe9] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#94482c] tabular-nums">
                        <Clock className="h-3 w-3" />
                        Autodistruzione tra {remainingSec}s
                      </span>
                    </div>

                    <p className="mt-2 text-sm leading-relaxed text-[#1f261e]">{msg.content}</p>
                    {focusedReadingMode && shouldBlurLine && (
                      <span className="mt-1 block text-[10px] text-[#596157]">
                        Passa sopra o clicca per leggere questa riga
                      </span>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Composizione messaggio effimero */}
        <form
          onSubmit={handleSend}
          className="flex flex-col gap-3 rounded-xl border border-[#e4dfd5] bg-white p-4 sm:flex-row sm:items-center"
        >
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Scrivi messaggio riservato per Direttivo e Titolari..."
            className="flex-1 rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
          />
          <div className="flex items-center gap-2">
            <select
              value={ttlSeconds}
              onChange={(e) => setTtlSeconds(Number(e.target.value))}
              aria-label="Durata autodistruzione TTL"
              className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2.5 py-2 text-xs font-medium"
            >
              <option value={30}>TTL 30 sec</option>
              <option value={60}>TTL 60 sec</option>
              <option value={90}>TTL 90 sec</option>
              <option value={180}>TTL 3 min</option>
            </select>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2e5a27] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#22441c]"
            >
              <Send className="h-4 w-4" />
              Invia Effimero
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
