import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCheck,
  Edit3,
  KeyRound,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLar } from '../context/LarContext';
import { ITALIAN_REGIONS } from '../data/italyRegionsMap';
import type { BookingKind, BookingRequest } from '../types/lar';
import { resizeImageFileToDataUrl } from '../utils/imageResize';

function splitCsvTags(raw: string): string[] {
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export const MemberDashboardPage: React.FC = () => {
  const {
    activeProfile,
    ownedStructures,
    canEditStructure,
    appState,
    createBooking,
    updateBookingStatus,
    generateSmartLockPin,
    addAgriturismo,
    updateAgriturismoRag,
    pendingSyncItems,
  } = useLar();

  const structureOptions =
    activeProfile.role === 'member' && ownedStructures.length > 0
      ? ownedStructures
      : appState.agriturismi;
  const disableStructureSelect =
    activeProfile.role === 'member' && structureOptions.length <= 1;

  const [selectedStructureId, setSelectedStructureId] = useState<string>(
    structureOptions[0]?.id ?? activeProfile.structureId ?? appState.agriturismi[0]?.id ?? ''
  );
  const [pinNotice, setPinNotice] = useState<string | null>(null);
  const [showManualForm, setShowManualForm] = useState(false);

  // Stato aggiunta nuovo agriturismo collegato al profilo proprietario
  const [showAddStructureForm, setShowAddStructureForm] = useState(false);
  const [newStructName, setNewStructName] = useState('');
  const [newStructRegion, setNewStructRegion] = useState('Emilia-Romagna');
  const [newStructProvince, setNewStructProvince] = useState('BO');
  const [newStructMunicipality, setNewStructMunicipality] = useState('');
  const [newStructRooms, setNewStructRooms] = useState(5);
  const [newStructPrice, setNewStructPrice] = useState(125);
  const [newStructDescription, setNewStructDescription] = useState('');
  const [structureNotice, setStructureNotice] = useState<string | null>(null);

  // Stato editor vetrina pubblica Esplora & Workation (solo per strutture di proprietà)
  const [showStorefrontEditor, setShowStorefrontEditor] = useState(false);
  const [editName, setEditName] = useState('');
  const [editRegion, setEditRegion] = useState('Emilia-Romagna');
  const [editProvince, setEditProvince] = useState('BO');
  const [editMunicipality, setEditMunicipality] = useState('');
  const [editRoomsTotal, setEditRoomsTotal] = useState(5);
  const [editPricePerNight, setEditPricePerNight] = useState(120);
  const [editImageUrl, setEditImageUrl] = useState<string | null>(null);
  const [editDescription, setEditDescription] = useState('');
  const [editRagNotes, setEditRagNotes] = useState('');
  const [editSpecialties, setEditSpecialties] = useState('');
  const [editExperiences, setEditExperiences] = useState('');
  const [editAllergens, setEditAllergens] = useState('');
  const [editCertifications, setEditCertifications] = useState('');
  const [editEbike, setEditEbike] = useState(true);
  const [editLuggage, setEditLuggage] = useState(false);
  const [editWorkEnabled, setEditWorkEnabled] = useState(true);
  const [editWorkQuietZone, setEditWorkQuietZone] = useState('');
  const [editWorkDesks, setEditWorkDesks] = useState(4);
  const [editWorkPrice, setEditWorkPrice] = useState(95);
  const [editWorkDown, setEditWorkDown] = useState(100);
  const [editWorkUp, setEditWorkUp] = useState(40);
  const [editWorkPing, setEditWorkPing] = useState(16);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Modulo prenotazione manuale (walk-in / telefono)
  const [manualKind, setManualKind] = useState<BookingKind>('camera');
  const [manualGuestName, setManualGuestName] = useState('');
  const [manualGuestEmail, setManualGuestEmail] = useState('');
  const [manualGuestPhone, setManualGuestPhone] = useState('');
  const [manualCheckIn, setManualCheckIn] = useState('2026-12-20');
  const [manualCheckOut, setManualCheckOut] = useState('2026-12-22');
  const [manualGuestsCount, setManualGuestsCount] = useState(2);
  const [manualExperience, setManualExperience] = useState('Soggiorno diretto in struttura');
  const [manualNotice, setManualNotice] = useState<string | null>(null);

  useEffect(() => {
    const existsInOptions = structureOptions.some((s) => s.id === selectedStructureId);
    if (!existsInOptions) {
      const fallbackId =
        structureOptions[0]?.id ?? activeProfile.structureId ?? appState.agriturismi[0]?.id ?? '';
      if (fallbackId) {
        setSelectedStructureId(fallbackId);
      }
    }
  }, [activeProfile.structureId, appState.agriturismi, selectedStructureId, structureOptions]);

  const myStructure =
    structureOptions.find((a) => a.id === selectedStructureId) ??
    appState.agriturismi.find((a) => a.id === selectedStructureId) ??
    appState.agriturismi[0];

  useEffect(() => {
    if (!myStructure) return;
    setEditName(myStructure.name);
    setEditRegion(myStructure.region || 'Emilia-Romagna');
    setEditProvince(myStructure.province);
    setEditMunicipality(myStructure.municipality);
    setEditRoomsTotal(myStructure.roomsTotal);
    setEditPricePerNight(myStructure.pricePerNightEur);
    setEditImageUrl(myStructure.imageUrl);
    setEditDescription(myStructure.description);
    setEditRagNotes(myStructure.ragNotes ?? '');
    setEditSpecialties(myStructure.specialties.join(', '));
    setEditExperiences(myStructure.experiences.join(', '));
    setEditAllergens(myStructure.allergenOptions.join(', '));
    setEditCertifications(myStructure.certifications.join(', '));
    setEditEbike(myStructure.ebikeCharging);
    setEditLuggage(myStructure.luggageTransferHub);
    setEditWorkEnabled(myStructure.workation.enabled);
    setEditWorkQuietZone(myStructure.workation.quietZoneLabel);
    setEditWorkDesks(myStructure.workation.vineyardDesks);
    setEditWorkPrice(myStructure.workation.weekdayPriceEur);
    setEditWorkDown(myStructure.workation.downloadMbps);
    setEditWorkUp(myStructure.workation.uploadMbps);
    setEditWorkPing(myStructure.workation.pingMs);
  }, [myStructure]);

  const structureBookings = appState.bookings.filter(
    (b) => b.agriturismoId === myStructure.id
  );
  const pendingCheckIns = structureBookings.filter(
    (b) => b.checkInStatus === 'in_attesa_host' && !b.smartLockPin
  );

  const occupancyPct = Math.round(
    (myStructure.roomsOccupied / Math.max(1, myStructure.roomsTotal)) * 100
  );

  const formatContact = (booking: BookingRequest): string => {
    const parts = [booking.guestEmail?.trim(), booking.guestPhone?.trim()].filter(Boolean);
    return parts.join(' · ');
  };

  const handleDispatchPin = (booking: BookingRequest) => {
    const email = booking.guestEmail?.trim();
    const phone = booking.guestPhone?.trim();
    if (!email && !phone) {
      setPinNotice(
        `Impossibile inviare il PIN per ${booking.id} (${booking.guestName}): manca sia l’email sia il numero di cellulare dell’ospite.`
      );
      return;
    }
    const generated = generateSmartLockPin(booking.id);
    if (generated) {
      const target = [email, phone].filter(Boolean).join(' / ');
      setPinNotice(
        `PIN ${generated.pin} generato e associato a ${booking.guestName} (recapito: ${target}). Visibile nella pagina Self Check-in dell’ospite; nessun gateway SMS/email live attivo in demo.`
      );
    }
  };

  const handleCreateOwnerStructure = (event: React.FormEvent) => {
    event.preventDefault();
    if (!newStructName.trim() || !newStructMunicipality.trim()) return;
    const created = addAgriturismo({
      name: newStructName.trim(),
      region: newStructRegion,
      province: newStructProvince.trim().toUpperCase() || 'BO',
      municipality: newStructMunicipality.trim(),
      ownerName: activeProfile.fullName,
      roomsTotal: Math.max(1, Number(newStructRooms) || 4),
      annualFeeEur: 380,
      pricePerNightEur: Math.max(30, Number(newStructPrice) || 120),
      description:
        newStructDescription.trim() ||
        `Agriturismo associato L.A.R. a ${newStructMunicipality.trim()}, ospitalità rurale e filiera corta.`,
    });
    setSelectedStructureId(created.id);
    setShowAddStructureForm(false);
    setNewStructName('');
    setNewStructMunicipality('');
    setNewStructDescription('');
    setStructureNotice(
      `Nuovo agriturismo "${created.name}" creato e collegato al tuo profilo. Puoi ora modificarne la vetrina pubblica e le foto.`
    );
    setShowStorefrontEditor(true);
  };

  const handlePhotoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const dataUrl = await resizeImageFileToDataUrl(file, 960, 0.82);
      setEditImageUrl(dataUrl);
      setStructureNotice('Foto compressa e caricata nell’anteprima: premi "Salva Vetrina Pubblica" per pubblicarla.');
    } catch (error) {
      setStructureNotice(
        error instanceof Error ? error.message : 'Errore durante il caricamento della foto.'
      );
    } finally {
      setUploadingPhoto(false);
      event.target.value = '';
    }
  };

  const handleSaveStorefront = (event: React.FormEvent) => {
    event.preventDefault();
    if (!canEditStructure(myStructure.id)) return;
    updateAgriturismoRag(myStructure.id, {
      name: editName.trim() || myStructure.name,
      region: editRegion,
      province: editProvince.trim().toUpperCase() || myStructure.province,
      municipality: editMunicipality.trim() || myStructure.municipality,
      roomsTotal: Math.max(1, Number(editRoomsTotal) || myStructure.roomsTotal),
      pricePerNightEur: Math.max(30, Number(editPricePerNight) || myStructure.pricePerNightEur),
      imageUrl: editImageUrl?.trim() ? editImageUrl.trim() : null,
      description: editDescription.trim(),
      ragNotes: editRagNotes.trim(),
      specialties: splitCsvTags(editSpecialties),
      experiences: splitCsvTags(editExperiences),
      allergenOptions: splitCsvTags(editAllergens),
      certifications: splitCsvTags(editCertifications),
      ebikeCharging: editEbike,
      luggageTransferHub: editLuggage,
      workation: {
        enabled: editWorkEnabled,
        quietZoneLabel: editWorkQuietZone.trim() || 'Sala silenziosa e giardino Wi-Fi',
        vineyardDesks: Math.max(1, Number(editWorkDesks) || 2),
        weekdayPriceEur: Math.max(30, Number(editWorkPrice) || 95),
        downloadMbps: Math.max(10, Number(editWorkDown) || 100),
        uploadMbps: Math.max(5, Number(editWorkUp) || 35),
        pingMs: Math.max(5, Number(editWorkPing) || 18),
      },
    });
    setStructureNotice(
      `Vetrina pubblica di "${editName.trim() || myStructure.name}" aggiornata e visibile in Esplora & Workation e su Neon.`
    );
  };

  const handleManualSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!manualGuestName.trim()) return;
    if (!manualGuestEmail.trim() && !manualGuestPhone.trim()) {
      setManualNotice('Inserisci almeno un recapito dell’ospite (email o cellulare) per poter inviare il PIN.');
      return;
    }
    const created = createBooking({
      kind: manualKind,
      agriturismoId: myStructure.id,
      guestName: manualGuestName.trim(),
      guestEmail: manualGuestEmail.trim(),
      guestPhone: manualGuestPhone.trim(),
      checkIn: manualCheckIn,
      checkOut: manualKind === 'tavolo' ? manualCheckIn : manualCheckOut,
      guestsCount: manualGuestsCount,
      experienceSelected: manualExperience.trim() || 'Prenotazione manuale in reception',
      initialStatus: 'confermata',
    });
    setManualGuestName('');
    setManualGuestEmail('');
    setManualGuestPhone('');
    setManualNotice(
      `Prenotazione manuale ${created.id} registrata e confermata per ${created.guestName}.`
    );
    setShowManualForm(false);
  };

  const selectedAddRegObj = ITALIAN_REGIONS.find((r) => r.name === newStructRegion);
  const selectedEditRegObj = ITALIAN_REGIONS.find((r) => r.name === editRegion);

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#e4dfd5] pb-5 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-medium text-[#b85d3b]">
            Cruscotto Associato L.A.R. · {myStructure.municipality}
            {structureOptions.length > 1 && activeProfile.role === 'member'
              ? ` · Gestisci ${structureOptions.length} agriturismi`
              : ''}
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-[#1f261e]">
            {myStructure.name}
          </h1>
          <p className="mt-1 text-sm text-[#596157]">
            Titolare: {myStructure.ownerName} · Quota annuale € {myStructure.annualFeeEur} ({myStructure.feePaid ? 'Regolare' : 'Da saldare'})
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-2 shrink-0">
          <div>
            <label className="block text-[11px] font-medium text-[#596157]">
              {activeProfile.role === 'member' ? 'La tua struttura attiva' : 'Ispeziona struttura associata'}
            </label>
            <select
              aria-label="Seleziona struttura attiva"
              value={myStructure.id}
              disabled={disableStructureSelect}
              onChange={(e) => setSelectedStructureId(e.target.value)}
              className="mt-1 rounded-xl border border-[#e4dfd5] bg-white px-3 py-2 text-xs font-medium text-[#1f261e] disabled:opacity-75"
            >
              {structureOptions.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.province})
                </option>
              ))}
            </select>
          </div>

          {(activeProfile.role === 'member' || activeProfile.role === 'admin') && (
            <button
              type="button"
              onClick={() => {
                setShowAddStructureForm((prev) => !prev);
                setStructureNotice(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#2e5a27]/40 bg-[#eef3ec] px-3.5 py-2 text-xs font-medium text-[#2e5a27] hover:bg-[#e1ebe0] whitespace-nowrap"
            >
              {showAddStructureForm ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
              Aggiungi Agriturismo
            </button>
          )}

          {canEditStructure(myStructure.id) && (
            <button
              type="button"
              onClick={() => setShowStorefrontEditor((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#b85d3b] px-3.5 py-2 text-xs font-medium text-[#faf8f5] hover:bg-[#94482c] whitespace-nowrap"
            >
              <Edit3 className="h-3.5 w-3.5" />
              {showStorefrontEditor ? 'Chiudi Editor Vetrina' : 'Modifica Vetrina & Foto'}
            </button>
          )}
        </div>
      </div>

      {structureNotice && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#2e5a27]/30 bg-[#eef3ec] p-4 text-xs text-[#1f261e]">
          <span>{structureNotice}</span>
          <div className="flex items-center gap-3">
            <Link to="/scopri" className="font-semibold text-[#2e5a27] underline">
              Vedi in Esplora &amp; Workation →
            </Link>
            <button
              type="button"
              onClick={() => setStructureNotice(null)}
              aria-label="Chiudi avviso struttura"
              className="text-[#596157] hover:text-[#1f261e]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Modulo + Aggiungi Nuovo Agriturismo */}
      {showAddStructureForm && (
        <form
          onSubmit={handleCreateOwnerStructure}
          className="rounded-2xl border border-[#2e5a27]/30 bg-white p-6 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-[#e4dfd5] pb-3">
            <div>
              <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
                Collega un nuovo Agriturismo al tuo account
              </h2>
              <p className="text-xs text-[#596157]">
                La nuova tenuta verrà salvata nel database Neon e sarà subito visibile nella tua gestione e su Esplora &amp; Workation.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddStructureForm(false)}
              className="rounded-lg p-1 text-[#596157] hover:bg-[#f3efe8]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Nome Agriturismo *</label>
              <input
                required
                type="text"
                value={newStructName}
                onChange={(e) => setNewStructName(e.target.value)}
                placeholder="Es. Tenuta Colli del Reno"
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Regione</label>
              <select
                value={newStructRegion}
                onChange={(e) => {
                  const found = ITALIAN_REGIONS.find((r) => r.name === e.target.value);
                  setNewStructRegion(e.target.value);
                  if (found?.provinces[0]) setNewStructProvince(found.provinces[0].code);
                }}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs"
              >
                {ITALIAN_REGIONS.map((r) => (
                  <option key={r.id} value={r.name}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Provincia</label>
              <select
                value={newStructProvince}
                onChange={(e) => setNewStructProvince(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs"
              >
                {(selectedAddRegObj?.provinces ?? []).map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.name} ({p.code})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Comune *</label>
              <input
                required
                type="text"
                value={newStructMunicipality}
                onChange={(e) => setNewStructMunicipality(e.target.value)}
                placeholder="Es. Casalecchio di Reno"
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Camere totali</label>
              <input
                type="number"
                min={1}
                max={60}
                value={newStructRooms}
                onChange={(e) => setNewStructRooms(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Tariffa base (€/notte)</label>
              <input
                type="number"
                min={30}
                max={900}
                value={newStructPrice}
                onChange={(e) => setNewStructPrice(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1f261e]">Descrizione vetrina</label>
            <textarea
              rows={2}
              value={newStructDescription}
              onChange={(e) => setNewStructDescription(e.target.value)}
              placeholder="Presenta camere, azienda agricola, cantina ed esperienze..."
              className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] p-3 text-xs"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddStructureForm(false)}
              className="rounded-lg border border-[#e4dfd5] bg-white px-4 py-2 text-xs font-medium text-[#596157]"
            >
              Annulla
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2e5a27] px-4 py-2 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c]"
            >
              <Plus className="h-3.5 w-3.5" />
              Crea e Collega Struttura
            </button>
          </div>
        </form>
      )}

      {/* Editor Vetrina Pubblica (Esplora & Workation) — solo proprietario struttura */}
      {showStorefrontEditor && canEditStructure(myStructure.id) && (
        <form
          onSubmit={handleSaveStorefront}
          className="rounded-2xl border border-[#b85d3b]/40 bg-white p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4dfd5] pb-3">
            <div>
              <p className="text-xs font-semibold text-[#b85d3b]">
                Editor Scheda Pubblica Esplora &amp; Workation (solo struttura di tua proprietà)
              </p>
              <h2 className="font-serif text-xl font-semibold text-[#1f261e]">
                Foto, Testi &amp; Specifiche Workation — {myStructure.name}
              </h2>
            </div>
            <Link
              to="/scopri"
              className="text-xs font-semibold text-[#2e5a27] underline whitespace-nowrap"
            >
              Apri vetrina Esplora &amp; Workation →
            </Link>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-5">
              <label className="block text-xs font-medium text-[#1f261e]">
                Foto principale dell’agriturismo (vista dai clienti)
              </label>
              <div className="aspect-[16/10] w-full overflow-hidden rounded-xl border border-[#e4dfd5] bg-[#faf8f5]">
                {editImageUrl ? (
                  <img
                    src={editImageUrl}
                    alt={editName || myStructure.name}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center p-4 text-center text-xs text-[#596157]">
                    Nessuna foto caricata (verrà mostrato il segnaposto L.A.R.)
                  </div>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#2e5a27]/40 bg-[#eef3ec] px-3 py-1.5 text-xs font-medium text-[#2e5a27] hover:bg-[#e0ebe0]">
                  <Upload className="h-3.5 w-3.5" />
                  <span>{uploadingPhoto ? 'Compressione...' : 'Carica Foto dal Dispositivo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handlePhotoUpload(e)}
                    className="sr-only"
                  />
                </label>
                {editImageUrl && (
                  <button
                    type="button"
                    onClick={() => setEditImageUrl(null)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#e4dfd5] bg-white px-3 py-1.5 text-xs text-[#94482c] hover:bg-[#f9efe9]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Rimuovi foto
                  </button>
                )}
              </div>
              <div>
                <label className="block text-[11px] text-[#596157]">
                  Oppure incolla URL immagine pubblico (https://...)
                </label>
                <input
                  type="text"
                  value={editImageUrl?.startsWith('data:') ? '' : editImageUrl ?? ''}
                  onChange={(e) => setEditImageUrl(e.target.value || null)}
                  placeholder="https://..."
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-1.5 text-xs"
                />
              </div>
            </div>

            <div className="space-y-3 lg:col-span-7">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#1f261e]">Nome Struttura</label>
                  <input
                    required
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1f261e]">Comune</label>
                  <input
                    required
                    type="text"
                    value={editMunicipality}
                    onChange={(e) => setEditMunicipality(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-4">
                <div>
                  <label className="block text-xs font-medium text-[#1f261e]">Regione</label>
                  <select
                    value={editRegion}
                    onChange={(e) => {
                      const found = ITALIAN_REGIONS.find((r) => r.name === e.target.value);
                      setEditRegion(e.target.value);
                      if (found?.provinces[0]) setEditProvince(found.provinces[0].code);
                    }}
                    className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2.5 py-2 text-xs"
                  >
                    {ITALIAN_REGIONS.map((r) => (
                      <option key={r.id} value={r.name}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1f261e]">Provincia</label>
                  <select
                    value={editProvince}
                    onChange={(e) => setEditProvince(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2.5 py-2 text-xs"
                  >
                    {(selectedEditRegObj?.provinces ?? []).map((p) => (
                      <option key={p.code} value={p.code}>
                        {p.name} ({p.code})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1f261e]">Camere totali</label>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={editRoomsTotal}
                    onChange={(e) => setEditRoomsTotal(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2.5 py-2 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1f261e]">Tariffa €/notte</label>
                  <input
                    type="number"
                    min={30}
                    max={900}
                    value={editPricePerNight}
                    onChange={(e) => setEditPricePerNight(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2.5 py-2 text-xs tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1f261e]">
                  Descrizione pubblica (visibile ai clienti in Esplora &amp; Workation)
                </label>
                <textarea
                  rows={2}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] p-2.5 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1f261e]">
                  Note per AI Concierge 24/7 (orari, regole check-in, parcheggi, pet-friendly)
                </label>
                <textarea
                  rows={2}
                  value={editRagNotes}
                  onChange={(e) => setEditRagNotes(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] p-2.5 text-xs"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#1f261e]">
                    Specialità (separate da virgola)
                  </label>
                  <input
                    type="text"
                    value={editSpecialties}
                    onChange={(e) => setEditSpecialties(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1f261e]">
                    Esperienze offerte (separate da virgola)
                  </label>
                  <input
                    type="text"
                    value={editExperiences}
                    onChange={(e) => setEditExperiences(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1f261e]">
                    Opzioni allergeni / diete (separate da virgola)
                  </label>
                  <input
                    type="text"
                    value={editAllergens}
                    onChange={(e) => setEditAllergens(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1f261e]">
                    Certificazioni (separate da virgola)
                  </label>
                  <input
                    type="text"
                    value={editCertifications}
                    onChange={(e) => setEditCertifications(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Servizi Cicloturismo & Workation */}
          <div className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-4 space-y-3">
            <div className="flex flex-wrap gap-5 text-xs font-medium text-[#1f261e]">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editWorkEnabled}
                  onChange={(e) => setEditWorkEnabled(e.target.checked)}
                  className="h-4 w-4 accent-[#2e5a27]"
                />
                Workation / Smart Working attivo
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editEbike}
                  onChange={(e) => setEditEbike(e.target.checked)}
                  className="h-4 w-4 accent-[#2e5a27]"
                />
                Colonnina ricarica E-Bike
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editLuggage}
                  onChange={(e) => setEditLuggage(e.target.checked)}
                  className="h-4 w-4 accent-[#2e5a27]"
                />
                Hub Navetta Bagagli
              </label>
            </div>

            {editWorkEnabled && (
              <div className="grid gap-3 sm:grid-cols-6">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-medium text-[#1f261e]">
                    Etichetta area Workation
                  </label>
                  <input
                    type="text"
                    value={editWorkQuietZone}
                    onChange={(e) => setEditWorkQuietZone(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#1f261e]">Postazioni</label>
                  <input
                    type="number"
                    min={1}
                    max={40}
                    value={editWorkDesks}
                    onChange={(e) => setEditWorkDesks(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-white px-2.5 py-1.5 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#1f261e]">€/notte infras.</label>
                  <input
                    type="number"
                    min={30}
                    max={600}
                    value={editWorkPrice}
                    onChange={(e) => setEditWorkPrice(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-white px-2.5 py-1.5 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#1f261e]">Down Mbps</label>
                  <input
                    type="number"
                    min={5}
                    max={2000}
                    value={editWorkDown}
                    onChange={(e) => setEditWorkDown(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-white px-2.5 py-1.5 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#1f261e]">Up Mbps / Ping</label>
                  <div className="mt-1 flex gap-1">
                    <input
                      type="number"
                      min={1}
                      max={1000}
                      value={editWorkUp}
                      onChange={(e) => setEditWorkUp(Number(e.target.value))}
                      className="w-1/2 rounded-lg border border-[#e4dfd5] bg-white px-2 py-1.5 text-xs tabular-nums"
                    />
                    <input
                      type="number"
                      min={1}
                      max={200}
                      value={editWorkPing}
                      onChange={(e) => setEditWorkPing(Number(e.target.value))}
                      className="w-1/2 rounded-lg border border-[#e4dfd5] bg-white px-2 py-1.5 text-xs tabular-nums"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowStorefrontEditor(false)}
              className="rounded-lg border border-[#e4dfd5] bg-white px-4 py-2 text-xs font-medium text-[#596157]"
            >
              Chiudi
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2e5a27] px-5 py-2 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c]"
            >
              <Save className="h-3.5 w-3.5" />
              Salva Vetrina Pubblica
            </button>
          </div>
        </form>
      )}

      {/* KPI Struttura */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[#e4dfd5] bg-white p-5">
          <p className="text-xs text-[#596157]">Occupazione camere</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#2e5a27]">
            {occupancyPct}%
          </p>
          <p className="mt-1 text-xs tabular-nums text-[#596157]">
            {myStructure.roomsOccupied} / {myStructure.roomsTotal} camere occupate
          </p>
        </div>

        <div className="rounded-xl border border-[#e4dfd5] bg-white p-5">
          <p className="text-xs text-[#596157]">Ricavi mese corrente</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#1f261e]">
            € {myStructure.monthlyRevenueEur.toLocaleString('it-IT')}
          </p>
          <p className="mt-1 text-xs text-[#596157]">Ospitalità e vendita diretta</p>
        </div>

        <div className="rounded-xl border border-[#e4dfd5] bg-white p-5">
          <p className="text-xs text-[#596157]">Prenotazioni struttura</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#1f261e]">
            {structureBookings.length}
          </p>
          <p className="mt-1 text-xs text-[#596157]">
            {pendingCheckIns.length} richieste Self Check-in da approvare
          </p>
        </div>

        <div className="rounded-xl border border-[#e4dfd5] bg-white p-5">
          <p className="text-xs text-[#596157]">Coda lar-sync-queue</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#b85d3b]">
            {pendingSyncItems.length}
          </p>
          <p className="mt-1 text-xs text-[#596157]">Operazioni locali in attesa</p>
        </div>
      </section>

      {pendingCheckIns.length > 0 && (
        <section className="rounded-2xl border border-[#b85d3b]/40 bg-[#f9efe9] p-5">
          <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
            Richieste Self Check-in in attesa della tua conferma ({pendingCheckIns.length})
          </h2>
          <p className="mt-0.5 text-xs text-[#596157]">
            L’ospite ha inviato il documento d’identità. Approva per generare e rendere disponibile il PIN Smart-Lock valido 24 ore.
          </p>
          <div className="mt-4 space-y-2.5">
            {pendingCheckIns.map((b) => {
              const hasContact = Boolean(b.guestEmail?.trim() || b.guestPhone?.trim());
              return (
                <div
                  key={b.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-[#e4dfd5] bg-white p-4 sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="font-mono text-xs text-[#b85d3b]">
                      {b.id} · {b.checkIn} → {b.checkOut}
                    </p>
                    <p className="text-sm font-semibold text-[#1f261e]">{b.guestName}</p>
                    <p className="text-xs text-[#596157]">
                      Documento inviato: {b.checkInDocumentType ?? 'Documento'} ({b.checkInDocumentNumber ?? 'verificato'})
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#596157]">
                      Recapito PIN:{' '}
                      {hasContact ? (
                        <span className="font-mono text-[#1f261e]">{formatContact(b)}</span>
                      ) : (
                        <span className="font-semibold text-[#94482c]">
                          Nessun recapito email/telefono indicato
                        </span>
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={!hasContact}
                    onClick={() => handleDispatchPin(b)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#2e5a27] px-4 py-2 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c] disabled:opacity-45 whitespace-nowrap"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    Approva e invia PIN
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Gestione Prenotazioni + Inserimento Manuale */}
      <section className="rounded-2xl border border-[#e4dfd5] bg-white">
        <div className="flex flex-col justify-between gap-4 border-b border-[#e4dfd5] px-6 py-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-serif text-xl font-semibold text-[#1f261e]">
              Prenotazioni &amp; Rilascio PIN Smart-Lock
            </h2>
            <p className="mt-0.5 text-xs text-[#596157]">
              Arrivano qui in automatico le prenotazioni online dei clienti oppure puoi registrare arrivi telefonici e diretti. Il check-out è reversibile.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setShowManualForm((prev) => !prev);
              setManualNotice(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2e5a27] px-4 py-2 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c] whitespace-nowrap shrink-0"
          >
            {showManualForm ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
            {showManualForm ? 'Chiudi modulo' : 'Inserisci prenotazione manuale'}
          </button>
        </div>

        {(pinNotice || manualNotice) && (
          <div className="border-b border-[#e4dfd5] bg-[#eef3ec] px-6 py-3 text-xs text-[#1f261e] flex items-center justify-between gap-3">
            <span>{pinNotice ?? manualNotice}</span>
            <button
              type="button"
              onClick={() => {
                setPinNotice(null);
                setManualNotice(null);
              }}
              aria-label="Chiudi avviso"
              className="text-[#596157] hover:text-[#1f261e]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {showManualForm && (
          <form
            onSubmit={handleManualSubmit}
            className="border-b border-[#e4dfd5] bg-[#faf8f5] p-6 space-y-4"
          >
            <h3 className="font-serif text-base font-semibold text-[#1f261e]">
              Nuova prenotazione manuale (telefono, email o reception)
            </h3>
            <div className="grid gap-3 sm:grid-cols-4">
              <div>
                <label className="block text-xs font-medium text-[#1f261e]">Tipologia</label>
                <select
                  value={manualKind}
                  onChange={(e) => setManualKind(e.target.value as BookingKind)}
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-xs"
                >
                  <option value="camera">Camera</option>
                  <option value="workation">Workation</option>
                  <option value="tavolo">Tavolo Osteria</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1f261e]">Nome Ospite *</label>
                <input
                  required
                  type="text"
                  value={manualGuestName}
                  onChange={(e) => setManualGuestName(e.target.value)}
                  placeholder="Es. Paolo Rinaldi"
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1f261e]">Email (o Cellulare)</label>
                <input
                  type="email"
                  value={manualGuestEmail}
                  onChange={(e) => setManualGuestEmail(e.target.value)}
                  placeholder="ospite@esempio.it"
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1f261e]">Cellulare (o Email)</label>
                <input
                  type="tel"
                  value={manualGuestPhone}
                  onChange={(e) => setManualGuestPhone(e.target.value)}
                  placeholder="+39 333 1234567"
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-4">
              <div>
                <label className="block text-xs font-medium text-[#1f261e]">Arrivo</label>
                <input
                  required
                  type="date"
                  value={manualCheckIn}
                  onChange={(e) => setManualCheckIn(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-xs tabular-nums"
                />
              </div>
              {manualKind !== 'tavolo' && (
                <div>
                  <label className="block text-xs font-medium text-[#1f261e]">Partenza</label>
                  <input
                    required
                    type="date"
                    value={manualCheckOut}
                    onChange={(e) => setManualCheckOut(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-xs tabular-nums"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-[#1f261e]">Ospiti</label>
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={manualGuestsCount}
                  onChange={(e) => setManualGuestsCount(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1f261e]">Esperienza / Note</label>
                <input
                  type="text"
                  value={manualExperience}
                  onChange={(e) => setManualExperience(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowManualForm(false)}
                className="rounded-lg border border-[#e4dfd5] bg-white px-4 py-2 text-xs font-medium text-[#596157]"
              >
                Annulla
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#2e5a27] px-4 py-2 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c]"
              >
                Registra prenotazione
              </button>
            </div>
          </form>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#e4dfd5] bg-[#faf8f5] text-xs text-[#596157]">
              <tr>
                <th className="px-6 py-3 font-medium">Codice</th>
                <th className="px-6 py-3 font-medium">Ospite &amp; Recapito</th>
                <th className="px-6 py-3 font-medium">Soggiorno</th>
                <th className="px-6 py-3 font-medium">Check-in / PIN</th>
                <th className="px-6 py-3 text-right font-medium">Importo</th>
                <th className="px-6 py-3 font-medium">Stato</th>
                <th className="px-6 py-3 text-right font-medium">Azione</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e4dfd5]">
              {structureBookings.map((booking) => {
                const hasContact = Boolean(
                  booking.guestEmail?.trim() || booking.guestPhone?.trim()
                );
                return (
                  <tr key={booking.id} className="hover:bg-[#faf8f5]">
                    <td className="px-6 py-3.5 font-mono text-xs text-[#1f261e]">{booking.id}</td>
                    <td className="px-6 py-3.5">
                      <p className="font-medium text-[#1f261e]">{booking.guestName}</p>
                      <p className="text-[11px] text-[#596157]">
                        {hasContact ? (
                          <span className="font-mono">{formatContact(booking)}</span>
                        ) : (
                          <span className="text-[#94482c]">Recapito mancante (no invio PIN)</span>
                        )}
                      </p>
                    </td>
                    <td className="px-6 py-3.5 text-xs tabular-nums text-[#596157]">
                      {booking.checkIn} / {booking.checkOut}
                    </td>
                    <td className="px-6 py-3.5 text-xs">
                      {booking.smartLockPin ? (
                        <div>
                          <span className="font-mono font-semibold text-[#2e5a27]">
                            PIN: {booking.smartLockPin}
                          </span>
                          {hasContact && (
                            <p className="text-[11px] text-[#596157]">
                              Associato a {booking.guestPhone || booking.guestEmail}
                            </p>
                          )}
                        </div>
                      ) : booking.checkInStatus === 'in_attesa_host' ? (
                        <span className="font-medium text-[#b85d3b]">
                          Doc inviato ({booking.checkInDocumentNumber ?? 'ok'})
                        </span>
                      ) : (
                        <span className="text-[#596157]">Non richiesto</span>
                      )}
                    </td>
                    <td className="px-6 py-3.5 text-right font-mono tabular-nums text-[#1f261e]">
                      € {booking.totalEur}
                    </td>
                    <td className="px-6 py-3.5 text-xs font-semibold">
                      <span
                        className={
                          booking.status === 'confermata'
                            ? 'text-[#2e5a27]'
                            : booking.status === 'in_attesa'
                              ? 'text-[#b85d3b]'
                              : 'text-[#596157]'
                        }
                      >
                        {booking.status === 'confermata'
                          ? 'Confermata'
                          : booking.status === 'in_attesa'
                            ? 'In attesa'
                            : 'Completata'}
                      </span>
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <div className="flex flex-wrap justify-end gap-2">
                        {booking.kind !== 'tavolo' &&
                          !booking.smartLockPin &&
                          booking.status !== 'completata' && (
                            <button
                              type="button"
                              onClick={() => handleDispatchPin(booking)}
                              disabled={!hasContact}
                              title={
                                hasContact
                                  ? `Invia PIN a ${formatContact(booking)}`
                                  : 'Richiede email o cellulare ospite'
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-[#2e5a27]/40 bg-[#eef3ec] px-3 py-1.5 text-xs font-medium text-[#2e5a27] hover:bg-[#e0ebe0] disabled:opacity-45 whitespace-nowrap"
                            >
                              <KeyRound className="h-3.5 w-3.5" />
                              Invia PIN
                            </button>
                          )}
                        {booking.status === 'in_attesa' && (
                          <button
                            type="button"
                            onClick={() => updateBookingStatus(booking.id, 'confermata')}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#2e5a27] px-3 py-1.5 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c] whitespace-nowrap"
                          >
                            <Check className="h-3.5 w-3.5" />
                            Conferma
                          </button>
                        )}
                        {booking.status === 'confermata' && (
                          <button
                            type="button"
                            onClick={() => updateBookingStatus(booking.id, 'completata')}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#e4dfd5] bg-white px-3 py-1.5 text-xs font-medium text-[#1f261e] hover:bg-[#f3efe8] whitespace-nowrap"
                          >
                            <CheckCheck className="h-3.5 w-3.5 text-[#2e5a27]" />
                            Check-out
                          </button>
                        )}
                        {booking.status === 'completata' && (
                          <button
                            type="button"
                            onClick={() => updateBookingStatus(booking.id, 'confermata')}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#b85d3b]/40 bg-[#f9efe9] px-3 py-1.5 text-xs font-medium text-[#94482c] hover:bg-[#f2e2d7] whitespace-nowrap"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Riapri prenotazione
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
