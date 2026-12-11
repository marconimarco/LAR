import React, { useState } from 'react';
import { AlertCircle, Compass, Send } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AISupervisionPanel } from '../components/ai/AISupervisionPanel';
import { useLar } from '../context/LarContext';
import { MENU_DISHES } from '../data/seedData';
import { callAI, type SupportedLang } from '../services/aiService';

interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  promptUsed?: string;
  source?: 'gemini' | 'fallback';
  notice?: string | null;
}

const LANG_OPTIONS: Array<{ code: SupportedLang; label: string }> = [
  { code: 'it', label: 'Italiano' },
  { code: 'en', label: 'English' },
  { code: 'de', label: 'Deutsch' },
  { code: 'fr', label: 'Français' },
];

const QUICK_PROMPTS: Record<SupportedLang, string[]> = {
  it: [
    'Cerco un agriturismo vicino a Bologna con cucina senza glutine',
    'Dove posso fare Workation con Wi-Fi veloce tra i vigneti?',
    'Percorso cicloturismo con colonnina e-bike e trasporto bagagli',
    'Degustazione di Parmigiano Vacche Rosse o Lambrusco',
  ],
  en: [
    'Farmhouse near Bologna with gluten-free dining options',
    'Best agriturismo for vineyard workation with fast Wi-Fi',
    'E-bike charging route with luggage transfer in Emilia-Romagna',
  ],
  de: [
    'Bauernhof bei Bologna mit glutenfreier Küche',
    'Workation zwischen Weinbergen mit schnellem WLAN',
  ],
  fr: [
    'Agritourisme près de Bologne avec options sans gluten',
    'Séjour workation dans les vignes avec Wi-Fi rapide',
  ],
};

export const ConciergePage: React.FC = () => {
  const { appState, isOnline } = useLar();
  const [lang, setLang] = useState<SupportedLang>('it');
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'assistant',
      text: 'Benvenuto in L.A.R. Smart Network. Posso consigliarti gli agriturismi dell’Emilia-Romagna in base a zona, allergeni nel menù, postazioni Workation con vista, esperienze rurali e tappe cicloturistiche. Come posso aiutarti?',
    },
  ]);

  const buildLocalConciergeReply = (query: string, currentLang: SupportedLang): string => {
    const q = query.toLowerCase();
    const matchedStructures = appState.agriturismi.filter((a) => {
      if (q.includes('bologna') || q.includes('bo')) return a.province === 'BO';
      if (q.includes('modena') || q.includes('lambrusco') || q.includes('aceto')) return a.province === 'MO';
      if (q.includes('ferrara') || q.includes('reno') || q.includes('argenta')) return a.province === 'FE';
      if (q.includes('ravenna') || q.includes('brisighella') || q.includes('olio')) return a.province === 'RA';
      if (q.includes('parma') || q.includes('parmigiano') || q.includes('fidenza')) return a.province === 'PR';
      if (q.includes('piacenza') || q.includes('gravel') || q.includes('gutturnio')) return a.province === 'PC';
      if (q.includes('workation') || q.includes('wifi') || q.includes('wi-fi') || q.includes('wlan') || q.includes('smart working')) {
        return a.workation.enabled;
      }
      if (q.includes('bike') || q.includes('bici') || q.includes('ciclo') || q.includes('bagagli')) {
        return a.ebikeCharging && a.luggageTransferHub;
      }
      if (q.includes('glutine') || q.includes('gluten') || q.includes('allerg') || q.includes('lattosio') || q.includes('lactose')) {
        return a.allergenOptions.some((opt) => opt.toLowerCase().includes('glutine') || opt.toLowerCase().includes('lattosio'));
      }
      return false;
    });

    const picks = matchedStructures.length > 0 ? matchedStructures.slice(0, 3) : appState.agriturismi.slice(0, 3);
    const dishHint = MENU_DISHES.find((d) =>
      q.includes('glutine') || q.includes('gluten') ? !d.allergens.includes('Glutine') : true
    );

    const listText = picks
      .map(
        (s) =>
          `• ${s.name} (${s.municipality}): ${s.specialties.slice(0, 2).join(', ')} — € ${s.pricePerNightEur}/notte${
            s.workation.enabled ? ` · Workation ${s.workation.downloadMbps} Mbps (€ ${s.workation.weekdayPriceEur}/notte infrasettimanale)` : ''
          }${s.ebikeCharging ? ' · Ricarica e-bike disponibile' : ''}.`
      )
      .join('\n');

    if (currentLang === 'en') {
      return `Recommended L.A.R. structures in Emilia-Romagna:\n${listText}\n\nDietary note: ${picks[0].allergenOptions.join(' · ')}. Suggested dish: ${dishHint?.title.en ?? ''}.`;
    }
    if (currentLang === 'de') {
      return `Empfohlene L.A.R.-Betriebe in der Emilia-Romagna:\n${listText}\n\nAllergen-Hinweis: ${picks[0].allergenOptions.join(' · ')}. Empfohlenes Gericht: ${dishHint?.title.de ?? ''}.`;
    }
    if (currentLang === 'fr') {
      return `Établissements L.A.R. recommandés en Émilie-Romagne :\n${listText}\n\nNote allergènes : ${picks[0].allergenOptions.join(' · ')}. Plat suggéré : ${dishHint?.title.fr ?? ''}.`;
    }
    return `Strutture L.A.R. consigliate in Emilia-Romagna:\n${listText}\n\nAttenzione allergeni: ${picks[0].allergenOptions.join(' · ')}. Piatto consigliato dal Menù QR: ${dishHint?.title.it ?? ''}.`;
  };

  const sendPrompt = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || isLoading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    const networkSummary = appState.agriturismi
      .map(
        (a) =>
          `${a.name} (${a.municipality}, €${a.pricePerNightEur}/notte, specialità: ${a.specialties.join(', ')}, allergeni: ${a.allergenOptions.join(', ')}, workation: ${
            a.workation.enabled ? `${a.workation.downloadMbps} Mbps €${a.workation.weekdayPriceEur}` : 'no'
          }, e-bike: ${a.ebikeCharging ? 'sì' : 'no'}, navetta bagagli: ${a.luggageTransferHub ? 'sì' : 'no'})`
      )
      .join('\n');

    const result = await callAI({
      prompt: `Lingua risposta richiesta: ${lang.toUpperCase()}. Domanda del turista: "${trimmed}"`,
      systemInstruction: `Sei il Concierge multilingua 24/7 di L.A.R. – Liberi Agriturismi in Rete (Emilia-Romagna, sede San Giorgio di Piano BO). Rispondi in modo conciso, caloroso e preciso nella lingua richiesta (${lang}) usando esclusivamente queste strutture certificate:\n${networkSummary}`,
      isOnline,
      fallbackGenerator: () => buildLocalConciergeReply(trimmed, lang),
    });

    const assistantMsg: ChatMessage = {
      id: `a-${Date.now()}`,
      sender: 'assistant',
      text: result.text,
      promptUsed: trimmed,
      source: result.source,
      notice: result.notice,
    };
    setMessages((prev) => [...prev, assistantMsg]);
    setIsLoading(false);
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    void sendPrompt(input);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[#e4dfd5] pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-[#b85d3b]">
            Modulo Ospite · Assistente Territoriale 24/7
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-[#1f261e]">
            AI Concierge L.A.R. Multilingua
          </h1>
          <p className="mt-1 text-sm text-[#596157]">
            Consigli personalizzati su strutture, menù, allergeni, percorsi e-bike e postazioni Workation in Emilia-Romagna.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-xl border border-[#e4dfd5] bg-white p-1 shrink-0">
          {LANG_OPTIONS.map((opt) => (
            <button
              key={opt.code}
              type="button"
              onClick={() => setLang(opt.code)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                lang === opt.code
                  ? 'bg-[#2e5a27] text-[#faf8f5]'
                  : 'text-[#596157] hover:bg-[#f3efe8]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Suggerimenti rapidi */}
      <div className="flex flex-wrap gap-2">
        {QUICK_PROMPTS[lang].map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => void sendPrompt(q)}
            className="rounded-lg border border-[#e4dfd5] bg-white px-3 py-1.5 text-xs font-medium text-[#1f261e] transition-colors hover:border-[#2e5a27] hover:bg-[#eef3ec]"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Area Chat */}
      <div className="rounded-2xl border border-[#e4dfd5] bg-white">
        <div className="max-h-[460px] space-y-4 overflow-y-auto p-6">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${
                msg.sender === 'user' ? 'items-end' : 'items-start'
              }`}
            >
              <div
                className={`max-w-2xl rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-line ${
                  msg.sender === 'user'
                    ? 'bg-[#2e5a27] text-[#faf8f5]'
                    : 'border border-[#e4dfd5] bg-[#faf8f5] text-[#1f261e]'
                }`}
              >
                {msg.text}
              </div>
              {msg.notice && (
                <div className="mt-1.5 flex max-w-2xl items-center gap-1.5 text-xs text-[#b85d3b]">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>{msg.notice}</span>
                </div>
              )}
            </div>
          ))}
          {isLoading && (
            <div className="text-xs text-[#596157]">Elaborazione risposta Concierge L.A.R...</div>
          )}
        </div>

        {(() => {
          const latestGenerated = [...messages]
            .reverse()
            .find((m) => m.sender === 'assistant' && m.id !== 'welcome');
          if (!latestGenerated) return null;
          return (
            <div className="border-t border-[#e4dfd5] px-6 pb-4">
              <AISupervisionPanel
                module="AI Concierge 24/7"
                prompt={latestGenerated.promptUsed ?? 'Richiesta Concierge'}
                output={latestGenerated.text}
              />
            </div>
          );
        })()}

        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-3 border-t border-[#e4dfd5] bg-[#faf8f5] p-4 sm:flex-row"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Chiedi su zona, allergeni, vini, workation o percorsi e-bike..."
            aria-label="Messaggio per AI Concierge"
            className="flex-1 rounded-xl border border-[#e4dfd5] bg-white px-4 py-2.5 text-sm text-[#1f261e] focus:border-[#2e5a27] focus:outline-none"
          />
          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#2e5a27] px-5 py-2.5 text-xs font-medium text-[#faf8f5] transition-colors hover:bg-[#22441c] disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Send className="h-4 w-4" />
            Invia richiesta
          </button>
        </form>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#e4dfd5] bg-white px-5 py-4 text-xs text-[#596157]">
        <span>
          Trasparenza AI Act (Reg. UE 2024/1689): le risposte orientano l’ospite senza vincoli contrattuali automatici.
        </span>
        <Link
          to="/scopri"
          className="inline-flex items-center gap-1.5 font-semibold text-[#2e5a27] hover:underline"
        >
          <Compass className="h-4 w-4" />
          Prenota direttamente senza commissioni
        </Link>
      </div>
    </div>
  );
};
