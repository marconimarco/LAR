/** Pagina Menù QR digitale e passaporti prodotto L.A.R. (`/menu-qr`). */
import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, QrCode, ShoppingBag, Sparkles, Wine } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { QRCodeBlock } from '../components/ui/QRCodeBlock';
import { useLar } from '../context/LarContext';
import { MENU_DISHES, PRODUCT_PASSPORTS } from '../data/seedData';
import { callAI, type SupportedLang } from '../services/aiService';
import type { AllergenTag, MenuDish, ProductPassport } from '../types/lar';
import { withBasePath } from '../utils/assetUrl';

const ALL_ALLERGENS: AllergenTag[] = [
  'Glutine',
  'Lattosio',
  'Uova',
  'Solfiti',
  'Frutta a guscio',
  'Sedano',
];

const LANGS: Array<{ code: SupportedLang; label: string }> = [
  { code: 'it', label: 'IT' },
  { code: 'en', label: 'EN' },
  { code: 'de', label: 'DE' },
  { code: 'fr', label: 'FR' },
];

export const MenuQrPassportsPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { appState, createTableOrder, isOnline } = useLar();

  const initialTab = searchParams.get('qr') === 'product' ? 'passaporti' : 'menu';
  const [activeTab, setActiveTab] = useState<'menu' | 'passaporti'>(initialTab);
  const [selectedStructureId, setSelectedStructureId] = useState<string>(
    searchParams.get('agri') ?? 'all'
  );
  const [lang, setLang] = useState<SupportedLang>('it');
  const [excludedAllergens, setExcludedAllergens] = useState<AllergenTag[]>([]);
  const [highlightedLot, setHighlightedLot] = useState<string | null>(
    searchParams.get('lot')
  );

  // Consiglio Sommelier AI (facoltativo) per singolo piatto
  const [pairingDishId, setPairingDishId] = useState<string | null>(null);
  const [pairingResults, setPairingResults] = useState<
    Record<string, { text: string; notice: string | null }>
  >({});

  // Prenotazione Bottega & Ritiro al Check-out (senza ordini impersonali al tavolo)
  const [pickupReference, setPickupReference] = useState('Ritiro al Check-out');
  const [selectedLotForShop, setSelectedLotForShop] = useState<string>(
    PRODUCT_PASSPORTS[0].lotCode
  );
  const [shopQty, setShopQty] = useState(1);
  const [shopFeedback, setShopFeedback] = useState<string | null>(null);

  useEffect(() => {
    const qrType = searchParams.get('qr');
    const agri = searchParams.get('agri');
    const lot = searchParams.get('lot');
    if (qrType === 'product') {
      setActiveTab('passaporti');
      if (lot) setHighlightedLot(lot);
    } else if (qrType === 'menu') {
      setActiveTab('menu');
      if (agri) setSelectedStructureId(agri);
    }
  }, [searchParams]);

  const toggleAllergen = (allergen: AllergenTag) => {
    setExcludedAllergens((prev) =>
      prev.includes(allergen) ? prev.filter((a) => a !== allergen) : [...prev, allergen]
    );
  };

  const filteredDishes = useMemo(() => {
    return MENU_DISHES.filter((dish) => {
      const matchesStructure =
        selectedStructureId === 'all' || dish.agriturismoId === selectedStructureId;
      const safeForAllergens = !dish.allergens.some((a) => excludedAllergens.includes(a));
      return matchesStructure && safeForAllergens;
    });
  }, [selectedStructureId, excludedAllergens]);

  const filteredPassports = useMemo(() => {
    return PRODUCT_PASSPORTS.filter((p) => {
      if (selectedStructureId !== 'all' && p.agriturismoId !== selectedStructureId) {
        return false;
      }
      return true;
    });
  }, [selectedStructureId]);

  const handleRequestWinePairing = async (dish: MenuDish) => {
    setPairingDishId(dish.id);
    const wineMatch =
      PRODUCT_PASSPORTS.find((p) => p.lotCode === dish.suggestedWineId) ?? PRODUCT_PASSPORTS[0];
    const dishName = dish.title[lang];

    const result = await callAI({
      prompt: `Lingua: ${lang.toUpperCase()}. Piatto: "${dishName}" (${dish.description[lang]}). Consiglia in 2 frasi l'abbinamento enologico ideale scegliendo tra i vini L.A.R. Emilia-Romagna: Pignoletto sui Lieviti (Podere San Giorgio), Lambrusco Grasparossa Secco (Corte delle Querce), Romagna Albana DOCG (Cascina delle Vigne Antiche).`,
      systemInstruction:
        'Sei il sommelier della rete L.A.R. Emilia-Romagna. Dai un suggerimento facoltativo di gusto e cita cantina e lotto.',
      isOnline,
      fallbackGenerator: () =>
        `Consiglio del Sommelier: ${wineMatch.productName} (${wineMatch.agriturismoName}, Lotto ${wineMatch.lotCode}). ${wineMatch.story}`,
    });

    setPairingResults((prev) => ({
      ...prev,
      [dish.id]: { text: result.text, notice: result.notice },
    }));
    setPairingDishId(null);
  };

  const handleShopReservation = (event: React.FormEvent) => {
    event.preventDefault();
    const product: ProductPassport | undefined = PRODUCT_PASSPORTS.find(
      (p) => p.lotCode === selectedLotForShop
    );
    if (!product) return;

    const order = createTableOrder({
      agriturismoName: product.agriturismoName,
      tableNumber: pickupReference.trim() || 'Ritiro in Bottega',
      lotCode: product.lotCode,
      productName: product.productName,
      unitPriceEur: product.priceEur,
      quantity: shopQty,
    });
    setShopFeedback(
      `Prenotazione Bottega ${order.id} salvata (${order.tableNumber}): ${order.quantity}x ${order.productName} (€ ${order.totalEur}). Accreditati € ${order.cashbackEarnedEur.toFixed(
        2
      )} sul Passaporto Fidelity!`
    );
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#e4dfd5] pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-[#b85d3b]">
            Accesso Diretto via QR Code · Carta dei Piatti &amp; Bottega
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-[#1f261e]">
            Menù Digitale QR &amp; Passaporto Prodotto
          </h1>
          <p className="mt-1 text-sm text-[#596157]">
            Consulta i piatti del giorno con filtro allergeni e traduzione istantanea, chiedi un consiglio al Sommelier e verifica l’origine tracciata dei lotti in Bottega.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-xl border border-[#e4dfd5] bg-white p-1 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('menu')}
            className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              activeTab === 'menu' ? 'bg-[#2e5a27] text-[#faf8f5]' : 'text-[#596157]'
            }`}
          >
            Menù QR &amp; Sommelier
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('passaporti')}
            className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              activeTab === 'passaporti' ? 'bg-[#2e5a27] text-[#faf8f5]' : 'text-[#596157]'
            }`}
          >
            Passaporti Digitali Prodotto
          </button>
        </div>
      </div>

      {/* Filtro struttura comune */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#e4dfd5] bg-white p-4">
        <div className="flex flex-wrap items-center gap-3">
          <label className="text-xs font-medium text-[#1f261e]">Struttura L.A.R.:</label>
          <select
            value={selectedStructureId}
            onChange={(e) => setSelectedStructureId(e.target.value)}
            className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-1.5 text-xs font-medium"
          >
            <option value="all">Tutta la rete Emilia-Romagna</option>
            {appState.agriturismi.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ({a.province})
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-[#e4dfd5] bg-[#faf8f5] p-1">
          {LANGS.map((l) => (
            <button
              key={l.code}
              type="button"
              onClick={() => setLang(l.code)}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                lang === l.code ? 'bg-[#2e5a27] text-[#faf8f5]' : 'text-[#596157]'
              }`}
            >
              {l.label}
            </button>
          ))}
        </div>
      </div>

      {activeTab === 'menu' ? (
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            {/* Filtro Esclusione Allergeni + nota accoglienza */}
            <div className="rounded-xl border border-[#e4dfd5] bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#1f261e]">
                  Escludi allergeni dal menù:
                </p>
                <p className="text-[11px] text-[#596157]">
                  Al tavolo ordini direttamente a voce con il titolare o il personale di sala.
                </p>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {ALL_ALLERGENS.map((allergen) => {
                  const active = excludedAllergens.includes(allergen);
                  return (
                    <button
                      key={allergen}
                      type="button"
                      onClick={() => toggleAllergen(allergen)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                        active
                          ? 'border-[#b85d3b] bg-[#f9efe9] text-[#94482c]'
                          : 'border-[#e4dfd5] bg-[#faf8f5] text-[#596157] hover:bg-[#f3efe8]'
                      }`}
                    >
                      {active ? `Senza ${allergen}` : allergen}
                    </button>
                  );
                })}
              </div>
            </div>

            {filteredDishes.map((dish) => {
              const structure = appState.agriturismi.find((a) => a.id === dish.agriturismoId);
              const pairing = pairingResults[dish.id];
              const isPairingLoading = pairingDishId === dish.id;

              return (
                <article
                  key={dish.id}
                  className="rounded-2xl border border-[#e4dfd5] bg-white p-6"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-xs text-[#596157]">
                        <span className="font-semibold uppercase text-[#b85d3b]">{dish.course}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{structure?.name}</span>
                      </p>
                      <h2 className="mt-1 font-serif text-xl font-semibold text-[#1f261e]">
                        {dish.title[lang]}
                      </h2>
                    </div>
                    <span className="font-mono text-lg font-semibold tabular-nums text-[#1f261e]">
                      € {dish.priceEur}
                    </span>
                  </div>

                  <p className="mt-2 text-sm leading-relaxed text-[#596157]">
                    {dish.description[lang]}
                  </p>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#e4dfd5] pt-3">
                    <p className="text-xs text-[#596157]">
                      <strong className="text-[#1f261e]">Allergeni:</strong>{' '}
                      {dish.allergens.length === 0
                        ? 'Nessuno dei principali allergeni dichiarati'
                        : dish.allergens.join(' · ')}
                    </p>
                    <button
                      type="button"
                      onClick={() => void handleRequestWinePairing(dish)}
                      disabled={isPairingLoading}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#2e5a27]/30 bg-[#eef3ec] px-3 py-1.5 text-xs font-medium text-[#2e5a27] hover:bg-[#e0ebe0] whitespace-nowrap"
                    >
                      <Wine className="h-3.5 w-3.5" />
                      {isPairingLoading ? 'Sommelier AI...' : 'Consiglio Vino (Facoltativo)'}
                    </button>
                  </div>

                  {pairing && (
                    <div className="mt-3 rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-3.5 text-xs leading-relaxed text-[#1f261e]">
                      <p className="flex items-center gap-1.5 font-semibold text-[#2e5a27]">
                        <Sparkles className="h-3.5 w-3.5" />
                        Suggerimento Sommelier della Cantina (senza vincoli)
                      </p>
                      <p className="mt-1">{pairing.text}</p>
                      <p className="mt-1 text-[11px] text-[#596157]">
                        È solo un consiglio di abbinamento: puoi ordinare liberamente qualsiasi portata e vino parlando con l’agriturismo.
                      </p>
                      {pairing.notice && (
                        <p className="mt-1.5 flex items-center gap-1 text-[11px] text-[#b85d3b]">
                          <AlertCircle className="h-3 w-3 shrink-0" />
                          <span>{pairing.notice}</span>
                        </p>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          {/* Prenotazione Bottega per Ritiro al Check-out + QR Menù */}
          <aside className="space-y-4 lg:col-span-4">
            <form
              onSubmit={handleShopReservation}
              className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6"
            >
              <div className="flex items-center gap-2 border-b border-[#e4dfd5] pb-3">
                <ShoppingBag className="h-4 w-4 text-[#b85d3b]" />
                <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
                  Bottega · Ritiro al Check-out
                </h2>
              </div>

              <p className="text-xs leading-relaxed text-[#596157]">
                Al tavolo ordini sempre di persona con la famiglia ospitante. Se invece vuoi portare a casa bottiglie, olio DOP o formaggi, puoi prenotare qui il pacco da ritirare in Bottega alla partenza (con 5% cashback Fidelity).
              </p>

              <div>
                <label className="block text-xs font-medium text-[#1f261e]">
                  Modalità / Riferimento ritiro
                </label>
                <input
                  required
                  type="text"
                  value={pickupReference}
                  onChange={(e) => setPickupReference(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1f261e]">
                  Prodotto tracciato L.A.R.
                </label>
                <select
                  value={selectedLotForShop}
                  onChange={(e) => setSelectedLotForShop(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
                >
                  {PRODUCT_PASSPORTS.map((p) => (
                    <option key={p.lotCode} value={p.lotCode}>
                      {p.productName} — € {p.priceEur}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1f261e]">Quantità</label>
                <input
                  required
                  type="number"
                  min={1}
                  max={12}
                  value={shopQty}
                  onChange={(e) => setShopQty(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm tabular-nums"
                />
              </div>

              {shopFeedback && (
                <div className="flex items-start gap-2 rounded-lg bg-[#eef3ec] p-3 text-xs text-[#2e5a27]">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{shopFeedback}</span>
                </div>
              )}

              <button
                type="submit"
                className="w-full rounded-lg bg-[#2e5a27] px-4 py-2.5 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c]"
              >
                Prenota ritiro in Bottega
              </button>
            </form>

            <div className="rounded-2xl border border-[#e4dfd5] bg-white p-5 text-center">
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1f261e]">
                <QrCode className="h-4 w-4 text-[#2e5a27]" />
                QR Menù Struttura
              </p>
              <div className="mt-3 flex justify-center">
                {(() => {
                  const targetStructure =
                    appState.agriturismi.find((a) => a.id === selectedStructureId) ??
                    appState.agriturismi[0];
                  const targetId = targetStructure?.id ?? 'agri-podere-sg';
                  const targetName = targetStructure?.name ?? 'Podere San Giorgio';
                  return (
                    <QRCodeBlock
                      value={`${window.location.origin}${withBasePath(`menu-qr?qr=menu&agri=${targetId}`)}`}
                      size={160}
                      label={`Menù · ${targetName}`}
                      downloadFileName={`lar-menu-${targetId}.png`}
                    />
                  );
                })()}
              </div>
            </div>
          </aside>
        </div>
      ) : (
        /* Passaporti Digitali del Prodotto */
        <div className="grid gap-6 md:grid-cols-2">
          {filteredPassports.map((passport) => {
            const isHighlighted = highlightedLot === passport.lotCode;
            return (
              <article
                key={passport.lotCode}
                className={`flex flex-col justify-between rounded-2xl border bg-white p-6 ${
                  isHighlighted ? 'border-[#2e5a27]' : 'border-[#e4dfd5]'
                }`}
              >
                <div className="flex flex-col justify-between gap-4 sm:flex-row">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#596157]">
                      <span className="font-mono font-semibold text-[#b85d3b]">
                        {passport.lotCode}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{passport.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{passport.agriturismoName}</span>
                    </div>
                    <h2 className="font-serif text-xl font-semibold text-[#1f261e]">
                      {passport.productName}
                    </h2>
                    <p className="text-sm leading-relaxed text-[#596157]">{passport.story}</p>
                  </div>
                  <div className="shrink-0">
                    <QRCodeBlock
                      value={`${window.location.origin}${withBasePath(`menu-qr?qr=product&lot=${passport.lotCode}`)}`}
                      size={140}
                      label={passport.lotCode}
                      downloadFileName={`passaporto-${passport.lotCode}.png`}
                    />
                  </div>
                </div>

                <div className="mt-5 grid gap-2 border-t border-[#e4dfd5] pt-4 text-xs text-[#596157]">
                  <p>
                    <strong className="text-[#1f261e]">Origine particella:</strong>{' '}
                    {passport.originParcel}
                  </p>
                  <p>
                    <strong className="text-[#1f261e]">Raccolta / Lotto:</strong>{' '}
                    {passport.harvestDate}
                  </p>
                  <p>
                    <strong className="text-[#1f261e]">Sostenibilità:</strong>{' '}
                    {passport.sustainabilityScore} · {passport.co2SavedLabel}
                  </p>
                  <p>
                    <strong className="text-[#1f261e]">Certificazioni:</strong>{' '}
                    {passport.certifications.join(' · ')}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
