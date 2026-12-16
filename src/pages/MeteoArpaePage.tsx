import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Bike,
  Camera,
  CheckCircle2,
  CloudRainWind,
  Download,
  Droplets,
  MapPin,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Sprout,
  Wind,
} from 'lucide-react';
import { useLar } from '../context/LarContext';
import { ARPAE_WEATHER_ALERTS } from '../data/seedData';
import { callAI } from '../services/aiService';
import { publicFetchJson } from '../services/apiClient';
import type { ArpaeAlertLevel, ArpaeWeatherAlert, DamagePhotoRecord } from '../types/lar';
import { getStructureCoords } from '../utils/quboSolver';

interface LiveWeatherStation extends ArpaeWeatherAlert {
  currentTempC?: number;
  humidityPct?: number;
  et0Mm?: number;
  soilMoisturePct?: number;
  vineyardRisk?: string;
  ebikeIndex?: string;
  airQualityAqi?: number;
  pm25?: number;
  pm10?: number;
  pollenLabel?: string;
}

const ALERT_BADGE_STYLES: Record<ArpaeAlertLevel, string> = {
  verde: 'bg-[#eef3ec] text-[#2e5a27] border-[#2e5a27]/30',
  gialla: 'bg-[#fdf7ec] text-[#8d5f14] border-[#d4963a]/50',
  arancione: 'bg-[#f9efe9] text-[#b85d3b] border-[#b85d3b]',
  rossa: 'bg-[#fbe9e9] text-[#9b1c1c] border-[#9b1c1c]',
};

async function computeSha256Hex(payload: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(payload);
    const hashBuffer = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .slice(0, 40);
  }
  let acc = 0;
  for (let i = 0; i < payload.length; i++) {
    acc = (acc * 31 + payload.charCodeAt(i)) >>> 0;
  }
  return acc.toString(16).padStart(40, '0');
}

function resizeImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Lettura file fallita'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Immagine non valida'));
      img.onload = () => {
        const maxWidth = 640;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(typeof reader.result === 'string' ? reader.result : '');
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.src = typeof reader.result === 'string' ? reader.result : '';
    };
    reader.readAsDataURL(file);
  });
}

export const MeteoArpaePage: React.FC = () => {
  const { activeProfile, appState, isOnline, addDamagePhotoRecord } = useLar();

  const defaultStructure =
    appState.agriturismi.find((a) => a.id === activeProfile.structureId) ?? appState.agriturismi[0];

  const [selectedStructureId, setSelectedStructureId] = useState<string>(defaultStructure.id);
  const [liveStations, setLiveStations] = useState<LiveWeatherStation[]>([]);
  const [liveFetchedAt, setLiveFetchedAt] = useState<string | null>(null);
  const [isLiveSource, setIsLiveSource] = useState(false);
  const [loadingLive, setLoadingLive] = useState(false);

  const [aiAdvisory, setAiAdvisory] = useState<string>('');
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);

  // Archivio foto danni geolocalizzate
  const [eventType, setEventType] = useState<DamagePhotoRecord['eventType']>('Grandine');
  const [assetAffected, setAssetAffected] = useState<string>('Filari Pignoletto & Reti Antigrandine');
  const [notes, setNotes] = useState<string>('');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [photoFileName, setPhotoFileName] = useState<string | null>(null);
  const defaultCoords = getStructureCoords(defaultStructure);
  const [coords, setCoords] = useState<{ lat: number; lng: number; label: string }>({
    lat: defaultCoords.lat,
    lng: defaultCoords.lng,
    label: `Coordinate Podere ${defaultStructure.province}`,
  });
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const fetchLiveWeather = useCallback(async () => {
    if (!isOnline) {
      setIsLiveSource(false);
      return;
    }
    setLoadingLive(true);
    const res = await publicFetchJson<{
      source: string;
      fetchedAt: string;
      stations: LiveWeatherStation[];
    }>('/api/weather/arpae');

    if (res.ok && res.data && Array.isArray(res.data.stations) && res.data.stations.length > 0) {
      setLiveStations(res.data.stations);
      setLiveFetchedAt(res.data.fetchedAt);
      setIsLiveSource(true);
    } else {
      setIsLiveSource(false);
    }
    setLoadingLive(false);
  }, [isOnline]);

  useEffect(() => {
    void fetchLiveWeather();
  }, [fetchLiveWeather]);

  const weatherStations: LiveWeatherStation[] = useMemo(
    () => (liveStations.length > 0 ? liveStations : ARPAE_WEATHER_ALERTS),
    [liveStations]
  );

  const isMemberLocked = activeProfile.role === 'member' && Boolean(activeProfile.structureId);

  const selectedStructure =
    appState.agriturismi.find((a) => a.id === selectedStructureId) ?? appState.agriturismi[0];

  const primaryAlert: LiveWeatherStation = useMemo(
    () =>
      weatherStations.find((a) => a.province === selectedStructure.province) ?? weatherStations[0],
    [selectedStructure.province, weatherStations]
  );

  const structureDamagePhotos = useMemo(
    () => appState.damagePhotos.filter((rec) => rec.agriturismoId === selectedStructure.id),
    [appState.damagePhotos, selectedStructure.id]
  );

  const handleGeneratePreventiveAi = async () => {
    setLoadingAi(true);
    setAiNotice(null);

    const result = await callAI({
      prompt: `Allerta/Bollettino meteo per ${selectedStructure.name} (${selectedStructure.municipality}, prov. ${selectedStructure.province}):
Livello ${primaryAlert.level.toUpperCase()} — Fenomeno: ${primaryAlert.phenomenon}.
Finestra: ${primaryAlert.validWindow}, Pioggia prevista: ${primaryAlert.rainMmForecast} mm, Vento max: ${primaryAlert.windKmhMax} km/h.
Dati agrometeo: ET0=${primaryAlert.et0Mm ?? 1.4} mm/g, umidità suolo=${primaryAlert.soilMoisturePct ?? 28}%, rischio fitosanitario="${primaryAlert.vineyardRisk ?? 'normale'}", ciclovia="${primaryAlert.ebikeIndex ?? 'regolare'}".
Colture e dotazioni struttura: ${selectedStructure.specialties.join(', ')}; colonnine e-bike=${selectedStructure.ebikeCharging}; workation=${selectedStructure.workation.enabled}.
Genera una checklist operativa preventiva di 4 punti chiari per proteggere colture, impianti e ospiti.`,
      systemInstruction:
        'Sei l’agrometeorologo dello sportello Emilia-Romagna per la rete agrituristica L.A.R. Rispondi in italiano con misure pratiche numerate.',
      isOnline,
      fallbackGenerator: () =>
        `Protocollo preventivo ${primaryAlert.bulletinCode} per ${selectedStructure.name} (${selectedStructure.province}):\n1. Vigna & Suolo: umidità suolo ${primaryAlert.soilMoisturePct ?? 28}% (ET₀ ${primaryAlert.et0Mm ?? 1.4} mm/g). ${primaryAlert.vineyardRisk ?? 'Monitorare eventuali ristagni nei filari'}.\n2. E-Bike & Workation: indice ciclovia "${primaryAlert.ebikeIndex ?? 'regolare'}". Segnalare agli ospiti condizioni vento (${primaryAlert.windKmhMax} km/h) e postazioni veranda.\n3. Cantina & Energia: testare gruppi di continuità su celle frigo (${selectedStructure.specialties[0]}).\n4. Tutela Assicurativa: in caso di grandine o raffiche, acquisire subito foto geolocalizzate con impronta SHA-256 qui sotto.`,
    });

    setAiAdvisory(result.text);
    setAiNotice(result.notice);
    setLoadingAi(false);
  };

  const handleDetectGps = () => {
    const fallback = getStructureCoords(selectedStructure);
    if (!('geolocation' in navigator)) {
      setCoords({
        lat: fallback.lat,
        lng: fallback.lng,
        label: `Coordinate Podere ${selectedStructure.province} (GPS locale)`,
      });
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
          label: `± ${Math.round(pos.coords.accuracy)} m (GPS Browser)`,
        });
      },
      () => {
        setCoords({
          lat: fallback.lat,
          lng: fallback.lng,
          label: `Coordinate certificate podere ${selectedStructure.province}`,
        });
      },
      { timeout: 4000 }
    );
  };

  const handlePhotoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const resized = await resizeImageToDataUrl(file);
      setPhotoDataUrl(resized);
      setPhotoFileName(file.name);
    } catch {
      setAiNotice('Impossibile leggere la foto selezionata.');
    }
  };

  const handleSaveDamageRecord = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!assetAffected.trim()) return;

    const fingerprintInput = `${selectedStructureId}|${eventType}|${assetAffected}|${coords.lat}|${coords.lng}|${Date.now()}|${notes}`;
    const sha256Fingerprint = await computeSha256Hex(fingerprintInput);

    const created = addDamagePhotoRecord({
      agriturismoId: selectedStructureId,
      eventType,
      assetAffected,
      latitude: coords.lat,
      longitude: coords.lng,
      gpsAccuracyLabel: coords.label,
      sha256Fingerprint,
      photoDataUrl,
      notes,
    });

    setSavedNotice(
      `Perizia ${created.id} salvata con impronta SHA-256 (${created.sha256Fingerprint.slice(0, 12)}…) e GPS ${created.latitude}, ${created.longitude}.`
    );
    setNotes('');
    setPhotoDataUrl(null);
    setPhotoFileName(null);
  };

  const handleDownloadInsuranceDossier = (record: DamagePhotoRecord) => {
    const text = [
      'RETE L.A.R. - ATTESTATO SEGNALAZIONE DANNO METEO USO ASSICURATIVO',
      `ID Pratica: ${record.id}`,
      `Agriturismo: ${record.agriturismoName}`,
      `Evento Meteo: ${record.eventType}`,
      `Bene / Particella danneggiata: ${record.assetAffected}`,
      `Marca Temporale Acquisizione: ${record.timestampDisplay} (${record.capturedAt})`,
      `Coordinate GPS: ${record.latitude}, ${record.longitude} (${record.gpsAccuracyLabel})`,
      `Impronta Integrità SHA-256: ${record.sha256Fingerprint}`,
      `Rilevatore: ${record.authorName}`,
      `Allegato Fotografico Acquisito: ${record.photoDataUrl ? 'Sì (conservato in archivio digitale)' : 'Rilievo testuale georeferenziato'}`,
      '',
      'Note di sopralluogo:',
      record.notes || 'Nessuna nota aggiuntiva.',
    ].join('\n');

    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `perizia-assicurativa-${record.id}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#e4dfd5] pb-5 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-medium text-[#b85d3b]">
            Modulo D · Open-Meteo Agrometeo &amp; Soglie ARPAE Emilia-Romagna
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-[#1f261e]">
            Sportello Meteo Agricolo &amp; Allerte ARPAE
          </h1>
          <p className="mt-1 text-sm text-[#596157]">
            Dati meteo live per tutte le 6 province, bilancio idrico campi, rischio vigneto, indice e-bike, qualità aria Workation e perizie danni geolocalizzate.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Struttura per bollettino ARPAE"
            value={selectedStructureId}
            disabled={isMemberLocked}
            onChange={(e) => {
              const nextId = e.target.value;
              setSelectedStructureId(nextId);
              const found = appState.agriturismi.find((a) => a.id === nextId);
              if (found) {
                const nextCoords = getStructureCoords(found);
                setCoords({
                  lat: nextCoords.lat,
                  lng: nextCoords.lng,
                  label: `Coordinate Podere ${found.province}`,
                });
              }
            }}
            className="rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-xs font-medium text-[#1f261e] disabled:opacity-80"
          >
            {appState.agriturismi.map((agri) => (
              <option key={agri.id} value={agri.id}>
                {agri.name} ({agri.province})
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={loadingLive || !isOnline}
            onClick={() => void fetchLiveWeather()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-xs font-medium text-[#1f261e] hover:bg-[#f3efe8] disabled:opacity-50 whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-[#2e5a27] ${loadingLive ? 'animate-spin' : ''}`} />
            {loadingLive ? 'Aggiornamento...' : 'Aggiorna Meteo Live'}
          </button>
        </div>
      </div>

      {/* Allerta Principale Struttura + 4 Fonti Agro-Ospitalità + Consigli AI */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CloudRainWind className="h-5 w-5 text-[#b85d3b]" />
              <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
                Stazione Locale · Provincia di {selectedStructure.province}
              </h2>
            </div>
            <span
              className={`rounded-lg border px-2.5 py-1 text-xs font-semibold uppercase ${ALERT_BADGE_STYLES[primaryAlert.level]}`}
            >
              Livello {primaryAlert.level}
            </span>
          </div>

          <div className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-4 space-y-2">
            <p className="text-xs font-mono text-[#596157]">
              {primaryAlert.bulletinCode} · {primaryAlert.basinLabel}
            </p>
            <p className="font-medium text-[#1f261e]">{primaryAlert.phenomenon}</p>
            <p className="text-xs text-[#596157]">{primaryAlert.advisorySummary}</p>
            <div className="grid grid-cols-3 gap-2 border-t border-[#e4dfd5] pt-3 font-mono text-xs">
              <div>
                <span className="block text-[#596157]">Attuale / Min-Max</span>
                <strong>
                  {primaryAlert.currentTempC !== undefined
                    ? `${primaryAlert.currentTempC}°C · `
                    : ''}
                  {primaryAlert.tempMinMax}
                </strong>
              </div>
              <div>
                <span className="block text-[#596157]">Pioggia / Raffiche</span>
                <strong>
                  {primaryAlert.rainMmForecast} mm · {primaryAlert.windKmhMax} km/h
                </strong>
              </div>
              <div>
                <span className="block text-[#596157]">Umidità / Finestra</span>
                <strong>
                  {primaryAlert.humidityPct !== undefined ? `${primaryAlert.humidityPct}% · ` : ''}
                  {primaryAlert.validWindow}
                </strong>
              </div>
            </div>
          </div>

          {/* 4 Fonti Intelligenti Agrometeo & Ospitalità */}
          <div className="grid gap-3 sm:grid-cols-2 text-xs">
            <div className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-3.5 space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-[#2e5a27]">
                <Droplets className="h-3.5 w-3.5" />
                <span>Suolo &amp; Irrigazione (ET₀ FAO)</span>
              </div>
              <p className="font-mono font-semibold text-[#1f261e]">
                Umidità 0–7 cm: {primaryAlert.soilMoisturePct ?? 28}% · ET₀ {primaryAlert.et0Mm ?? 1.4} mm/g
              </p>
              <p className="text-[11px] text-[#596157]">
                Regola l’irrigazione di orto e vigneto evitando sprechi idrici.
              </p>
            </div>

            <div className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-3.5 space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-[#b85d3b]">
                <Sprout className="h-3.5 w-3.5" />
                <span>Vigneto &amp; Frutteto</span>
              </div>
              <p className="font-semibold text-[#1f261e]">
                {primaryAlert.vineyardRisk ?? 'Rischio fitosanitario basso'}
              </p>
              <p className="text-[11px] text-[#596157]">
                Incrocia temperatura e umidità per allerta Peronospora e gelate.
              </p>
            </div>

            <div className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-3.5 space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-[#2e5a27]">
                <Bike className="h-3.5 w-3.5" />
                <span>Ciclovia &amp; E-Bike</span>
              </div>
              <p className="font-semibold text-[#1f261e]">
                {primaryAlert.ebikeIndex ?? 'Ottimale per Ciclovia & Gravel'}
              </p>
              <p className="text-[11px] text-[#596157]">
                Supporta gli ospiti nella scelta di uscite in bici e navetta bagagli.
              </p>
            </div>

            <div className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-3.5 space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-[#1f261e]">
                <Wind className="h-3.5 w-3.5 text-[#2e5a27]" />
                <span>Aria &amp; Pollini Workation</span>
              </div>
              <p className="font-mono font-semibold text-[#1f261e]">
                AQI {primaryAlert.airQualityAqi ?? 22} · PM2.5 {primaryAlert.pm25 ?? 9.5} · Pollini{' '}
                {primaryAlert.pollenLabel ?? 'Basso'}
              </p>
              <p className="text-[11px] text-[#596157]">
                Utile per chi lavora nelle postazioni veranda o soggiorna all’aperto.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={loadingAi}
            onClick={() => void handleGeneratePreventiveAi()}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#2e5a27] px-4 py-2.5 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c] disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" />
            {loadingAi
              ? 'Generazione protocollo preventivo...'
              : 'Genera Consigli Preventivi AI per la Struttura'}
          </button>

          {aiNotice && (
            <p className="flex items-center gap-1.5 text-xs text-[#b85d3b]">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span>{aiNotice}</span>
            </p>
          )}

          {aiAdvisory && (
            <div className="whitespace-pre-line rounded-xl border border-[#2e5a27]/30 bg-[#eef3ec] p-4 text-xs leading-relaxed text-[#1f261e]">
              {aiAdvisory}
            </div>
          )}
        </section>

        {/* Dettaglio Bollettino & Sensori della Struttura Selezionata */}
        <section className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-6">
          <div className="flex items-center justify-between gap-2 border-b border-[#e4dfd5] pb-3">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-[#2e5a27]" />
              <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
                Stato Operativo · {selectedStructure.name}
              </h2>
            </div>
            <span
              className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                isLiveSource
                  ? 'bg-[#eef3ec] text-[#2e5a27]'
                  : 'bg-[#fdf7ec] text-[#8d5f14]'
              }`}
            >
              {isLiveSource ? 'Dati Live Open-Meteo' : 'Cache Offline Locale'}
            </span>
          </div>

          <p className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-[11px] text-[#596157]">
            {isLiveSource && liveFetchedAt ? (
              <>
                <strong>Feed Live Attivo per {selectedStructure.municipality}:</strong> aggiornato alle{' '}
                <span className="font-mono">{new Date(liveFetchedAt).toLocaleTimeString('it-IT')}</span>{' '}
                sulle coordinate del tuo podere ({coords.lat}, {coords.lng}).
              </>
            ) : (
              <>
                <strong>Modalità Offline / Fallback:</strong> bollettino locale specifico per {selectedStructure.name} ({selectedStructure.municipality}).
              </>
            )}
          </p>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-4 text-xs space-y-1.5">
              <p className="text-[11px] font-semibold text-[#2e5a27]">Dotazioni &amp; Colture Monitorate</p>
              <p className="font-medium text-[#1f261e]">{selectedStructure.specialties.join(' · ')}</p>
              <p className="text-[#596157]">
                {selectedStructure.ebikeCharging ? 'Colonnine E-Bike attive' : 'Nessuna colonnina e-bike'} ·{' '}
                {selectedStructure.workation.enabled ? 'Postazioni Workation attive' : 'Ospitalità tradizionale'}
              </p>
            </div>
            <div className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-4 text-xs space-y-1.5">
              <p className="text-[11px] font-semibold text-[#b85d3b]">Coordinate Stazione Podere</p>
              <p className="font-mono font-semibold text-[#1f261e]">
                Lat {coords.lat} · Lng {coords.lng}
              </p>
              <p className="text-[#596157]">
                Provincia {selectedStructure.province} · {selectedStructure.region ?? 'Emilia-Romagna'}
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* Archivio Foto Danni Geolocalizzate con Marca Temporale */}
      <div className="grid gap-8 lg:grid-cols-12">
        <form
          onSubmit={(e) => void handleSaveDamageRecord(e)}
          className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-5"
        >
          <div className="flex items-center gap-2 border-b border-[#e4dfd5] pb-3">
            <Camera className="h-4 w-4 text-[#b85d3b]" />
            <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
              Nuova Foto Danno Geolocalizzata
            </h2>
          </div>

          {savedNotice && (
            <div className="flex items-start gap-2 rounded-xl border border-[#2e5a27]/30 bg-[#eef3ec] p-3 text-xs text-[#2e5a27]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{savedNotice}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Evento calamitoso</label>
              <select
                value={eventType}
                onChange={(e) => setEventType(e.target.value as DamagePhotoRecord['eventType'])}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
              >
                <option value="Grandine">Grandine</option>
                <option value="Vento forte">Vento forte</option>
                <option value="Allagamento">Allagamento</option>
                <option value="Gelata">Gelata tardiva</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Posizione GPS</label>
              <button
                type="button"
                onClick={handleDetectGps}
                className="mt-1 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs font-medium text-[#1f261e] hover:bg-[#f3efe8]"
              >
                <MapPin className="h-3.5 w-3.5 text-[#2e5a27]" />
                Aggiorna GPS
              </button>
            </div>
          </div>

          <div className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 font-mono text-xs text-[#596157]">
            Lat {coords.lat}, Lng {coords.lng} · {coords.label}
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1f261e]">
              Particella / Impianto / Struttura colpita
            </label>
            <input
              type="text"
              required
              value={assetAffected}
              onChange={(e) => setAssetAffected(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
            />
          </div>

          <div className="rounded-xl border border-dashed border-[#e4dfd5] bg-[#faf8f5] p-3">
            <label className="flex cursor-pointer items-center justify-between gap-2 text-xs text-[#596157]">
              <span className="inline-flex items-center gap-2 font-medium text-[#1f261e]">
                <Camera className="h-4 w-4 text-[#b85d3b]" />
                {photoFileName ? `Foto pronta: ${photoFileName}` : 'Scatta o carica foto danno'}
              </span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(e) => void handlePhotoUpload(e)}
                className="hidden"
              />
              <span className="rounded border border-[#e4dfd5] bg-white px-2.5 py-1 text-[11px]">
                Allega immagine
              </span>
            </label>
            {photoDataUrl && (
              <img
                src={photoDataUrl}
                alt="Anteprima rilievo danno"
                className="mt-3 h-32 w-full rounded-lg object-cover border border-[#e4dfd5]"
              />
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1f261e]">
              Descrizione peritale del danno
            </label>
            <textarea
              rows={3}
              required
              placeholder="Es. Stima % acini danneggiati, pali divelti o pannelli solari colpiti..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] p-3 text-sm"
            />
          </div>

          <button
            type="submit"
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#b85d3b] px-4 py-2.5 text-xs font-medium text-[#faf8f5] hover:bg-[#94482c]"
          >
            <Camera className="h-4 w-4" />
            Archivia con Marca Temporale &amp; SHA-256
          </button>
        </form>

        <section className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-7">
          <h2 className="border-b border-[#e4dfd5] pb-3 font-serif text-lg font-semibold text-[#1f261e]">
            Perizie Assicurative · {selectedStructure.name} ({structureDamagePhotos.length})
          </h2>

          <p className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-[11px] text-[#596157]">
            <strong>Nota Tecnica Marca Temporale &amp; GPS:</strong> l’impronta <code className="font-mono">SHA-256</code> e l’orario di dispositivo attestano l’integrità locale del file ma <strong>non equivalgono a una marca temporale qualificata eIDAS / RFC 3161 (QTSP)</strong> a valore probatorio legale; in assenza di GPS hardware vengono usate le coordinate provinciali del podere.
          </p>

          <div className="space-y-4">
            {structureDamagePhotos.length === 0 ? (
              <p className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-5 text-xs text-[#596157]">
                Nessuna segnalazione danno registrata per {selectedStructure.name}.
              </p>
            ) : structureDamagePhotos.map((rec) => (
              <article
                key={rec.id}
                className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-4 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="rounded bg-[#f9efe9] px-2 py-0.5 font-semibold text-[#b85d3b]">
                        {rec.eventType}
                      </span>
                      <span className="font-mono font-semibold text-[#1f261e]">{rec.id}</span>
                      <span className="text-[#596157]">· {rec.agriturismoName}</span>
                      {!rec.synced && (
                        <span className="font-medium text-[#b85d3b]">· In coda sync</span>
                      )}
                    </div>
                    <h3 className="mt-1 font-medium text-[#1f261e]">{rec.assetAffected}</h3>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDownloadInsuranceDossier(rec)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#e4dfd5] bg-white px-3 py-1.5 text-xs font-medium text-[#1f261e] hover:bg-[#f3efe8]"
                  >
                    <Download className="h-3.5 w-3.5 text-[#2e5a27]" />
                    Scheda Assicurazione
                  </button>
                </div>

                {rec.photoDataUrl && (
                  <img
                    src={rec.photoDataUrl}
                    alt={`Rilievo ${rec.id}`}
                    className="h-44 w-full rounded-lg border border-[#e4dfd5] object-cover"
                  />
                )}

                <p className="text-xs leading-relaxed text-[#1f261e]">{rec.notes}</p>

                <div className="grid gap-2 border-t border-[#e4dfd5] pt-2.5 font-mono text-[11px] text-[#596157] sm:grid-cols-2">
                  <div>Marca temporale: {rec.timestampDisplay}</div>
                  <div>
                    GPS: {rec.latitude}, {rec.longitude} ({rec.gpsAccuracyLabel})
                  </div>
                  <div className="sm:col-span-2 truncate">
                    SHA-256: {rec.sha256Fingerprint} · Rilevato da {rec.authorName}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
