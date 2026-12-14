import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Download, FileText, Sparkles, Upload } from 'lucide-react';
import { useLar } from '../context/LarContext';
import { callAI } from '../services/aiService';
import type { InstitutionalGuestRecord } from '../types/lar';

interface ExtractedGuestPayload {
  surname: string;
  firstName: string;
  gender: 'M' | 'F';
  birthDate: string;
  birthPlace: string;
  residence?: string;
  citizenship: string;
  documentType: 'IDENT' | 'PASSP' | 'PATEN';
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

function buildAlloggiatiWebTxt(records: InstitutionalGuestRecord[]): string {
  // Tracciato standard Questura Alloggiati Web (campi separati / lunghezza fissa leggibile)
  return records
    .map((r) => {
      const arrivalFormatted = r.arrivalDate.split('-').reverse().join('/');
      const birthFormatted = r.birthDate.split('-').reverse().join('/');
      return [
        r.guestKindCode,
        arrivalFormatted,
        String(r.nightsCount).padStart(2, '0'),
        r.surname.padEnd(25, ' ').slice(0, 25),
        r.firstName.padEnd(20, ' ').slice(0, 20),
        r.gender === 'M' ? '1' : '2',
        birthFormatted,
        r.birthPlace.padEnd(25, ' ').slice(0, 25),
        r.citizenship.padEnd(20, ' ').slice(0, 20),
        r.documentType,
        r.documentNumber.padEnd(15, ' ').slice(0, 15),
        r.issuingAuthority.padEnd(25, ' ').slice(0, 25),
      ].join('|');
    })
    .join('\r\n');
}

function buildRoss1000Xml(records: InstitutionalGuestRecord[]): string {
  const first = records[0];
  const structureCode = first?.istatStructureCode ?? 'BO054-LAR-001';
  const rows = records
    .map(
      (r) => `    <arrivo id="${r.id}">
      <struttura>${r.agriturismoName}</struttura>
      <data_arrivo>${r.arrivalDate}</data_arrivo>
      <giorni_permanenza>${r.nightsCount}</giorni_permanenza>
      <tipo_alloggiato>${r.guestKindCode}</tipo_alloggiato>
      <sesso>${r.gender}</sesso>
      <cittadinanza>${r.citizenship}</cittadinanza>
      <provenienza>${r.residence || r.birthPlace}</provenienza>
    </arrivo>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<movimenti_ross1000 regione="Emilia-Romagna" codice_struttura="${structureCode}">
  <arrivi>
${rows}
  </arrivi>
</movimenti_ross1000>`;
}

export const InstitutionalCheckInPage: React.FC = () => {
  const { activeProfile, appState, addInstitutionalRecord, isOnline } = useLar();
  const isMemberLocked = activeProfile.role === 'member' && Boolean(activeProfile.structureId);
  const [selectedStructureId, setSelectedStructureId] = useState<string>(
    activeProfile.structureId ?? appState.agriturismi[0]?.id ?? ''
  );

  useEffect(() => {
    const nextId = activeProfile.structureId ?? appState.agriturismi[0]?.id ?? '';
    if (nextId) {
      setSelectedStructureId(nextId);
    }
  }, [activeProfile.structureId, appState.agriturismi]);

  const myStructureId = selectedStructureId || appState.agriturismi[0].id;

  const [rawDocText, setRawDocText] = useState(SAMPLE_DOC_IT);
  const [imageBase64, setImageBase64] = useState<string | undefined>(undefined);
  const [imageMimeType, setImageMimeType] = useState<
    'image/jpeg' | 'image/png' | 'image/webp' | undefined
  >(undefined);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [aiNotice, setAiNotice] = useState<string | null>(null);

  // Campi verificabili dall'operatore (Human-in-the-Loop)
  const [surname, setSurname] = useState('FERRARI');
  const [firstName, setFirstName] = useState('ELENA');
  const [gender, setGender] = useState<'M' | 'F'>('F');
  const [birthDate, setBirthDate] = useState('1988-04-12');
  const [birthPlace, setBirthPlace] = useState("REGGIO NELL'EMILIA (RE)");
  const [residence, setResidence] = useState("REGGIO NELL'EMILIA (RE)");
  const [citizenship, setCitizenship] = useState('ITALIA');
  const [documentType, setDocumentType] = useState<'IDENT' | 'PASSP' | 'PATEN'>('IDENT');
  const [documentNumber, setDocumentNumber] = useState('CA991420RE');
  const [issuingAuthority, setIssuingAuthority] = useState('COMUNE DI REGGIO EMILIA');
  const [arrivalDate, setArrivalDate] = useState('2026-12-11');
  const [nightsCount, setNightsCount] = useState(2);
  const [guestKindCode, setGuestKindCode] = useState<'16' | '17' | '18'>('16');
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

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
        birthPlace: 'MUENCHEN (DE)',
        citizenship: 'GERMANIA',
        documentType: 'PASSP',
        documentNumber: 'C01X00T478',
        issuingAuthority: 'BUNDESREPUBLIK DEUTSCHLAND',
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
      birthPlace: placeMatch?.[1]?.trim().toUpperCase() ?? "REGGIO NELL'EMILIA (RE)",
      citizenship: upper.includes('ITAL') ? 'ITALIA' : 'ESTERO',
      documentType: upper.includes('PASSP') || upper.includes('REISEPASS') ? 'PASSP' : 'IDENT',
      documentNumber: docMatch?.[1]?.trim().toUpperCase() ?? 'CA991420RE',
      issuingAuthority: 'COMUNE DI REGGIO EMILIA',
    };
  };

  const handleExtractWithAI = async () => {
    setExtracting(true);
    setAiNotice(null);

    const result = await callAI({
      prompt: `Estrai i dati anagrafici dal seguente documento ospite (testo o immagine allegata) per il tracciato Questura Alloggiati Web / ISTAT Ross 1000. Restituisci ESCLUSIVAMENTE JSON valido con chiavi: surname, firstName, gender ("M" o "F"), birthDate ("YYYY-MM-DD"), birthPlace, citizenship, documentType ("IDENT", "PASSP" o "PATEN"), documentNumber, issuingAuthority.\n\nTesto:\n${rawDocText}`,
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
      if (
        parsed.documentType === 'IDENT' ||
        parsed.documentType === 'PASSP' ||
        parsed.documentType === 'PATEN'
      ) {
        setDocumentType(parsed.documentType);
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

  const handleSaveRecord = (event: React.FormEvent) => {
    event.preventDefault();
    const saved = addInstitutionalRecord({
      agriturismoId: myStructureId,
      surname,
      firstName,
      gender,
      birthDate,
      birthPlace,
      residence,
      citizenship,
      documentType,
      documentNumber,
      issuingAuthority,
      arrivalDate,
      nightsCount,
      guestKindCode,
    });
    setSaveFeedback(
      `Schedina ${saved.id} (${saved.surname} ${saved.firstName}) salvata e pronta per l’esportazione Alloggiati Web / Ross 1000.`
    );
  };

  const selectedStructure =
    appState.agriturismi.find((a) => a.id === myStructureId) ?? appState.agriturismi[0];

  const visibleRecords = appState.institutionalRecords.filter(
    (r) => r.agriturismoId === myStructureId
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#e4dfd5] pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-[#b85d3b]">
            Adempimenti Obbligatori · Questura &amp; Regione Emilia-Romagna
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-[#1f261e]">
            Check-in Istituzionale Automatico
          </h1>
          <p className="mt-1 text-sm text-[#596157]">
            Acquisizione assistita del documento ospite, verifica umana e generazione locale dei tracciati Alloggiati Web e ISTAT / Ross 1000.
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
            {appState.agriturismi.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ({a.province})
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() =>
              downloadTextFile(
                'alloggiati_web_schedine.txt',
                buildAlloggiatiWebTxt(visibleRecords),
                'text/plain;charset=utf-8'
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2e5a27] px-3.5 py-2 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c] whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Alloggiati Web (.txt)
          </button>
          <button
            type="button"
            onClick={() =>
              downloadTextFile(
                'istat_ross1000_emiliaromagna.xml',
                buildRoss1000Xml(visibleRecords),
                'application/xml;charset=utf-8'
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2e5a27]/35 bg-white px-3.5 py-2 text-xs font-medium text-[#2e5a27] hover:bg-[#eef3ec] whitespace-nowrap"
          >
            <FileText className="h-3.5 w-3.5" />
            ISTAT / Ross 1000 (.xml)
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-[#b85d3b]/30 bg-[#f9efe9] px-4 py-3 text-xs leading-relaxed text-[#94482c]">
        <strong>Come funziona l’invio istituzionale &amp; Sicurezza Demo:</strong> la legge NON prevede l’invio via email. Il proprietario carica i dati nel portale ufficiale Questura <em>Alloggiati Web</em> tramite tracciato <code className="font-mono">.txt</code> (o Web Service con certificato digitale personale PKI) e trasmette il file <code className="font-mono">.xml</code> al sistema regionale ISTAT <em>Ross 1000</em>. <strong>In questa versione demo non viene trasmesso alcun dato (né reale né finto) a Questura o ISTAT</strong>: i pulsanti in alto scaricano i file solo sul tuo computer locale.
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
            2. Revisione Umana &amp; Registrazione Schedina
          </h2>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Cognome</label>
              <input
                required
                type="text"
                value={surname}
                onChange={(e) => setSurname(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs font-mono uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Nome</label>
              <input
                required
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs font-mono uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Sesso</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as 'M' | 'F')}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs"
              >
                <option value="F">F</option>
                <option value="M">M</option>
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
                type="text"
                value={birthPlace}
                onChange={(e) => setBirthPlace(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Residenza / Provenienza</label>
              <input
                required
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
                type="text"
                value={citizenship}
                onChange={(e) => setCitizenship(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs uppercase"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Tipo doc.</label>
              <select
                value={documentType}
                onChange={(e) =>
                  setDocumentType(e.target.value as 'IDENT' | 'PASSP' | 'PATEN')
                }
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs"
              >
                <option value="IDENT">IDENT (Carta d’Identità)</option>
                <option value="PASSP">PASSP (Passaporto)</option>
                <option value="PATEN">PATEN (Patente)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Numero doc.</label>
              <input
                required
                type="text"
                value={documentNumber}
                onChange={(e) => setDocumentNumber(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 font-mono text-xs uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Ente rilascio</label>
              <input
                required
                type="text"
                value={issuingAuthority}
                onChange={(e) => setIssuingAuthority(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs uppercase"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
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
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Notti</label>
              <input
                required
                type="number"
                min={1}
                max={30}
                value={nightsCount}
                onChange={(e) => setNightsCount(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Tipo alloggiato</label>
              <select
                value={guestKindCode}
                onChange={(e) => setGuestKindCode(e.target.value as '16' | '17' | '18')}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs"
              >
                <option value="16">16 · Ospite Singolo</option>
                <option value="17">17 · Capofamiglia</option>
                <option value="18">18 · Capogruppo</option>
              </select>
            </div>
          </div>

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
            Valida e aggiungi al tracciato Questura / Ross 1000
          </button>
        </form>
      </div>

      {/* Tabella Schedine Pronte */}
      <section className="rounded-2xl border border-[#e4dfd5] bg-white">
        <div className="border-b border-[#e4dfd5] px-6 py-4">
          <h2 className="font-serif text-xl font-semibold text-[#1f261e]">
            Schedine registrate · {selectedStructure.name} ({visibleRecords.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#e4dfd5] bg-[#faf8f5] text-[#596157]">
              <tr>
                <th className="px-5 py-3 font-medium">ID</th>
                <th className="px-5 py-3 font-medium">Nominativo</th>
                <th className="px-5 py-3 font-medium">Documento</th>
                <th className="px-5 py-3 font-medium">Arrivo / Notti</th>
                <th className="px-5 py-3 font-medium">Codice ISTAT</th>
                <th className="px-5 py-3 font-medium">Sincronizzazione</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e4dfd5]">
              {visibleRecords.map((rec) => (
                <tr key={rec.id}>
                  <td className="px-5 py-3 font-mono">{rec.id}</td>
                  <td className="px-5 py-3 font-medium text-[#1f261e]">
                    {rec.surname} {rec.firstName} ({rec.citizenship})
                    <span className="block text-[11px] font-normal text-[#596157]">
                      Prov.: {rec.residence || rec.birthPlace}
                    </span>
                  </td>
                  <td className="px-5 py-3 font-mono text-[#596157]">
                    {rec.documentType} · {rec.documentNumber}
                  </td>
                  <td className="px-5 py-3 tabular-nums text-[#596157]">
                    {rec.arrivalDate} ({rec.nightsCount} notti)
                  </td>
                  <td className="px-5 py-3 font-mono text-[#596157]">
                    {rec.istatStructureCode}
                  </td>
                  <td className="px-5 py-3 font-semibold text-[#2e5a27]">
                    {rec.synced ? 'Sincronizzata' : 'In coda offline'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
