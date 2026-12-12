import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BatteryCharging,
  Bike,
  CalendarCheck,
  CheckCircle2,
  HeartHandshake,
  Luggage,
} from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { QRCodeBlock } from '../components/ui/QRCodeBlock';
import { useLar } from '../context/LarContext';
import { FARM_EVENTS } from '../data/seedData';
import type { AdoptionKind } from '../types/lar';
import { withBasePath } from '../utils/assetUrl';

export const ExperiencesCyclingPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    appState,
    createAdoption,
    bookFarmEvent,
    createLuggageTransfer,
  } = useLar();

  const [activeTab, setActiveTab] = useState<'adozioni' | 'eventi' | 'cicloturismo'>('adozioni');
  const highlightedCertCode = searchParams.get('cert')?.trim() ?? '';

  // Form Adozioni
  const [kind, setKind] = useState<AdoptionKind>('Filare');
  const [agriturismoId, setAgriturismoId] = useState(appState.agriturismi[0].id);
  const [adopterName, setAdopterName] = useState('Chiara Lombardi');
  const [dedication, setDedication] = useState('Per ricordare l’autunno tra le vigne emiliane');
  const [adoptionFeedback, setAdoptionFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  // Form Trasporto Bagagli
  const [fromFarm, setFromFarm] = useState('Podere San Giorgio');
  const [toFarm, setToFarm] = useState('Tenuta Valle del Reno');
  const [travelerName, setTravelerName] = useState('Chiara Lombardi');
  const [transferDate, setTransferDate] = useState('2026-12-20');
  const [bagsCount, setBagsCount] = useState(2);
  const [routeName, setRouteName] = useState('Ciclovia del Sole · Pianura Bolognese - Argenta');
  const [luggageFeedback, setLuggageFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (highlightedCertCode) {
      setActiveTab('adozioni');
    }
  }, [highlightedCertCode]);

  const verifiedCert = highlightedCertCode
    ? appState.adoptions.find(
        (a) => a.certificateCode.toUpperCase() === highlightedCertCode.toUpperCase()
      ) ?? null
    : null;

  const handleAdopt = (event: React.FormEvent) => {
    event.preventDefault();
    const cleanName = (adopterName.trim() || 'Ospite L.A.R.').toLowerCase();
    const cleanDedication = (dedication.trim() || 'Sostegno agricoltura biologica').toLowerCase();

    const duplicate = appState.adoptions.find(
      (a) =>
        a.kind === kind &&
        a.agriturismoId === agriturismoId &&
        a.adopterName.trim().toLowerCase() === cleanName &&
        a.dedication.trim().toLowerCase() === cleanDedication
    );

    if (duplicate) {
      setAdoptionFeedback({
        ok: false,
        message: `Questo certificato (${duplicate.certificateCode}) è già stato generato per ${duplicate.adopterName}. Cambia intestatario, dedica o tipologia per crearne uno nuovo.`,
      });
      return;
    }

    const created = createAdoption({
      kind,
      agriturismoId,
      adopterName: adopterName.trim() || 'Ospite L.A.R.',
      dedication: dedication.trim() || 'Sostegno agricoltura biologica',
    });
    setAdoptionFeedback({
      ok: true,
      message: `Certificato ${created.certificateCode} emesso per ${created.kind} presso ${created.agriturismoName}!`,
    });
  };

  const handleLuggageSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const req = createLuggageTransfer({
      fromAgriturismo: fromFarm,
      toAgriturismo: toFarm,
      travelerName,
      transferDate,
      bagsCount,
      routeName,
    });
    setLuggageFeedback(
      `Navetta bagagli ${req.id} prenotata da ${req.fromAgriturismo} a ${req.toAgriturismo}.`
    );
  };

  const hubFarms = appState.agriturismi.filter((a) => a.ebikeCharging || a.luggageTransferHub);

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#e4dfd5] pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-[#b85d3b]">
            Territorio Vivo · Emilia-Romagna Sostenibile
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-[#1f261e]">
            Adozioni Rurali, Eventi &amp; Cicloturismo
          </h1>
          <p className="mt-1 text-sm text-[#596157]">
            Adotta un filare o un alveare con certificato digitale verificabile via QR, partecipa alle fattorie didattiche e pianifica le tappe e-bike con navetta bagagli tra soci.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[#e4dfd5] bg-white p-1 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('adozioni')}
            className={`rounded-lg px-3 py-2 text-xs font-medium whitespace-nowrap ${
              activeTab === 'adozioni' ? 'bg-[#2e5a27] text-[#faf8f5]' : 'text-[#596157]'
            }`}
          >
            Adotta Filare / Alveare / Albero
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('eventi')}
            className={`rounded-lg px-3 py-2 text-xs font-medium whitespace-nowrap ${
              activeTab === 'eventi' ? 'bg-[#2e5a27] text-[#faf8f5]' : 'text-[#596157]'
            }`}
          >
            Eventi &amp; Fattorie Didattiche
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('cicloturismo')}
            className={`rounded-lg px-3 py-2 text-xs font-medium whitespace-nowrap ${
              activeTab === 'cicloturismo' ? 'bg-[#2e5a27] text-[#faf8f5]' : 'text-[#596157]'
            }`}
          >
            Mappa Cicloturismo &amp; Bagagli
          </button>
        </div>
      </div>

      {activeTab === 'adozioni' && (
        <div className="space-y-6">
          {highlightedCertCode && (
            <div className="rounded-2xl border border-[#2e5a27]/40 bg-[#eef3ec] p-5">
              {verifiedCert ? (
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div>
                    <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2e5a27]">
                      <CheckCircle2 className="h-4 w-4" />
                      Certificato Digitale L.A.R. Verificato via QR
                    </p>
                    <h2 className="mt-1 font-serif text-xl font-semibold text-[#1f261e]">
                      {verifiedCert.certificateCode} · {verifiedCert.kind} presso {verifiedCert.agriturismoName}
                    </h2>
                    <p className="mt-1 text-xs text-[#1f261e]">
                      Intestato a <strong>{verifiedCert.adopterName}</strong> · Dedica: «{verifiedCert.dedication}» · Ricompensa: {verifiedCert.rewardIncluded}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSearchParams({})}
                    className="rounded-lg border border-[#2e5a27]/30 bg-white px-3 py-1.5 text-xs font-medium text-[#2e5a27] whitespace-nowrap"
                  >
                    Chiudi verifica
                  </button>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3 text-xs text-[#94482c]">
                  <span>
                    Codice certificato <code className="font-mono font-semibold">{highlightedCertCode}</code> non trovato in questo dispositivo.
                  </span>
                  <button
                    type="button"
                    onClick={() => setSearchParams({})}
                    className="underline"
                  >
                    Chiudi
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="grid gap-8 lg:grid-cols-12">
            <form
              onSubmit={handleAdopt}
              className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-5"
            >
              <div className="flex items-center gap-2 border-b border-[#e4dfd5] pb-3">
                <HeartHandshake className="h-4 w-4 text-[#2e5a27]" />
                <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
                  Sostieni un progetto agricolo
                </h2>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {(['Filare', 'Alveare', 'Albero'] as AdoptionKind[]).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setKind(k)}
                    className={`rounded-xl border p-3 text-center text-xs transition-colors ${
                      kind === k
                        ? 'border-[#2e5a27] bg-[#eef3ec] font-semibold text-[#2e5a27]'
                        : 'border-[#e4dfd5] bg-[#faf8f5] text-[#596157]'
                    }`}
                  >
                    <div>{k}</div>
                    <div className="mt-1 font-mono tabular-nums">
                      € {k === 'Alveare' ? 120 : k === 'Filare' ? 90 : 75}
                    </div>
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1f261e]">
                  Agriturismo custode
                </label>
                <select
                  value={agriturismoId}
                  onChange={(e) => setAgriturismoId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
                >
                  {appState.agriturismi.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.province})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1f261e]">
                  Intestatario certificato
                </label>
                <input
                  required
                  type="text"
                  value={adopterName}
                  onChange={(e) => setAdopterName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1f261e]">
                  Dedica per targa in azienda
                </label>
                <input
                  required
                  type="text"
                  value={dedication}
                  onChange={(e) => setDedication(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
                />
              </div>

              {adoptionFeedback && (
                <div
                  className={`flex items-start gap-2 rounded-lg p-3 text-xs ${
                    adoptionFeedback.ok
                      ? 'bg-[#eef3ec] text-[#2e5a27]'
                      : 'bg-[#f9efe9] text-[#94482c]'
                  }`}
                >
                  {adoptionFeedback.ok ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  ) : (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  )}
                  <span>{adoptionFeedback.message}</span>
                </div>
              )}

              <button
                type="submit"
                className="w-full rounded-lg bg-[#2e5a27] px-4 py-2.5 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c]"
              >
                Adotta e genera Certificato Digitale
              </button>
            </form>

            {/* Certificati Digitali emessi */}
            <div className="space-y-4 lg:col-span-7">
              <h2 className="font-serif text-xl font-semibold text-[#1f261e]">
                I tuoi Certificati Digitali L.A.R.
              </h2>
              {appState.adoptions.map((adoption) => {
                const isSelected =
                  highlightedCertCode.toUpperCase() === adoption.certificateCode.toUpperCase();
                return (
                  <article
                    key={adoption.id}
                    className={`flex flex-col justify-between gap-4 rounded-2xl border bg-white p-6 sm:flex-row sm:items-center ${
                      isSelected ? 'border-[#2e5a27] ring-2 ring-[#2e5a27]/20' : 'border-[#2e5a27]/30'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <p className="font-mono text-xs font-semibold text-[#b85d3b]">
                        {adoption.certificateCode} · Adozione {adoption.kind}
                      </p>
                      <h3 className="font-serif text-xl font-semibold text-[#1f261e]">
                        {adoption.agriturismoName}
                      </h3>
                      <p className="text-sm text-[#1f261e]">
                        Custodito per: <strong>{adoption.adopterName}</strong>
                      </p>
                      <p className="text-xs italic text-[#596157]">“{adoption.dedication}”</p>
                      <p className="pt-1 text-xs text-[#2e5a27]">
                        Ricompensa inclusa: {adoption.rewardIncluded}
                      </p>
                    </div>
                    <div className="shrink-0">
                      <QRCodeBlock
                        key={adoption.id}
                        value={`${window.location.origin}${withBasePath(
                          `esperienze-ciclo?cert=${encodeURIComponent(adoption.certificateCode)}`
                        )}`}
                        size={150}
                        label="Verifica Certificato"
                        downloadFileName={`certificato-${adoption.certificateCode}.png`}
                      />
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'eventi' && (
        <div className="grid gap-6 md:grid-cols-2">
          {FARM_EVENTS.map((evt) => {
            const isBooked = appState.bookedEventIds.includes(evt.id);
            return (
              <article
                key={evt.id}
                className="flex flex-col justify-between rounded-2xl border border-[#e4dfd5] bg-white p-6"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#596157]">
                    <span className="font-semibold text-[#b85d3b]">{evt.category}</span>
                    <span className="tabular-nums">
                      {isBooked ? evt.seatsLeft - 1 : evt.seatsLeft} posti disponibili
                    </span>
                  </div>
                  <h2 className="mt-2 font-serif text-xl font-semibold text-[#1f261e]">
                    {evt.title}
                  </h2>
                  <p className="mt-1.5 text-xs font-medium text-[#2e5a27]">
                    {evt.agriturismoName}
                  </p>
                  <p className="mt-1 text-xs text-[#596157]">{evt.dateLabel}</p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-[#e4dfd5] pt-4">
                  <span className="font-mono text-base font-semibold tabular-nums text-[#1f261e]">
                    € {evt.priceEur} / persona
                  </span>
                  {isBooked ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2e5a27]">
                      <CheckCircle2 className="h-4 w-4" />
                      Posto riservato
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => bookFarmEvent(evt.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#2e5a27] px-4 py-2 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c]"
                    >
                      <CalendarCheck className="h-3.5 w-3.5" />
                      Prenota esperienza
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {activeTab === 'cicloturismo' && (
        <div className="space-y-8">
          {/* Mappa schematica Cicloturismo e Cammini */}
          <section className="rounded-2xl border border-[#e4dfd5] bg-white p-6">
            <div className="flex flex-col justify-between gap-2 border-b border-[#e4dfd5] pb-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="font-serif text-xl font-semibold text-[#1f261e]">
                  Corridoi Cicloturistici &amp; Colonnine E-Bike Emilia-Romagna
                </h2>
                <p className="text-xs text-[#596157]">
                  Tappe collegate tra Ciclovia del Sole, Via Emilia Gravel e Sentiero dei Calanchi con servizio navetta bagagli.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2e5a27]">
                <BatteryCharging className="h-4 w-4" />
                {hubFarms.filter((f) => f.ebikeCharging).length} stazioni e-bike attive
              </span>
            </div>

            <div className="mt-5 overflow-x-auto">
              <svg
                viewBox="0 0 920 240"
                className="w-full min-w-[680px] rounded-xl border border-[#e4dfd5] bg-[#faf8f5]"
                role="img"
                aria-label="Mappa cicloturistica delle tappe agrituristiche L.A.R. in Emilia-Romagna"
              >
                <path
                  d="M 80 140 Q 250 75 430 115 T 820 130"
                  fill="none"
                  stroke="#2e5a27"
                  strokeWidth="4"
                  strokeDasharray="8 6"
                />
                <path
                  d="M 430 115 Q 590 185 760 175"
                  fill="none"
                  stroke="#b85d3b"
                  strokeWidth="3"
                />

                {[
                  { x: 95, y: 140, label: 'Corte dei Colli & Gravel (PC)', sub: 'E-Bike · Bagagli' },
                  { x: 255, y: 98, label: 'Podere Parmigiano (PR)', sub: 'Hub Bagagli' },
                  { x: 430, y: 115, label: 'Corte delle Querce (MO)', sub: 'E-Bike 22kW' },
                  { x: 605, y: 108, label: 'Podere San Giorgio (BO)', sub: 'Sede L.A.R. · E-Bike' },
                  { x: 805, y: 128, label: 'Tenuta Valle del Reno (FE)', sub: 'Officina · Bagagli' },
                  { x: 735, y: 178, label: 'Vigne Antiche (RA)', sub: 'E-Bike · Calanchi' },
                ].map((node) => (
                  <g key={node.label}>
                    <circle cx={node.x} cy={node.y} r="10" fill="#2e5a27" stroke="#faf8f5" strokeWidth="3" />
                    <text
                      x={node.x}
                      y={node.y - 18}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="600"
                      fill="#1f261e"
                    >
                      {node.label}
                    </text>
                    <text
                      x={node.x}
                      y={node.y + 24}
                      textAnchor="middle"
                      fontSize="10"
                      fill="#b85d3b"
                    >
                      {node.sub}
                    </text>
                  </g>
                ))}
              </svg>
              <p className="mt-2 text-[11px] text-[#596157]">
                <strong>Mappa schematica illustrativa:</strong> tracciato dimostrativo delle tappe L.A.R. senza feed cartografici GIS/GPS live; le prenotazioni navetta bagagli vengono salvate localmente in coda demo.
              </p>
            </div>
          </section>

          {/* Prenotazione Trasporto Bagagli */}
          <div className="grid gap-8 lg:grid-cols-12">
            <form
              onSubmit={handleLuggageSubmit}
              className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-5"
            >
              <div className="flex items-center gap-2 border-b border-[#e4dfd5] pb-3">
                <Luggage className="h-4 w-4 text-[#b85d3b]" />
                <h3 className="font-serif text-lg font-semibold text-[#1f261e]">
                  Prenota trasporto bagagli tra soci
                </h3>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#1f261e]">Tappa partenza</label>
                  <select
                    value={fromFarm}
                    onChange={(e) => setFromFarm(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2.5 py-2 text-xs"
                  >
                    {appState.agriturismi.map((a) => (
                      <option key={a.id} value={a.name}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1f261e]">Tappa arrivo</label>
                  <select
                    value={toFarm}
                    onChange={(e) => setToFarm(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2.5 py-2 text-xs"
                  >
                    {appState.agriturismi.map((a) => (
                      <option key={a.id} value={a.name}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1f261e]">Percorso / Cammino</label>
                <select
                  value={routeName}
                  onChange={(e) => setRouteName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs"
                >
                  <option value="Ciclovia del Sole · Pianura Bolognese - Argenta">
                    Ciclovia del Sole · Pianura Bolognese - Argenta
                  </option>
                  <option value="Via Emilia Gravel · Piacenza - Modena">
                    Via Emilia Gravel · Piacenza - Modena
                  </option>
                  <option value="Sentiero dei Calanchi · Bologna - Brisighella">
                    Sentiero dei Calanchi · Bologna - Brisighella
                  </option>
                </select>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="sm:col-span-1">
                  <label className="block text-xs font-medium text-[#1f261e]">Colli</label>
                  <input
                    required
                    type="number"
                    min={1}
                    max={10}
                    value={bagsCount}
                    onChange={(e) => setBagsCount(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2.5 py-2 text-sm tabular-nums"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#1f261e]">Data tappa</label>
                  <input
                    required
                    type="date"
                    value={transferDate}
                    onChange={(e) => setTransferDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1f261e]">Nominativo ciclista</label>
                <input
                  required
                  type="text"
                  value={travelerName}
                  onChange={(e) => setTravelerName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
                />
              </div>

              {luggageFeedback && (
                <p className="rounded-lg bg-[#eef3ec] p-3 text-xs text-[#2e5a27]">
                  {luggageFeedback}
                </p>
              )}

              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#2e5a27] px-4 py-2.5 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c]"
              >
                <Bike className="h-4 w-4" />
                Prenota trasporto bagagli
              </button>
            </form>

            <div className="space-y-3 lg:col-span-7">
              <h3 className="font-serif text-xl font-semibold text-[#1f261e]">
                Trasporti bagagli programmati
              </h3>
              {appState.luggageTransfers.map((tr) => (
                <div
                  key={tr.id}
                  className="flex flex-col justify-between gap-2 rounded-xl border border-[#e4dfd5] bg-white p-5 sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="font-mono text-xs text-[#b85d3b]">
                      {tr.id} · {tr.transferDate} · {tr.bagsCount} bagagli
                    </p>
                    <p className="mt-1 font-serif text-base font-semibold text-[#1f261e]">
                      {tr.fromAgriturismo} → {tr.toAgriturismo}
                    </p>
                    <p className="mt-0.5 text-xs text-[#596157]">
                      {tr.routeName} · Viaggiatore: {tr.travelerName}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-[#2e5a27]">
                    {tr.synced ? 'Confermato' : 'In coda offline'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
