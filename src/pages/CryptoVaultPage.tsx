import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Unlock,
} from 'lucide-react';
import { useLar } from '../context/LarContext';
import type { EncryptedDocCategory, EncryptedVaultDocument } from '../types/lar';
import {
  decryptTextAesGcm,
  deriveKeyFingerprint,
  encryptTextAesGcm,
  generateAes256KeyBase64,
  runHybridPostQuantumMockHandshake,
  type HybridPqcSimulationResult,
} from '../utils/cryptoE2E';

const PRESET_DOCUMENTS: {
  title: string;
  category: EncryptedDocCategory;
  body: string;
}[] = [
  {
    title: 'Listino Stagionale Diretto L.A.R. 2027 (0% OTA)',
    category: 'Listino',
    body: 'Tariffe riservate soci L.A.R. Emilia-Romagna 2027:\n- Suite Vigna Workation infrasettimanale: € 92/notte (Wi-Fi simmetrico + scrivania dedicata)\n- Degustazione Verticale Pignoletto & Vacche Rosse soci: € 28/ospite (netto consortile)\n- Navetta bagagli inter-podere Ciclovia del Sole: € 12/tratta.',
  },
  {
    title: 'Contratto Fornitura Filiera Corta Caseificio-Cantina',
    category: 'Contratto',
    body: 'Accordo quadro inter-socio tra Podere Parmigiano del Taro (PR) e Podere San Giorgio (BO):\nFornitura mensile minima 35 kg Parmigiano Reggiano DOP 36 mesi a km zero con tracciabilità Passaporto Digitale e regolamento trimestrale.',
  },
  {
    title: 'Estratto Riservato Audit ISO 21401 & HACCP',
    category: 'Documento ISO',
    body: 'Verbale interno verifiche HACCP celle frigorifere (+2.8 °C) e registro conferimenti circolari vinacce CER 02 07 01. Nessuna non conformità maggiore rilevata.',
  },
];

export const CryptoVaultPage: React.FC = () => {
  const { activeProfile, appState, addEncryptedDocument, deleteEncryptedDocument } = useLar();

  const [sessionKeyBase64, setSessionKeyBase64] = useState<string>('');
  const [keyFingerprint, setKeyFingerprint] = useState<string>('Generazione...');

  const [docTitle, setDocTitle] = useState<string>(PRESET_DOCUMENTS[0].title);
  const [docCategory, setDocCategory] = useState<EncryptedDocCategory>('Listino');
  const [docStructure, setDocStructure] = useState<string>(
    appState.agriturismi.find((a) => a.id === activeProfile.structureId)?.name ??
      'Podere San Giorgio'
  );
  const [plaintext, setPlaintext] = useState<string>(PRESET_DOCUMENTS[0].body);
  const [cryptoError, setCryptoError] = useState<string | null>(null);
  const [cryptoSuccess, setCryptoSuccess] = useState<string | null>(null);

  const [decryptedMap, setDecryptedMap] = useState<Record<string, string>>({});
  const [pqcTarget, setPqcTarget] = useState<string>(
    appState.agriturismi[1]?.name ?? 'Cantina & Corte delle Querce'
  );
  const [pqcResult, setPqcResult] = useState<HybridPqcSimulationResult | null>(null);

  useEffect(() => {
    let active = true;
    const initKey = async () => {
      const key = await generateAes256KeyBase64();
      const fp = await deriveKeyFingerprint(key);
      if (active) {
        setSessionKeyBase64(key);
        setKeyFingerprint(fp);
      }
    };
    void initKey();
    return () => {
      active = false;
    };
  }, []);

  const handleRegenerateKey = async () => {
    const key = await generateAes256KeyBase64();
    const fp = await deriveKeyFingerprint(key);
    setSessionKeyBase64(key);
    setKeyFingerprint(fp);
    setDecryptedMap({});
    setCryptoSuccess('Generata nuova chiave AES-GCM 256-bit reale via Web Crypto API.');
    setCryptoError(null);
  };

  const handleEncryptAndSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setCryptoError(null);
    setCryptoSuccess(null);
    if (!docTitle.trim() || !plaintext.trim() || !sessionKeyBase64.trim()) {
      setCryptoError('Inserisci titolo, testo e chiave AES-256 valida.');
      return;
    }
    try {
      const encrypted = await encryptTextAesGcm(plaintext, sessionKeyBase64);
      addEncryptedDocument({
        title: docTitle,
        category: docCategory,
        agriturismoName: docStructure,
        ivBase64: encrypted.ivBase64,
        ciphertextBase64: encrypted.ciphertextBase64,
        sha256Digest: encrypted.sha256Digest,
        keyFingerprint: encrypted.keyFingerprint,
      });
      setPlaintext('');
      setCryptoSuccess(
        `Documento cifrato con AES-GCM 256-bit (IV 96-bit casuale) e salvato in archivio cifrato.`
      );
    } catch {
      setCryptoError(
        'Chiave Base64 non valida (sono richiesti esattamente 32 byte / 256 bit per AES-GCM).'
      );
    }
  };

  const handleDecryptDoc = async (doc: EncryptedVaultDocument) => {
    setCryptoError(null);
    try {
      const clearText = await decryptTextAesGcm(
        doc.ciphertextBase64,
        doc.ivBase64,
        sessionKeyBase64
      );
      setDecryptedMap((prev) => ({ ...prev, [doc.id]: clearText }));
    } catch {
      setCryptoError(
        `Decifratura fallita per "${doc.title}": la chiave attiva (${keyFingerprint}) non corrisponde a quella usata per cifrare (${doc.keyFingerprint}).`
      );
    }
  };

  const handleRunHybridPqc = async () => {
    const res = await runHybridPostQuantumMockHandshake(
      'Sede Consortile L.A.R. (BO)',
      pqcTarget
    );
    setPqcResult(res);
  };

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-semibold tracking-wide text-[#b85d3b] uppercase">
          Modulo F · Crittografia End-to-End & Post-Quantum
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold text-[#1f261e]">
          Archivio Cifrato AES-GCM 256 & Scambio Hybrid PQC
        </h1>
        <p className="mt-1 text-sm text-[#596157]">
          Proteggi listini, contratti e manuali ISO lato browser con Web Crypto API reale e simula lo
          scambio chiavi ibrido Post-Quantum (ML-KEM / ML-DSA).
        </p>
      </div>

      {/* Chiave Web Crypto AES-256 attiva */}
      <div className="rounded-xl border border-[#2e5a27]/30 bg-white p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-[#2e5a27]" />
              <span className="text-sm font-semibold text-[#1f261e]">
                Chiave Simmetrica AES-GCM 256-bit (Web Crypto API Reale)
              </span>
              <span className="rounded bg-[#eef3ec] px-2 py-0.5 font-mono text-xs font-semibold text-[#2e5a27]">
                {keyFingerprint}
              </span>
            </div>
            <p className="text-xs text-[#596157]">
              La cifratura avviene interamente nel browser tramite{' '}
              <code className="font-mono">window.crypto.subtle</code> prima del salvataggio locale.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={sessionKeyBase64}
              onChange={(e) => setSessionKeyBase64(e.target.value)}
              aria-label="Chiave AES-256 Base64"
              className="w-72 rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 font-mono text-xs text-[#1f261e]"
            />
            <button
              type="button"
              onClick={() => void handleRegenerateKey()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs font-medium text-[#1f261e] hover:bg-[#f3efe8]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Nuova Chiave 256-bit
            </button>
          </div>
        </div>
      </div>

      {cryptoError && (
        <div className="flex items-start gap-2 rounded-xl border border-[#8f2d1e]/35 bg-[#f9efe9] px-4 py-3 text-xs text-[#8f2d1e]">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{cryptoError}</span>
        </div>
      )}
      {cryptoSuccess && (
        <div className="flex items-start gap-2 rounded-xl border border-[#2e5a27]/35 bg-[#eef3ec] px-4 py-3 text-xs text-[#2e5a27]">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{cryptoSuccess}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Form cifratura AES-GCM 256 */}
        <form
          onSubmit={(e) => void handleEncryptAndSave(e)}
          className="space-y-4 rounded-xl border border-[#e4dfd5] bg-white p-6"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Lock className="h-5 w-5 text-[#2e5a27]" />
              <h2 className="font-serif text-xl font-semibold text-[#1f261e]">
                Cifra Documento Riservato
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {PRESET_DOCUMENTS.map((preset) => (
              <button
                key={preset.title}
                type="button"
                onClick={() => {
                  setDocTitle(preset.title);
                  setDocCategory(preset.category);
                  setPlaintext(preset.body);
                }}
                className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2.5 py-1 text-xs font-medium text-[#1f261e] hover:bg-[#f3efe8]"
              >
                Modello: {preset.category}
              </button>
            ))}
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-[#596157]">Titolo Documento</label>
              <input
                type="text"
                required
                value={docTitle}
                onChange={(e) => setDocTitle(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#596157]">Categoria</label>
                <select
                  value={docCategory}
                  onChange={(e) => setDocCategory(e.target.value as EncryptedDocCategory)}
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
                >
                  <option value="Listino">Listino</option>
                  <option value="Contratto">Contratto</option>
                  <option value="Documento ISO">Documento ISO</option>
                  <option value="Verbale Direttivo">Verbale Direttivo</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#596157]">Struttura</label>
                <select
                  value={docStructure}
                  onChange={(e) => setDocStructure(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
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
              <label className="block text-xs font-medium text-[#596157]">
                Contenuto in Chiaro (verrà cifrato con AES-GCM 256-bit)
              </label>
              <textarea
                rows={5}
                required
                value={plaintext}
                onChange={(e) => setPlaintext(e.target.value)}
                placeholder="Inserisci listino riservato, clausole contrattuali o verbale ISO..."
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] p-3 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#2e5a27] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#22441c]"
          >
            <Lock className="h-4 w-4" />
            Cifra con AES-GCM 256-bit & Salva
          </button>
        </form>

        {/* Simulazione Scambio Chiavi Hybrid Post-Quantum (MOCK) */}
        <div className="space-y-4 rounded-xl border border-[#b85d3b]/35 bg-white p-6">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="inline-block rounded bg-[#f9efe9] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#94482c]">
                SIMULAZIONE DIDATTICA / MOCK PQC
              </span>
              <h2 className="mt-1.5 font-serif text-xl font-semibold text-[#1f261e]">
                Scambio Chiavi & Firme Hybrid Post-Quantum
              </h2>
            </div>
            <Cpu className="h-5 w-5 shrink-0 text-[#b85d3b]" />
          </div>

          <div className="rounded-lg border border-[#b85d3b]/25 bg-[#f9efe9]/70 p-3 text-xs leading-relaxed text-[#596157]">
            <strong className="text-[#94482c]">Avviso Tecnico Web Crypto API:</strong> i browser
            attuali (<code className="font-mono">window.crypto.subtle</code>) non espongono ancora
            primitive Post-Quantum native (FIPS 203 ML-KEM / FIPS 204 ML-DSA). Questo simulatore
            esegue un vero accordo <strong>ECDH P-256 + SHA-256</strong> combinato con incapsulamento{' '}
            <strong>ML-KEM-768 (MOCK)</strong> e firma <strong>ML-DSA-65 (MOCK)</strong>.
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <select
              value={pqcTarget}
              onChange={(e) => setPqcTarget(e.target.value)}
              className="flex-1 rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
            >
              {appState.agriturismi.map((a) => (
                <option key={a.id} value={a.name}>
                  Destinatario: {a.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => void handleRunHybridPqc()}
              className="rounded-lg bg-[#b85d3b] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#94482c]"
            >
              Simula Handshake Hybrid PQC
            </button>
          </div>

          {pqcResult && (
            <div className="space-y-3 rounded-lg border border-[#e4dfd5] bg-[#faf8f5] p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4dfd5] pb-2">
                <span className="font-semibold text-[#1f261e]">
                  Impronta Sessione Ibrida:
                </span>
                <span className="font-mono font-semibold text-[#2e5a27]">
                  {pqcResult.combinedHybridFingerprint}
                </span>
              </div>

              <div className="space-y-2">
                {pqcResult.steps.map((s) => (
                  <div
                    key={s.step}
                    className="rounded border border-[#e4dfd5] bg-white p-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#1f261e]">{s.step}</span>
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                          s.nativeWebCrypto
                            ? 'bg-[#eef3ec] text-[#2e5a27]'
                            : 'bg-[#f9efe9] text-[#94482c]'
                        }`}
                      >
                        {s.nativeWebCrypto ? 'Web Crypto Reale' : 'Mock PQC'}
                      </span>
                    </div>
                    <p className="mt-1 text-[#596157]">{s.detail}</p>
                  </div>
                ))}
              </div>

              <div className="space-y-1 font-mono text-[11px] text-[#596157]">
                <p className="truncate">ECDH JWK: {pqcResult.classicalPublicJwkSummary}</p>
                <p className="truncate">KEM (MOCK): {pqcResult.mockMlKemCiphertextHex}</p>
                <p className="truncate">DSA (MOCK): {pqcResult.mockMlDsaSignatureHex}</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Archivio Documenti Cifrati */}
      <div className="space-y-4">
        <h2 className="font-serif text-xl font-semibold text-[#1f261e]">
          Documenti Cifrati Salvati ({appState.encryptedDocs.length})
        </h2>

        {appState.encryptedDocs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#e4dfd5] bg-white p-8 text-center text-sm text-[#596157]">
            Nessun documento cifrato in archivio. Cifra un listino o contratto qui sopra per testare
            AES-GCM 256-bit reale.
          </div>
        ) : (
          <div className="space-y-3">
            {appState.encryptedDocs.map((doc) => {
              const clear = decryptedMap[doc.id];
              return (
                <div key={doc.id} className="rounded-xl border border-[#e4dfd5] bg-white p-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono font-semibold text-[#2e5a27]">{doc.id}</span>
                        <span className="rounded bg-[#eef3ec] px-2 py-0.5 text-[#2e5a27]">
                          {doc.algorithm}
                        </span>
                        <span className="rounded bg-[#f3efe8] px-2 py-0.5 text-[#1f261e]">
                          {doc.category}
                        </span>
                        <span className="font-mono text-[#596157]">Chiave: {doc.keyFingerprint}</span>
                      </div>
                      <h3 className="font-serif text-lg font-semibold text-[#1f261e]">
                        {doc.title}
                      </h3>
                      <p className="text-xs text-[#596157]">
                        {doc.agriturismoName} · Creato da {doc.createdBy} il{' '}
                        {new Date(doc.createdAt).toLocaleString('it-IT')}
                      </p>
                      <p className="truncate font-mono text-[11px] text-[#596157]">
                        IV: {doc.ivBase64} · Ciphertext: {doc.ciphertextBase64.slice(0, 64)}…
                      </p>
                      <p className="truncate font-mono text-[11px] text-[#596157]">
                        SHA-256 Originale: {doc.sha256Digest}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {clear === undefined ? (
                        <button
                          type="button"
                          onClick={() => void handleDecryptDoc(doc)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#2e5a27] px-3 py-2 text-xs font-medium text-white hover:bg-[#22441c]"
                        >
                          <Unlock className="h-3.5 w-3.5" />
                          Decifra con Chiave Attiva
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            setDecryptedMap((prev) => {
                              const next = { ...prev };
                              delete next[doc.id];
                              return next;
                            })
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs font-medium text-[#1f261e] hover:bg-[#f3efe8]"
                        >
                          <Lock className="h-3.5 w-3.5" />
                          Nascondi Chiaro
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => deleteEncryptedDocument(doc.id)}
                        aria-label={`Elimina ${doc.title}`}
                        className="rounded-lg border border-[#e4dfd5] p-2 text-[#596157] hover:bg-[#f9efe9] hover:text-[#8f2d1e]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {clear !== undefined && (
                    <div className="mt-4 rounded-lg border border-[#2e5a27]/30 bg-[#eef3ec]/50 p-4">
                      <p className="text-xs font-semibold text-[#2e5a27]">
                        Contenuto Decifrato con Successo:
                      </p>
                      <pre className="mt-2 whitespace-pre-wrap font-sans text-sm leading-relaxed text-[#1f261e]">
                        {clear}
                      </pre>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
