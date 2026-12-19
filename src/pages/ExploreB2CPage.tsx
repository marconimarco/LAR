/** Pagina Esplora & Workation strutture agrituristiche L.A.R. (`/scopri`). */
import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bike,
  Calendar,
  CheckCircle2,
  Edit3,
  Laptop,
  MapPin,
  MessageSquare,
  Save,
  Search,
  Sprout,
  Trash2,
  Upload,
  Wifi,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLar } from '../context/LarContext';
import {
  ITALIAN_REGIONS,
  ITALY_MAP_VIEWBOX,
  getProvinceInfo,
  getRegionById,
  getRegionForProvince,
  projectLatLng,
} from '../data/italyRegionsMap';
import type { Agriturismo, BookingKind } from '../types/lar';
import { withBasePath } from '../utils/assetUrl';
import { resizeImageFileToDataUrl } from '../utils/imageResize';
import { getStructureCoords } from '../utils/quboSolver';

type FeatureFilter = 'all' | 'workation' | 'cycling';

function resolveRegionIdForStructure(agri: Agriturismo): string {
  const byProv = getRegionForProvince(agri.province);
  if (byProv) return byProv.id;
  if (agri.region) {
    const found = ITALIAN_REGIONS.find(
      (r) => r.name.toLowerCase() === agri.region?.trim().toLowerCase()
    );
    if (found) return found.id;
  }
  return 'emilia-romagna';
}

export const ExploreB2CPage: React.FC = () => {
  const { appState, activeProfile, canEditStructure, updateAgriturismoRag, createBooking, isOnline } = useLar();
  const [selectedRegionId, setSelectedRegionId] = useState<string | null>(null);
  const [hoveredRegionId, setHoveredRegionId] = useState<string | null>(null);
  const [selectedProvince, setSelectedProvince] = useState<string>('ALL');
  const [featureFilter, setFeatureFilter] = useState<FeatureFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [highlightedStructureId, setHighlightedStructureId] = useState<string | null>(null);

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
  const [guestPhone, setGuestPhone] = useState('+39 348 9120345');
  const [contactError, setContactError] = useState<string | null>(null);
  const [checkIn, setCheckIn] = useState('2026-12-19');
  const [checkOut, setCheckOut] = useState('2026-12-21');
  const [guestsCount, setGuestsCount] = useState(2);
  const [experienceSelected, setExperienceSelected] = useState('');
  const [useCashback, setUseCashback] = useState(false);
  const [bookingFeedback, setBookingFeedback] = useState<string | null>(null);

  // Modale modifica scheda pubblica (solo per strutture di proprietà dell'utente)
  const [editTarget, setEditTarget] = useState<Agriturismo | null>(null);
  const [editName, setEditName] = useState('');
  const [editRegion, setEditRegion] = useState('Emilia-Romagna');
  const [editProvince, setEditProvince] = useState('BO');
  const [editMunicipality, setEditMunicipality] = useState('');
  const [editRoomsTotal, setEditRoomsTotal] = useState(4);
  const [editPricePerNight, setEditPricePerNight] = useState(120);
  const [editImageUrl, setEditImageUrl] = useState<string | null>(null);
  const [editDescription, setEditDescription] = useState('');
  const [editSpecialties, setEditSpecialties] = useState('');
  const [editExperiences, setEditExperiences] = useState('');
  const [editAllergens, setEditAllergens] = useState('');
  const [editWorkEnabled, setEditWorkEnabled] = useState(true);
  const [editWorkQuietZone, setEditWorkQuietZone] = useState('');
  const [editWorkDesks, setEditWorkDesks] = useState(4);
  const [editWorkPrice, setEditWorkPrice] = useState(95);
  const [editEbike, setEditEbike] = useState(true);
  const [editLuggage, setEditLuggage] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const openEditModal = (structure: Agriturismo) => {
    if (!canEditStructure(structure.id)) return;
    setEditTarget(structure);
    setEditName(structure.name);
    setEditRegion(structure.region || getRegionForProvince(structure.province)?.name || 'Emilia-Romagna');
    setEditProvince(structure.province);
    setEditMunicipality(structure.municipality);
    setEditRoomsTotal(structure.roomsTotal);
    setEditPricePerNight(structure.pricePerNightEur);
    setEditImageUrl(structure.imageUrl);
    setEditDescription(structure.description);
    setEditSpecialties(structure.specialties.join(', '));
    setEditExperiences(structure.experiences.join(', '));
    setEditAllergens(structure.allergenOptions.join(', '));
    setEditWorkEnabled(structure.workation.enabled);
    setEditWorkQuietZone(structure.workation.quietZoneLabel);
    setEditWorkDesks(structure.workation.vineyardDesks);
    setEditWorkPrice(structure.workation.weekdayPriceEur);
    setEditEbike(structure.ebikeCharging);
    setEditLuggage(structure.luggageTransferHub);
  };

  const handleEditPhotoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const dataUrl = await resizeImageFileToDataUrl(file, 960, 0.82);
      setEditImageUrl(dataUrl);
    } finally {
      setUploadingPhoto(false);
      event.target.value = '';
    }
  };

  const handleSaveEditModal = (event: React.FormEvent) => {
    event.preventDefault();
    if (!editTarget || !canEditStructure(editTarget.id)) return;
    const toTags = (s: string) =>
      s
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean);
    updateAgriturismoRag(editTarget.id, {
      name: editName.trim() || editTarget.name,
      region: editRegion,
      province: editProvince.trim().toUpperCase() || editTarget.province,
      municipality: editMunicipality.trim() || editTarget.municipality,
      roomsTotal: Math.max(1, Number(editRoomsTotal) || editTarget.roomsTotal),
      pricePerNightEur: Math.max(30, Number(editPricePerNight) || editTarget.pricePerNightEur),
      imageUrl: editImageUrl?.trim() ? editImageUrl.trim() : null,
      description: editDescription.trim(),
      specialties: toTags(editSpecialties),
      experiences: toTags(editExperiences),
      allergenOptions: toTags(editAllergens),
      ebikeCharging: editEbike,
      luggageTransferHub: editLuggage,
      workation: {
        ...editTarget.workation,
        enabled: editWorkEnabled,
        quietZoneLabel: editWorkQuietZone.trim() || editTarget.workation.quietZoneLabel,
        vineyardDesks: Math.max(1, Number(editWorkDesks) || editTarget.workation.vineyardDesks),
        weekdayPriceEur: Math.max(30, Number(editWorkPrice) || editTarget.workation.weekdayPriceEur),
      },
    });
    setBookingFeedback(
      `Scheda pubblica di "${editName.trim() || editTarget.name}" aggiornata e salvata su Esplora & Workation.`
    );
    setEditTarget(null);
  };

  useEffect(() => {
    setGuestName(activeProfile.role === 'guest' ? 'Chiara Lombardi' : activeProfile.fullName);
  }, [activeProfile.role, activeProfile.fullName]);

  const activeStructures = useMemo(
    () => appState.agriturismi.filter((item) => item.status !== 'sospeso'),
    [appState.agriturismi]
  );

  const activeRegion = useMemo(
    () => (selectedRegionId ? getRegionById(selectedRegionId) ?? null : null),
    [selectedRegionId]
  );

  const structuresByRegion = useMemo(() => {
    const map = new Map<string, Agriturismo[]>();
    for (const reg of ITALIAN_REGIONS) {
      map.set(reg.id, []);
    }
    for (const agri of activeStructures) {
      const regId = resolveRegionIdForStructure(agri);
      const list = map.get(regId) ?? [];
      list.push(agri);
      map.set(regId, list);
    }
    return map;
  }, [activeStructures]);

  const coveredRegionsCount = useMemo(() => {
    let count = 0;
    for (const list of structuresByRegion.values()) {
      if (list.length > 0) count += 1;
    }
    return count;
  }, [structuresByRegion]);

  const regionStructures = useMemo(() => {
    if (!activeRegion) return activeStructures;
    return structuresByRegion.get(activeRegion.id) ?? [];
  }, [activeRegion, activeStructures, structuresByRegion]);

  const mapPanelStructures = useMemo(() => {
    if (selectedProvince === 'ALL') return regionStructures;
    return regionStructures.filter((s) => s.province === selectedProvince);
  }, [regionStructures, selectedProvince]);

  const visibleStructures = useMemo(() => {
    return activeStructures.filter((item) => {
      const regId = resolveRegionIdForStructure(item);
      const matchesRegion = !selectedRegionId || regId === selectedRegionId;
      const matchesProvince = selectedProvince === 'ALL' || item.province === selectedProvince;
      const matchesFeature =
        featureFilter === 'all' ||
        (featureFilter === 'workation' && item.workation.enabled) ||
        (featureFilter === 'cycling' && (item.ebikeCharging || item.luggageTransferHub));
      const q = searchQuery.trim().toLowerCase();
      const provInfo = getProvinceInfo(item.province);
      const matchesQuery =
        q.length === 0 ||
        item.name.toLowerCase().includes(q) ||
        item.municipality.toLowerCase().includes(q) ||
        item.province.toLowerCase().includes(q) ||
        (provInfo?.name.toLowerCase().includes(q) ?? false) ||
        (item.region?.toLowerCase().includes(q) ?? false) ||
        item.specialties.some((s) => s.toLowerCase().includes(q));
      return matchesRegion && matchesProvince && matchesFeature && matchesQuery;
    });
  }, [activeStructures, selectedRegionId, selectedProvince, featureFilter, searchQuery]);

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
    setContactError(null);
    setBookingFeedback(null);
  };

  const handleSelectRegion = (regionId: string | null) => {
    setSelectedRegionId(regionId);
    setSelectedProvince('ALL');
    setHighlightedStructureId(null);
  };

  const handleSelectPin = (structure: Agriturismo) => {
    const regId = resolveRegionIdForStructure(structure);
    setSelectedRegionId(regId);
    setSelectedProvince(structure.province);
    setHighlightedStructureId(structure.id);
    const el = document.getElementById(`structure-card-${structure.id}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const handleSubmitBooking = (event: React.FormEvent) => {
    event.preventDefault();
    if (!bookingTarget) return;
    if (!guestEmail.trim() && !guestPhone.trim()) {
      setContactError('Inserisci almeno un recapito (Email o Cellulare) per poter ricevere il PIN Smart-Lock.');
      return;
    }
    setContactError(null);
    const created = createBooking({
      kind: bookingKind,
      agriturismoId: bookingTarget.id,
      guestName,
      guestEmail: guestEmail.trim(),
      guestPhone: guestPhone.trim(),
      checkIn,
      checkOut,
      guestsCount,
      experienceSelected,
      useFidelityCashback: useCashback,
    });
    setBookingTarget(null);
    setBookingFeedback(
      isOnline
        ? `Prenotazione diretta ${created.id} (${created.kind}) registrata senza commissioni OTA presso ${created.agriturismoName}. Il PIN verrà reso disponibile dopo verifica del titolare sul recapito indicato.`
        : `Prenotazione ${created.id} salvata in Modalità Offline (Campagna/Cantina) nella coda lar-sync-queue.`
    );
  };

  const activeViewBox = activeRegion ? activeRegion.zoomViewBox : ITALY_MAP_VIEWBOX;
  const uiScale = activeRegion ? activeRegion.zoomBox.width / 600 : 1;
  const hoveredRegion = hoveredRegionId ? getRegionById(hoveredRegionId) ?? null : null;
  const activeProvinceLabel =
    selectedProvince !== 'ALL'
      ? getProvinceInfo(selectedProvince)?.name ?? selectedProvince
      : null;

  return (
    <div className="space-y-8">
      {/* Hero B2C */}
      <section className="grid items-stretch gap-6 rounded-2xl border border-[#e4dfd5] bg-white p-6 sm:p-8 lg:grid-cols-12">
        <div className="flex flex-col justify-between lg:col-span-7">
          <div>
            <p className="text-xs font-medium text-[#b85d3b]">
              Prenotazione Diretta 0% Commissioni OTA · Rete Nazionale Italia
            </p>
            <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-[#1f261e] sm:text-4xl">
              Agriturismi indipendenti, Workation tra i filari e ospitalità rurale in Italia
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#596157] sm:text-base">
              Prenota camere, tavoli in osteria agricola o soggiorni infrasettimanali Smart Working con Vista direttamente presso i soci L.A.R. su tutto il territorio nazionale: <strong className="text-[#1f261e]">0% commissioni OTA</strong> significa nessun portale intermediario esterno (come Booking o Airbnb), tariffa reale diretta con l’agriturismo e 5% di cashback sul Passaporto Fidelity.
            </p>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[#e4dfd5] pt-5">
            <div className="flex flex-wrap gap-6">
              <div>
                <p className="font-mono text-2xl font-semibold tabular-nums text-[#2e5a27]">
                  {activeStructures.length}
                </p>
                <p className="text-xs text-[#596157]">Agriturismi L.A.R.</p>
              </div>
              <div>
                <p className="font-mono text-2xl font-semibold tabular-nums text-[#1f261e]">
                  {coveredRegionsCount}
                </p>
                <p className="text-xs text-[#596157]">Regioni attive</p>
              </div>
              <div>
                <p className="font-mono text-2xl font-semibold tabular-nums text-[#1f261e]">
                  {activeStructures.filter((a) => a.workation.enabled).length}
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
            alt="Agriturismo Podere San Giorgio tra i vigneti della rete nazionale L.A.R."
            referrerPolicy="no-referrer"
            className="h-60 w-full object-cover lg:h-full"
          />
        </div>
      </section>

      {/* Mappa Interattiva Italia -> Zoom Regione -> Città / Province -> Agriturismi */}
      <section className="rounded-2xl border border-[#e4dfd5] bg-white p-6">
        <div className="flex flex-col justify-between gap-3 border-b border-[#e4dfd5] pb-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-medium text-[#b85d3b]">
              Esplorazione Geografica Nazionale · Italia (20 Regioni)
            </p>
            <h2 className="mt-0.5 font-serif text-xl font-semibold text-[#1f261e]">
              {activeRegion
                ? `${activeRegion.name}${activeProvinceLabel ? ` · ${activeProvinceLabel}` : ''} — Seleziona una provincia o un agriturismo`
                : 'Clicca su una regione sulla cartina dell’Italia per ingrandirla'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Seleziona regione italiana"
              value={selectedRegionId ?? 'ALL'}
              onChange={(e) => {
                const val = e.target.value;
                handleSelectRegion(val === 'ALL' ? null : val);
              }}
              className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-1.5 text-xs font-medium text-[#1f261e]"
            >
              <option value="ALL">Tutta l’Italia (20 Regioni)</option>
              {ITALIAN_REGIONS.map((reg) => {
                const count = structuresByRegion.get(reg.id)?.length ?? 0;
                return (
                  <option key={reg.id} value={reg.id}>
                    {reg.name} ({count})
                  </option>
                );
              })}
            </select>

            {activeRegion && (
              <button
                type="button"
                onClick={() => handleSelectRegion(null)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#2e5a27]/30 bg-[#eef3ec] px-3 py-1.5 text-xs font-semibold text-[#2e5a27] hover:bg-[#e0ebe0] whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Torna alla mappa d’Italia
              </button>
            )}
          </div>
        </div>

        <div className="mt-5 grid gap-6 lg:grid-cols-12 items-start">
          {/* Cartina SVG Italia / Regione ingrandita */}
          <div className="lg:col-span-7 overflow-hidden rounded-xl border border-[#e4dfd5] bg-[#f7f4ee] p-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#596157]">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleSelectRegion(null)}
                  className={`font-medium ${!activeRegion ? 'text-[#2e5a27]' : 'hover:text-[#1f261e] underline-offset-2 hover:underline'}`}
                >
                  Italia
                </button>
                {activeRegion && (
                  <>
                    <span aria-hidden="true">/</span>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedProvince('ALL');
                        setHighlightedStructureId(null);
                      }}
                      className={`font-medium ${selectedProvince === 'ALL' ? 'text-[#2e5a27]' : 'hover:text-[#1f261e] underline-offset-2 hover:underline'}`}
                    >
                      {activeRegion.name}
                    </button>
                  </>
                )}
                {activeProvinceLabel && (
                  <>
                    <span aria-hidden="true">/</span>
                    <span className="font-semibold text-[#b85d3b]">{activeProvinceLabel}</span>
                  </>
                )}
              </div>

              <span>
                {!activeRegion
                  ? hoveredRegion
                    ? `${hoveredRegion.name}: ${structuresByRegion.get(hoveredRegion.id)?.length ?? 0} agriturismi`
                    : 'Passa o clicca su una regione'
                  : `Vista ingrandita · ${activeRegion.provinces.length} province`}
              </span>
            </div>

            <svg
              viewBox={activeViewBox}
              preserveAspectRatio="xMidYMid meet"
              className="h-[430px] w-full sm:h-[490px]"
              role="img"
              aria-label={
                activeRegion
                  ? `Mappa ingrandita della regione ${activeRegion.name} con province e agriturismi L.A.R.`
                  : 'Mappa interattiva delle 20 regioni italiane e degli agriturismi L.A.R.'
              }
            >
              {/* Poligoni delle 20 Regioni Italiane */}
              {ITALIAN_REGIONS.map((reg) => {
                const countInReg = structuresByRegion.get(reg.id)?.length ?? 0;
                const isSelected = activeRegion?.id === reg.id;
                const isHovered = hoveredRegionId === reg.id;

                let fill = '#ffffff';
                let stroke = '#cfc7b8';
                let strokeWidth = 1.15 * uiScale;

                if (activeRegion) {
                  if (isSelected) {
                    fill = '#e9f2e6';
                    stroke = '#2e5a27';
                    strokeWidth = 2.4 * uiScale;
                  } else {
                    fill = '#efeae1';
                    stroke = '#dcd5c8';
                    strokeWidth = 0.85 * uiScale;
                  }
                } else {
                  if (isHovered) {
                    fill = '#dde8da';
                    stroke = '#2e5a27';
                    strokeWidth = 1.8;
                  } else if (countInReg > 0) {
                    fill = '#eef4ec';
                    stroke = '#6f8f69';
                    strokeWidth = 1.3;
                  }
                }

                return (
                  <g
                    key={reg.id}
                    onMouseEnter={() => setHoveredRegionId(reg.id)}
                    onMouseLeave={() => setHoveredRegionId((prev) => (prev === reg.id ? null : prev))}
                    onClick={() => {
                      if (!isSelected) {
                        handleSelectRegion(reg.id);
                      }
                    }}
                    className="cursor-pointer transition-colors"
                  >
                    <path d={reg.path} fill={fill} stroke={stroke} strokeWidth={strokeWidth} />
                    <title>
                      {`${reg.name} (${countInReg} ${countInReg === 1 ? 'agriturismo' : 'agriturismi'})`}
                    </title>
                  </g>
                );
              })}

              {/* Etichette & contatori in vista Nazionale Italia */}
              {!activeRegion &&
                ITALIAN_REGIONS.map((reg) => {
                  const countInReg = structuresByRegion.get(reg.id)?.length ?? 0;
                  const showLabel = countInReg > 0 || hoveredRegionId === reg.id;
                  if (!showLabel) return null;
                  return (
                    <g
                      key={`lbl-${reg.id}`}
                      onClick={() => handleSelectRegion(reg.id)}
                      className="cursor-pointer"
                    >
                      <text
                        x={reg.labelPoint.x}
                        y={reg.labelPoint.y - 6}
                        textAnchor="middle"
                        className="fill-[#1f261e] text-[10px] font-semibold select-none"
                      >
                        {reg.name}
                      </text>
                    </g>
                  );
                })}

              {/* Segnaposti Città / Province nella Regione Ingrandita */}
              {activeRegion &&
                activeRegion.provinces.map((prov) => {
                  const pt = projectLatLng(prov.lat, prov.lng);
                  const countInProv = regionStructures.filter(
                    (s) => s.province === prov.code
                  ).length;
                  const isProvSelected = selectedProvince === prov.code;
                  const markerRadius = (isProvSelected ? 5.2 : 3.6) * uiScale;
                  const fontSize = 9.5 * uiScale;

                  return (
                    <g
                      key={prov.code}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedProvince((prev) => (prev === prov.code ? 'ALL' : prov.code));
                        setHighlightedStructureId(null);
                      }}
                      className="cursor-pointer"
                    >
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={markerRadius}
                        fill={
                          isProvSelected
                            ? '#b85d3b'
                            : countInProv > 0
                              ? '#2e5a27'
                              : '#ffffff'
                        }
                        stroke={isProvSelected ? '#ffffff' : '#2e5a27'}
                        strokeWidth={1.3 * uiScale}
                      />
                      <text
                        x={pt.x}
                        y={pt.y - 7 * uiScale}
                        textAnchor="middle"
                        style={{ fontSize: `${fontSize}px` }}
                        className={`font-semibold select-none ${
                          isProvSelected ? 'fill-[#94482c]' : 'fill-[#1f261e]'
                        }`}
                      >
                        {prov.name} ({countInProv})
                      </text>
                      <title>{`${prov.name} (${prov.code}) · ${countInProv} agriturismi`}</title>
                    </g>
                  );
                })}

              {/* Segnaposti Agriturismi (Italia intera o nella Regione Ingrandita) */}
              {(activeRegion ? regionStructures : activeStructures).map((agri, idx) => {
                const coords = getStructureCoords(agri);
                const projected = projectLatLng(coords.lat, coords.lng);
                const sameProvIdx = activeStructures
                  .filter((s) => s.province === agri.province)
                  .findIndex((s) => s.id === agri.id);
                const jitterX = (sameProvIdx > 0 ? sameProvIdx * 5 : 0) * uiScale;
                const jitterY = ((idx % 2) * 3) * uiScale;
                const cx = projected.x + jitterX;
                const cy = projected.y + jitterY + (activeRegion ? 6 * uiScale : 0);
                const isActive =
                  highlightedStructureId === agri.id ||
                  (selectedProvince === agri.province && !highlightedStructureId);

                return (
                  <g
                    key={agri.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSelectPin(agri);
                    }}
                    className="cursor-pointer"
                  >
                    <circle
                      cx={cx}
                      cy={cy}
                      r={(isActive ? 7.5 : 5.5) * uiScale}
                      fill={isActive ? '#b85d3b' : '#2e5a27'}
                      stroke="#ffffff"
                      strokeWidth={1.8 * uiScale}
                    />
                    {activeRegion && (
                      <text
                        x={cx}
                        y={cy + 13 * uiScale}
                        textAnchor="middle"
                        style={{ fontSize: `${8.5 * uiScale}px` }}
                        className="fill-[#2e5a27] font-semibold select-none"
                      >
                        {agri.name}
                      </text>
                    )}
                    <title>{`${agri.name} · ${agri.municipality}`}</title>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Pannello laterale: Regioni / Province della regione ingrandita & Strutture */}
          <div className="space-y-4 lg:col-span-5">
            {activeRegion ? (
              <div className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[#1f261e]">
                    Città / Province in {activeRegion.name}
                  </p>
                  {selectedProvince !== 'ALL' && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedProvince('ALL');
                        setHighlightedStructureId(null);
                      }}
                      className="text-[11px] font-medium text-[#2e5a27] hover:underline"
                    >
                      Mostra tutta la regione
                    </button>
                  )}
                </div>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedProvince('ALL');
                      setHighlightedStructureId(null);
                    }}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                      selectedProvince === 'ALL'
                        ? 'border-[#2e5a27] bg-[#2e5a27] text-[#faf8f5]'
                        : 'border-[#e4dfd5] bg-white text-[#596157] hover:bg-[#f3efe8]'
                    }`}
                  >
                    Tutte ({regionStructures.length})
                  </button>
                  {activeRegion.provinces.map((prov) => {
                    const countInProv = regionStructures.filter(
                      (s) => s.province === prov.code
                    ).length;
                    const isSelected = selectedProvince === prov.code;
                    return (
                      <button
                        key={prov.code}
                        type="button"
                        onClick={() => {
                          setSelectedProvince(prov.code);
                          setHighlightedStructureId(null);
                        }}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                          isSelected
                            ? 'border-[#b85d3b] bg-[#b85d3b] text-[#faf8f5]'
                            : countInProv > 0
                              ? 'border-[#2e5a27]/30 bg-white text-[#1f261e] hover:bg-[#eef3ec]'
                              : 'border-[#e4dfd5] bg-white text-[#596157] hover:bg-[#f3efe8]'
                        }`}
                      >
                        {prov.name} ({countInProv})
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-3.5">
                <p className="text-xs font-semibold text-[#1f261e]">
                  Regioni con strutture attive ({coveredRegionsCount})
                </p>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {ITALIAN_REGIONS.filter(
                    (reg) => (structuresByRegion.get(reg.id)?.length ?? 0) > 0
                  ).map((reg) => {
                    const count = structuresByRegion.get(reg.id)?.length ?? 0;
                    return (
                      <button
                        key={reg.id}
                        type="button"
                        onClick={() => handleSelectRegion(reg.id)}
                        className="rounded-lg border border-[#2e5a27]/30 bg-white px-2.5 py-1 text-xs font-medium text-[#1f261e] hover:bg-[#eef3ec] whitespace-nowrap"
                      >
                        {reg.name} ({count})
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <p className="text-xs font-semibold text-[#596157]">
                {!activeRegion
                  ? `Tutti i ${activeStructures.length} soci attivi in Italia`
                  : selectedProvince === 'ALL'
                    ? `${regionStructures.length} ${
                        regionStructures.length === 1 ? 'struttura' : 'strutture'
                      } in ${activeRegion.name}`
                    : `${mapPanelStructures.length} ${
                        mapPanelStructures.length === 1 ? 'struttura' : 'strutture'
                      } a ${activeProvinceLabel}`}
              </p>

              <div className="mt-2 max-h-80 space-y-2 overflow-y-auto pr-1">
                {mapPanelStructures.length > 0 ? (
                  mapPanelStructures.map((agri) => (
                    <button
                      key={agri.id}
                      type="button"
                      onClick={() => handleSelectPin(agri)}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left transition-colors ${
                        highlightedStructureId === agri.id
                          ? 'border-[#b85d3b] bg-[#f9efe9]'
                          : 'border-[#e4dfd5] bg-[#faf8f5] hover:bg-white'
                      }`}
                    >
                      <div>
                        <p className="text-xs font-semibold text-[#1f261e]">{agri.name}</p>
                        <p className="text-[11px] text-[#596157]">
                          {agri.municipality}
                          {agri.region ? ` · ${agri.region}` : ''} · € {agri.pricePerNightEur}/notte
                        </p>
                      </div>
                      <span className="font-mono text-[11px] font-semibold text-[#2e5a27] shrink-0">
                        Vedi →
                      </span>
                    </button>
                  ))
                ) : (
                  <div className="rounded-xl border border-dashed border-[#cfc7b8] bg-[#faf8f5] p-4 text-xs text-[#596157]">
                    <p className="font-medium text-[#1f261e]">
                      Nessun agriturismo L.A.R. ancora affiliato in{' '}
                      {activeProvinceLabel ?? activeRegion?.name}.
                    </p>
                    <p className="mt-1">
                      Seleziona un’altra città/provincia sulla cartina ingrandita oppure torna alla vista nazionale.
                    </p>
                    <button
                      type="button"
                      onClick={() => handleSelectRegion(null)}
                      className="mt-3 rounded-lg border border-[#e4dfd5] bg-white px-3 py-1.5 text-xs font-medium text-[#1f261e] hover:bg-[#f3efe8]"
                    >
                      Torna a tutta l’Italia
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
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

      {/* Filtri Workation / Regione & Provincia / Ricerca */}
      <section className="space-y-4">
        <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[#e4dfd5] bg-white p-1">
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
              placeholder="Cerca regione, città o specialità..."
              aria-label="Cerca agriturismo, regione o prodotto tipico"
              className="w-full rounded-xl border border-[#e4dfd5] bg-white py-2 pl-9 pr-3 text-sm text-[#1f261e] placeholder:text-[#596157]/70 focus:border-[#2e5a27] focus:outline-none"
            />
          </div>
        </div>

        {/* Barra Regioni attive / Province della regione selezionata */}
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[#e4dfd5] bg-white p-1.5">
          <button
            type="button"
            onClick={() => handleSelectRegion(null)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              !activeRegion
                ? 'bg-[#b85d3b] text-[#faf8f5]'
                : 'text-[#596157] hover:bg-[#f3efe8] hover:text-[#1f261e]'
            }`}
          >
            Tutta l’Italia
          </button>

          {!activeRegion
            ? ITALIAN_REGIONS.filter(
                (reg) => (structuresByRegion.get(reg.id)?.length ?? 0) > 0
              ).map((reg) => (
                <button
                  key={reg.id}
                  type="button"
                  onClick={() => handleSelectRegion(reg.id)}
                  className="rounded-lg px-3 py-1.5 text-xs font-medium text-[#596157] transition-colors hover:bg-[#f3efe8] hover:text-[#1f261e] whitespace-nowrap shrink-0"
                >
                  {reg.name} ({structuresByRegion.get(reg.id)?.length ?? 0})
                </button>
              ))
            : activeRegion.provinces.map((prov) => {
                const count = regionStructures.filter((s) => s.province === prov.code).length;
                return (
                  <button
                    key={prov.code}
                    type="button"
                    onClick={() => {
                      setSelectedProvince((prev) => (prev === prov.code ? 'ALL' : prov.code));
                      setHighlightedStructureId(null);
                    }}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      selectedProvince === prov.code
                        ? 'bg-[#b85d3b] text-[#faf8f5]'
                        : 'text-[#596157] hover:bg-[#f3efe8] hover:text-[#1f261e]'
                    }`}
                  >
                    {prov.name} ({count})
                  </button>
                );
              })}
        </div>

        {/* Griglia Strutture */}
        {visibleStructures.length === 0 ? (
          <div className="rounded-2xl border border-[#e4dfd5] bg-white p-8 text-center">
            <p className="font-serif text-lg font-semibold text-[#1f261e]">
              Nessun agriturismo corrisponde ai filtri selezionati
            </p>
            <p className="mt-1 text-sm text-[#596157]">
              Prova a cambiare città/provincia o torna alla visualizzazione completa dell’Italia.
            </p>
            <button
              type="button"
              onClick={() => {
                handleSelectRegion(null);
                setFeatureFilter('all');
                setSearchQuery('');
              }}
              className="mt-4 rounded-lg bg-[#2e5a27] px-4 py-2 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c]"
            >
              Mostra tutta l’Italia
            </button>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            {visibleStructures.map((structure) => {
              const testResult = testedIds[structure.id];
              const isTesting = testingId === structure.id;
              const isHighlighted = highlightedStructureId === structure.id;
              const resolvedRegion =
                structure.region || getRegionForProvince(structure.province)?.name || '';

              return (
                <article
                  id={`structure-card-${structure.id}`}
                  key={structure.id}
                  className={`flex flex-col justify-between overflow-hidden rounded-2xl border bg-white ${
                    isHighlighted ? 'border-[#b85d3b] ring-2 ring-[#b85d3b]/20' : 'border-[#e4dfd5]'
                  }`}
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
                          {resolvedRegion ? ` · ${resolvedRegion}` : ''}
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
                    {canEditStructure(structure.id) && (
                      <button
                        type="button"
                        onClick={() => openEditModal(structure)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#b85d3b]/45 bg-[#f9efe9] px-3 py-2 text-xs font-medium text-[#94482c] hover:bg-[#f2e2d7] whitespace-nowrap"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Modifica la tua scheda
                      </button>
                    )}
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
        )}
      </section>

      {/* Modale Prenotazione Diretta 0% OTA */}
      {bookingTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1f261e]/55 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-2xl border border-[#e4dfd5] bg-[#faf8f5] p-6 shadow-xl max-h-[92vh] overflow-y-auto">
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

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#1f261e]">
                    Email contatto (per PIN)
                  </label>
                  <input
                    type="email"
                    value={guestEmail}
                    onChange={(e) => setGuestEmail(e.target.value)}
                    placeholder="nome@esempio.it"
                    className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1f261e]">
                    Cellulare contatto (o Email)
                  </label>
                  <input
                    type="tel"
                    value={guestPhone}
                    onChange={(e) => setGuestPhone(e.target.value)}
                    placeholder="+39 348 ..."
                    className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {contactError && (
                <p className="rounded-lg bg-[#f9efe9] px-3 py-2 text-xs text-[#94482c]">
                  {contactError}
                </p>
              )}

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
                Le OTA (Online Travel Agencies) sono portali esterni che trattengono il 15–20% di commissione. Qui prenoti direttamente con l’agriturismo a prezzo trasparente, lasci un recapito per ricevere il PIN dopo il check-in e ottieni il 5% di cashback Fidelity.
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

      {/* Modale Modifica Scheda Pubblica (strictly scoped alle sole strutture di proprietà) */}
      {editTarget && canEditStructure(editTarget.id) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1f261e]/55 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-2xl rounded-2xl border border-[#e4dfd5] bg-[#faf8f5] p-6 shadow-xl max-h-[92vh] overflow-y-auto space-y-4">
            <div className="flex items-start justify-between gap-4 border-b border-[#e4dfd5] pb-3">
              <div>
                <p className="text-xs font-medium text-[#b85d3b]">
                  Modifica Vetrina Pubblica (solo struttura di tua proprietà)
                </p>
                <h3 className="mt-1 font-serif text-xl font-semibold text-[#1f261e]">
                  {editTarget.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                aria-label="Chiudi editor scheda"
                className="rounded-lg p-1.5 text-[#596157] hover:bg-[#f3efe8]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditModal} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-12">
                <div className="sm:col-span-5 space-y-2">
                  <div className="aspect-[16/10] w-full overflow-hidden rounded-xl border border-[#e4dfd5] bg-white">
                    {editImageUrl ? (
                      <img
                        src={editImageUrl}
                        alt={editName}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center p-3 text-center text-xs text-[#596157]">
                        Nessuna foto caricata
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#2e5a27]/40 bg-[#eef3ec] px-2.5 py-1.5 text-xs font-medium text-[#2e5a27]">
                      <Upload className="h-3.5 w-3.5" />
                      <span>{uploadingPhoto ? 'Caricamento...' : 'Carica Foto'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => void handleEditPhotoUpload(e)}
                        className="sr-only"
                      />
                    </label>
                    {editImageUrl && (
                      <button
                        type="button"
                        onClick={() => setEditImageUrl(null)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#e4dfd5] bg-white px-2.5 py-1.5 text-xs text-[#94482c]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Rimuovi
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    placeholder="Oppure URL immagine https://..."
                    value={editImageUrl?.startsWith('data:') ? '' : editImageUrl ?? ''}
                    onChange={(e) => setEditImageUrl(e.target.value || null)}
                    className="w-full rounded-lg border border-[#e4dfd5] bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>

                <div className="sm:col-span-7 space-y-3">
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-[#1f261e]">Nome Agriturismo</label>
                      <input
                        required
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-white px-3 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#1f261e]">Comune</label>
                      <input
                        required
                        type="text"
                        value={editMunicipality}
                        onChange={(e) => setEditMunicipality(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-white px-3 py-1.5 text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-4">
                    <div>
                      <label className="block text-xs font-medium text-[#1f261e]">Regione</label>
                      <select
                        value={editRegion}
                        onChange={(e) => {
                          const found = ITALIAN_REGIONS.find((r) => r.name === e.target.value);
                          setEditRegion(e.target.value);
                          if (found?.provinces[0]) setEditProvince(found.provinces[0].code);
                        }}
                        className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-white px-2 py-1.5 text-xs"
                      >
                        {ITALIAN_REGIONS.map((r) => (
                          <option key={r.id} value={r.name}>
                            {r.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#1f261e]">Prov.</label>
                      <select
                        value={editProvince}
                        onChange={(e) => setEditProvince(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-white px-2 py-1.5 text-xs"
                      >
                        {(ITALIAN_REGIONS.find((r) => r.name === editRegion)?.provinces ?? []).map(
                          (p) => (
                            <option key={p.code} value={p.code}>
                              {p.name} ({p.code})
                            </option>
                          )
                        )}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#1f261e]">Camere</label>
                      <input
                        type="number"
                        min={1}
                        max={60}
                        value={editRoomsTotal}
                        onChange={(e) => setEditRoomsTotal(Number(e.target.value))}
                        className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-white px-2 py-1.5 text-xs tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#1f261e]">€/notte</label>
                      <input
                        type="number"
                        min={30}
                        max={900}
                        value={editPricePerNight}
                        onChange={(e) => setEditPricePerNight(Number(e.target.value))}
                        className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-white px-2 py-1.5 text-xs tabular-nums"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#1f261e]">Descrizione vetrina</label>
                    <textarea
                      rows={2}
                      value={editDescription}
                      onChange={(e) => setEditDescription(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-white p-2 text-xs"
                    />
                  </div>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-[#1f261e]">
                    Specialità (virgola)
                  </label>
                  <input
                    type="text"
                    value={editSpecialties}
                    onChange={(e) => setEditSpecialties(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1f261e]">
                    Esperienze (virgola)
                  </label>
                  <input
                    type="text"
                    value={editExperiences}
                    onChange={(e) => setEditExperiences(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1f261e]">
                    Allergeni / Diete (virgola)
                  </label>
                  <input
                    type="text"
                    value={editAllergens}
                    onChange={(e) => setEditAllergens(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-[#e4dfd5] bg-white p-3.5 space-y-2.5">
                <div className="flex flex-wrap gap-4 text-xs font-medium text-[#1f261e]">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editWorkEnabled}
                      onChange={(e) => setEditWorkEnabled(e.target.checked)}
                      className="h-4 w-4 accent-[#2e5a27]"
                    />
                    Workation attivo
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editEbike}
                      onChange={(e) => setEditEbike(e.target.checked)}
                      className="h-4 w-4 accent-[#2e5a27]"
                    />
                    Colonnina E-Bike
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editLuggage}
                      onChange={(e) => setEditLuggage(e.target.checked)}
                      className="h-4 w-4 accent-[#2e5a27]"
                    />
                    Hub Bagagli
                  </label>
                </div>

                {editWorkEnabled && (
                  <div className="grid gap-2.5 sm:grid-cols-3">
                    <input
                      type="text"
                      placeholder="Etichetta Workation"
                      value={editWorkQuietZone}
                      onChange={(e) => setEditWorkQuietZone(e.target.value)}
                      className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="number"
                      min={1}
                      max={40}
                      placeholder="Postazioni"
                      value={editWorkDesks}
                      onChange={(e) => setEditWorkDesks(Number(e.target.value))}
                      className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2.5 py-1.5 text-xs tabular-nums"
                    />
                    <input
                      type="number"
                      min={30}
                      max={600}
                      placeholder="Tariffa infras. €"
                      value={editWorkPrice}
                      onChange={(e) => setEditWorkPrice(Number(e.target.value))}
                      className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2.5 py-1.5 text-xs tabular-nums"
                    />
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditTarget(null)}
                  className="rounded-lg border border-[#e4dfd5] bg-white px-4 py-2 text-xs font-medium text-[#596157]"
                >
                  Annulla
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#2e5a27] px-5 py-2 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c]"
                >
                  <Save className="h-3.5 w-3.5" />
                  Salva modifiche scheda
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
