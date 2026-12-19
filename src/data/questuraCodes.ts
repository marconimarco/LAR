import type {
  InstitutionalCodeEntry,
  InstitutionalCodeTables,
  InstitutionalGuestRecord,
} from '../types/lar';

export const DEFAULT_INSTITUTIONAL_CODE_TABLES: InstitutionalCodeTables = {
  sourceNote:
    'Set iniziale precaricato (Comuni principali, Stati esteri, Tipi documento, Tipi alloggiato e ISTAT ROSS 1000). Importa i file CSV/TXT ufficiali dal portale Alloggiati Web per avere l’intero archivio nazionale.',
  alloggiati: [
    { code: '16', label: 'Ospite Singolo', extra: 'Documento obbligatorio (pos. 135-168)' },
    { code: '17', label: 'Capofamiglia', extra: 'Documento obbligatorio (pos. 135-168)' },
    { code: '18', label: 'Familiare', extra: 'Posizioni 135-168 vuote (34 spazi)' },
    { code: '19', label: 'Capogruppo', extra: 'Documento obbligatorio (pos. 135-168)' },
    { code: '20', label: 'Membro del gruppo', extra: 'Posizioni 135-168 vuote (34 spazi)' },
  ],
  documenti: [
    { code: 'IDENT', label: "Carta d'Identità" },
    { code: 'IDELE', label: "Carta d'Identità Elettronica (CIE)" },
    { code: 'PASSP', label: 'Passaporto Ordinario' },
    { code: 'PATEN', label: 'Patente di Guida' },
    { code: 'CIDIP', label: 'Carta Identità Diplomatica' },
    { code: 'PSCON', label: 'Passaporto Consolare / Servizio' },
    { code: 'PTNAU', label: 'Patente Nautica' },
  ],
  stati: [
    { code: '100000100', label: 'ITALIA' },
    { code: '100000112', label: 'GERMANIA' },
    { code: '100000110', label: 'FRANCIA' },
    { code: '100000137', label: 'SVIZZERA' },
    { code: '100000102', label: 'AUSTRIA' },
    { code: '100000127', label: 'REGNO UNITO' },
    { code: '100000134', label: 'SPAGNA' },
    { code: '100000125', label: 'PAESI BASSI' },
    { code: '100000103', label: 'BELGIO' },
    { code: '100000536', label: "STATI UNITI D'AMERICA" },
  ],
  comuni: [
    { code: '408037006', label: 'BOLOGNA', province: 'BO' },
    { code: '408037052', label: 'SAN GIORGIO DI PIANO', province: 'BO' },
    { code: '408036006', label: 'CASTELFRANCO EMILIA', province: 'MO' },
    { code: '408036023', label: 'MODENA', province: 'MO' },
    { code: '408036005', label: 'CARPI', province: 'MO' },
    { code: '408038001', label: 'ARGENTA', province: 'FE' },
    { code: '408038008', label: 'FERRARA', province: 'FE' },
    { code: '408039004', label: 'BRISIGHELLA', province: 'RA' },
    { code: '408039014', label: 'RAVENNA', province: 'RA' },
    { code: '408034014', label: 'FIDENZA', province: 'PR' },
    { code: '408034027', label: 'PARMA', province: 'PR' },
    { code: '408033012', label: "CASTELL'ARQUATO", province: 'PC' },
    { code: '408033032', label: 'PIACENZA', province: 'PC' },
    { code: '412058091', label: 'ROMA', province: 'RM' },
    { code: '403015146', label: 'MILANO', province: 'MI' },
    { code: '409048017', label: 'FIRENZE', province: 'FI' },
  ],
  tipiAlloggio: [
    { code: 'AGR', label: 'Agriturismo (Struttura Ricettiva Rurale)', extra: 'ROSS 1000 / ATECO 55.20.52' },
    { code: 'CAM', label: 'Camera / Suite in Agriturismo', extra: 'Unità abitativa singola' },
    { code: 'APP', label: 'Appartamento Rurale / Alloggio Indipendente', extra: 'Unità con uso cucina' },
    { code: 'PIA', label: 'Piazzola Agri-Campeggio / Sosta Camper', extra: 'Sosta all’aperto' },
  ],
};

export function mergeInstitutionalCodeTables(
  override?: InstitutionalCodeTables | null
): InstitutionalCodeTables {
  const base = DEFAULT_INSTITUTIONAL_CODE_TABLES;
  if (!override) return base;
  return {
    comuni: override.comuni?.length ? override.comuni : base.comuni,
    stati: override.stati?.length ? override.stati : base.stati,
    documenti: override.documenti?.length ? override.documenti : base.documenti,
    alloggiati: override.alloggiati?.length ? override.alloggiati : base.alloggiati,
    tipiAlloggio: override.tipiAlloggio?.length ? override.tipiAlloggio : base.tipiAlloggio,
    importedAt: override.importedAt,
    sourceNote: override.sourceNote || base.sourceNote,
  };
}

export function normalizeQuesturaAscii(input: string): string {
  return (input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9 /.-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function padRightExact(value: string, length: number): string {
  const normalized = normalizeQuesturaAscii(value);
  return normalized.slice(0, length).padEnd(length, ' ');
}

function padSpaceOnly(length: number): string {
  return ' '.repeat(length);
}

export function formatIsoDateToQuestura(isoDate: string): string {
  const trimmed = (isoDate || '').trim();
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (isoMatch) {
    return `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
  }
  const itMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmed);
  if (itMatch) {
    return trimmed;
  }
  return '01/01/1900';
}

export function resolveComuneFromLabel(
  label: string,
  tables: InstitutionalCodeTables
): InstitutionalCodeEntry | undefined {
  const norm = normalizeQuesturaAscii(label);
  if (!norm) return undefined;
  const cleanName = norm.replace(/\s*\([A-Z]{2}\)\s*$/i, '').trim();
  return tables.comuni.find((entry) => {
    const entryNorm = normalizeQuesturaAscii(entry.label);
    return (
      entry.code === norm ||
      entryNorm === cleanName ||
      norm.includes(entryNorm) ||
      entryNorm.includes(cleanName)
    );
  });
}

export function resolveStatoFromLabel(
  label: string,
  tables: InstitutionalCodeTables
): InstitutionalCodeEntry | undefined {
  const norm = normalizeQuesturaAscii(label);
  if (!norm) return undefined;
  return tables.stati.find((entry) => {
    const entryNorm = normalizeQuesturaAscii(entry.label);
    return (
      entry.code === norm ||
      entryNorm === norm ||
      norm.includes(entryNorm) ||
      entryNorm.includes(norm)
    );
  });
}

export function resolveIssuingCode(
  record: InstitutionalGuestRecord,
  tables: InstitutionalCodeTables
): string {
  if (record.issuingPlaceCode && /^\d{9}$/.test(record.issuingPlaceCode.trim())) {
    return record.issuingPlaceCode.trim();
  }
  const auth = normalizeQuesturaAscii(record.issuingAuthority || '');
  const comuneMatch = tables.comuni.find((c) => auth.includes(normalizeQuesturaAscii(c.label)));
  if (comuneMatch) return comuneMatch.code;
  const statoMatch = tables.stati.find((s) => auth.includes(normalizeQuesturaAscii(s.label)));
  if (statoMatch) return statoMatch.code;
  if (auth.includes('COMUNE') || auth.includes('QUESTURA') || auth.includes('MINISTERO')) {
    return '408037006';
  }
  return '100000100';
}

export interface Questura168ValidationResult {
  recordId: string;
  line: string;
  length: number;
  isValid: boolean;
  warnings: string[];
  breakdown: {
    tipoAlloggiato: string;
    dataArrivo: string;
    permanenza: string;
    cognome: string;
    nome: string;
    sesso: string;
    dataNascita: string;
    comuneNascita: string;
    provinciaNascita: string;
    statoNascita: string;
    cittadinanza: string;
    tipoDocumento: string;
    numeroDocumento: string;
    luogoRilascio: string;
  };
}

export function buildQuestura168Record(
  record: InstitutionalGuestRecord,
  tablesInput?: InstitutionalCodeTables | null
): Questura168ValidationResult {
  const tables = mergeInstitutionalCodeTables(tablesInput);
  const warnings: string[] = [];

  const kindCode = (['16', '17', '18', '19', '20'].includes(record.guestKindCode)
    ? record.guestKindCode
    : '16') as '16' | '17' | '18' | '19' | '20';

  const arrival = formatIsoDateToQuestura(record.arrivalDate);
  const clampedNights = Math.min(30, Math.max(1, Math.round(record.nightsCount || 1)));
  const nights = String(clampedNights).padStart(2, '0');
  const surname = padRightExact(record.surname, 50);
  const firstName = padRightExact(record.firstName, 30);
  const genderCode = record.gender === 'F' ? '2' : '1';
  const birthDate = formatIsoDateToQuestura(record.birthDate);

  const matchedBirthComune =
    record.birthMunicipalityCode && /^\d{9}$/.test(record.birthMunicipalityCode)
      ? tables.comuni.find((c) => c.code === record.birthMunicipalityCode) || {
          code: record.birthMunicipalityCode,
          label: record.birthPlace,
          province: record.birthProvinceCode || '',
        }
      : resolveComuneFromLabel(record.birthPlace, tables);

  const matchedBirthStato =
    record.birthCountryCode && /^\d{9}$/.test(record.birthCountryCode)
      ? { code: record.birthCountryCode, label: record.birthPlace }
      : matchedBirthComune
      ? { code: '100000100', label: 'ITALIA' }
      : resolveStatoFromLabel(record.birthPlace, tables);

  const isForeignBirth =
    Boolean(matchedBirthStato && matchedBirthStato.code !== '100000100') && !matchedBirthComune;

  const birthMunicipality = isForeignBirth
    ? padSpaceOnly(9)
    : matchedBirthComune
    ? padRightExact(matchedBirthComune.code, 9)
    : padSpaceOnly(9);

  const birthProvince = isForeignBirth
    ? padSpaceOnly(2)
    : record.birthProvinceCode?.trim()
    ? padRightExact(record.birthProvinceCode, 2)
    : matchedBirthComune?.province
    ? padRightExact(matchedBirthComune.province, 2)
    : padSpaceOnly(2);

  const birthCountry = matchedBirthStato
    ? padRightExact(matchedBirthStato.code, 9)
    : padRightExact('100000100', 9);

  if (!matchedBirthComune && !matchedBirthStato) {
    warnings.push(
      `Luogo di nascita "${record.birthPlace}" non trovato nelle tabelle codici caricate.`
    );
  }

  const matchedCitizenship =
    record.citizenshipCode && /^\d{9}$/.test(record.citizenshipCode)
      ? { code: record.citizenshipCode, label: record.citizenship }
      : resolveStatoFromLabel(record.citizenship, tables);

  const citizenship = matchedCitizenship
    ? padRightExact(matchedCitizenship.code, 9)
    : padRightExact('100000100', 9);

  if (!matchedCitizenship) {
    warnings.push(
      `Cittadinanza "${record.citizenship}" non trovata in tabella Stati Esteri.`
    );
  }

  const requiresDocument = kindCode === '16' || kindCode === '17' || kindCode === '19';
  const docType = requiresDocument
    ? padRightExact(record.documentType || 'IDENT', 5)
    : padSpaceOnly(5);
  const docNumber = requiresDocument
    ? padRightExact(record.documentNumber || '', 20)
    : padSpaceOnly(20);
  const issuingPlace = requiresDocument
    ? padRightExact(resolveIssuingCode(record, tables), 9)
    : padSpaceOnly(9);

  if (requiresDocument && !record.documentNumber.trim()) {
    warnings.push(`Numero documento obbligatorio per Tipo Alloggiato ${kindCode}.`);
  }

  const line =
    kindCode +
    arrival +
    nights +
    surname +
    firstName +
    genderCode +
    birthDate +
    birthMunicipality +
    birthProvince +
    birthCountry +
    citizenship +
    docType +
    docNumber +
    issuingPlace;

  if (line.length !== 168) {
    warnings.push(`Lunghezza riga anomala (${line.length} invece di 168 caratteri).`);
  }

  return {
    recordId: record.id,
    line,
    length: line.length,
    isValid: line.length === 168 && warnings.length === 0,
    warnings,
    breakdown: {
      tipoAlloggiato: kindCode,
      dataArrivo: arrival,
      permanenza: nights,
      cognome: surname,
      nome: firstName,
      sesso: genderCode,
      dataNascita: birthDate,
      comuneNascita: birthMunicipality,
      provinciaNascita: birthProvince,
      statoNascita: birthCountry,
      cittadinanza: citizenship,
      tipoDocumento: docType,
      numeroDocumento: docNumber,
      luogoRilascio: issuingPlace,
    },
  };
}

export function buildQuestura168File(
  records: InstitutionalGuestRecord[],
  tablesInput?: InstitutionalCodeTables | null
): {
  content: string;
  validations: Questura168ValidationResult[];
  allValid: boolean;
} {
  const validations = records.map((rec) => buildQuestura168Record(rec, tablesInput));
  // Polizia di Stato specification: CRLF (\r\n) between records, NO trailing CRLF at end of file.
  const content = validations.map((v) => v.line).join('\r\n');
  return {
    content,
    validations,
    allValid: validations.every((v) => v.isValid),
  };
}

export function parseMinisterialCsvOrTxt(
  rawText: string,
  kind: 'comuni' | 'stati' | 'documenti' | 'alloggiati' | 'tipiAlloggio'
): InstitutionalCodeEntry[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const entries: InstitutionalCodeEntry[] = [];
  const seen = new Set<string>();

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (i === 0 && /codice|descrizione|comune|stato|documento/i.test(line)) {
      continue;
    }

    const parts = line
      .split(/[;\t,|]+/)
      .map((p) => p.replace(/^"|"$/g, '').trim())
      .filter(Boolean);

    if (parts.length < 2) continue;

    const code = parts[0].toUpperCase();
    const label = parts[1].toUpperCase();
    const province =
      kind === 'comuni' && parts[2]
        ? parts[2].slice(0, 2).toUpperCase()
        : undefined;
    const extra = kind !== 'comuni' && parts[2] ? parts.slice(2).join(' · ') : undefined;

    if (!code || !label || seen.has(code)) continue;
    seen.add(code);
    entries.push({ code, label, province, extra });
  }

  return entries;
}
