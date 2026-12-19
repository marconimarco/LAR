import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarPlus,
  Check,
  Copy,
  FileText,
  Mail,
  MessageSquareQuote,
  Send,
  Sparkles,
  Trash2,
  TrendingUp,
  Upload,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { AISupervisionPanel } from '../components/ai/AISupervisionPanel';
import { useLar } from '../context/LarContext';
import { callAI, type SupportedLang } from '../services/aiService';
import type {
  CopilotDocTopicType,
  DynamicPricingSuggestion,
  FarmEvent,
  GuestReview,
} from '../types/lar';

function isProbablyItalian(text: string): boolean {
  const lower = text.toLowerCase();
  const italianMarkers = [
    'soggiorno',
    'agriturismo',
    'camere',
    'colazione',
    'ottimo',
    'eccellente',
    'cantina',
    'senza glutine',
    'consigliat',
    'piatto',
    'vigneti',
    'grazie',
    'accoglienza',
    'molto',
    'anche',
  ];
  return italianMarkers.some((m) => lower.includes(m));
}

export const CopilotGestorePage: React.FC = () => {
  const {
    activeProfile,
    ownedStructures,
    appState,
    isOnline,
    saveReviewReply,
    addCopilotDoc,
    deleteCopilotDoc,
    addFarmEvent,
  } = useLar();
  const canSeeFinancialPricing = activeProfile.role !== 'staff';

  const [activeTab, setActiveTab] = useState<'recensioni' | 'marketing' | 'pricing'>('recensioni');

  // Regola linguistica automatica IT -> IT / Altra lingua -> EN
  const [languageMode, setLanguageMode] = useState<'auto_it_en' | 'solo_it'>('auto_it_en');
  const [loadingReviewId, setLoadingReviewId] = useState<string | null>(null);
  const [reviewNotice, setReviewNotice] = useState<string | null>(null);

  // Gestione documenti RAG per Agriturismo o Evento
  const [docTopicType, setDocTopicType] = useState<CopilotDocTopicType>('agriturismo');
  const [docTargetName, setDocTargetName] = useState<string>(
    appState.agriturismi[0]?.name ?? 'Podere San Giorgio'
  );
  const [docTitle, setDocTitle] = useState<string>('');
  const [docContent, setDocContent] = useState<string>('');
  const [docFileName, setDocFileName] = useState<string | null>(null);
  const [docNotice, setDocNotice] = useState<string | null>(null);

  // Creazione rapida Evento direttamente da AI Copilot Gestore
  const [showNewEventForm, setShowNewEventForm] = useState(false);
  const [newEventTitle, setNewEventTitle] = useState('');
  const [newEventDateLabel, setNewEventDateLabel] = useState('Domenica 21 Dic · 16:00');
  const [newEventCategory, setNewEventCategory] =
    useState<FarmEvent['category']>('Degustazione');
  const [newEventSeats, setNewEventSeats] = useState(14);
  const [newEventPrice, setNewEventPrice] = useState(28);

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

  // Simulatore Test Live AI Concierge 24/7 direttamente in pagina Gestore
  const [conciergeTestLang, setConciergeTestLang] = useState<SupportedLang>('it');
  const [conciergeTestQuery, setConciergeTestQuery] = useState(
    'Quali orari di check-in, degustazioni o opzioni senza glutine offrite?'
  );
  const [conciergeTestReply, setConciergeTestReply] = useState<string>('');
  const [conciergeTestNotice, setConciergeTestNotice] = useState<string | null>(null);
  const [loadingConciergeTest, setLoadingConciergeTest] = useState(false);

  const structureOptions = useMemo(
    () =>
      activeProfile.role === 'member' && ownedStructures.length > 0
        ? ownedStructures
        : appState.agriturismi,
    [activeProfile.role, appState.agriturismi, ownedStructures]
  );
  const isMemberLockedSingle = activeProfile.role === 'member' && structureOptions.length <= 1;
  const [selectedStructureId, setSelectedStructureId] = useState<string>(
    structureOptions[0]?.id ?? activeProfile.structureId ?? appState.agriturismi[0]?.id ?? ''
  );

  useEffect(() => {
    const valid = structureOptions.some((s) => s.id === selectedStructureId);
    if (!valid) {
      const nextId =
        structureOptions[0]?.id ?? activeProfile.structureId ?? appState.agriturismi[0]?.id ?? '';
      if (nextId) {
        setSelectedStructureId(nextId);
      }
    }
  }, [activeProfile.structureId, appState.agriturismi, selectedStructureId, structureOptions]);

  const myStructure =
    structureOptions.find((a) => a.id === selectedStructureId) ??
    appState.agriturismi.find((a) => a.id === selectedStructureId) ??
    appState.agriturismi[0];

  useEffect(() => {
    if (docTopicType === 'agriturismo' && myStructure?.name) {
      setDocTargetName(myStructure.name);
      setShowNewEventForm(false);
    }
  }, [docTopicType, myStructure?.name]);

  const targetOptions = useMemo(() => {
    if (docTopicType === 'agriturismo') {
      if (activeProfile.role === 'member' && structureOptions.length > 0) {
        return structureOptions.map((a) => a.name);
      }
      return appState.agriturismi.map((a) => a.name);
    }
    return appState.farmEvents.map((e) => e.title);
  }, [activeProfile.role, appState.agriturismi, appState.farmEvents, docTopicType, structureOptions]);

  const docsContextSummary = useMemo(() => {
    if (appState.copilotDocs.length === 0) return 'Nessun documento aggiuntivo caricato.';
    return appState.copilotDocs
      .map(
        (d) =>
          `[${d.topicType === 'agriturismo' ? 'Agriturismo' : 'Evento'}: ${d.targetName} — ${d.title}] ${d.content}`
      )
      .join('\n');
  }, [appState.copilotDocs]);

  const handleUploadDocFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setDocFileName(file.name);
    if (!docTitle.trim()) {
      setDocTitle(file.name.replace(/\.[^.]+$/, ''));
    }
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      setDocContent(text.slice(0, 4000));
      setDocNotice(`File "${file.name}" acquisito nel modulo: controlla il testo e premi Salva Documento.`);
    };
    reader.readAsText(file);
  };

  const handleSaveCopilotDoc = (event: React.FormEvent) => {
    event.preventDefault();
    if (!docTitle.trim() || !docContent.trim()) return;
    const saved = addCopilotDoc({
      topicType: docTopicType,
      targetName: docTargetName,
      title: docTitle,
      content: docContent,
    });
    setDocNotice(
      `Documento "${saved.title}" (${saved.topicType}: ${saved.targetName}) salvato nell’archivio AI Copilot.`
    );
    setDocTitle('');
    setDocContent('');
    setDocFileName(null);
  };

  const handleCreateInlineEvent = () => {
    if (!newEventTitle.trim() || !myStructure) return;
    const created = addFarmEvent({
      agriturismoId: myStructure.id,
      title: newEventTitle.trim(),
      dateLabel: newEventDateLabel.trim() || 'Prossimo weekend',
      category: newEventCategory,
      seatsLeft: Math.max(1, Number(newEventSeats) || 12),
      priceEur: Math.max(0, Number(newEventPrice) || 25),
    });
    setDocTopicType('evento');
    setDocTargetName(created.title);
    setShowNewEventForm(false);
    setNewEventTitle('');
    setDocNotice(
      `Evento "${created.title}" creato per ${myStructure.name} e già selezionato qui sopra: inserisci ora il contenuto informativo che l'AI userà con gli ospiti.`
    );
  };

  const handleGenerateReviewReply = async (review: GuestReview) => {
    setLoadingReviewId(review.id);
    setReviewNotice(null);

    const reviewIsIt = isProbablyItalian(review.text);
    const targetReplyLang =
      languageMode === 'solo_it' ? 'Italiano' : reviewIsIt ? 'Italiano' : 'Inglese (English)';

    const matchingDoc =
      appState.copilotDocs.find((d) => d.targetName === myStructure.name) ??
      appState.copilotDocs[0];

    const result = await callAI({
      prompt: `Struttura: ${myStructure.name} (${myStructure.municipality}). Recensione su ${review.platform} (${review.rating}/5) di ${review.authorName}: "${review.text}".
Stile obbligatorio: Cordiale e Professionale insieme (caloroso, autentico ma curato).
Regola lingua: ${
        languageMode === 'solo_it'
          ? 'Rispondi in Italiano.'
          : 'Se la recensione è scritta in italiano rispondi in Italiano; se è scritta in qualsiasi altra lingua (tedesco, inglese, francese, ecc.) rispondi interamente in Inglese.'
      } Lingua attesa per questa recensione: ${targetReplyLang}.
Documenti di riferimento caricati in archivio:\n${docsContextSummary}`,
      systemInstruction:
        'Sei l’AI Copilot di un agriturismo L.A.R. Emilia-Romagna. Usa sempre un tono cordiale e professionale e attieniti ai documenti aziendali ed eventi caricati. Se l’ospite scrive in italiano rispondi in italiano; se scrive in un’altra lingua rispondi in inglese.',
      isOnline,
      fallbackGenerator: () => {
        const docHint = matchingDoc ? ` (${matchingDoc.title})` : '';
        if (languageMode === 'auto_it_en' && !reviewIsIt) {
          return `Dear ${review.authorName}, thank you sincerely for your kind feedback about ${myStructure.name} in ${myStructure.municipality}! We are delighted you enjoyed our peaceful atmosphere and farm-to-table products${docHint}. Your suggestion is very valuable to us, and we look forward to welcoming you back soon.`;
        }
        return `Gentile ${review.authorName}, grazie di cuore per la Sua splendida recensione su ${myStructure.name}! Siamo felici che abbia apprezzato la nostra accoglienza e i prodotti della filiera L.A.R.${docHint}. La aspettiamo presto tra i filari a ${myStructure.municipality}.`;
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

    const matchingDoc =
      appState.copilotDocs.find((d) =>
        topic.toLowerCase().includes(d.targetName.toLowerCase().slice(0, 8))
      ) ?? appState.copilotDocs[0];

    const result = await callAI({
      prompt: `Canale: ${
        channel === 'social' ? 'Post Instagram / Facebook' : 'Newsletter stagionale con oggetto email'
      }. Struttura: ${myStructure.name} (${myStructure.municipality}). Tema: "${topic}". Specialità: ${myStructure.specialties.join(', ')}. Includi invito alla prenotazione diretta senza commissioni OTA. Usa tono cordiale e professionale e integra questi documenti caricati se pertinenti:\n${docsContextSummary}`,
      systemInstruction:
        'Sei il copywriter della rete L.A.R. Emilia-Romagna. Tono cordiale e professionale, elegante, basato sui documenti caricati per agriturismi ed eventi.',
      isOnline,
      fallbackGenerator: () => {
        const extra = matchingDoc ? `\n\nDettagli dal documento "${matchingDoc.title}": ${matchingDoc.content.slice(0, 180)}` : '';
        return channel === 'social'
          ? `Tra i filari di ${myStructure.name} (${myStructure.municipality}) celebriamo: ${topic}.\n\nIn tavola e in cantina trovi ${myStructure.specialties.join(', ')}.${extra}\n\nPrenota direttamente dal nostro portale L.A.R. senza commissioni OTA e accumula 5% cashback sul Passaporto Fidelity.\n\n#LAREmiliaRomagna #AgriturismoAutentico #FilieraCorta`
          : `Oggetto: Stagione in campagna a ${myStructure.name} — ${topic}\n\nGentile ospite,\nquesto mese a ${myStructure.municipality} ti aspettiamo per vivere "${topic}" insieme alle nostre produzioni (${myStructure.specialties.join(', ')}).${extra}\n\nPrenotando direttamente sul sito L.A.R. Smart Network usufruisci dello 0% di commissioni OTA e del 5% di cashback spendibile in tutta la rete.\n\nUn cordiale saluto,\n${myStructure.ownerName} · ${myStructure.name}`;
      },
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

  const handleTestConciergeWithDocs = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!conciergeTestQuery.trim() || !myStructure) return;
    setLoadingConciergeTest(true);
    setConciergeTestNotice(null);

    const structureDocs = appState.copilotDocs.filter(
      (d) =>
        d.targetName === myStructure.name ||
        d.topicType === 'evento'
    );

    const docsBlock =
      structureDocs.length > 0
        ? structureDocs.map((d) => `[${d.topicType}: ${d.targetName} - ${d.title}] ${d.content}`).join('\n')
        : 'Nessun documento caricato ancora per questa struttura.';

    const result = await callAI({
      prompt: `Lingua risposta: ${conciergeTestLang.toUpperCase()}. Domanda di prova dell'ospite rivolta a ${myStructure.name} (${myStructure.municipality}): "${conciergeTestQuery.trim()}"`,
      systemInstruction: `Sei AI Concierge 24/7 per gli ospiti dell'agriturismo "${myStructure.name}". Rispondi basandoti esclusivamente sui dati della scheda struttura (${myStructure.description}; Specialità: ${myStructure.specialties.join(', ')}; Allergeni: ${myStructure.allergenOptions.join(', ')}; Note RAG: ${myStructure.ragNotes ?? 'nessuna'}) e sui documenti caricati:\n${docsBlock}`,
      isOnline,
      fallbackGenerator: () => {
        const latestDoc = structureDocs[0];
        return `Risposta AI Concierge (${conciergeTestLang.toUpperCase()}) per ${myStructure.name}:\n• Dati struttura: € ${myStructure.pricePerNightEur}/notte, specialità ${myStructure.specialties.join(', ')}, allergeni ${myStructure.allergenOptions.join(', ')}.\n${
          myStructure.ragNotes ? `• Note RAG gestore: ${myStructure.ragNotes}\n` : ''
        }${
          latestDoc
            ? `• Dal documento caricato "${latestDoc.title}": ${latestDoc.content}`
            : '• Suggerimento: carica almeno una scheda operativa sopra per arricchire le risposte.'
        }`;
      },
    });

    setConciergeTestReply(result.text);
    setConciergeTestNotice(result.notice);
    setLoadingConciergeTest(false);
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
            Risposte bilingue automatiche in stile cordiale e professionale, basate sui documenti caricati per agriturismi ed eventi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            aria-label="Seleziona struttura attiva"
            value={myStructure.id}
            onChange={(e) => setSelectedStructureId(e.target.value)}
            disabled={isMemberLockedSingle}
            className="rounded-xl border border-[#e4dfd5] bg-white px-3 py-2 text-xs font-medium text-[#1f261e] disabled:opacity-75"
          >
            {structureOptions.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ({a.province})
              </option>
            ))}
          </select>

          <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[#e4dfd5] bg-white p-1">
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
      </div>

      {/* Archivio Documenti per Agriturismo o Evento (alimenta l'AI Copilot) */}
      <section className="rounded-2xl border border-[#e4dfd5] bg-white p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#e4dfd5] pb-3">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-[#2e5a27]" />
            <div>
              <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
                Archivio Documenti per Risposte AI (Agriturismi &amp; Eventi)
              </h2>
              <p className="text-xs text-[#596157]">
                Carica schede informative per singolo agriturismo o evento (salvate in database/cache locale della piattaforma): l’AI usa questi testi per rispondere con precisione.
              </p>
            </div>
          </div>
          <span className="font-mono text-xs text-[#2e5a27]">
            {appState.copilotDocs.length} documenti attivi
          </span>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <form onSubmit={handleSaveCopilotDoc} className="space-y-3 lg:col-span-6">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#1f261e]">Argomento documento</label>
                <div className="mt-1 grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setDocTopicType('agriturismo');
                      setDocTargetName(
                        myStructure?.name ?? appState.agriturismi[0]?.name ?? 'Podere San Giorgio'
                      );
                    }}
                    className={`rounded-lg border py-1.5 text-xs font-medium ${
                      docTopicType === 'agriturismo'
                        ? 'border-[#2e5a27] bg-[#eef3ec] text-[#2e5a27]'
                        : 'border-[#e4dfd5] bg-[#faf8f5] text-[#596157]'
                    }`}
                  >
                    Agriturismo
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDocTopicType('evento');
                      setDocTargetName(appState.farmEvents[0]?.title ?? 'Evento L.A.R.');
                    }}
                    className={`rounded-lg border py-1.5 text-xs font-medium ${
                      docTopicType === 'evento'
                        ? 'border-[#2e5a27] bg-[#eef3ec] text-[#2e5a27]'
                        : 'border-[#e4dfd5] bg-[#faf8f5] text-[#596157]'
                    }`}
                  >
                    Evento
                  </button>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs font-medium text-[#1f261e]">
                    {docTopicType === 'agriturismo' ? 'Struttura di destinazione' : 'Seleziona Evento'}
                  </label>
                  {docTopicType === 'evento' && (
                    <button
                      type="button"
                      onClick={() => setShowNewEventForm((prev) => !prev)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#b85d3b] hover:underline"
                    >
                      {showNewEventForm ? (
                        <>
                          <X className="h-3 w-3" />
                          Chiudi
                        </>
                      ) : (
                        <>
                          <CalendarPlus className="h-3 w-3" />
                          Crea nuovo evento
                        </>
                      )}
                    </button>
                  )}
                </div>
                <select
                  value={docTargetName}
                  disabled={isMemberLockedSingle && docTopicType === 'agriturismo'}
                  onChange={(e) => setDocTargetName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-1.5 text-xs disabled:opacity-75"
                >
                  {targetOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
                {docTopicType === 'evento' && (
                  <p className="mt-1 text-[11px] text-[#596157]">
                    Gli eventi si creano anche in{' '}
                    <Link to="/esperienze-ciclo" className="font-medium text-[#2e5a27] underline">
                      Esperienze &amp; Cicloturismo
                    </Link>
                    .
                  </p>
                )}
              </div>
            </div>

            {docTopicType === 'evento' && showNewEventForm && (
              <div className="rounded-xl border border-[#b85d3b]/35 bg-[#f9efe9]/70 p-3.5 space-y-2.5">
                <p className="text-xs font-semibold text-[#94482c]">
                  Nuovo Evento per {myStructure.name}
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    placeholder="Titolo nuovo evento *"
                    value={newEventTitle}
                    onChange={(e) => setNewEventTitle(e.target.value)}
                    className="rounded-lg border border-[#e4dfd5] bg-white px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Data e orario (es. Sab 27 Dic · 17:00)"
                    value={newEventDateLabel}
                    onChange={(e) => setNewEventDateLabel(e.target.value)}
                    className="rounded-lg border border-[#e4dfd5] bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div className="grid gap-2 sm:grid-cols-3">
                  <select
                    aria-label="Categoria nuovo evento"
                    value={newEventCategory}
                    onChange={(e) => setNewEventCategory(e.target.value as FarmEvent['category'])}
                    className="rounded-lg border border-[#e4dfd5] bg-white px-2.5 py-1.5 text-xs"
                  >
                    <option value="Degustazione">Degustazione</option>
                    <option value="Fattoria Didattica">Fattoria Didattica</option>
                    <option value="Raccolta Stagionale">Raccolta Stagionale</option>
                  </select>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    title="Posti disponibili"
                    value={newEventSeats}
                    onChange={(e) => setNewEventSeats(Number(e.target.value))}
                    className="rounded-lg border border-[#e4dfd5] bg-white px-2.5 py-1.5 text-xs tabular-nums"
                  />
                  <input
                    type="number"
                    min={0}
                    max={500}
                    title="Prezzo a persona €"
                    value={newEventPrice}
                    onChange={(e) => setNewEventPrice(Number(e.target.value))}
                    className="rounded-lg border border-[#e4dfd5] bg-white px-2.5 py-1.5 text-xs tabular-nums"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowNewEventForm(false)}
                    className="rounded-lg border border-[#e4dfd5] bg-white px-3 py-1.5 text-xs text-[#596157]"
                  >
                    Annulla
                  </button>
                  <button
                    type="button"
                    disabled={!newEventTitle.trim()}
                    onClick={handleCreateInlineEvent}
                    className="rounded-lg bg-[#b85d3b] px-3.5 py-1.5 text-xs font-medium text-[#faf8f5] hover:bg-[#94482c] disabled:opacity-45"
                  >
                    Crea e seleziona evento
                  </button>
                </div>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#1f261e]">Titolo scheda / documento</label>
                <input
                  type="text"
                  required
                  placeholder="Es. Regolamento Degustazioni & Orari"
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1f261e]">Carica file (.txt, .md, .csv)</label>
                <label className="mt-1 flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-[#2e5a27]/40 bg-[#faf8f5] px-3 py-2 text-xs font-medium text-[#2e5a27] hover:bg-[#eef3ec]">
                  <Upload className="h-3.5 w-3.5" />
                  <span className="truncate">
                    {docFileName ?? 'Sfoglia file testuale'}
                  </span>
                  <input
                    type="file"
                    accept=".txt,.md,.csv,text/plain"
                    onChange={handleUploadDocFile}
                    className="sr-only"
                  />
                </label>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1f261e]">
                Contenuto informativo da usare nelle risposte AI
              </label>
              <textarea
                rows={3}
                required
                value={docContent}
                onChange={(e) => setDocContent(e.target.value)}
                placeholder="Inserisci orari, dettagli menu, modalità evento, parcheggi o istruzioni utili..."
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] p-3 text-xs leading-relaxed"
              />
            </div>

            {docNotice && (
              <p className="rounded-lg bg-[#eef3ec] px-3 py-2 text-xs text-[#2e5a27]">
                {docNotice}
              </p>
            )}

            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-lg bg-[#2e5a27] px-4 py-2 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c]"
            >
              Salva Documento nell’Archivio Copilot
            </button>
          </form>

          <div className="space-y-2.5 lg:col-span-6">
            <p className="text-xs font-semibold text-[#596157]">
              Documenti caricati per argomento ({appState.copilotDocs.length})
            </p>
            <div className="max-h-64 space-y-2.5 overflow-y-auto pr-1">
              {appState.copilotDocs.map((doc) => (
                <div
                  key={doc.id}
                  className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-3.5 text-xs space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-semibold text-[#b85d3b] uppercase">
                        {doc.topicType}
                      </span>
                      <span className="text-[#596157]"> · {doc.targetName}</span>
                      <h3 className="mt-0.5 font-semibold text-[#1f261e]">{doc.title}</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteCopilotDoc(doc.id)}
                      aria-label={`Elimina ${doc.title}`}
                      className="rounded p-1 text-[#596157] hover:bg-white hover:text-[#b85d3b]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="leading-relaxed text-[#596157]">{doc.content}</p>
                  <p className="text-[11px] text-[#596157]">
                    Caricato da {doc.updatedBy}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Test Live unificato AI Concierge 24/7 con i documenti appena caricati */}
        <div className="border-t border-[#e4dfd5] pt-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-serif text-base font-semibold text-[#1f261e]">
                Testa Subito l’AI Concierge 24/7 con i Tuoi Documenti
              </h3>
              <p className="text-xs text-[#596157]">
                Verifica in tempo reale cosa risponde l’assistente agli ospiti quando chiedono informazioni su {myStructure.name} usando i documenti caricati qui sopra.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex rounded-lg border border-[#e4dfd5] bg-[#faf8f5] p-0.5 text-[11px]">
                {(['it', 'en', 'de', 'fr'] as SupportedLang[]).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setConciergeTestLang(code)}
                    className={`rounded-md px-2 py-1 font-semibold uppercase ${
                      conciergeTestLang === code ? 'bg-[#2e5a27] text-white' : 'text-[#596157]'
                    }`}
                  >
                    {code}
                  </button>
                ))}
              </div>
              <Link
                to="/concierge"
                className="text-xs font-medium text-[#2e5a27] underline whitespace-nowrap"
              >
                Apri Chat Ospite completa →
              </Link>
            </div>
          </div>

          <form onSubmit={handleTestConciergeWithDocs} className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={conciergeTestQuery}
              onChange={(e) => setConciergeTestQuery(e.target.value)}
              placeholder="Simula una domanda dell'ospite (es. Orari cantina, parcheggio e-bike, celiachia)..."
              className="flex-1 rounded-xl border border-[#e4dfd5] bg-[#faf8f5] px-3.5 py-2 text-xs text-[#1f261e]"
            />
            <button
              type="submit"
              disabled={loadingConciergeTest || !conciergeTestQuery.trim()}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#b85d3b] px-4 py-2 text-xs font-medium text-[#faf8f5] hover:bg-[#94482c] disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Send className="h-3.5 w-3.5" />
              {loadingConciergeTest ? 'Test in corso...' : 'Simula Risposta Ospite'}
            </button>
          </form>

          {conciergeTestNotice && (
            <p className="text-xs text-[#b85d3b]">{conciergeTestNotice}</p>
          )}

          {conciergeTestReply && (
            <div className="rounded-xl border border-[#2e5a27]/25 bg-[#eef3ec]/70 p-4 text-xs leading-relaxed text-[#1f261e] whitespace-pre-line">
              {conciergeTestReply}
            </div>
          )}
        </div>
      </section>

      {/* Tab 1: Recensioni */}
      {activeTab === 'recensioni' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#e4dfd5] bg-white p-4">
            <div className="flex items-center gap-2 text-xs text-[#1f261e]">
              <MessageSquareQuote className="h-4 w-4 text-[#2e5a27]" />
              <span>
                Stile risposta unificato: <strong>Cordiale e Professionale</strong> · Regola bilingue: italiano su recensioni italiane, inglese su altre lingue.
              </span>
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setLanguageMode('auto_it_en')}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                  languageMode === 'auto_it_en'
                    ? 'bg-[#2e5a27] text-[#faf8f5]'
                    : 'border border-[#e4dfd5] bg-[#faf8f5] text-[#596157]'
                }`}
              >
                Auto Bilingue (IT / EN)
              </button>
              <button
                type="button"
                onClick={() => setLanguageMode('solo_it')}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                  languageMode === 'solo_it'
                    ? 'bg-[#2e5a27] text-[#faf8f5]'
                    : 'border border-[#e4dfd5] bg-[#faf8f5] text-[#596157]'
                }`}
              >
                Solo Italiano
              </button>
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
                    <span aria-hidden="true"> · </span>
                    <span className="text-[#2e5a27]">
                      Risposta attesa: {languageMode === 'solo_it' || isProbablyItalian(rev.text) ? 'Italiano' : 'Inglese'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleGenerateReviewReply(rev)}
                    disabled={loadingReviewId === rev.id}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#2e5a27] px-3.5 py-1.5 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c] disabled:opacity-50 whitespace-nowrap"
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
