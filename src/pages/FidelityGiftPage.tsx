import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, Gift, Info } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { QRCodeBlock } from '../components/ui/QRCodeBlock';
import { useLar } from '../context/LarContext';
import type { GiftCard } from '../types/lar';
import { withBasePath } from '../utils/assetUrl';

function extractGiftCode(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      const parsed = new URL(trimmed);
      const codeParam = parsed.searchParams.get('code');
      if (codeParam) return codeParam.trim().toUpperCase();
    }
  } catch {
    // Non è un URL completo
  }
  const upper = trimmed.toUpperCase();
  if (upper.startsWith('LAR-GIFT:')) {
    return (upper.split(':')[1] ?? upper).trim();
  }
  return upper;
}

export const FidelityGiftPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { activeProfile, appState, issueGiftCard, redeemGiftCardToFidelity } = useLar();
  const canIssueGiftCard = activeProfile.role === 'admin' || activeProfile.role === 'member';

  const [amountEur, setAmountEur] = useState(100);
  const [recipientName, setRecipientName] = useState('');
  const [senderName, setSenderName] = useState(activeProfile.fullName);
  const [message, setMessage] = useState('Buon soggiorno autentico nella rete L.A.R.!');
  const [giftFeedback, setGiftFeedback] = useState<string | null>(null);
  const [lastIssuedGiftCard, setLastIssuedGiftCard] = useState<GiftCard | null>(null);

  const [redeemCode, setRedeemCode] = useState<string>(() => searchParams.get('code') ?? '');
  const [redeemStatus, setRedeemStatus] = useState<{ ok: boolean; message: string } | null>(
    null
  );

  useEffect(() => {
    const paramCode = searchParams.get('code');
    if (paramCode) {
      setRedeemCode(paramCode.trim().toUpperCase());
    }
  }, [searchParams]);

  useEffect(() => {
    setSenderName(activeProfile.fullName);
  }, [activeProfile.fullName]);

  const handleIssueGiftCard = (event: React.FormEvent) => {
    event.preventDefault();
    if (!canIssueGiftCard || !recipientName.trim()) return;
    const issued = issueGiftCard({
      amountEur,
      recipientName: recipientName.trim(),
      senderName: senderName.trim() || activeProfile.fullName,
      message: message.trim(),
    });
    setRecipientName('');
    setLastIssuedGiftCard(issued);
    setGiftFeedback(
      `Gift Card ${issued.code} da € ${issued.amountEur} emessa per ${issued.recipientName}. Consegna il QR o il codice all’ospite.`
    );
  };

  const handleRedeem = (event: React.FormEvent) => {
    event.preventDefault();
    const extracted = extractGiftCode(redeemCode);
    if (!extracted) {
      setRedeemStatus({
        ok: false,
        message: 'Inserisci un codice Gift Card valido prima di convertire il saldo.',
      });
      return;
    }
    const res = redeemGiftCardToFidelity(extracted);
    setRedeemStatus(res);
    if (res.ok) {
      setRedeemCode('');
    }
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-[#e4dfd5] pb-5">
        <p className="text-xs font-medium text-[#b85d3b]">
          Vantaggi Circolari · Utilizzabili in tutte le strutture L.A.R. dell’Emilia-Romagna
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold text-[#1f261e]">
          Passaporto Fidelity L.A.R. &amp; Gift Card
        </h1>
        <p className="mt-1 text-sm text-[#596157]">
          Accumula il 5% di cashback su prenotazioni dirette, acquisti in Bottega e adozioni rurali, oppure riscatta una Gift Card emessa dall’agriturismo o dal Consorzio.
        </p>
      </div>

      {/* Passaporto Fidelity */}
      <section className="grid items-center gap-6 rounded-2xl border border-[#2e5a27]/30 bg-white p-6 sm:p-8 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-8">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#2e5a27]">
            <Award className="h-4 w-4" />
            <span>Passaporto Fidelity L.A.R. · {appState.fidelity.tierLabel}</span>
          </div>
          <h2 className="font-serif text-2xl font-semibold text-[#1f261e]">
            Saldo cashback spendibile:{' '}
            <span className="font-mono tabular-nums text-[#2e5a27]">
              € {appState.fidelity.balanceEur.toFixed(2)}
            </span>
          </h2>
          <p className="font-mono text-xs text-[#596157]">
            Codice tessera digitale: {appState.fidelity.passportCode}
          </p>

          <form onSubmit={handleRedeem} className="mt-4 flex flex-col gap-2 pt-2 sm:flex-row">
            <input
              type="text"
              value={redeemCode}
              onChange={(e) => setRedeemCode(e.target.value)}
              placeholder="Inserisci il codice Gift Card ricevuto"
              aria-label="Codice Gift Card da riscattare"
              className="flex-1 rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 font-mono text-xs uppercase"
            />
            <button
              type="submit"
              disabled={!redeemCode.trim()}
              className="rounded-lg bg-[#2e5a27] px-4 py-2 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c] disabled:opacity-50 whitespace-nowrap"
            >
              Converti Gift Card in saldo
            </button>
          </form>

          {redeemStatus && (
            <p
              className={`text-xs font-medium ${
                redeemStatus.ok ? 'text-[#2e5a27]' : 'text-[#b85d3b]'
              }`}
            >
              {redeemStatus.message}
            </p>
          )}
        </div>

        <div className="flex flex-col items-center lg:col-span-4 lg:items-end">
          <p className="mb-2 text-[11px] font-medium text-[#596157]">
            QR Tessera Personale Fidelity
          </p>
          <QRCodeBlock
            value={`${window.location.origin}${withBasePath('fidelity-gift')}`}
            size={160}
            label={appState.fidelity.passportCode}
            downloadFileName={`lar-fidelity-${appState.fidelity.passportCode}.png`}
          />
        </div>
      </section>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Emissione Gift Card (riservata ad Admin e Titolare Agriturismo) */}
        {canIssueGiftCard ? (
          <form
            onSubmit={handleIssueGiftCard}
            className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-5"
          >
            <div className="flex items-center gap-2 border-b border-[#e4dfd5] pb-3">
              <Gift className="h-4 w-4 text-[#b85d3b]" />
              <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
                Emetti una Gift Card L.A.R. (Titolare / Admin)
              </h2>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {[50, 100, 150, 250].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setAmountEur(val)}
                  className={`rounded-lg border py-2 font-mono text-xs font-semibold tabular-nums ${
                    amountEur === val
                      ? 'border-[#2e5a27] bg-[#eef3ec] text-[#2e5a27]'
                      : 'border-[#e4dfd5] bg-[#faf8f5] text-[#596157]'
                  }`}
                >
                  € {val}
                </button>
              ))}
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Destinatario</label>
              <input
                required
                type="text"
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder="Nome di chi riceve il regalo"
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Mittente / Struttura</label>
              <input
                required
                type="text"
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Dedica personale</label>
              <textarea
                rows={2}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
              />
            </div>

            {giftFeedback && (
              <div className="flex items-start gap-2 rounded-lg bg-[#eef3ec] p-3 text-xs text-[#2e5a27]">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{giftFeedback}</span>
              </div>
            )}

            {lastIssuedGiftCard && (
              <div className="flex flex-col items-center gap-2 rounded-xl border border-[#2e5a27]/30 bg-[#faf8f5] p-4 text-center">
                <p className="text-xs font-semibold text-[#2e5a27]">
                  QR Code Univoco Nuova Gift Card (€ {lastIssuedGiftCard.amountEur})
                </p>
                <QRCodeBlock
                  key={lastIssuedGiftCard.id}
                  value={`${window.location.origin}${withBasePath(
                    `fidelity-gift?code=${encodeURIComponent(lastIssuedGiftCard.code)}`
                  )}`}
                  size={160}
                  label={lastIssuedGiftCard.code}
                  downloadFileName={`gift-card-${lastIssuedGiftCard.code}.png`}
                />
              </div>
            )}

            <button
              type="submit"
              className="w-full rounded-lg bg-[#b85d3b] px-4 py-2.5 text-xs font-medium text-[#faf8f5] hover:bg-[#94482c]"
            >
              Emetti Gift Card (€ {amountEur})
            </button>
          </form>
        ) : (
          <div className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-5">
            <div className="flex items-center gap-2 border-b border-[#e4dfd5] pb-3">
              <Info className="h-4 w-4 text-[#2e5a27]" />
              <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
                Come funzionano le Gift Card L.A.R.
              </h2>
            </div>
            <p className="text-xs leading-relaxed text-[#596157]">
              Le Gift Card vengono emesse esclusivamente dai titolari degli agriturismi associati o dalla sede consortile L.A.R. al momento dell’acquisto.
            </p>
            <p className="text-xs leading-relaxed text-[#596157]">
              Se hai ricevuto una Gift Card cartacea o digitale via QR Code, inserisci il codice nella casella in alto per convertire il credito sul tuo Passaporto Fidelity e utilizzarlo in tutta la rete.
            </p>
          </div>
        )}

        {/* Movimenti Fidelity & Gift Cards Attive */}
        <div className="space-y-6 lg:col-span-7">
          <div className="rounded-2xl border border-[#e4dfd5] bg-white p-6">
            <h3 className="font-serif text-lg font-semibold text-[#1f261e]">
              Movimenti Passaporto Fidelity
            </h3>
            <div className="mt-4 divide-y divide-[#e4dfd5]">
              {appState.fidelity.movements.slice(0, 6).map((mov) => (
                <div key={mov.id} className="flex items-center justify-between py-2.5 text-xs">
                  <div>
                    <p className="font-medium text-[#1f261e]">{mov.label}</p>
                    <p className="text-[#596157] tabular-nums">
                      {new Date(mov.createdAt).toLocaleDateString('it-IT')}
                    </p>
                  </div>
                  <span
                    className={`font-mono font-semibold tabular-nums ${
                      mov.kind === 'accredito' ? 'text-[#2e5a27]' : 'text-[#b85d3b]'
                    }`}
                  >
                    {mov.kind === 'accredito' ? '+' : '-'} € {mov.amountEur.toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-[#e4dfd5] bg-white p-6">
            <h3 className="font-serif text-lg font-semibold text-[#1f261e]">
              Gift Card emesse in rete
            </h3>
            <div className="mt-4 space-y-4">
              {appState.giftCards.map((gc) => (
                <div
                  key={gc.id}
                  className="flex flex-col justify-between gap-4 rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-4 sm:flex-row sm:items-center"
                >
                  <div className="space-y-1">
                    <p className="font-mono text-xs font-semibold text-[#b85d3b]">{gc.code}</p>
                    <p className="text-sm font-medium text-[#1f261e]">
                      Per: {gc.recipientName} · Da: {gc.senderName}
                    </p>
                    <p className="text-xs text-[#596157]">{gc.message}</p>
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <span className="font-mono text-base font-semibold tabular-nums text-[#1f261e]">
                        € {gc.remainingEur} / € {gc.amountEur}
                      </span>
                      <span className="text-xs text-[#596157]">
                        {gc.remainingEur > 0 ? 'Spendibile' : 'Riscattata'}
                      </span>
                      {gc.remainingEur > 0 && (
                        <button
                          type="button"
                          onClick={() => setRedeemCode(gc.code)}
                          className="rounded border border-[#2e5a27]/30 bg-white px-2.5 py-1 text-[11px] font-medium text-[#2e5a27] hover:bg-[#eef3ec]"
                        >
                          Usa per riscatto
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="shrink-0 self-center sm:self-auto">
                    <QRCodeBlock
                      key={gc.id}
                      value={`${window.location.origin}${withBasePath(
                        `fidelity-gift?code=${encodeURIComponent(gc.code)}`
                      )}`}
                      size={120}
                      label={gc.code}
                      downloadFileName={`gift-card-${gc.code}.png`}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
