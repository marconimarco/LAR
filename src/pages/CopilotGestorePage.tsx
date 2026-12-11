import React, { useState } from 'react';
import { AlertCircle, Check, Copy, Mail, MessageSquareQuote, Sparkles, TrendingUp } from 'lucide-react';
import { AISupervisionPanel } from '../components/ai/AISupervisionPanel';
import { useLar } from '../context/LarContext';
import { callAI } from '../services/aiService';
import type { DynamicPricingSuggestion, GuestReview } from '../types/lar';

export const CopilotGestorePage: React.FC = () => {
  const { activeProfile, appState, isOnline, saveReviewReply } = useLar();
  const canSeeFinancialPricing = activeProfile.role !== 'staff';

  const [activeTab, setActiveTab] = useState<'recensioni' | 'marketing' | 'pricing'>('recensioni');

  // Tab 1: Recensioni
  const [replyTone, setReplyTone] = useState<'cordiale' | 'professionale' | 'bilingue'>('cordiale');
  const [loadingReviewId, setLoadingReviewId] = useState<string | null>(null);
  const [reviewNotice, setReviewNotice] = useState<string | null>(null);

  // Tab 2: Social & Newsletter
  const [channel, setChannel] = useState<'social' | 'newsletter'>('social');
  const [topic, setTopic] = useState('Vendemmia & Degustazione Pignoletto sui Lieviti');
  const [marketingOutput, setMarketingOutput] = useState<string>('');
  const [marketingNotice, setMarketingNotice] = useState<string | null>(null);
  const [loadingMarketing, setLoadingMarketing] = useState(false);
  const [copiedMarketing, setCopiedMarketing] = useState(false);

  // Tab 3: Dynamic Pricing JSON
  const [seasonScenario, setSeasonScenario] = useState('Ponte Festivo & Degustazioni Invernali');
  const [pricingOutput, setPricingOutput] = useState<DynamicPricingSuggestion | null>(null);
  const [pricingRawJson, setPricingRawJson] = useState<string>('');
  const [pricingNotice, setPricingNotice] = useState<string | null>(null);
  const [loadingPricing, setLoadingPricing] = useState(false);

  const myStructure =
    appState.agriturismi.find((a) => a.id === activeProfile.structureId) ?? appState.agriturismi[0];

  const handleGenerateReviewReply = async (review: GuestReview) => {
    setLoadingReviewId(review.id);
    setReviewNotice(null);

    const toneLabel =
      replyTone === 'cordiale'
        ? 'caloroso, autentico e rurale'
        : replyTone === 'professionale'
          ? 'cortese, sintetico e professionale'
          : 'bilingue (prima nella lingua della recensione e poi breve sintesi in italiano)';

    const result = await callAI({
      prompt: `Struttura: ${myStructure.name} (${myStructure.municipality}). Recensione su ${review.platform} (${review.rating}/5) di ${review.authorName}: "${review.text}". Scrivi una risposta con tono ${toneLabel}.`,
      systemInstruction:
        'Sei l’AI Copilot di un titolare di agriturismo L.A.R. Emilia-Romagna. Scrivi una risposta pronta alla pubblicazione, ringraziando con riferimenti concreti a quanto scritto dall’ospite.',
      isOnline,
      fallbackGenerator: () => {
        if (review.text.toLowerCase().includes('sehr')) {
          return `Herzlichen Dank ${review.authorName} für Ihren Besuch bei ${myStructure.name}! Es freut uns sehr, dass Sie die Ruhe und unser Frühstück genossen haben. Ihren Hinweis zu alkoholfreien Traubensäften nehmen wir gerne für die nächste Saison auf. / Grazie di cuore per la visita!`;
        }
        return `Grazie di cuore ${review.authorName} per le belle parole su ${myStructure.name}! Siamo felici che abbiate apprezzato la nostra accoglienza e i prodotti della filiera L.A.R. Vi aspettiamo presto tra i filari a ${myStructure.municipality}.`;
      },
    });

    saveReviewReply(review.id, result.text);
    setReviewNotice(result.notice);
    setLoadingReviewId(null);
  };

  const handleGenerateMarketing = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoadingMarketing(true);
    setMarketingNotice(null);
    setCopiedMarketing(false);

    const result = await callAI({
      prompt: `Canale: ${
        channel === 'social' ? 'Post Instagram / Facebook' : 'Newsletter stagionale con oggetto email'
      }. Struttura: ${myStructure.name} (${myStructure.municipality}). Tema: "${topic}". Specialità: ${myStructure.specialties.join(', ')}. Includi invito alla prenotazione diretta senza commissioni OTA.`,
      systemInstruction:
        'Sei il copywriter della rete L.A.R. Emilia-Romagna. Tono rurale-moderno, elegante, mai eccessivo, in italiano.',
      isOnline,
      fallbackGenerator: () =>
        channel === 'social'
          ? `Tra i filari di ${myStructure.name} (${myStructure.municipality}) celebriamo: ${topic}.\n\nIn tavola e in cantina trovi ${myStructure.specialties.join(', ')}. Prenota direttamente dal nostro portale L.A.R. senza commissioni di intermediazione e accumula 5% cashback sul Passaporto Fidelity.\n\n#LAREmiliaRomagna #AgriturismoAutentico #FilieraCorta`
          : `Oggetto: Stagione in campagna a ${myStructure.name} — ${topic}\n\nGentile ospite,\nquesto mese a ${myStructure.municipality} ti aspettiamo per vivere "${topic}" insieme alle nostre produzioni (${myStructure.specialties.join(', ')}).\n\nPrenotando direttamente sul sito L.A.R. Smart Network usufruisci del 0% di commissioni OTA e del 5% di cashback spendibile in tutta la rete.\n\nA presto,\n${myStructure.ownerName} · ${myStructure.name}`,
    });

    setMarketingOutput(result.text);
    setMarketingNotice(result.notice);
    setLoadingMarketing(false);
  };

  const handleGeneratePricing = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSeeFinancialPricing) return;
    setLoadingPricing(true);
    setPricingNotice(null);

    const fallbackObj: DynamicPricingSuggestion = {
      seasonLabel: seasonScenario,
      recommendedNightlyEur: seasonScenario.includes('Ponte')
        ? Math.round(myStructure.pricePerNightEur * 1.15)
        : seasonScenario.includes('Workation')
          ? myStructure.workation.weekdayPriceEur
          : myStructure.pricePerNightEur,
      workationWeekdayEur: myStructure.workation.weekdayPriceEur,
      minStayNights: seasonScenario.includes('Ponte') ? 2 : 1,
      occupancyTargetPct: 82,
      rationale: `Calibrazione basata sull’occupazione attuale (${myStructure.roomsOccupied}/${myStructure.roomsTotal} camere) e sull’azzeramento delle commissioni OTA nella rete L.A.R.`,
    };

    const result = await callAI({
      prompt: `Struttura: ${myStructure.name} (${myStructure.municipality}), tariffa base €${myStructure.pricePerNightEur}, tariffa workation €${myStructure.workation.weekdayPriceEur}, occupazione ${myStructure.roomsOccupied}/${myStructure.roomsTotal}. Scenario: "${seasonScenario}". Restituisci ESCLUSIVAMENTE un oggetto JSON con chiavi: seasonLabel (string), recommendedNightlyEur (number), workationWeekdayEur (number), minStayNights (number), occupancyTargetPct (number), rationale (string).`,
      systemInstruction:
        'Sei un consulente di revenue management rurale per agriturismi L.A.R. Rispondi esclusivamente in JSON valido.',
      isOnline,
      responseMimeType: 'application/json',
      fallbackGenerator: () => JSON.stringify(fallbackObj, null, 2),
    });

    try {
      const parsed = JSON.parse(result.text) as DynamicPricingSuggestion;
      setPricingOutput(parsed);
      setPricingRawJson(JSON.stringify(parsed, null, 2));
    } catch {
      setPricingOutput(fallbackObj);
      setPricingRawJson(JSON.stringify(fallbackObj, null, 2));
    }
    setPricingNotice(result.notice);
    setLoadingPricing(false);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#e4dfd5] pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-[#b85d3b]">
            Modulo B · Assistente Gestione Struttura ({myStructure.name})
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-[#1f261e]">
            AI Copilot Gestore
          </h1>
          <p className="mt-1 text-sm text-[#596157]">
            Bozze di risposta alle recensioni, contenuti stagionali e suggerimenti tariffari con supervisione umana.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[#e4dfd5] bg-white p-1 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('recensioni')}
            className={`rounded-lg px-3 py-2 text-xs font-medium whitespace-nowrap ${
              activeTab === 'recensioni' ? 'bg-[#2e5a27] text-[#faf8f5]' : 'text-[#596157]'
            }`}
          >
            Risposte Recensioni
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('marketing')}
            className={`rounded-lg px-3 py-2 text-xs font-medium whitespace-nowrap ${
              activeTab === 'marketing' ? 'bg-[#2e5a27] text-[#faf8f5]' : 'text-[#596157]'
            }`}
          >
            Post Social &amp; Newsletter
          </button>
          {canSeeFinancialPricing && (
            <button
              type="button"
              onClick={() => setActiveTab('pricing')}
              className={`rounded-lg px-3 py-2 text-xs font-medium whitespace-nowrap ${
                activeTab === 'pricing' ? 'bg-[#2e5a27] text-[#faf8f5]' : 'text-[#596157]'
              }`}
            >
              Dynamic Pricing JSON
            </button>
          )}
        </div>
      </div>

      {/* Tab 1: Recensioni */}
      {activeTab === 'recensioni' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#e4dfd5] bg-white p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-[#1f261e]">
              <MessageSquareQuote className="h-4 w-4 text-[#2e5a27]" />
              <span>Tono risposta desiderato:</span>
            </div>
            <div className="flex gap-1.5">
              {(['cordiale', 'professionale', 'bilingue'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setReplyTone(t)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize ${
                    replyTone === t
                      ? 'bg-[#2e5a27] text-[#faf8f5]'
                      : 'border border-[#e4dfd5] bg-[#faf8f5] text-[#596157]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {reviewNotice && (
            <div className="flex items-center gap-2 rounded-xl border border-[#b85d3b]/30 bg-[#f9efe9] p-3.5 text-xs text-[#94482c]">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{reviewNotice}</span>
            </div>
          )}

          <div className="space-y-4">
            {appState.reviews.map((rev) => (
              <article
                key={rev.id}
                className="rounded-2xl border border-[#e4dfd5] bg-white p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs text-[#596157]">
                    <span className="font-semibold text-[#b85d3b]">{rev.platform}</span>
                    <span aria-hidden="true"> · </span>
                    <span className="font-medium text-[#1f261e]">{rev.authorName}</span>
                    <span aria-hidden="true"> · </span>
                    <span className="font-mono tabular-nums">{rev.rating}/5</span>
                    <span aria-hidden="true"> · </span>
                    <span>{rev.dateLabel}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleGenerateReviewReply(rev)}
                    disabled={loadingReviewId === rev.id}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#2e5a27] px-3.5 py-1.5 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c] disabled:opacity-50"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {loadingReviewId === rev.id ? 'Generazione...' : 'Genera bozza risposta'}
                  </button>
                </div>

                <p className="mt-3 text-sm leading-relaxed text-[#1f261e]">“{rev.text}”</p>

                {rev.replyDraft !== undefined && (
                  <div className="mt-4 space-y-2 border-t border-[#e4dfd5] pt-4">
                    <label className="block text-xs font-semibold text-[#2e5a27]">
                      Bozza modificabile (revisione umana prima dell’invio):
                    </label>
                    <textarea
                      rows={3}
                      value={rev.replyDraft}
                      onChange={(e) => saveReviewReply(rev.id, e.target.value)}
                      className="w-full rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-3 text-sm text-[#1f261e]"
                    />
                    <AISupervisionPanel
                      module="AI Copilot Recensioni"
                      prompt={`Risposta recensione ${rev.platform} di ${rev.authorName}: ${rev.text}`}
                      output={rev.replyDraft}
                      onDecisionSaved={(record) => {
                        if (record.decision === 'edited' && record.finalOutput) {
                          saveReviewReply(rev.id, record.finalOutput);
                        }
                      }}
                    />
                  </div>
                )}
              </article>
            ))}
          </div>
        </div>
      )}

      {/* Tab 2: Social & Newsletter */}
      {activeTab === 'marketing' && (
        <div className="grid gap-8 lg:grid-cols-12">
          <form
            onSubmit={handleGenerateMarketing}
            className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-5"
          >
            <div className="flex items-center gap-2 border-b border-[#e4dfd5] pb-3">
              <Mail className="h-4 w-4 text-[#b85d3b]" />
              <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
                Generatore Contenuti Stagionali
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setChannel('social')}
                className={`rounded-lg border py-2 text-xs font-medium ${
                  channel === 'social'
                    ? 'border-[#2e5a27] bg-[#eef3ec] text-[#2e5a27]'
                    : 'border-[#e4dfd5] bg-[#faf8f5] text-[#596157]'
                }`}
              >
                Post Social
              </button>
              <button
                type="button"
                onClick={() => setChannel('newsletter')}
                className={`rounded-lg border py-2 text-xs font-medium ${
                  channel === 'newsletter'
                    ? 'border-[#2e5a27] bg-[#eef3ec] text-[#2e5a27]'
                    : 'border-[#e4dfd5] bg-[#faf8f5] text-[#596157]'
                }`}
              >
                Newsletter
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1f261e]">
                Argomento o iniziativa stagionale
              </label>
              <input
                required
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={loadingMarketing}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#2e5a27] px-4 py-2.5 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c]"
            >
              <Sparkles className="h-4 w-4" />
              {loadingMarketing ? 'Creazione bozza...' : 'Genera testo con AI'}
            </button>
          </form>

          <div className="rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-7">
            <div className="flex items-center justify-between border-b border-[#e4dfd5] pb-3">
              <h3 className="font-serif text-lg font-semibold text-[#1f261e]">
                Anteprima testo generato
              </h3>
              {marketingOutput && (
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(marketingOutput);
                    setCopiedMarketing(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-1.5 text-xs font-medium text-[#1f261e]"
                >
                  {copiedMarketing ? (
                    <Check className="h-3.5 w-3.5 text-[#2e5a27]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copiedMarketing ? 'Copiato' : 'Copia testo'}
                </button>
              )}
            </div>

            {marketingNotice && (
              <p className="mt-3 flex items-center gap-1.5 text-xs text-[#b85d3b]">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{marketingNotice}</span>
              </p>
            )}

            <textarea
              rows={9}
              value={marketingOutput}
              onChange={(e) => setMarketingOutput(e.target.value)}
              placeholder="Scegli il formato e avvia la generazione per ottenere una bozza pronta da rivedere..."
              className="mt-4 w-full rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-4 text-sm leading-relaxed text-[#1f261e]"
            />
            {marketingOutput && (
              <AISupervisionPanel
                module="AI Copilot Marketing"
                prompt={`${channel}: ${topic}`}
                output={marketingOutput}
                onDecisionSaved={(record) => {
                  if (record.decision === 'edited' && record.finalOutput) {
                    setMarketingOutput(record.finalOutput);
                  }
                }}
              />
            )}
          </div>
        </div>
      )}

      {/* Tab 3: Dynamic Pricing JSON (solo Admin e Associato) */}
      {activeTab === 'pricing' && canSeeFinancialPricing && (
        <div className="grid gap-8 lg:grid-cols-12">
          <form
            onSubmit={handleGeneratePricing}
            className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-5"
          >
            <div className="flex items-center gap-2 border-b border-[#e4dfd5] pb-3">
              <TrendingUp className="h-4 w-4 text-[#2e5a27]" />
              <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
                Analisi Dynamic Pricing (JSON)
              </h2>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1f261e]">
                Scenario stagionale / domanda
              </label>
              <select
                value={seasonScenario}
                onChange={(e) => setSeasonScenario(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
              >
                <option value="Ponte Festivo & Degustazioni Invernali">
                  Ponte Festivo &amp; Degustazioni Invernali
                </option>
                <option value="Settimana Workation Infrasettimanale">
                  Settimana Workation Infrasettimanale
                </option>
                <option value="Alta Stagione Vendemmia & Fiere Bologna">
                  Alta Stagione Vendemmia &amp; Fiere Bologna
                </option>
                <option value="Bassa Stagione Campagna Quieta">
                  Bassa Stagione Campagna Quieta
                </option>
              </select>
            </div>

            <div className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-3.5 text-xs text-[#596157]">
              Struttura: <strong className="text-[#1f261e]">{myStructure.name}</strong> · Tariffa attuale{' '}
              <span className="font-mono tabular-nums">€ {myStructure.pricePerNightEur}</span> · Occupazione{' '}
              <span className="font-mono tabular-nums">
                {myStructure.roomsOccupied}/{myStructure.roomsTotal}
              </span>
            </div>

            <button
              type="submit"
              disabled={loadingPricing}
              className="w-full rounded-lg bg-[#2e5a27] px-4 py-2.5 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c]"
            >
              {loadingPricing ? 'Calcolo JSON...' : 'Genera proposta tariffaria JSON'}
            </button>
          </form>

          <div className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-7">
            <h3 className="font-serif text-lg font-semibold text-[#1f261e]">
              Output JSON Strutturato &amp; Supervisione Umana
            </h3>

            {pricingNotice && (
              <p className="flex items-center gap-1.5 text-xs text-[#b85d3b]">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{pricingNotice}</span>
              </p>
            )}

            {pricingOutput ? (
              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-3.5">
                    <p className="text-xs text-[#596157]">Tariffa Camera Consigliata</p>
                    <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-[#2e5a27]">
                      € {pricingOutput.recommendedNightlyEur}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-3.5">
                    <p className="text-xs text-[#596157]">Workation Infrasettimanale</p>
                    <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-[#1f261e]">
                      € {pricingOutput.workationWeekdayEur}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-3.5">
                    <p className="text-xs text-[#596157]">Target Occupazione</p>
                    <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-[#b85d3b]">
                      {pricingOutput.occupancyTargetPct}%
                    </p>
                  </div>
                </div>
                <p className="text-sm text-[#1f261e]">{pricingOutput.rationale}</p>
                <pre className="overflow-x-auto rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-4 font-mono text-xs text-[#1f261e]">
                  {pricingRawJson}
                </pre>
                <AISupervisionPanel
                  module="AI Copilot Dynamic Pricing"
                  prompt={`${myStructure.name} · ${seasonScenario}`}
                  output={pricingRawJson}
                />
              </div>
            ) : (
              <p className="text-sm text-[#596157]">
                Seleziona uno scenario e avvia l’analisi per ricevere una raccomandazione tariffaria in JSON strutturato (nessuna modifica automatica ai prezzi senza tua conferma).
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
