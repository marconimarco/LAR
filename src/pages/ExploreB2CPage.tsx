import React, { useEffect, useMemo, useState } from 'react';
import {
  Bike,
  Calendar,
  CheckCircle2,
  Laptop,
  MapPin,
  MessageSquare,
  Search,
  Sprout,
  Wifi,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLar } from '../context/LarContext';
import type { Agriturismo, BookingKind, EmiliaProvince } from '../types/lar';
import { withBasePath } from '../utils/assetUrl';

const PROVINCES: Array<{ code: 'ALL' | EmiliaProvince; label: string }> = [
  { code: 'ALL', label: 'Tutte' },
  { code: 'BO', label: 'Bologna' },
  { code: 'MO', label: 'Modena' },
  { code: 'FE', label: 'Ferrara' },
  { code: 'RA', label: 'Ravenna' },
  { code: 'PR', label: 'Parma' },
  { code: 'PC', label: 'Piacenza' },
];

type FeatureFilter = 'all' | 'workation' | 'cycling';

export const ExploreB2CPage: React.FC = () => {
  const { appState, activeProfile, createBooking, isOnline } = useLar();
  const [selectedProvince, setSelectedProvince] = useState<'ALL' | EmiliaProvince>('ALL');
  const [featureFilter, setFeatureFilter] = useState<FeatureFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Speed-test simulato per Workation
  const [testingId, setTestingId] = useState<string | null>(null);
  const [testedIds, setTestedIds] = useState<Record<string, { down: number; up: number; ping: number }>>({});

  // Modale prenotazione diretta 0% OTA
  const [bookingTarget, setBookingTarget] = useState<Agriturismo | null>(null);
  const [bookingKind, setBookingKind] = useState<BookingKind>('camera');
  const [guestName, setGuestName] = useState(
    activeProfile.role === 'guest' ? 'Chiara Lombardi' : activeProfile.fullName
  );
  const [guestEmail, setGuestEmail] = useState('chiara.lombardi@esempio.it');
  const [checkIn, setCheckIn] = useState('2026-12-19');
  const [checkOut, setCheckOut] = useState('2026-12-21');
  const [guestsCount, setGuestsCount] = useState(2);
  const [experienceSelected, setExperienceSelected] = useState('');
  const [useCashback, setUseCashback] = useState(false);
  const [bookingFeedback, setBookingFeedback] = useState<string | null>(null);

  useEffect(() => {
    setGuestName(activeProfile.role === 'guest' ? 'Chiara Lombardi' : activeProfile.fullName);
  }, [activeProfile.role, activeProfile.fullName]);

  const visibleStructures = useMemo(() => {
    return appState.agriturismi.filter((item) => {
      if (item.status === 'sospeso') return false;
      const matchesProvince = selectedProvince === 'ALL' || item.province === selectedProvince;
      const matchesFeature =
        featureFilter === 'all' ||
        (featureFilter === 'workation' && item.workation.enabled) ||
        (featureFilter === 'cycling' && (item.ebikeCharging || item.luggageTransferHub));
      const q = searchQuery.trim().toLowerCase();
      const matchesQuery =
        q.length === 0 ||
        item.name.toLowerCase().includes(q) ||
        item.municipality.toLowerCase().includes(q) ||
        item.specialties.some((s) => s.toLowerCase().includes(q));
      return matchesProvince && matchesFeature && matchesQuery;
    });
  }, [appState.agriturismi, selectedProvince, featureFilter, searchQuery]);

  const runSimulatedSpeedTest = (structure: Agriturismo) => {
    setTestingId(structure.id);
    window.setTimeout(() => {
      const jitter = Math.floor(Math.random() * 5) - 2;
      setTestedIds((prev) => ({
        ...prev,
        [structure.id]: {
          down: structure.workation.downloadMbps + jitter,
          up: structure.workation.uploadMbps + Math.floor(jitter / 2),
          ping: Math.max(8, structure.workation.pingMs + Math.abs(jitter)),
        },
      }));
      setTestingId(null);
    }, 900);
  };

  const openBookingModal = (structure: Agriturismo, preferredKind: BookingKind) => {
    setBookingTarget(structure);
    setBookingKind(preferredKind);
    setExperienceSelected(structure.experiences[0] ?? 'Accoglienza rurale');
    setUseCashback(false);
    setBookingFeedback(null);
  };

  const handleSubmitBooking = (event: React.FormEvent) => {
    event.preventDefault();
    if (!bookingTarget) return;
    const created = createBooking({
      kind: bookingKind,
      agriturismoId: bookingTarget.id,
      guestName,
      guestEmail,
      checkIn,
      checkOut,
      guestsCount,
      experienceSelected,
      useFidelityCashback: useCashback,
    });
    setBookingTarget(null);
    setBookingFeedback(
      isOnline
        ? `Prenotazione diretta ${created.id} (${created.kind}) confermata senza commissioni OTA presso ${created.agriturismoName}. Accreditato 5% cashback sul Passaporto Fidelity!`
        : `Prenotazione ${created.id} salvata in Modalità Offline (Campagna/Cantina) nella coda lar-sync-queue.`
    );
  };

  return (
    <div className="space-y-8">
      {/* Hero B2C */}
      <section className="grid items-stretch gap-6 rounded-2xl border border-[#e4dfd5] bg-white p-6 sm:p-8 lg:grid-cols-12">
        <div className="flex flex-col justify-between lg:col-span-7">
          <div>
            <p className="text-xs font-medium text-[#b85d3b]">
              Prenotazione Diretta 0% Commissioni OTA · Emilia-Romagna
            </p>
            <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-[#1f261e] sm:text-4xl">
              Agriturismi indipendenti, Workation tra i filari e ospitalità rurale
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#596157] sm:text-base">
              Prenota camere, tavoli in osteria agricola o soggiorni infrasettimanali Smart Working con Vista direttamente presso i soci L.A.R. dell’Emilia-Romagna: <strong className="text-[#1f261e]">0% commissioni OTA</strong> significa nessun portale intermediario esterno (come Booking o Airbnb), tariffa reale diretta con l’agriturismo e 5% di cashback sul Passaporto Fidelity.
            </p>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[#e4dfd5] pt-5">
            <div className="flex gap-6">
              <div>
                <p className="font-mono text-2xl font-semibold tabular-nums text-[#2e5a27]">
                  {appState.agriturismi.filter((a) => a.status !== 'sospeso').length}
                </p>
                <p className="text-xs text-[#596157]">Agriturismi L.A.R.</p>
              </div>
              <div>
                <p className="font-mono text-2xl font-semibold tabular-nums text-[#1f261e]">
                  {appState.agriturismi.filter((a) => a.workation.enabled).length}
                </p>
                <p className="text-xs text-[#596157]">Sedi Workation</p>
              </div>
              <div>
                <p className="font-mono text-2xl font-semibold tabular-nums text-[#b85d3b]">0%</p>
                <p className="text-xs text-[#596157]">Commissioni OTA</p>
              </div>
            </div>

            <Link
              to="/concierge"
              className="inline-flex items-center gap-2 rounded-lg border border-[#2e5a27]/30 bg-[#eef3ec] px-4 py-2 text-xs font-semibold text-[#2e5a27] hover:bg-[#e1ebe0] whitespace-nowrap shrink-0"
            >
              <MessageSquare className="h-4 w-4" />
              Chiedi all’AI Concierge
            </Link>
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-[#e4dfd5] lg:col-span-5">
          <img
            src={withBasePath('src/assets/images/agriturismo_podere_san_giorgio_1796928788739.jpg')}
            alt="Agriturismo Podere San Giorgio tra i vigneti dell'Emilia-Romagna"
            referrerPolicy="no-referrer"
            className="h-60 w-full object-cover lg:h-full"
          />
        </div>
      </section>

      {bookingFeedback && (
        <div
          role="status"
          className="flex items-start justify-between gap-4 rounded-xl border border-[#2e5a27]/30 bg-[#eef3ec] p-4 text-sm text-[#1f261e]"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#2e5a27]" />
            <span>{bookingFeedback}</span>
          </div>
          <button
            type="button"
            onClick={() => setBookingFeedback(null)}
            aria-label="Chiudi avviso"
            className="text-[#596157] hover:text-[#1f261e]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Filtri Workation / Provincia / Ricerca */}
      <section className="space-y-4">
        <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-xl border border-[#e4dfd5] bg-white p-1">
              <button
                type="button"
                onClick={() => setFeatureFilter('all')}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  featureFilter === 'all'
                    ? 'bg-[#2e5a27] text-[#faf8f5]'
                    : 'text-[#596157] hover:bg-[#f3efe8]'
                }`}
              >
                Tutte le strutture
              </button>
              <button
                type="button"
                onClick={() => setFeatureFilter('workation')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  featureFilter === 'workation'
                    ? 'bg-[#2e5a27] text-[#faf8f5]'
                    : 'text-[#596157] hover:bg-[#f3efe8]'
                }`}
              >
                <Laptop className="h-3.5 w-3.5" />
                Workation / Smart Working con Vista
              </button>
              <button
                type="button"
                onClick={() => setFeatureFilter('cycling')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  featureFilter === 'cycling'
                    ? 'bg-[#2e5a27] text-[#faf8f5]'
                    : 'text-[#596157] hover:bg-[#f3efe8]'
                }`}
              >
                <Bike className="h-3.5 w-3.5" />
                E-Bike &amp; Cammini
              </button>
            </div>
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#596157]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cerca comune o specialità..."
              aria-label="Cerca agriturismo o prodotto tipico"
              className="w-full rounded-xl border border-[#e4dfd5] bg-white py-2 pl-9 pr-3 text-sm text-[#1f261e] placeholder:text-[#596157]/70 focus:border-[#2e5a27] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[#e4dfd5] bg-white p-1">
          {PROVINCES.map((prov) => (
            <button
              key={prov.code}
              type="button"
              onClick={() => setSelectedProvince(prov.code)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                selectedProvince === prov.code
                  ? 'bg-[#b85d3b] text-[#faf8f5]'
                  : 'text-[#596157] hover:bg-[#f3efe8] hover:text-[#1f261e]'
              }`}
            >
              {prov.label}
            </button>
          ))}
        </div>

        {/* Griglia Strutture */}
        <div className="grid gap-6 md:grid-cols-2">
          {visibleStructures.map((structure) => {
            const testResult = testedIds[structure.id];
            const isTesting = testingId === structure.id;

            return (
              <article
                key={structure.id}
                className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#e4dfd5] bg-white"
              >
                <div>
                  <div className="aspect-[16/10] w-full overflow-hidden border-b border-[#e4dfd5] bg-[#f3efe8]">
                    {structure.imageUrl ? (
                      <img
                        src={structure.imageUrl}
                        alt={structure.name}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#eef3ec] to-[#f9efe9] p-6 text-center">
                        <Sprout className="h-9 w-9 text-[#2e5a27]" />
                        <p className="mt-2 font-serif text-lg font-semibold text-[#1f261e]">
                          {structure.name}
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="p-6">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#596157]">
                      <span className="inline-flex items-center gap-1 font-medium text-[#b85d3b]">
                        <MapPin className="h-3.5 w-3.5" />
                        {structure.municipality}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{structure.roomsTotal} camere</span>
                      <span aria-hidden="true">·</span>
                      <span>{structure.certifications[0]}</span>
                    </div>

                    <h2 className="mt-2 font-serif text-xl font-semibold text-[#1f261e]">
                      {structure.name}
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-[#596157]">
                      {structure.description}
                    </p>

                    <div className="mt-3 space-y-1 text-xs text-[#596157]">
                      <p>
                        <strong className="text-[#1f261e]">Specialità:</strong>{' '}
                        {structure.specialties.join(' · ')}
                      </p>
                      <p>
                        <strong className="text-[#1f261e]">Allergeni &amp; diete:</strong>{' '}
                        {structure.allergenOptions.join(' · ')}
                      </p>
                    </div>

                    {/* Sezione Workation / Speed-Test Wi-Fi */}
                    {structure.workation.enabled && (
                      <div className="mt-4 rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-xs font-semibold text-[#2e5a27]">
                              Workation: {structure.workation.quietZoneLabel}
                            </p>
                            <p className="mt-0.5 text-xs tabular-nums text-[#596157]">
                              {structure.workation.vineyardDesks} postazioni in vigna · Tariffa infrasettimanale € {structure.workation.weekdayPriceEur}/notte
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => runSimulatedSpeedTest(structure)}
                            disabled={isTesting}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2e5a27]/30 bg-white px-2.5 py-1.5 text-xs font-medium text-[#2e5a27] hover:bg-[#eef3ec] whitespace-nowrap"
                          >
                            <Wifi className="h-3.5 w-3.5" />
                            {isTesting ? 'Simulazione test...' : 'Speed-Test Wi-Fi (Simulato)'}
                          </button>
                        </div>

                        {testResult && (
                          <div className="mt-2 border-t border-[#e4dfd5] pt-2">
                            <p className="font-mono text-xs tabular-nums text-[#1f261e]">
                              Download {testResult.down} Mbps · Upload {testResult.up} Mbps · Ping {testResult.ping} ms
                            </p>
                            <p className="mt-0.5 text-[11px] text-[#596157]">
                              Valore simulato lato client sulla banda dichiarata dalla struttura (nessuna sonda di rete live).
                            </p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e4dfd5] bg-[#faf8f5] px-6 py-4">
                  <div>
                    <span className="font-mono text-lg font-semibold tabular-nums text-[#1f261e]">
                      € {structure.pricePerNightEur}
                    </span>
                    <span className="text-xs text-[#596157]"> / notte camera</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => openBookingModal(structure, 'tavolo')}
                      className="rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-xs font-medium text-[#1f261e] hover:bg-[#f3efe8] whitespace-nowrap"
                    >
                      Prenota tavolo
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        openBookingModal(
                          structure,
                          structure.workation.enabled && featureFilter === 'workation'
                            ? 'workation'
                            : 'camera'
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#2e5a27] px-4 py-2 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c] whitespace-nowrap"
                    >
                      <Calendar className="h-3.5 w-3.5" />
                      Prenota diretto
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Modale Prenotazione Diretta 0% OTA */}
      {bookingTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1f261e]/55 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-2xl border border-[#e4dfd5] bg-[#faf8f5] p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-[#e4dfd5] pb-4">
              <div>
                <p className="text-xs font-medium text-[#b85d3b]">
                  Prenotazione Diretta 0% Commissioni · {bookingTarget.municipality}
                </p>
                <h3 className="mt-1 font-serif text-xl font-semibold text-[#1f261e]">
                  {bookingTarget.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setBookingTarget(null)}
                aria-label="Chiudi modulo prenotazione"
                className="rounded-lg p-1.5 text-[#596157] hover:bg-[#f3efe8]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitBooking} className="mt-5 space-y-4">
              <div className="flex gap-1 rounded-xl border border-[#e4dfd5] bg-white p-1">
                {(['camera', 'workation', 'tavolo'] as BookingKind[]).map((k) => {
                  if (k === 'workation' && !bookingTarget.workation.enabled) return null;
                  return (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setBookingKind(k)}
                      className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                        bookingKind === k
                          ? 'bg-[#2e5a27] text-[#faf8f5]'
                          : 'text-[#596157] hover:bg-[#f3efe8]'
                      }`}
                    >
                      {k === 'camera'
                        ? `Camera (€ ${bookingTarget.pricePerNightEur})`
                        : k === 'workation'
                          ? `Workation (€ ${bookingTarget.workation.weekdayPriceEur})`
                          : 'Tavolo Osteria (€ 35/ospite)'}
                    </button>
                  );
                })}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#1f261e]">Nome e Cognome</label>
                  <input
                    required
                    type="text"
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1f261e]">Email contatto</label>
                  <input
                    required
                    type="email"
                    value={guestEmail}
                    onChange={(e) => setGuestEmail(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-[#1f261e]">
                    {bookingKind === 'tavolo' ? 'Data pranzo/cena' : 'Arrivo'}
                  </label>
                  <input
                    required
                    type="date"
                    value={checkIn}
                    onChange={(e) => setCheckIn(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-sm tabular-nums"
                  />
                </div>
                {bookingKind !== 'tavolo' && (
                  <div>
                    <label className="block text-xs font-medium text-[#1f261e]">Partenza</label>
                    <input
                      required
                      type="date"
                      value={checkOut}
                      onChange={(e) => setCheckOut(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-sm tabular-nums"
                    />
                  </div>
                )}
                <div>
                  <label className="block text-xs font-medium text-[#1f261e]">Ospiti</label>
                  <input
                    required
                    type="number"
                    min={1}
                    max={8}
                    value={guestsCount}
                    onChange={(e) => setGuestsCount(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-sm tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1f261e]">
                  Esperienza abbinata
                </label>
                <select
                  value={experienceSelected}
                  onChange={(e) => setExperienceSelected(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-sm"
                >
                  {bookingTarget.experiences.map((exp) => (
                    <option key={exp} value={exp}>
                      {exp}
                    </option>
                  ))}
                </select>
              </div>

              {appState.fidelity.balanceEur > 0 && (
                <label className="flex items-center gap-2.5 rounded-xl border border-[#e4dfd5] bg-white p-3 text-xs text-[#1f261e]">
                  <input
                    type="checkbox"
                    checked={useCashback}
                    onChange={(e) => setUseCashback(e.target.checked)}
                    className="h-4 w-4 accent-[#2e5a27]"
                  />
                  <span>
                    Usa il saldo Passaporto Fidelity L.A.R. disponibile (
                    <strong className="font-mono tabular-nums">
                      € {appState.fidelity.balanceEur.toFixed(2)}
                    </strong>
                    )
                  </span>
                </label>
              )}

              <div className="rounded-xl border border-[#e4dfd5] bg-white p-3 text-[11px] leading-relaxed text-[#596157]">
                <strong className="text-[#1f261e]">Cosa significa «senza commissioni OTA»?</strong>{' '}
                Le OTA (Online Travel Agencies) sono portali esterni che trattengono il 15–20% di commissione. Qui prenoti direttamente con l’agriturismo a prezzo trasparente e ricevi il 5% di cashback Fidelity.
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setBookingTarget(null)}
                  className="rounded-lg border border-[#e4dfd5] bg-white px-4 py-2 text-xs font-medium text-[#1f261e]"
                >
                  Annulla
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#2e5a27] px-5 py-2 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c]"
                >
                  Conferma diretta (0% OTA)
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
