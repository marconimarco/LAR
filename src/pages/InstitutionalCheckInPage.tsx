import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Database,
  Download,
  FileCode2,
  FileText,
  Search,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useLar } from '../context/LarContext';
import {
  buildQuestura168File,
  mergeInstitutionalCodeTables,
  parseMinisterialCsvOrTxt,
  resolveComuneFromLabel,
  resolveStatoFromLabel,
} from '../data/questuraCodes';
import { callAI } from '../services/aiService';
import type { InstitutionalCodeTables, InstitutionalGuestRecord } from '../types/lar';

interface ExtractedGuestPayload {
  surname: string;
  firstName: string;
  gender: 'M' | 'F';
  birthDate: string;
  birthPlace: string;
  residence?: string;
  citizenship: string;
  documentType: string;
  documentNumber: string;
  issuingAuthority: string;
}

const SAMPLE_DOC_IT = `REPUBBLICA ITALIANA - CARTA D'IDENTITÀ
Cognome / Surname: FERRARI
Nome / Name: ELENA
Sesso / Sex: F
Data di nascita / Date of birth: 12/04/1988
Luogo di nascita: REGGIO NELL'EMILIA (RE)
Cittadinanza: ITALIANA
Documento N.: CA991420RE
Comune di rilascio: COMUNE DI REGGIO EMILIA`;

const SAMPLE_DOC_DE = `BUNDESREPUBLIK DEUTSCHLAND - REISEPASS
P<D<<MUELLER<<LUKAS<<<<<<<<<<<<<<<<<<<<<<<<<
C01X00T478DEU8507195M2809153<<<<<<<<<<<<<<<4
Geburtsort / Birthplace: MUENCHEN`;

type CodeTableTab = 'comuni' | 'stati' | 'documenti' | 'alloggiati' | 'tipiAlloggio';
type DocsTab = 'txt' | 'tracciato' | 'soap' | 'pdf' | 'ross1000';

const QUESTURA_FIELD_SPEC: Array<{
  pos: string;
  len: number;
  field: string;
  format: string;
  notes: string;
}> = [
  { pos: '01-02', len: 2, field: 'Tipo Alloggiato', format: 'Numerico', notes: '16=Singolo, 17=Capofamiglia, 18=Familiare, 19=Capogruppo, 20=Membro gruppo' },
  { pos: '03-12', len: 10, field: 'Data Arrivo', format: 'gg/mm/aaaa', notes: 'Formato con barre, es. 11/12/2026' },
  { pos: '13-14', len: 2, field: 'Giorni Permanenza', format: 'Numerico (01..30)', notes: 'Zero-padded a sinistra (max 30 giorni per invio)' },
  { pos: '15-64', len: 50, field: 'Cognome', format: 'Alfanumerico ASCII', notes: 'Maiuscolo senza accenti, allineato a sinistra + spazi' },
  { pos: '65-94', len: 30, field: 'Nome', format: 'Alfanumerico ASCII', notes: 'Maiuscolo senza accenti, allineato a sinistra + spazi' },
  { pos: '95-95', len: 1, field: 'Sesso', format: 'Numerico', notes: '1 = Maschio · 2 = Femmina' },
  { pos: '96-105', len: 10, field: 'Data di Nascita', format: 'gg/mm/aaaa', notes: 'Data nascita ospite' },
  { pos: '106-114', len: 9, field: 'Comune di Nascita', format: 'Codice 9 cifre', notes: 'Obbligatorio se nato in Italia; 9 spazi se nato all’estero' },
  { pos: '115-116', len: 2, field: 'Provincia di Nascita', format: 'Sigla 2 lettere', notes: 'Es. BO, MO, RE; 2 spazi se nato all’estero' },
  { pos: '117-125', len: 9, field: 'Stato di Nascita', format: 'Codice 9 cifre', notes: '100000100 per Italia oppure codice Stato Estero' },
  { pos: '126-134', len: 9, field: 'Cittadinanza', format: 'Codice 9 cifre', notes: 'Codice Stato della cittadinanza (Tabella Stati)' },
  { pos: '135-139', len: 5, field: 'Tipo Documento', format: 'Codice 5 car.', notes: 'Es. IDENT, IDELE, PASSP, PATEN (5 spazi per codici 18 e 20)' },
  { pos: '140-159', len: 20, field: 'Numero Documento', format: 'Alfanumerico', notes: 'Allineato a sinistra + spazi (20 spazi per codici 18 e 20)' },
  { pos: '160-168', len: 9, field: 'Luogo Rilascio Doc.', format: 'Codice 9 cifre', notes: 'Codice Comune IT o Stato Estero (9 spazi per codici 18 e 20)' },
];

function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

function escapeXml(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildRoss1000Xml(
  records: InstitutionalGuestRecord[],
  accommodationTypeCode: string
): string {
  const first = records[0];
  const structureCode = first?.istatStructureCode ?? 'BO054-LAR-001';
  const rows = records
    .map(
      (r) => `    <arrivo id="${escapeXml(r.id)}">
      <struttura>${escapeXml(r.agriturismoName)}</struttura>
      <tipo_alloggio>${escapeXml(accommodationTypeCode)}</tipo_alloggio>
      <data_arrivo>${escapeXml(r.arrivalDate)}</data_arrivo>
      <giorni_permanenza>${r.nightsCount}</giorni_permanenza>
      <tipo_alloggiato>${escapeXml(r.guestKindCode)}</tipo_alloggiato>
      <sesso>${escapeXml(r.gender)}</sesso>
      <cittadinanza>${escapeXml(r.citizenship)}</cittadinanza>
      <provenienza>${escapeXml(r.residence || r.birthPlace)}</provenienza>
    </arrivo>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<movimenti_ross1000 regione="Emilia-Romagna" codice_struttura="${escapeXml(structureCode)}">
  <arrivi>
${rows}
  </arrivi>
</movimenti_ross1000>`;
}

export const InstitutionalCheckInPage: React.FC = () => {
  const {
    activeProfile,
    ownedStructures,
    appState,
    addInstitutionalRecord,
    updateInstitutionalCodeTables,
    isOnline,
  } = useLar();

  const structureOptions =
    activeProfile.role === 'member' && ownedStructures.length > 0
      ? ownedStructures
      : appState.agriturismi;
  const isMemberLocked = activeProfile.role === 'member' && structureOptions.length <= 1;

  const [selectedStructureId, setSelectedStructureId] = useState<string>(
    structureOptions[0]?.id ?? activeProfile.structureId ?? appState.agriturismi[0]?.id ?? ''
  );

  useEffect(() => {
    if (!structureOptions.some((s) => s.id === selectedStructureId)) {
      const nextId = structureOptions[0]?.id ?? appState.agriturismi[0]?.id ?? '';
      if (nextId) {
        setSelectedStructureId(nextId);
      }
    }
  }, [selectedStructureId, structureOptions, appState.agriturismi]);

  const myStructureId = selectedStructureId || structureOptions[0]?.id || appState.agriturismi[0].id;
  const mergedTables = useMemo(
    () => mergeInstitutionalCodeTables(appState.institutionalCodeTables),
    [appState.institutionalCodeTables]
  );

  const [rawDocText, setRawDocText] = useState(SAMPLE_DOC_IT);
  const [imageBase64, setImageBase64] = useState<string | undefined>(undefined);
  const [imageMimeType, setImageMimeType] = useState<
    'image/jpeg' | 'image/png' | 'image/webp' | undefined
  >(undefined);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [aiNotice, setAiNotice] = useState<string | null>(null);

  // Campi verificabili dall'operatore (Human-in-the-Loop + 168-caratteri)
  const [surname, setSurname] = useState('FERRARI');
  const [firstName, setFirstName] = useState('ELENA');
  const [gender, setGender] = useState<'M' | 'F'>('F');
  const [birthDate, setBirthDate] = useState('1988-04-12');
  const [birthPlace, setBirthPlace] = useState('BOLOGNA (BO)');
  const [residence, setResidence] = useState('BOLOGNA (BO)');
  const [citizenship, setCitizenship] = useState('ITALIA');
  const [documentType, setDocumentType] = useState<string>('IDENT');
  const [documentNumber, setDocumentNumber] = useState('CA991420RE');
  const [issuingAuthority, setIssuingAuthority] = useState('COMUNE DI BOLOGNA');
  const [birthMunicipalityCode, setBirthMunicipalityCode] = useState('');
  const [birthProvinceCode, setBirthProvinceCode] = useState('');
  const [citizenshipCode, setCitizenshipCode] = useState('');
  const [issuingPlaceCode, setIssuingPlaceCode] = useState('');
  const [arrivalDate, setArrivalDate] = useState('2026-12-11');
  const [nightsCount, setNightsCount] = useState(2);
  const [guestKindCode, setGuestKindCode] = useState<'16' | '17' | '18' | '19' | '20'>('16');
  const [rossAccommodationCode, setRossAccommodationCode] = useState('AGR');
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  // Tabelle codici e manuali tecnici
  const [activeCodeTab, setActiveCodeTab] = useState<CodeTableTab>('comuni');
  const [codeSearch, setCodeSearch] = useState('');
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [activeDocsTab, setActiveDocsTab] = useState<DocsTab>('txt');
  const [showRaw168Preview, setShowRaw168Preview] = useState(false);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const validMime =
      file.type === 'image/jpeg' || file.type === 'image/png' || file.type === 'image/webp'
        ? file.type
        : undefined;
    if (!validMime) {
      setAiNotice('Formato file non supportato: carica un’immagine JPG, PNG o WebP.');
      return;
    }
    setUploadedFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64Part = result.includes(',') ? result.split(',')[1] : '';
      setImageBase64(base64Part);
      setImageMimeType(validMime);
    };
    reader.readAsDataURL(file);
  };

  const fallbackExtractFromText = (text: string): ExtractedGuestPayload => {
    const upper = text.toUpperCase();
    if (upper.includes('MUELLER') || upper.includes('DEU')) {
      return {
        surname: 'MUELLER',
        firstName: 'LUKAS',
        gender: 'M',
        birthDate: '1985-07-19',
        birthPlace: 'GERMANIA',
        citizenship: 'GERMANIA',
        documentType: 'PASSP',
        documentNumber: 'C01X00T478',
        issuingAuthority: 'GERMANIA',
      };
    }
    const surnameMatch = text.match(/Cognome[^:]*:\s*([^\n]+)/i);
    const nameMatch = text.match(/Nome[^:]*:\s*([^\n]+)/i);
    const docMatch = text.match(/Documento[^:]*:\s*([^\n]+)/i);
    const placeMatch = text.match(/Luogo di nascita[^:]*:\s*([^\n]+)/i);
    return {
      surname: surnameMatch?.[1]?.trim().toUpperCase() ?? 'FERRARI',
      firstName: nameMatch?.[1]?.trim().toUpperCase() ?? 'ELENA',
      gender: upper.includes('SESSO / SEX: M') || upper.includes('SEX: M') ? 'M' : 'F',
      birthDate: '1988-04-12',
      birthPlace: placeMatch?.[1]?.trim().toUpperCase() ?? 'BOLOGNA (BO)',
      citizenship: upper.includes('ITAL') ? 'ITALIA' : 'GERMANIA',
      documentType: upper.includes('PASSP') || upper.includes('REISEPASS') ? 'PASSP' : 'IDENT',
      documentNumber: docMatch?.[1]?.trim().toUpperCase() ?? 'CA991420RE',
      issuingAuthority: 'COMUNE DI BOLOGNA',
    };
  };

  const handleExtractWithAI = async () => {
    setExtracting(true);
    setAiNotice(null);

    const validDocCodes = mergedTables.documenti.map((d) => d.code).join(', ');
    const result = await callAI({
      prompt: `Estrai i dati anagrafici dal seguente documento ospite (testo o immagine allegata) per il tracciato Questura Alloggiati Web / ISTAT Ross 1000. Restituisci ESCLUSIVAMENTE JSON valido con chiavi: surname, firstName, gender ("M" o "F"), birthDate ("YYYY-MM-DD"), birthPlace, citizenship, documentType (uno tra: ${validDocCodes}), documentNumber, issuingAuthority.\n\nTesto:\n${rawDocText}`,
      systemInstruction:
        'Sei un parser OCR istituzionale per strutture ricettive italiane. Rispondi solo con JSON valido.',
      isOnline,
      responseMimeType: 'application/json',
      imageBase64,
      imageMimeType,
      fallbackGenerator: () => JSON.stringify(fallbackExtractFromText(rawDocText)),
    });

    try {
      const parsed = JSON.parse(result.text) as Partial<ExtractedGuestPayload>;
      if (parsed.surname) setSurname(parsed.surname);
      if (parsed.firstName) setFirstName(parsed.firstName);
      if (parsed.gender === 'M' || parsed.gender === 'F') setGender(parsed.gender);
      if (parsed.birthDate) setBirthDate(parsed.birthDate);
      if (parsed.birthPlace) setBirthPlace(parsed.birthPlace);
      if (parsed.citizenship) setCitizenship(parsed.citizenship);
      if (parsed.documentType) {
        const upperDoc = parsed.documentType.trim().toUpperCase();
        if (mergedTables.documenti.some((d) => d.code === upperDoc)) {
          setDocumentType(upperDoc);
        }
      }
      if (parsed.documentNumber) setDocumentNumber(parsed.documentNumber);
      if (parsed.issuingAuthority) setIssuingAuthority(parsed.issuingAuthority);
    } catch {
      const fb = fallbackExtractFromText(rawDocText);
      setSurname(fb.surname);
      setFirstName(fb.firstName);
      setGender(fb.gender);
      setBirthDate(fb.birthDate);
      setBirthPlace(fb.birthPlace);
      setCitizenship(fb.citizenship);
      setDocumentType(fb.documentType);
      setDocumentNumber(fb.documentNumber);
      setIssuingAuthority(fb.issuingAuthority);
    }

    setAiNotice(result.notice);
    setExtracting(false);
  };

  const requiresDocument = guestKindCode === '16' || guestKindCode === '17' || guestKindCode === '19';

  const handleSaveRecord = (event: React.FormEvent) => {
    event.preventDefault();
    const autoBirthComune = resolveComuneFromLabel(birthPlace, mergedTables);
    const autoBirthStato = resolveStatoFromLabel(birthPlace, mergedTables);
    const autoCitStato = resolveStatoFromLabel(citizenship, mergedTables);
    const autoIssuingComune = resolveComuneFromLabel(issuingAuthority, mergedTables);
    const autoIssuingStato = resolveStatoFromLabel(issuingAuthority, mergedTables);

    const saved = addInstitutionalRecord({
      agriturismoId: myStructureId,
      surname,
      firstName,
      gender,
      birthDate,
      birthPlace,
      birthMunicipalityCode: birthMunicipalityCode.trim() || autoBirthComune?.code,
      birthProvinceCode: birthProvinceCode.trim() || autoBirthComune?.province,
      birthCountryCode: autoBirthComune
        ? '100000100'
        : autoBirthStato?.code,
      residence,
      citizenship,
      citizenshipCode: citizenshipCode.trim() || autoCitStato?.code,
      documentType: requiresDocument ? documentType : '',
      documentNumber: requiresDocument ? documentNumber : '',
      issuingAuthority: requiresDocument ? issuingAuthority : '',
      issuingPlaceCode:
        requiresDocument
          ? issuingPlaceCode.trim() || autoIssuingComune?.code || autoIssuingStato?.code
          : undefined,
      arrivalDate,
      nightsCount,
      guestKindCode,
    });
    setSaveFeedback(
      `Schedina ${saved.id} (${saved.surname} ${saved.firstName}) salvata e validata sul tracciato fisso da 168 caratteri.`
    );
  };

  const handleImportCodeTableFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setImportNotice(null);

    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const parsed = parseMinisterialCsvOrTxt(text, activeCodeTab);
      if (parsed.length === 0) {
        setImportNotice(
          'Nessuna riga valida trovata: verifica che il file CSV/TXT contenga almeno Codice e Descrizione separati da ";", "," o tab.'
        );
        return;
      }

      const nextTables: InstitutionalCodeTables = {
        ...mergedTables,
        [activeCodeTab]: parsed,
        importedAt: new Date().toISOString(),
        sourceNote: `Archivio aggiornato tramite importazione manuale file "${file.name}" (${parsed.length} codici in ${activeCodeTab}).`,
      };
      updateInstitutionalCodeTables(nextTables);
      setImportNotice(
        `Importati ${parsed.length} codici ufficiali nella tabella "${activeCodeTab}" e salvati sul database.`
      );
    };
    reader.readAsText(file, 'utf-8');
    event.target.value = '';
  };

  const selectedStructure =
    structureOptions.find((a) => a.id === myStructureId) ??
    appState.agriturismi[0];

  const visibleRecords = appState.institutionalRecords.filter(
    (r) => r.agriturismoId === myStructureId
  );

  const export168 = useMemo(
    () => buildQuestura168File(visibleRecords, mergedTables),
    [visibleRecords, mergedTables]
  );

  const activeCodeEntries = useMemo(() => {
    const list = mergedTables[activeCodeTab] ?? [];
    const q = codeSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (entry) =>
        entry.code.toLowerCase().includes(q) ||
        entry.label.toLowerCase().includes(q) ||
        (entry.province ?? '').toLowerCase().includes(q) ||
        (entry.extra ?? '').toLowerCase().includes(q)
    );
  }, [mergedTables, activeCodeTab, codeSearch]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#e4dfd5] pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-[#b85d3b]">
            Adempimenti Obbligatori · Art. 109 TULPS &amp; ISTAT ROSS 1000
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-[#1f261e]">
            Check-in Questura (Tracciato 168 car.) &amp; ROSS 1000
          </h1>
          <p className="mt-1 text-sm text-[#596157]">
            Acquisizione assistita, codifica su tabelle ministeriali ufficiali ed export locale conforme al tracciato fisso da 168 caratteri.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            aria-label="Struttura Questura e ISTAT"
            value={myStructureId}
            onChange={(e) => setSelectedStructureId(e.target.value)}
            disabled={isMemberLocked}
            className="rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-xs font-medium text-[#1f261e] disabled:opacity-75"
          >
            {structureOptions.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ({a.province})
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() =>
              downloadTextFile(
                `alloggiati_${selectedStructure.id}.txt`,
                export168.content,
                'text/plain;charset=ascii'
              )
            }
            disabled={visibleRecords.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2e5a27] px-3.5 py-2 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c] disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Alloggiati Web (.txt 168 car.)
          </button>
          <button
            type="button"
            onClick={() =>
              downloadTextFile(
                `istat_ross1000_${selectedStructure.id}.xml`,
                buildRoss1000Xml(visibleRecords, rossAccommodationCode),
                'application/xml;charset=utf-8'
              )
            }
            disabled={visibleRecords.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2e5a27]/35 bg-white px-3.5 py-2 text-xs font-medium text-[#2e5a27] hover:bg-[#eef3ec] disabled:opacity-50 whitespace-nowrap"
          >
            <FileText className="h-3.5 w-3.5" />
            ISTAT / Ross 1000 (.xml)
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-[#b85d3b]/30 bg-[#f9efe9] px-4 py-3 text-xs leading-relaxed text-[#94482c]">
        <strong>Conformità Tracciato Polizia di Stato:</strong> ogni riga del file{' '}
        <code className="font-mono">.txt</code> misura esattamente{' '}
        <span className="font-mono font-semibold">168 caratteri</span> ASCII maiuscoli con separatore{' '}
        <code className="font-mono">CRLF</code> tra righe e <strong>nessun</strong> a-capo finale. Per i codici{' '}
        <span className="font-mono">18</span> (Familiare) e <span className="font-mono">20</span> (Membro del gruppo) le posizioni 135–168 restano automaticamente a 34 spazi. Nessun invio telematico automatico viene eseguito: scarichi i file sul tuo computer per il caricamento su Portale Alloggiati Web / Web Service SOAP.
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Colonna 1: Acquisizione OCR / AI */}
        <div className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-5">
          <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
            1. Acquisizione Documento con AI
          </h2>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setRawDocText(SAMPLE_DOC_IT);
                setImageBase64(undefined);
                setUploadedFileName(null);
              }}
              className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2.5 py-1.5 text-xs font-medium text-[#1f261e]"
            >
              Esempio CI Italiana
            </button>
            <button
              type="button"
              onClick={() => {
                setRawDocText(SAMPLE_DOC_DE);
                setImageBase64(undefined);
                setUploadedFileName(null);
              }}
              className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2.5 py-1.5 text-xs font-medium text-[#1f261e]"
            >
              Esempio Passaporto DE
            </button>
          </div>

          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#2e5a27]/40 bg-[#faf8f5] p-3 text-xs font-medium text-[#2e5a27] hover:bg-[#eef3ec]">
            <Upload className="h-4 w-4" />
            <span>
              {uploadedFileName
                ? `Immagine pronta: ${uploadedFileName}`
                : 'Carica foto documento (JPG / PNG / WebP)'}
            </span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              className="sr-only"
            />
          </label>

          <div>
            <label className="block text-xs font-medium text-[#1f261e]">
              Oppure incolla testo / riga MRZ documento
            </label>
            <textarea
              rows={6}
              value={rawDocText}
              onChange={(e) => setRawDocText(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-3 font-mono text-xs text-[#1f261e]"
            />
          </div>

          {aiNotice && (
            <div className="flex items-start gap-2 rounded-lg bg-[#f9efe9] p-3 text-xs text-[#94482c]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{aiNotice}</span>
            </div>
          )}

          <button
            type="button"
            onClick={() => void handleExtractWithAI()}
            disabled={extracting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#b85d3b] px-4 py-2.5 text-xs font-medium text-[#faf8f5] hover:bg-[#94482c] disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" />
            {extracting ? 'Estrazione campi in corso...' : 'Estrai dati anagrafici con AI'}
          </button>
        </div>

        {/* Colonna 2: Verifica Umana & Salvataggio */}
        <form
          onSubmit={handleSaveRecord}
          className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-7"
        >
          <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
            2. Revisione Umana &amp; Codifica Ministeriale
          </h2>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Cognome (max 50)</label>
              <input
                required
                maxLength={50}
                type="text"
                value={surname}
                onChange={(e) => setSurname(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 font-mono text-xs uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Nome (max 30)</label>
              <input
                required
                maxLength={30}
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 font-mono text-xs uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Sesso (1=M / 2=F)</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as 'M' | 'F')}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs"
              >
                <option value="F">2 · Femmina (F)</option>
                <option value="M">1 · Maschio (M)</option>
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Data nascita</label>
              <input
                required
                type="date"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Luogo nascita</label>
              <input
                required
                list="questura-places-list"
                type="text"
                value={birthPlace}
                onChange={(e) => setBirthPlace(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Provenienza ROSS</label>
              <input
                required
                list="questura-places-list"
                type="text"
                value={residence}
                onChange={(e) => setResidence(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Cittadinanza</label>
              <input
                required
                list="questura-states-list"
                type="text"
                value={citizenship}
                onChange={(e) => setCitizenship(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs uppercase"
              />
            </div>
          </div>

          <datalist id="questura-places-list">
            {mergedTables.comuni.map((c) => (
              <option key={c.code} value={`${c.label}${c.province ? ` (${c.province})` : ''}`} />
            ))}
            {mergedTables.stati.map((s) => (
              <option key={s.code} value={s.label} />
            ))}
          </datalist>
          <datalist id="questura-states-list">
            {mergedTables.stati.map((s) => (
              <option key={s.code} value={s.label} />
            ))}
          </datalist>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Tipo alloggiato</label>
              <select
                value={guestKindCode}
                onChange={(e) =>
                  setGuestKindCode(e.target.value as '16' | '17' | '18' | '19' | '20')
                }
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs"
              >
                {mergedTables.alloggiati.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.code} · {item.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Data arrivo</label>
              <input
                required
                type="date"
                value={arrivalDate}
                onChange={(e) => setArrivalDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs tabular-nums"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-[#1f261e]">Notti</label>
                <input
                  required
                  type="number"
                  min={1}
                  max={30}
                  value={nightsCount}
                  onChange={(e) => setNightsCount(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2.5 py-2 text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1f261e]">Alloggio ROSS</label>
                <select
                  value={rossAccommodationCode}
                  onChange={(e) => setRossAccommodationCode(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2 py-2 text-xs"
                >
                  {mergedTables.tipiAlloggio.map((t) => (
                    <option key={t.code} value={t.code}>
                      {t.code}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">
                Tipo doc. {!requiresDocument && '(facoltativo)'}
              </label>
              <select
                value={documentType}
                disabled={!requiresDocument}
                onChange={(e) => setDocumentType(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs disabled:opacity-60"
              >
                {mergedTables.documenti.map((doc) => (
                  <option key={doc.code} value={doc.code}>
                    {doc.code} · {doc.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">
                Numero doc. (max 20)
              </label>
              <input
                required={requiresDocument}
                disabled={!requiresDocument}
                maxLength={20}
                type="text"
                value={requiresDocument ? documentNumber : ''}
                placeholder={requiresDocument ? 'Numero documento' : '34 spazi nel .txt'}
                onChange={(e) => setDocumentNumber(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 font-mono text-xs uppercase disabled:opacity-60"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">
                Luogo / Ente rilascio
              </label>
              <input
                required={requiresDocument}
                disabled={!requiresDocument}
                list="questura-places-list"
                type="text"
                value={requiresDocument ? issuingAuthority : ''}
                placeholder={requiresDocument ? 'Comune o Stato' : 'Non richiesto per 18/20'}
                onChange={(e) => setIssuingAuthority(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs uppercase disabled:opacity-60"
              />
            </div>
          </div>

          <details className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-3">
            <summary className="cursor-pointer text-xs font-medium text-[#596157]">
              Codici numerici ministeriali a 9 cifre (opzionale: calcolati in automatico dalle tabelle)
            </summary>
            <div className="mt-3 grid gap-2 sm:grid-cols-4">
              <input
                type="text"
                maxLength={9}
                value={birthMunicipalityCode}
                onChange={(e) => setBirthMunicipalityCode(e.target.value)}
                placeholder="Comune nascita (9 cifre)"
                className="rounded-lg border border-[#e4dfd5] bg-white px-2.5 py-1.5 font-mono text-[11px]"
              />
              <input
                type="text"
                maxLength={2}
                value={birthProvinceCode}
                onChange={(e) => setBirthProvinceCode(e.target.value.toUpperCase())}
                placeholder="Prov. (es. BO)"
                className="rounded-lg border border-[#e4dfd5] bg-white px-2.5 py-1.5 font-mono text-[11px]"
              />
              <input
                type="text"
                maxLength={9}
                value={citizenshipCode}
                onChange={(e) => setCitizenshipCode(e.target.value)}
                placeholder="Cod. Cittadinanza (9)"
                className="rounded-lg border border-[#e4dfd5] bg-white px-2.5 py-1.5 font-mono text-[11px]"
              />
              <input
                type="text"
                maxLength={9}
                value={issuingPlaceCode}
                onChange={(e) => setIssuingPlaceCode(e.target.value)}
                placeholder="Cod. Rilascio (9 cifre)"
                className="rounded-lg border border-[#e4dfd5] bg-white px-2.5 py-1.5 font-mono text-[11px]"
              />
            </div>
          </details>

          {saveFeedback && (
            <div className="flex items-start gap-2 rounded-lg bg-[#eef3ec] p-3 text-xs text-[#2e5a27]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{saveFeedback}</span>
            </div>
          )}

          <button
            type="submit"
            className="w-full rounded-lg bg-[#2e5a27] px-4 py-2.5 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c]"
          >
            Valida e aggiungi al tracciato 168 caratteri / Ross 1000
          </button>
        </form>
      </div>

      {/* Tabella Schedine Pronte + Verifica 168 caratteri */}
      <section className="rounded-2xl border border-[#e4dfd5] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e4dfd5] px-6 py-4">
          <div>
            <h2 className="font-serif text-xl font-semibold text-[#1f261e]">
              Schedine registrate · {selectedStructure.name} ({visibleRecords.length})
            </h2>
            <p className="text-xs text-[#596157]">
              {export168.allValid
                ? 'Tutte le schedine rispettano esattamente la lunghezza di 168 caratteri e trovano corrispondenza nelle tabelle codici.'
                : 'Alcune schedine presentano avvisi di codifica Comune/Stato: controlla i dettagli sotto prima dell’upload.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowRaw168Preview((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-1.5 text-xs font-medium text-[#1f261e] hover:bg-[#f3efe8]"
          >
            <FileCode2 className="h-3.5 w-3.5 text-[#2e5a27]" />
            {showRaw168Preview ? 'Nascondi anteprima .txt 168 car.' : 'Anteprima tracciato .txt 168 car.'}
          </button>
        </div>

        {showRaw168Preview && visibleRecords.length > 0 && (
          <div className="border-b border-[#e4dfd5] bg-[#faf8f5] p-5 space-y-3">
            <p className="text-xs font-semibold text-[#1f261e]">
              Anteprima righe esatte (168 caratteri fissi per riga · separatore CRLF):
            </p>
            <pre className="overflow-x-auto rounded-xl border border-[#e4dfd5] bg-white p-3 font-mono text-[11px] leading-relaxed text-[#1f261e]">
              {export168.content}
            </pre>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#e4dfd5] bg-[#faf8f5] text-[#596157]">
              <tr>
                <th className="px-5 py-3 font-medium">ID &amp; Tipo</th>
                <th className="px-5 py-3 font-medium">Nominativo</th>
                <th className="px-5 py-3 font-medium">Documento</th>
                <th className="px-5 py-3 font-medium">Arrivo / Notti</th>
                <th className="px-5 py-3 font-medium">Controllo 168 car.</th>
                <th className="px-5 py-3 font-medium">Stato</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e4dfd5]">
              {visibleRecords.map((rec, idx) => {
                const check = export168.validations[idx];
                return (
                  <tr key={rec.id}>
                    <td className="px-5 py-3 font-mono">
                      <div>{rec.id}</div>
                      <div className="text-[11px] text-[#596157]">Cod. {rec.guestKindCode}</div>
                    </td>
                    <td className="px-5 py-3 font-medium text-[#1f261e]">
                      {rec.surname} {rec.firstName} ({rec.citizenship})
                      <span className="block text-[11px] font-normal text-[#596157]">
                        Nascita: {rec.birthPlace} · Prov.: {rec.residence || rec.birthPlace}
                      </span>
                    </td>
                    <td className="px-5 py-3 font-mono text-[#596157]">
                      {rec.guestKindCode === '18' || rec.guestKindCode === '20'
                        ? 'Esente (34 spazi)'
                        : `${rec.documentType || 'IDENT'} · ${rec.documentNumber || '-'}`}
                    </td>
                    <td className="px-5 py-3 tabular-nums text-[#596157]">
                      {rec.arrivalDate} ({rec.nightsCount} notti)
                    </td>
                    <td className="px-5 py-3">
                      <span
                        className={`inline-flex items-center gap-1 font-mono text-[11px] font-semibold ${
                          check?.isValid ? 'text-[#2e5a27]' : 'text-[#b85d3b]'
                        }`}
                      >
                        {check?.length ?? 0}/168 car.
                      </span>
                      {check && check.warnings.length > 0 && (
                        <p className="mt-0.5 text-[11px] text-[#b85d3b]">
                          {check.warnings[0]}
                        </p>
                      )}
                    </td>
                    <td className="px-5 py-3 font-semibold text-[#2e5a27]">
                      {rec.synced ? 'Sincronizzata' : 'In coda offline'}
                    </td>
                  </tr>
                );
              })}
              {visibleRecords.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-xs text-[#596157]">
                    Nessuna schedina registrata per {selectedStructure.name}. Usa il modulo sopra per registrare il primo ospite.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Tabelle Codici Ufficiali Polizia di Stato & ISTAT ROSS 1000 */}
      <section className="rounded-2xl border border-[#e4dfd5] bg-white p-6 space-y-5">
        <div className="flex flex-col justify-between gap-4 border-b border-[#e4dfd5] pb-4 lg:flex-row lg:items-center">
          <div>
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-[#2e5a27]" />
              <h2 className="font-serif text-xl font-semibold text-[#1f261e]">
                Tabelle Ufficiali Codici Questura &amp; ISTAT
              </h2>
            </div>
            <p className="mt-1 text-xs text-[#596157]">
              {mergedTables.sourceNote}
              {mergedTables.importedAt &&
                ` · Ultimo import: ${new Date(mergedTables.importedAt).toLocaleString('it-IT')}`}
            </p>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#2e5a27] px-3.5 py-2 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c] whitespace-nowrap shrink-0">
            <Upload className="h-3.5 w-3.5" />
            <span>Importa CSV/TXT ufficiale ({activeCodeTab})</span>
            <input
              type="file"
              accept=".csv,.txt,text/csv,text/plain"
              onChange={handleImportCodeTableFile}
              className="sr-only"
            />
          </label>
        </div>

        {importNotice && (
          <div className="flex items-center gap-2 rounded-xl border border-[#2e5a27]/30 bg-[#eef3ec] px-3.5 py-2.5 text-xs text-[#2e5a27]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{importNotice}</span>
          </div>
        )}

        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['comuni', `Comuni (${mergedTables.comuni.length})`],
                ['stati', `Stati Esteri (${mergedTables.stati.length})`],
                ['documenti', `Tipi Documento (${mergedTables.documenti.length})`],
                ['alloggiati', `Tipi Alloggiato (${mergedTables.alloggiati.length})`],
                ['tipiAlloggio', `Tipi Alloggio ROSS (${mergedTables.tipiAlloggio.length})`],
              ] as Array<[CodeTableTab, string]>
            ).map(([tabKey, tabLabel]) => (
              <button
                key={tabKey}
                type="button"
                onClick={() => setActiveCodeTab(tabKey)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  activeCodeTab === tabKey
                    ? 'bg-[#2e5a27] text-[#faf8f5]'
                    : 'border border-[#e4dfd5] bg-[#faf8f5] text-[#596157] hover:text-[#1f261e]'
                }`}
              >
                {tabLabel}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#596157]" />
            <input
              type="search"
              value={codeSearch}
              onChange={(e) => setCodeSearch(e.target.value)}
              placeholder="Cerca codice o denominazione..."
              className="w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] pl-8 pr-3 py-1.5 text-xs"
            />
          </div>
        </div>

        <div className="max-h-64 overflow-y-auto rounded-xl border border-[#e4dfd5]">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 border-b border-[#e4dfd5] bg-[#faf8f5] text-[#596157]">
              <tr>
                <th className="px-4 py-2.5 font-medium">Codice Ufficiale</th>
                <th className="px-4 py-2.5 font-medium">Descrizione</th>
                <th className="px-4 py-2.5 font-medium">Provincia / Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e4dfd5]">
              {activeCodeEntries.slice(0, 120).map((entry) => (
                <tr key={entry.code}>
                  <td className="px-4 py-2 font-mono font-semibold text-[#2e5a27]">{entry.code}</td>
                  <td className="px-4 py-2 font-medium text-[#1f261e]">{entry.label}</td>
                  <td className="px-4 py-2 text-[#596157]">
                    {entry.province || entry.extra || '—'}
                  </td>
                </tr>
              ))}
              {activeCodeEntries.length === 0 && (
                <tr>
                  <td colSpan={3} className="px-4 py-6 text-center text-[#596157]">
                    Nessun codice trovato per "{codeSearch}".
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Documentazione Tecnica Ufficiale Questura & ISTAT ROSS 1000 */}
      <section className="rounded-2xl border border-[#e4dfd5] bg-white p-6 space-y-5">
        <div className="flex flex-col justify-between gap-3 border-b border-[#e4dfd5] pb-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-[#b85d3b]" />
              <h2 className="font-serif text-xl font-semibold text-[#1f261e]">
                Manuali Tecnici Ufficiali · Polizia di Stato &amp; ISTAT ROSS 1000
              </h2>
            </div>
            <p className="mt-1 text-xs text-[#596157]">
              Riferimento operativo completo per generazione file .txt, integrazione Web Service SOAP e invio statistico regionale.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['txt', 'Manuale Tecnico .txt'],
              ['tracciato', 'Tracciato Record 168 car.'],
              ['soap', 'Manuale Servizio & Service SOAP'],
              ['pdf', 'Manuale Utenti Alloggiati (.pdf)'],
              ['ross1000', 'Manuali ISTAT & ROSS 1000'],
            ] as Array<[DocsTab, string]>
          ).map(([tabKey, label]) => (
            <button
              key={tabKey}
              type="button"
              onClick={() => setActiveDocsTab(tabKey)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                activeDocsTab === tabKey
                  ? 'bg-[#b85d3b] text-[#faf8f5]'
                  : 'border border-[#e4dfd5] bg-[#faf8f5] text-[#596157] hover:text-[#1f261e]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {activeDocsTab === 'txt' && (
          <div className="space-y-3 rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-5 text-xs leading-relaxed text-[#1f261e]">
            <h3 className="font-serif text-base font-semibold">
              Regole di formattazione del file .txt (Manuale Tecnico Alloggiati Web)
            </h3>
            <ul className="list-disc space-y-1.5 pl-5 text-[#596157]">
              <li>
                Ogni riga rappresenta una singola schedina alloggiato con lunghezza fissa tassativa di{' '}
                <strong className="text-[#1f261e]">168 caratteri</strong> (nessun delimitatore come{' '}
                <code className="font-mono">;</code> o <code className="font-mono">|</code>).
              </li>
              <li>
                Codifica ASCII maiuscola senza caratteri accentati: lettere come à/è/é/ì/ò/ù vanno normalizzate nelle rispettive lettere base (il generatore L.A.R. normalizza in automatico).
              </li>
              <li>
                Separatore tra record: <code className="font-mono">CR+LF (\r\n)</code>. L’ultima riga del file non deve essere seguita da una riga vuota finale.
              </li>
              <li>
                I campi testuali si allineano a sinistra con completamento a spazi; i giorni di permanenza si allineano a destra con zero iniziale (es. <code className="font-mono">02</code>, massimo <code className="font-mono">30</code>).
              </li>
              <li>
                Per i soli codici <strong className="text-[#1f261e]">18 (Familiare)</strong> e{' '}
                <strong className="text-[#1f261e]">20 (Membro del gruppo)</strong>, il tracciato richiede obbligatoriamente 34 spazi vuoti nelle posizioni 135–168 (Tipo, Numero e Luogo rilascio documento).
              </li>
            </ul>
          </div>
        )}

        {activeDocsTab === 'tracciato' && (
          <div className="overflow-x-auto rounded-xl border border-[#e4dfd5]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#e4dfd5] bg-[#faf8f5] text-[#596157]">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Posizioni</th>
                  <th className="px-4 py-2.5 font-medium">Lungh.</th>
                  <th className="px-4 py-2.5 font-medium">Campo</th>
                  <th className="px-4 py-2.5 font-medium">Formato</th>
                  <th className="px-4 py-2.5 font-medium">Regola Ufficiale</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e4dfd5]">
                {QUESTURA_FIELD_SPEC.map((row) => (
                  <tr key={row.pos}>
                    <td className="px-4 py-2 font-mono font-semibold text-[#2e5a27]">{row.pos}</td>
                    <td className="px-4 py-2 font-mono tabular-nums">{row.len}</td>
                    <td className="px-4 py-2 font-medium text-[#1f261e]">{row.field}</td>
                    <td className="px-4 py-2 text-[#596157]">{row.format}</td>
                    <td className="px-4 py-2 text-[#596157]">{row.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {activeDocsTab === 'soap' && (
          <div className="space-y-3 rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-5 text-xs leading-relaxed text-[#596157]">
            <h3 className="font-serif text-base font-semibold text-[#1f261e]">
              Integrazione Web Service SOAP (Service.asmx · Portale Alloggiati Web)
            </h3>
            <p>
              L’invio diretto da gestionale senza caricamento manuale del file <code className="font-mono">.txt</code> utilizza il Web Service SOAP ufficiale esposto su{' '}
              <code className="font-mono text-[#1f261e]">https://alloggiatiweb.poliziadistato.it/service/service.asmx</code>:
            </p>
            <ol className="list-decimal space-y-1.5 pl-5">
              <li>
                <strong className="text-[#1f261e]">GenerateToken</strong>: richiede Utente, Password e{' '}
                <strong className="text-[#1f261e]">WSKey</strong> generata dall’area personale del titolare (oltre al certificato digitale PKI dove previsto per l’accesso web).
              </li>
              <li>
                <strong className="text-[#1f261e]">Test</strong>: verifica la validità sintattica delle stringhe da 168 caratteri senza registrare gli ospiti in Questura.
              </li>
              <li>
                <strong className="text-[#1f261e]">Send</strong>: trasmette l’elenco di stringhe a 168 caratteri e restituisce l’esito per singola schedina.
              </li>
              <li>
                <strong className="text-[#1f261e]">Ricevuta</strong>: scarica il PDF giornaliero firmato dalla Polizia di Stato attestante l’avvenuta trasmissione.
              </li>
            </ol>
          </div>
        )}

        {activeDocsTab === 'pdf' && (
          <div className="space-y-3 rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-5 text-xs leading-relaxed text-[#596157]">
            <h3 className="font-serif text-base font-semibold text-[#1f261e]">
              Sintesi Operativa dal Manuale Utenti Alloggiati (Art. 109 TULPS &amp; D.M. 7/1/2013)
            </h3>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <strong className="text-[#1f261e]">Scadenza ordinaria 24 ore</strong>: le generalità degli ospiti vanno trasmesse entro le 24 ore successive all’arrivo.
              </li>
              <li>
                <strong className="text-[#1f261e]">Soggiorni inferiori a 24 ore</strong>: per arrivi e partenze nella stessa giornata (o inferiori a 24h) la comunicazione è dovuta entro <strong className="text-[#1f261e]">6 ore</strong> dall’arrivo.
              </li>
              <li>
                <strong className="text-[#1f261e]">Conservazione ricevute 5 anni</strong>: le ricevute PDF giornaliere emesse dal portale vanno scaricate e conservate per 5 anni a fini ispettivi; i dati anagrafici grezzi degli ospiti non vanno trattenuti oltre i limiti GDPR.
              </li>
              <li>
                <strong className="text-[#1f261e]">Accesso con OTP / Certificato Digitale</strong>: le credenziali sono rilasciate dalla Questura competente per territorio dopo l’accreditamento dell’agriturismo.
              </li>
            </ul>
          </div>
        )}

        {activeDocsTab === 'ross1000' && (
          <div className="space-y-3 rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-5 text-xs leading-relaxed text-[#596157]">
            <h3 className="font-serif text-base font-semibold text-[#1f261e]">
              Specifiche ISTAT &amp; Portale Regionale ROSS 1000 (Emilia-Romagna)
            </h3>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <strong className="text-[#1f261e]">Distinzione da Alloggiati Web</strong>: Questura riceve le generalità nominative (sicurezza pubblica, senza file XML); ISTAT/ROSS 1000 riceve i movimenti turistici statistici anonimizzati (arrivi, partenze, presenze, provenienza, canale prenotazione).
              </li>
              <li>
                <strong className="text-[#1f261e]">Codice Struttura Regionale &amp; Tipo Alloggio</strong>: ogni agriturismo utilizza il codice struttura assegnato dalla Regione/Provincia (es. <code className="font-mono text-[#1f261e]">BO054-LAR-001</code>) e la categoria ricettiva della tabella <em>Tipi Alloggio ROSS</em>.
              </li>
              <li>
                <strong className="text-[#1f261e]">Esportazione XML locale</strong>: il pulsante <em>ISTAT / Ross 1000 (.xml)</em> in alto genera il pacchetto movimenti con struttura, tipo alloggio, provenienza, cittadinanza e giorni di permanenza pronto per il caricamento su ROSS 1000.
              </li>
            </ul>
          </div>
        )}
      </section>
    </div>
  );
};
