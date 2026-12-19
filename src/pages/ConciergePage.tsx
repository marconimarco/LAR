/** Pagina Concierge AI e assistenza ospiti L.A.R. (`/concierge`). */
import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Compass,
  Database,
  MapPin,
  Send,
  Sparkles,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { AISupervisionPanel } from '../components/ai/AISupervisionPanel';
import { useLar } from '../context/LarContext';
import {
  ITALIAN_REGIONS,
  ITALY_MAP_VIEWBOX,
  getProvinceInfo,
  getRegionById,
  getRegionForProvince,
  projectLatLng,
} from '../data/italyRegionsMap';
import { MENU_DISHES, PRODUCT_PASSPORTS } from '../data/seedData';
import { callAI, type SupportedLang } from '../services/aiService';
import type { Agriturismo } from '../types/lar';
import { getStructureCoords } from '../utils/quboSolver';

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
  const { activeProfile, appState, isOnline, updateAgriturismoRag } = useLar();
  const canEditRag = activeProfile.role === 'admin' || activeProfile.role === 'member';
  const canInspectAllRag = activeProfile.role === 'admin' || activeProfile.role === 'staff';

  const [lang, setLang] = useState<SupportedLang>('it');
  const [chatStructureFilter, setChatStructureFilter] = useState<string>('all');
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'assistant',
      text: 'Benvenuto in L.A.R. Smart Network. Rispondo alle tue domande attingendo in tempo reale alle schede certificate e alle note aggiornate dai gestori e dall’amministrazione L.A.R. (allergeni, Workation, cantine, cicloturismo e disponibilità stagionali). Come posso aiutarti?',
    },
  ]);

  // Pannello Admin/Titolare per aggiornare la base conoscenza RAG
  const defaultStructureId =
    activeProfile.structureId ?? appState.agriturismi[0]?.id ?? 'agri-podere-sg';
  const [ragTargetId, setRagTargetId] = useState<string>(defaultStructureId);
  const selectedRagStructure =
    appState.agriturismi.find((a) => a.id === ragTargetId) ?? appState.agriturismi[0];

  const [ragDescription, setRagDescription] = useState(selectedRagStructure?.description ?? '');
  const [ragNotes, setRagNotes] = useState(selectedRagStructure?.ragNotes ?? '');
  const [ragSpecialties, setRagSpecialties] = useState(
    selectedRagStructure?.specialties.join(', ') ?? ''
  );
  const [ragAllergens, setRagAllergens] = useState(
    selectedRagStructure?.allergenOptions.join(', ') ?? ''
  );
  const [ragPrice, setRagPrice] = useState(selectedRagStructure?.pricePerNightEur ?? 110);
  const [ragSavedBanner, setRagSavedBanner] = useState<string | null>(null);

  // Stato Mappa Interattiva Italia (Drilldown Staff L.A.R. -> Regione -> Provincia -> Agriturismo)
  const [inspectRegionId, setInspectRegionId] = useState<string | null>(null);
  const [inspectProvince, setInspectProvince] = useState<string>('ALL');
  const [inspectStructureId, setInspectStructureId] = useState<string>(
    appState.agriturismi[0]?.id ?? ''
  );
  const [staffTestPrompt, setStaffTestPrompt] = useState(
    'Quali novità, orari degustazione o regole recenti sono presenti per gli ospiti?'
  );
  const [staffTestReply, setStaffTestReply] = useState<string>('');
  const [staffTestLoading, setStaffTestLoading] = useState<boolean>(false);

  const resolveRegionId = (agri: Agriturismo): string => {
    const byProv = getRegionForProvince(agri.province);
    if (byProv) return byProv.id;
    if (agri.region) {
      const matched = ITALIAN_REGIONS.find(
        (r) => r.name.toLowerCase() === agri.region?.trim().toLowerCase()
      );
      if (matched) return matched.id;
    }
    return 'emilia-romagna';
  };

  const inspectActiveRegion = useMemo(
    () => (inspectRegionId ? getRegionById(inspectRegionId) ?? null : null),
    [inspectRegionId]
  );

  const inspectFarmsByRegion = useMemo(() => {
    const map = new Map<string, Agriturismo[]>();
    ITALIAN_REGIONS.forEach((r) => map.set(r.id, []));
    appState.agriturismi.forEach((agri) => {
      const regId = resolveRegionId(agri);
      const list = map.get(regId) ?? [];
      list.push(agri);
      map.set(regId, list);
    });
    return map;
  }, [appState.agriturismi]);

  const inspectFilteredFarms = useMemo(() => {
    return appState.agriturismi.filter((agri) => {
      if (inspectRegionId && resolveRegionId(agri) !== inspectRegionId) return false;
      if (inspectProvince !== 'ALL' && agri.province !== inspectProvince) return false;
      return true;
    });
  }, [appState.agriturismi, inspectProvince, inspectRegionId]);

  const inspectedFarm = useMemo(
    () =>
      inspectFilteredFarms.find((f) => f.id === inspectStructureId) ??
      inspectFilteredFarms[0] ??
      appState.agriturismi[0] ??
      null,
    [appState.agriturismi, inspectFilteredFarms, inspectStructureId]
  );

  const inspectedChronologicalDocs = useMemo(() => {
    if (!inspectedFarm) return [];
    const matchingDocs = appState.copilotDocs
      .filter((doc) => doc.targetName === inspectedFarm.name || doc.topicType === 'evento')
      .map((doc) => ({
        id: doc.id,
        title: doc.title,
        topicType: doc.topicType,
        targetName: doc.targetName,
        content: doc.content,
        updatedAt: doc.updatedAt,
        updatedBy: doc.updatedBy,
      }));

    if (inspectedFarm.ragNotes?.trim()) {
      matchingDocs.unshift({
        id: `rag-note-${inspectedFarm.id}`,
        title: 'Nota Operativa RAG Scheda Struttura',
        topicType: 'agriturismo',
        targetName: inspectedFarm.name,
        content: inspectedFarm.ragNotes,
        updatedAt: new Date().toISOString(),
        updatedBy: inspectedFarm.ownerName,
      });
    }

    return matchingDocs.sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
  }, [appState.copilotDocs, inspectedFarm]);

  useEffect(() => {
    if (activeProfile.structureId) {
      setRagTargetId(activeProfile.structureId);
    }
  }, [activeProfile.structureId]);

  useEffect(() => {
    if (!selectedRagStructure) return;
    setRagDescription(selectedRagStructure.description);
    setRagNotes(selectedRagStructure.ragNotes ?? '');
    setRagSpecialties(selectedRagStructure.specialties.join(', '));
    setRagAllergens(selectedRagStructure.allergenOptions.join(', '));
    setRagPrice(selectedRagStructure.pricePerNightEur);
  }, [selectedRagStructure?.id]);

  const handleSaveRagKnowledge = (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedRagStructure) return;
    const specialtiesList = ragSpecialties
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const allergensList = ragAllergens
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    updateAgriturismoRag(selectedRagStructure.id, {
      description: ragDescription.trim(),
      ragNotes: ragNotes.trim(),
      specialties: specialtiesList.length > 0 ? specialtiesList : selectedRagStructure.specialties,
      allergenOptions:
        allergensList.length > 0 ? allergensList : selectedRagStructure.allergenOptions,
      pricePerNightEur: Math.max(40, Number(ragPrice) || selectedRagStructure.pricePerNightEur),
    });
    setRagSavedBanner(
      `Dati RAG aggiornati per ${selectedRagStructure.name}: l’AI Concierge utilizzerà immediatamente queste informazioni per rispondere agli ospiti.`
    );
  };

  const buildLocalConciergeReply = (query: string, currentLang: SupportedLang): string => {
    const q = query.toLowerCase();
    const tokens = q
      .split(/[^a-zàèéìòù0-9]+/i)
      .map((t) => t.trim())
      .filter((t) => t.length >= 3);

    const activeFarms = appState.agriturismi.filter((a) => {
      if (a.status === 'sospeso') return false;
      if (chatStructureFilter !== 'all') return a.id === chatStructureFilter;
      return true;
    });

    const scored = activeFarms
      .map((a) => {
        const haystack = [
          a.name,
          a.municipality,
          a.province,
          a.description,
          a.ragNotes ?? '',
          a.specialties.join(' '),
          a.experiences.join(' '),
          a.allergenOptions.join(' '),
          a.workation.enabled ? 'workation wifi smart working fibra' : '',
          a.ebikeCharging || a.luggageTransferHub ? 'ebike bici cicloturismo bagagli' : '',
        ]
          .join(' ')
          .toLowerCase();

        let score = 0;
        for (const tok of tokens) {
          if (haystack.includes(tok)) score += 2;
        }
        if ((q.includes('bologna') || q.includes('bo')) && a.province === 'BO') score += 4;
        if ((q.includes('modena') || q.includes('lambrusco')) && a.province === 'MO') score += 4;
        if ((q.includes('ferrara') || q.includes('argenta')) && a.province === 'FE') score += 4;
        if ((q.includes('ravenna') || q.includes('brisighella')) && a.province === 'RA') score += 4;
        if ((q.includes('parma') || q.includes('parmigiano')) && a.province === 'PR') score += 4;
        if ((q.includes('piacenza') || q.includes('gravel')) && a.province === 'PC') score += 4;
        if (
          (q.includes('workation') || q.includes('wifi') || q.includes('smart working')) &&
          a.workation.enabled
        ) {
          score += 4;
        }
        if ((q.includes('bike') || q.includes('bici') || q.includes('ciclo')) && a.ebikeCharging) {
          score += 4;
        }
        return { farm: a, score };
      })
      .sort((a, b) => b.score - a.score);

    const matched = scored.filter((item) => item.score > 0).map((item) => item.farm);
    const picks = (matched.length > 0 ? matched : activeFarms).slice(0, 3);

    const dishHint = MENU_DISHES.find((d) =>
      q.includes('glutine') || q.includes('gluten') ? !d.allergens.includes('Glutine') : true
    );

    const listText = picks
      .map(
        (s) =>
          `• ${s.name} (${s.municipality}): ${s.specialties.slice(0, 3).join(', ')} — € ${s.pricePerNightEur}/notte${
            s.workation.enabled
              ? ` · Workation ${s.workation.downloadMbps} Mbps (€ ${s.workation.weekdayPriceEur}/notte infrasettimanale)`
              : ''
          }${s.ebikeCharging ? ' · Ricarica e-bike disponibile' : ''}${
            s.ragNotes ? `\n  Nota aggiornata dal gestore: ${s.ragNotes}` : ''
          }`
      )
      .join('\n');

    const selectedFarmObj =
      chatStructureFilter === 'all'
        ? null
        : appState.agriturismi.find((a) => a.id === chatStructureFilter) ?? null;

    const relevantDocs = appState.copilotDocs.filter((doc) => {
      if (selectedFarmObj && doc.topicType === 'agriturismo' && doc.targetName !== selectedFarmObj.name) {
        return false;
      }
      if (tokens.length === 0) return true;
      const docText = `${doc.targetName} ${doc.title} ${doc.content}`.toLowerCase();
      return tokens.some((tok) => docText.includes(tok)) || doc.targetName === picks[0]?.name;
    });

    const docAppendix =
      relevantDocs.length > 0
        ? `\n\nSchede informative & Eventi:\n${relevantDocs
            .slice(0, 2)
            .map((d) => `• [${d.targetName}] ${d.title}: ${d.content}`)
            .join('\n')}`
        : '';

    if (currentLang === 'en') {
      return `Recommended L.A.R. structures in Emilia-Romagna:\n${listText}\n\nDietary note: ${picks[0]?.allergenOptions.join(' · ') ?? ''}. Suggested dish: ${dishHint?.title.en ?? ''}.${docAppendix}`;
    }
    if (currentLang === 'de') {
      return `Empfohlene L.A.R.-Betriebe in der Emilia-Romagna:\n${listText}\n\nAllergen-Hinweis: ${picks[0]?.allergenOptions.join(' · ') ?? ''}. Empfohlenes Gericht: ${dishHint?.title.de ?? ''}.${docAppendix}`;
    }
    if (currentLang === 'fr') {
      return `Établissements L.A.R. recommandés en Émilie-Romagne :\n${listText}\n\nNote allergènes : ${picks[0]?.allergenOptions.join(' · ') ?? ''}. Plat suggéré : ${dishHint?.title.fr ?? ''}.${docAppendix}`;
    }
    return `Strutture L.A.R. consigliate in base ai dati aggiornati della rete:\n${listText}\n\nAttenzione allergeni: ${picks[0]?.allergenOptions.join(' · ') ?? ''}. Piatto dal Menù QR: ${dishHint?.title.it ?? ''}.${docAppendix}`;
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

    const selectedChatFarm =
      chatStructureFilter === 'all'
        ? null
        : appState.agriturismi.find((a) => a.id === chatStructureFilter) ?? null;

    const scopedFarms = appState.agriturismi.filter((a) => {
      if (a.status === 'sospeso') return false;
      if (selectedChatFarm) return a.id === selectedChatFarm.id;
      return true;
    });

    const networkSummary = scopedFarms
      .map(
        (a) =>
          `STRUTTURA: ${a.name} (${a.municipality}) | Prezzo: €${a.pricePerNightEur}/notte | Descrizione: ${a.description} | Specialità: ${a.specialties.join(', ')} | Esperienze: ${a.experiences.join(', ')} | Allergeni: ${a.allergenOptions.join(', ')} | Workation: ${
            a.workation.enabled
              ? `${a.workation.downloadMbps} Mbps, €${a.workation.weekdayPriceEur}/notte`
              : 'no'
          } | E-bike: ${a.ebikeCharging ? 'sì' : 'no'} | Navetta bagagli: ${
            a.luggageTransferHub ? 'sì' : 'no'
          }${a.ragNotes ? ` | NOTE RAG GESTORE/ADMIN: ${a.ragNotes}` : ''}`
      )
      .join('\n');

    const menuSummary = MENU_DISHES.map(
      (m) =>
        `${m.title.it} (€${m.priceEur}, allergeni: ${m.allergens.join(', ') || 'nessuno'})`
    ).join(' | ');

    const cellarSummary = PRODUCT_PASSPORTS.map(
      (p) => `${p.productName} (${p.agriturismoName}, €${p.priceEur})`
    ).join(' | ');

    const scopedDocs = appState.copilotDocs.filter((doc) => {
      if (!selectedChatFarm) return true;
      return doc.topicType === 'evento' || doc.targetName === selectedChatFarm.name;
    });
    const copilotDocsSummary =
      scopedDocs.length > 0
        ? scopedDocs
            .map(
              (d) =>
                `[${d.topicType === 'agriturismo' ? 'Agriturismo' : 'Evento'}: ${d.targetName} — ${d.title}] ${d.content}`
            )
            .join('\n')
        : 'Nessun documento aggiuntivo caricato.';

    const result = await callAI({
      prompt: `Lingua risposta richiesta: ${lang.toUpperCase()}.${
        selectedChatFarm ? ` Ambito selezionato dall’utente: SOLO ${selectedChatFarm.name}.` : ''
      } Domanda del turista: "${trimmed}"`,
      systemInstruction: `Sei il Concierge multilingua 24/7 di L.A.R. – Liberi Agriturismi in Rete (Emilia-Romagna). Rispondi in modo conciso, caloroso e preciso nella lingua richiesta (${lang}) usando ESCLUSIVAMENTE questo contesto RAG aggiornato da database/amministratore:\n${networkSummary}\n\nDOCUMENTI EVENTI & SCHEDE STRUTTURA:\n${copilotDocsSummary}\n\nPIATTI MENÙ QR: ${menuSummary}\nPRODOTTI BOTTEGA: ${cellarSummary}`,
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

  const handleStaffVerifyFarmRag = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!inspectedFarm || !staffTestPrompt.trim()) return;
    setStaffTestLoading(true);

    const docsText = inspectedChronologicalDocs
      .map((d) => `[${d.title} - ${d.updatedBy}] ${d.content}`)
      .join('\n');

    const res = await callAI({
      prompt: `Test verifica qualità RAG Staff L.A.R. esclusivamente per "${inspectedFarm.name}" (${inspectedFarm.municipality}, ${inspectedFarm.province}). Domanda test: "${staffTestPrompt.trim()}"`,
      systemInstruction: `Rispondi come AI Concierge usando solo i dati reali caricati per ${inspectedFarm.name}. Descrizione: ${inspectedFarm.description}. Specialità: ${inspectedFarm.specialties.join(', ')}. Allergeni: ${inspectedFarm.allergenOptions.join(', ')}. Documenti e note RAG:\n${docsText}`,
      isOnline,
      fallbackGenerator: () => {
        const latest = inspectedChronologicalDocs[0];
        return `Risposta verificata per ${inspectedFarm.name} (${inspectedFarm.municipality}):\n• Tariffe & Specialità: € ${inspectedFarm.pricePerNightEur}/notte · ${inspectedFarm.specialties.join(', ')}.\n• Allergeni gestiti: ${inspectedFarm.allergenOptions.join(', ')}.\n${
          latest
            ? `• Ultimo aggiornamento caricato (${latest.title}): ${latest.content}`
            : '• Nessun documento o nota RAG personalizzata ancora caricata.'
        }`;
      },
    });

    setStaffTestReply(res.text);
    setStaffTestLoading(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[#e4dfd5] pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-[#b85d3b]">
            Modulo Ospite · Assistente Territoriale RAG 24/7
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-[#1f261e]">
            AI Concierge L.A.R. Multilingua
          </h1>
          <p className="mt-1 text-sm text-[#596157]">
            Consigli personalizzati su strutture, menù, allergeni, percorsi e-bike e postazioni Workation basati sui dati reali caricati dall’amministrazione e dai titolari.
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

      {/* Panoramica 2 Prospettive: Ospite vs Gestore/Admin */}
      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-xl border border-[#e4dfd5] bg-white p-4 text-xs">
          <p className="font-semibold text-[#2e5a27]">Vista Ospite (Chat Multilingua 24/7)</p>
          <p className="mt-1 leading-relaxed text-[#596157]">
            Seleziona una singola struttura o l’intera rete Emilia-Romagna: l’AI risponde su allergeni, prezzi, Workation e ricarica e-bike attingendo alle schede e ai documenti caricati.
          </p>
        </div>
        <div className="rounded-xl border border-[#e4dfd5] bg-white p-4 text-xs">
          <p className="font-semibold text-[#b85d3b]">Vista Gestore / Staff / Admin (Alimentazione Dati RAG)</p>
          <p className="mt-1 leading-relaxed text-[#596157]">
            I titolari e l’admin aggiornano qui sotto tariffe, allergeni e note operative RAG; Staff e Soci caricano PDF/schede evento in{' '}
            <Link to="/copilot-gestore" className="font-medium text-[#2e5a27] underline">
              EcoPilot Gestore
            </Link>
            .
          </p>
        </div>
      </div>

      {/* Mappa Interattiva RAG Italia per Staff L.A.R. & Admin */}
      {canInspectAllRag && (
        <section className="rounded-2xl border border-[#e4dfd5] bg-white p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e4dfd5] pb-4">
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-[#2e5a27]" />
              <div>
                <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
                  Mappa Verifica Dati RAG &amp; Test AI per Agriturismo
                </h2>
                <p className="text-xs text-[#596157]">
                  Seleziona Italia → Regione → Provincia/Città → Agriturismo per ispezionare in ordine cronologico i materiali caricati e testare subito la risposta AI.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filtra regione mappa RAG"
                value={inspectRegionId ?? 'ALL'}
                onChange={(e) => {
                  const val = e.target.value;
                  setInspectRegionId(val === 'ALL' ? null : val);
                  setInspectProvince('ALL');
                }}
                className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-1.5 text-xs font-medium text-[#1f261e]"
              >
                <option value="ALL">Tutta l’Italia</option>
                {ITALIAN_REGIONS.map((reg) => {
                  const cnt = inspectFarmsByRegion.get(reg.id)?.length ?? 0;
                  return (
                    <option key={reg.id} value={reg.id}>
                      {reg.name} ({cnt})
                    </option>
                  );
                })}
              </select>

              {inspectActiveRegion && (
                <select
                  aria-label="Filtra provincia mappa RAG"
                  value={inspectProvince}
                  onChange={(e) => setInspectProvince(e.target.value)}
                  className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-1.5 text-xs font-medium text-[#1f261e]"
                >
                  <option value="ALL">Tutte le province ({inspectActiveRegion.name})</option>
                  {inspectActiveRegion.provinces.map((p) => (
                    <option key={p.code} value={p.code}>
                      {p.name} ({p.code})
                    </option>
                  ))}
                </select>
              )}

              {inspectActiveRegion && (
                <button
                  type="button"
                  onClick={() => {
                    setInspectRegionId(null);
                    setInspectProvince('ALL');
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#2e5a27]/30 bg-[#eef3ec] px-3 py-1.5 text-xs font-medium text-[#2e5a27] whitespace-nowrap"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Italia
                </button>
              )}
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-12 items-start">
            {/* Cartina SVG Italia / Regione + Selettore Agriturismo */}
            <div className="lg:col-span-5 space-y-3">
              <div className="overflow-hidden rounded-xl border border-[#e4dfd5] bg-[#f7f4ee] p-3">
                <svg
                  viewBox={inspectActiveRegion ? inspectActiveRegion.zoomViewBox : ITALY_MAP_VIEWBOX}
                  preserveAspectRatio="xMidYMid meet"
                  className="h-72 w-full"
                  role="img"
                  aria-label="Mappa Italia ispezione documenti RAG"
                >
                  {ITALIAN_REGIONS.map((reg) => {
                    const count = inspectFarmsByRegion.get(reg.id)?.length ?? 0;
                    const isSelected = inspectActiveRegion?.id === reg.id;
                    const scale = inspectActiveRegion ? inspectActiveRegion.zoomBox.width / 600 : 1;
                    return (
                      <path
                        key={reg.id}
                        d={reg.path}
                        fill={
                          isSelected
                            ? '#e9f2e6'
                            : count > 0
                              ? '#eef4ec'
                              : inspectActiveRegion
                                ? '#efeae1'
                                : '#ffffff'
                        }
                        stroke={isSelected ? '#2e5a27' : count > 0 ? '#6f8f69' : '#cfc7b8'}
                        strokeWidth={(isSelected ? 2.2 : 1.1) * scale}
                        onClick={() => {
                          setInspectRegionId(reg.id);
                          setInspectProvince('ALL');
                        }}
                        className="cursor-pointer transition-colors hover:fill-[#dde8da]"
                      />
                    );
                  })}

                  {appState.agriturismi.map((farm) => {
                    const c = getStructureCoords(farm);
                    const pt = projectLatLng(c.lat, c.lng);
                    const scale = inspectActiveRegion ? inspectActiveRegion.zoomBox.width / 600 : 1;
                    const isSelectedFarm = inspectedFarm?.id === farm.id;
                    return (
                      <g
                        key={farm.id}
                        onClick={() => {
                          setInspectRegionId(resolveRegionId(farm));
                          setInspectProvince(farm.province);
                          setInspectStructureId(farm.id);
                          setStaffTestReply('');
                        }}
                        className="cursor-pointer"
                      >
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={(isSelectedFarm ? 8.5 : 5.5) * scale}
                          fill={isSelectedFarm ? '#b85d3b' : '#2e5a27'}
                          stroke="#ffffff"
                          strokeWidth={1.8 * scale}
                        />
                      </g>
                    );
                  })}
                </svg>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[#596157]">
                  Agriturismi nel territorio ({inspectFilteredFarms.length})
                </p>
                <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                  {inspectFilteredFarms.map((farm) => {
                    const active = inspectedFarm?.id === farm.id;
                    const provInfo = getProvinceInfo(farm.province);
                    return (
                      <button
                        key={farm.id}
                        type="button"
                        onClick={() => {
                          setInspectStructureId(farm.id);
                          setStaffTestReply('');
                        }}
                        className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition-colors ${
                          active
                            ? 'border-[#2e5a27] bg-[#eef3ec] text-[#1f261e]'
                            : 'border-[#e4dfd5] bg-[#faf8f5] text-[#596157] hover:bg-white'
                        }`}
                      >
                        <div>
                          <p className="font-semibold text-[#1f261e]">{farm.name}</p>
                          <p className="text-[11px]">
                            {farm.municipality} · {provInfo?.name ?? farm.province}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#2e5a27]">
                          <MapPin className="h-3 w-3" />
                          {farm.province}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Dettaglio Cronologico Documenti + Test AI su Singolo Agriturismo */}
            <div className="lg:col-span-7 space-y-4">
              {inspectedFarm ? (
                <>
                  <div className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-4 space-y-2">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-[#b85d3b]">
                          {inspectedFarm.region ?? 'Emilia-Romagna'} · {inspectedFarm.municipality} ({inspectedFarm.province})
                        </p>
                        <h3 className="font-serif text-xl font-semibold text-[#1f261e]">
                          {inspectedFarm.name}
                        </h3>
                        <p className="text-xs text-[#596157]">
                          Titolare: {inspectedFarm.ownerName} · Specialità: {inspectedFarm.specialties.join(', ')}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setChatStructureFilter(inspectedFarm.id)}
                        className="rounded-lg border border-[#2e5a27] bg-white px-3 py-1.5 text-xs font-medium text-[#2e5a27] hover:bg-[#eef3ec] whitespace-nowrap"
                      >
                        Imposta anche in chat sotto
                      </button>
                    </div>
                  </div>

                  {/* Cronologia Documenti & Note RAG caricati */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h4 className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1f261e]">
                        <Clock className="h-3.5 w-3.5 text-[#2e5a27]" />
                        Cronologia Dati &amp; Documenti RAG Caricati ({inspectedChronologicalDocs.length})
                      </h4>
                      <span className="text-[11px] text-[#596157]">Più recenti in alto</span>
                    </div>

                    {inspectedChronologicalDocs.length === 0 ? (
                      <p className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-4 text-xs text-[#596157]">
                        Nessun documento o nota personalizzata caricata finora per questa struttura.
                      </p>
                    ) : (
                      <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                        {inspectedChronologicalDocs.map((doc) => (
                          <article
                            key={doc.id}
                            className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-3.5 text-xs space-y-1"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-semibold text-[#1f261e]">{doc.title}</span>
                              <span className="font-mono text-[11px] text-[#596157] tabular-nums">
                                {new Date(doc.updatedAt).toLocaleString('it-IT')}
                              </span>
                            </div>
                            <p className="leading-relaxed text-[#596157]">{doc.content}</p>
                            <p className="text-[11px] text-[#2e5a27]">
                              Caricato da: {doc.updatedBy} ({doc.topicType})
                            </p>
                          </article>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Test Immediato AI su questo Agriturismo */}
                  <form
                    onSubmit={handleStaffVerifyFarmRag}
                    className="space-y-3 rounded-xl border border-[#2e5a27]/30 bg-[#eef3ec]/50 p-4"
                  >
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-[#2e5a27]" />
                      <h4 className="text-xs font-semibold text-[#1f261e]">
                        Prova Risposta AI sui Dati di {inspectedFarm.name}
                      </h4>
                    </div>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        type="text"
                        value={staffTestPrompt}
                        onChange={(e) => setStaffTestPrompt(e.target.value)}
                        placeholder="Chiedi qualcosa su ciò che ha caricato questo agriturismo..."
                        className="flex-1 rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-xs text-[#1f261e]"
                      />
                      <button
                        type="submit"
                        disabled={staffTestLoading || !staffTestPrompt.trim()}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#2e5a27] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#22441c] disabled:opacity-50 whitespace-nowrap shrink-0"
                      >
                        <Send className="h-3.5 w-3.5" />
                        {staffTestLoading ? 'Verifica...' : 'Testa Risposta'}
                      </button>
                    </div>
                    {staffTestReply && (
                      <div className="rounded-lg border border-[#e4dfd5] bg-white p-3 text-xs leading-relaxed text-[#1f261e] whitespace-pre-line">
                        {staffTestReply}
                      </div>
                    )}
                  </form>
                </>
              ) : (
                <p className="text-xs text-[#596157]">
                  Nessun agriturismo presente nella regione o provincia selezionata.
                </p>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Pannello Amministratore / Titolare per alimentare la RAG dell'AI Concierge */}
      {canEditRag && selectedRagStructure && (
        <section className="rounded-2xl border border-[#2e5a27]/30 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e4dfd5] pb-3">
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-[#2e5a27]" />
              <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
                Base Conoscenza RAG per AI Concierge (Admin / Titolare)
              </h2>
            </div>
            <span className="text-xs text-[#596157]">
              Le modifiche salvate qui alimentano subito le risposte ai visitatori ospiti
            </span>
          </div>

          <form onSubmit={handleSaveRagKnowledge} className="mt-4 space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#1f261e]">
                  Struttura da aggiornare
                </label>
                <select
                  value={selectedRagStructure.id}
                  onChange={(e) => {
                    setRagTargetId(e.target.value);
                    setRagSavedBanner(null);
                  }}
                  disabled={activeProfile.role === 'member' && Boolean(activeProfile.structureId)}
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm disabled:opacity-75"
                >
                  {appState.agriturismi.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.municipality})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1f261e]">
                  Tariffa notte camera (€)
                </label>
                <input
                  type="number"
                  min={40}
                  value={ragPrice}
                  onChange={(e) => setRagPrice(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm tabular-nums"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#1f261e]">
                  Specialità (separate da virgola)
                </label>
                <input
                  type="text"
                  value={ragSpecialties}
                  onChange={(e) => setRagSpecialties(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1f261e]">
                  Allergeni &amp; opzioni dieta (separati da virgola)
                </label>
                <input
                  type="text"
                  value={ragAllergens}
                  onChange={(e) => setRagAllergens(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1f261e]">
                Descrizione ufficiale scheda struttura
              </label>
              <textarea
                rows={2}
                value={ragDescription}
                onChange={(e) => setRagDescription(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1f261e]">
                Note RAG dedicate all’AI Concierge (orari cantina, eventi stagionali, regole animali/check-in)
              </label>
              <textarea
                rows={2}
                value={ragNotes}
                onChange={(e) => setRagNotes(e.target.value)}
                placeholder="Es. Degustazioni sabato 16:00-19:00 su prenotazione, cani ammessi in giardino, navetta stazione FS su richiesta."
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
              />
            </div>

            {ragSavedBanner && (
              <div className="flex items-start gap-2 rounded-lg bg-[#eef3ec] p-3 text-xs text-[#2e5a27]">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{ragSavedBanner}</span>
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                className="rounded-lg bg-[#2e5a27] px-4 py-2 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c]"
              >
                Salva nella Base Conoscenza RAG
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Stato base conoscenza attiva + Selettore Agriturismo per Chat */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e4dfd5] bg-white px-4 py-3 text-xs text-[#596157]">
        <span>
          Contesto RAG attivo:{' '}
          <strong className="text-[#1f261e]">
            {chatStructureFilter === 'all'
              ? `${appState.agriturismi.filter((a) => a.status !== 'sospeso').length} strutture in rete`
              : appState.agriturismi.find((a) => a.id === chatStructureFilter)?.name ?? ''}
          </strong>
          , <strong className="text-[#1f261e]">{MENU_DISHES.length} piatti Menù QR</strong>,{' '}
          <strong className="text-[#1f261e]">{appState.copilotDocs.length} schede documenti AI</strong>.
        </span>

        <div className="flex items-center gap-2">
          <label htmlFor="concierge-structure-select" className="font-medium text-[#1f261e]">
            Agriturismo:
          </label>
          <select
            id="concierge-structure-select"
            value={chatStructureFilter}
            onChange={(e) => setChatStructureFilter(e.target.value)}
            className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-1.5 text-xs font-medium text-[#1f261e]"
          >
            <option value="all">
              Tutta la rete L.A.R. ({appState.agriturismi.filter((a) => a.status !== 'sospeso').length} strutture)
            </option>
            {appState.agriturismi
              .filter((a) => a.status !== 'sospeso')
              .map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.province})
                </option>
              ))}
          </select>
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
          Prenota direttamente senza commissioni OTA
        </Link>
      </div>
    </div>
  );
};
