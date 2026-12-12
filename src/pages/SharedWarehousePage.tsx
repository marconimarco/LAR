import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  Clock,
  MapPin,
  PackageCheck,
  PlusCircle,
  Route,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLar } from '../context/LarContext';
import type { SurplusCategory, SurplusListingType } from '../types/lar';
import { getStructureCoords, roadDistanceKm } from '../utils/quboSolver';

function daysUntilExpiry(expiryIso: string): number {
  const now = new Date('2026-12-10T12:00:00Z').getTime();
  const target = new Date(`${expiryIso}T12:00:00Z`).getTime();
  return Math.round((target - now) / (1000 * 60 * 60 * 24));
}

export const SharedWarehousePage: React.FC = () => {
  const { activeProfile, appState, addSurplusListing, updateSurplusStatus } = useLar();

  const defaultBase =
    appState.agriturismi.find((a) => a.id === activeProfile.structureId) ?? appState.agriturismi[0];

  const [baseStructureId, setBaseStructureId] = useState<string>(defaultBase.id);
  const [typeFilter, setTypeFilter] = useState<'tutti' | SurplusListingType>('tutti');
  const [categoryFilter, setCategoryFilter] = useState<'tutte' | SurplusCategory>('tutte');
  const [maxDistanceKm, setMaxDistanceKm] = useState<number>(999);

  // Form nuovo annuncio
  const [listingType, setListingType] = useState<SurplusListingType>('eccedenza');
  const [productName, setProductName] = useState<string>('');
  const [category, setCategory] = useState<SurplusCategory>('Ortofrutta');
  const [quantity, setQuantity] = useState<number>(20);
  const [unit, setUnit] = useState<string>('kg');
  const [expiryDate, setExpiryDate] = useState<string>('2026-12-14');
  const [pickupWindow, setPickupWindow] = useState<string>('Domani 09:00 - 13:00');
  const [notes, setNotes] = useState<string>('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const baseStructure =
    appState.agriturismi.find((a) => a.id === baseStructureId) ?? appState.agriturismi[0];
  const isReadOnlyStaff = activeProfile.role === 'staff';

  const summaryStats = useMemo(() => {
    const openSurplus = appState.surplusListings.filter(
      (i) => i.listingType === 'eccedenza' && i.status === 'aperto'
    ).length;
    const openUrgencies = appState.surplusListings.filter(
      (i) => i.listingType === 'urgenza' && i.status === 'aperto'
    ).length;
    const activeOrDone = appState.surplusListings.filter((i) => i.status !== 'aperto').length;
    return { openSurplus, openUrgencies, activeOrDone };
  }, [appState.surplusListings]);

  const enrichedListings = useMemo(() => {
    const baseCoord = getStructureCoords(baseStructure);
    return appState.surplusListings
      .map((item) => {
        const itemStruct = appState.agriturismi.find((a) => a.id === item.agriturismoId);
        const itemCoord = itemStruct
          ? getStructureCoords(itemStruct)
          : getStructureCoords({ id: item.agriturismoId, province: item.province });
        const distanceKm = item.agriturismoId === baseStructure.id ? 0 : roadDistanceKm(baseCoord, itemCoord);
        const daysLeft = daysUntilExpiry(item.expiryDate);
        return { ...item, distanceKm, daysLeft };
      })
      .filter((item) => {
        if (typeFilter !== 'tutti' && item.listingType !== typeFilter) return false;
        if (categoryFilter !== 'tutte' && item.category !== categoryFilter) return false;
        if (item.distanceKm > maxDistanceKm) return false;
        return true;
      })
      .sort((a, b) => a.daysLeft - b.daysLeft || a.distanceKm - b.distanceKm);
  }, [appState.agriturismi, appState.surplusListings, baseStructure, categoryFilter, maxDistanceKm, typeFilter]);

  const handlePublish = (event: React.FormEvent) => {
    event.preventDefault();
    if (isReadOnlyStaff || !productName.trim()) return;

    const created = addSurplusListing({
      listingType,
      agriturismoId: baseStructureId,
      productName,
      category,
      quantity,
      unit,
      expiryDate,
      pickupWindow,
      notes,
    });

    setFeedback(
      `Annuncio ${created.id} (${created.productName}) pubblicato nella bacheca condivisa L.A.R.`
    );
    setProductName('');
    setNotes('');
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#e4dfd5] pb-5 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-medium text-[#b85d3b]">
            Modulo E · Economia di Rete &amp; Zero Sprechi a Km Zero
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-[#1f261e]">
            Magazzino Condiviso &amp; Scambio Eccedenze
          </h1>
          <p className="mt-1 text-sm text-[#596157]">
            Bacheca di eccedenze e urgenze materie prime tra soci Emilia-Romagna con scadenza e distanza stradale in tempo reale.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Calcola distanze da struttura"
            value={baseStructureId}
            onChange={(e) => setBaseStructureId(e.target.value)}
            className="rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-xs font-medium text-[#1f261e]"
          >
            {appState.agriturismi.map((agri) => (
              <option key={agri.id} value={agri.id}>
                Base: {agri.name} ({agri.province})
              </option>
            ))}
          </select>

          <Link
            to="/percorsi-quantum"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2e5a27] px-3.5 py-2 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c] whitespace-nowrap"
          >
            <Route className="h-3.5 w-3.5" />
            <span>Pianifica Giro Ritiri</span>
          </Link>
        </div>
      </div>

      {isReadOnlyStaff && (
        <div className="space-y-4">
          <div className="rounded-xl border border-[#2e5a27]/25 bg-[#eef3ec] px-4 py-3 text-xs text-[#1f261e]">
            <strong>Panoramica Scambi Rete (Sola Lettura Staff L.A.R.):</strong> puoi monitorare tutte le eccedenze, le urgenze e i ritiri concordati tra i proprietari degli agriturismi. La pubblicazione e la conferma degli scambi sono riservate ai titolari.
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-[#e4dfd5] bg-white p-5">
              <p className="text-xs text-[#596157]">Eccedenze aperte in rete</p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#2e5a27]">
                {summaryStats.openSurplus}
              </p>
            </div>
            <div className="rounded-2xl border border-[#e4dfd5] bg-white p-5">
              <p className="text-xs text-[#596157]">Urgenze segnalate dai soci</p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#b85d3b]">
                {summaryStats.openUrgencies}
              </p>
            </div>
            <div className="rounded-2xl border border-[#e4dfd5] bg-white p-5">
              <p className="text-xs text-[#596157]">Scambi prenotati o conclusi</p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#1f261e]">
                {summaryStats.activeOrDone}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Filtri Bacheca */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e4dfd5] bg-white p-4">
        <div className="flex flex-wrap gap-1.5 text-xs">
          {(
            [
              { id: 'tutti', label: 'Tutti gli annunci' },
              { id: 'eccedenza', label: 'Eccedenze da ritirare' },
              { id: 'urgenza', label: 'Urgenze richieste' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setTypeFilter(tab.id)}
              className={`rounded-lg px-3 py-1.5 font-medium ${
                typeFilter === tab.id
                  ? 'bg-[#2e5a27] text-[#faf8f5]'
                  : 'border border-[#e4dfd5] bg-[#faf8f5] text-[#596157]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2 text-xs">
          <select
            aria-label="Filtra per categoria"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'tutte' | SurplusCategory)}
            className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2.5 py-1.5"
          >
            <option value="tutte">Tutte le categorie</option>
            <option value="Ortofrutta">Ortofrutta</option>
            <option value="Latticini & Freschi">Latticini &amp; Freschi</option>
            <option value="Farine & Dispensa">Farine &amp; Dispensa</option>
            <option value="Cantina & Imballi">Cantina &amp; Imballi</option>
          </select>

          <select
            aria-label="Filtra per raggio km"
            value={maxDistanceKm}
            onChange={(e) => setMaxDistanceKm(Number(e.target.value))}
            className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2.5 py-1.5"
          >
            <option value={999}>Qualsiasi distanza ER</option>
            <option value={45}>Entro 45 km</option>
            <option value={90}>Entro 90 km</option>
          </select>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Form Pubblica Eccedenza / Urgenza (nascosto allo Staff) */}
        {!isReadOnlyStaff && (
          <form
            onSubmit={handlePublish}
            className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-5"
          >
            <div className="flex items-center gap-2 border-b border-[#e4dfd5] pb-3">
              <PlusCircle className="h-4 w-4 text-[#2e5a27]" />
              <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
                Pubblica Eccedenza o Urgenza
              </h2>
            </div>

            {feedback && (
              <div className="flex items-start gap-2 rounded-xl border border-[#2e5a27]/30 bg-[#eef3ec] p-3 text-xs text-[#2e5a27]">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{feedback}</span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setListingType('eccedenza')}
                className={`rounded-lg border py-2 text-xs font-medium ${
                  listingType === 'eccedenza'
                    ? 'border-[#2e5a27] bg-[#eef3ec] text-[#2e5a27]'
                    : 'border-[#e4dfd5] bg-[#faf8f5] text-[#596157]'
                }`}
              >
                Offro Eccedenza
              </button>
              <button
                type="button"
                onClick={() => setListingType('urgenza')}
                className={`rounded-lg border py-2 text-xs font-medium ${
                  listingType === 'urgenza'
                    ? 'border-[#b85d3b] bg-[#f9efe9] text-[#b85d3b]'
                    : 'border-[#e4dfd5] bg-[#faf8f5] text-[#596157]'
                }`}
              >
                Segnalo Urgenza
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Prodotto / Materia prima</label>
              <input
                type="text"
                required
                placeholder="Es. Radicchio tardivo o Zucca violina di raccolta"
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-1">
                <label className="block text-xs font-medium text-[#1f261e]">Quantità</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={quantity}
                  onChange={(e) => setQuantity(Number(e.target.value) || 0)}
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 font-mono text-sm"
                />
              </div>
              <div className="col-span-1">
                <label className="block text-xs font-medium text-[#1f261e]">Unità</label>
                <input
                  type="text"
                  required
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
                />
              </div>
              <div className="col-span-1">
                <label className="block text-xs font-medium text-[#1f261e]">Scadenza</label>
                <input
                  type="date"
                  required
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2.5 py-2 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#1f261e]">Categoria</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as SurplusCategory)}
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
                >
                  <option value="Ortofrutta">Ortofrutta</option>
                  <option value="Latticini & Freschi">Latticini &amp; Freschi</option>
                  <option value="Farine & Dispensa">Farine &amp; Dispensa</option>
                  <option value="Cantina & Imballi">Cantina &amp; Imballi</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1f261e]">Finestra ritiro</label>
                <input
                  type="text"
                  required
                  value={pickupWindow}
                  onChange={(e) => setPickupWindow(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Note operative / conservazione</label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Es. Conservato in cella +3 °C, imballo in cassette L.A.R. a rendere..."
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] p-3 text-sm"
              />
            </div>

            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#2e5a27] px-4 py-2.5 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c]"
            >
              <ArrowRightLeft className="h-4 w-4" />
              Pubblica in Bacheca Rete
            </button>
          </form>
        )}

        {/* Elenco Annunci */}
        <section className={`space-y-4 ${isReadOnlyStaff ? 'lg:col-span-12' : 'lg:col-span-7'}`}>
          {enrichedListings.length === 0 ? (
            <div className="rounded-2xl border border-[#e4dfd5] bg-white p-8 text-center text-sm text-[#596157]">
              Nessuna eccedenza o urgenza trovata con i filtri selezionati.
            </div>
          ) : (
            enrichedListings.map((item) => (
              <article
                key={item.id}
                className="rounded-2xl border border-[#e4dfd5] bg-white p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={`rounded px-2 py-0.5 font-semibold uppercase ${
                          item.listingType === 'urgenza'
                            ? 'bg-[#f9efe9] text-[#b85d3b]'
                            : 'bg-[#eef3ec] text-[#2e5a27]'
                        }`}
                      >
                        {item.listingType === 'urgenza' ? 'Urgenza' : 'Eccedenza'}
                      </span>
                      <span className="font-medium text-[#1f261e]">{item.category}</span>
                      <span className="text-[#596157]">· {item.agriturismoName} ({item.province})</span>
                      {!item.synced && (
                        <span className="font-medium text-[#b85d3b]">· In coda sync</span>
                      )}
                    </div>
                    <h3 className="mt-1.5 font-serif text-lg font-semibold text-[#1f261e]">
                      {item.productName}
                    </h3>
                  </div>

                  <div className="text-right font-mono">
                    <p className="text-base font-semibold tabular-nums text-[#2e5a27]">
                      {item.quantity} {item.unit}
                    </p>
                    <p className="inline-flex items-center gap-1 text-xs text-[#596157]">
                      <MapPin className="h-3 w-3 text-[#b85d3b]" />
                      {item.distanceKm === 0 ? 'Tua sede' : `${item.distanceKm} km`}
                    </p>
                  </div>
                </div>

                {item.notes && <p className="text-xs leading-relaxed text-[#596157]">{item.notes}</p>}

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e4dfd5] pt-3 text-xs">
                  <div className="flex flex-wrap items-center gap-3">
                    <span
                      className={`inline-flex items-center gap-1 font-medium ${
                        item.daysLeft <= 2 ? 'text-[#b85d3b]' : 'text-[#596157]'
                      }`}
                    >
                      {item.daysLeft <= 2 ? (
                        <AlertTriangle className="h-3.5 w-3.5" />
                      ) : (
                        <Clock className="h-3.5 w-3.5" />
                      )}
                      {item.daysLeft <= 0
                        ? 'Scade oggi'
                        : item.daysLeft === 1
                          ? 'Scade domani'
                          : `Scadenza ${item.expiryDate} (${item.daysLeft} gg)`}
                    </span>
                    <span className="text-[#596157]">Ritiro: {item.pickupWindow}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    {isReadOnlyStaff ? (
                      <span className="font-medium text-[#2e5a27]">
                        {item.status === 'aperto'
                          ? 'Disponibile tra proprietari'
                          : item.status === 'prenotato'
                            ? `Prenotato da ${item.claimedByStructure ?? 'altro socio'}`
                            : 'Scambio completato'}
                      </span>
                    ) : (
                      <>
                        {item.status === 'aperto' && (
                          <button
                            type="button"
                            onClick={() =>
                              updateSurplusStatus(item.id, 'prenotato', baseStructure.name)
                            }
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2e5a27] px-3 py-1.5 font-medium text-[#faf8f5] hover:bg-[#22441c] whitespace-nowrap"
                          >
                            <ArrowRightLeft className="h-3.5 w-3.5" />
                            {item.listingType === 'urgenza' ? 'Fornisci partita' : 'Prenota ritiro'}
                          </button>
                        )}
                        {item.status === 'prenotato' && (
                          <button
                            type="button"
                            onClick={() => updateSurplusStatus(item.id, 'completato')}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2e5a27] bg-[#eef3ec] px-3 py-1.5 font-medium text-[#2e5a27] whitespace-nowrap"
                          >
                            <PackageCheck className="h-3.5 w-3.5" />
                            Conferma scambio ({item.claimedByStructure})
                          </button>
                        )}
                        {item.status === 'completato' && (
                          <span className="inline-flex items-center gap-1 rounded bg-[#eef3ec] px-2.5 py-1 font-medium text-[#2e5a27]">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Scambio completato
                          </span>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </article>
            ))
          )}
        </section>
      </div>
    </div>
  );
};
