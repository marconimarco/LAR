/**
 * Modulo Crittografia End-to-End (Web Crypto API AES-GCM 256-bit)
 * e Simulazione Scambio Chiavi / Firme Hybrid Post-Quantum (Mock).
 *
 * NOTA TECNICA OBBLIGATORIA:
 * Le Web Crypto API standard dei browser (SubtleCrypto) NON espongono ancora
 * primitive Post-Quantum native (come NIST FIPS 203 ML-KEM o FIPS 204 ML-DSA).
 * Pertanto:
 * - La cifratura/decifratura simmetrica (AES-GCM 256-bit), l'hashing (SHA-256)
 *   e l'accordo chiavi classico (ECDH P-256) usano realmente `window.crypto.subtle`.
 * - La componente Post-Quantum (ML-KEM-768 / ML-DSA-65) è una SIMULAZIONE (MOCK)
 *   didattica chiaramente etichettata per mostrare l'architettura hybrid PQC.
 */

export interface HybridPqcSimulationResult {
  isMockPqc: true;
  classicalAlgorithm: 'ECDH P-256 (Web Crypto reale)';
  pqcKemMockAlgorithm: 'ML-KEM-768 (SIMULATO / MOCK)';
  pqcSignatureMockAlgorithm: 'ML-DSA-65 (SIMULATO / MOCK)';
  classicalPublicJwkSummary: string;
  mockMlKemCiphertextHex: string;
  mockMlDsaSignatureHex: string;
  combinedHybridFingerprint: string;
  generatedAt: string;
  steps: {
    step: string;
    detail: string;
    nativeWebCrypto: boolean;
  }[];
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function sha256Hex(text: string): Promise<string> {
  const encoded = new TextEncoder().encode(text);
  const digest = await window.crypto.subtle.digest('SHA-256', encoded);
  return bytesToHex(new Uint8Array(digest));
}

export async function generateAes256KeyBase64(): Promise<string> {
  const key = await window.crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );
  const raw = await window.crypto.subtle.exportKey('raw', key);
  return bytesToBase64(new Uint8Array(raw));
}

async function importAes256KeyFromBase64(rawBase64: string): Promise<CryptoKey> {
  const rawBytes = base64ToBytes(rawBase64.trim());
  const rawBuffer = new Uint8Array(rawBytes).buffer;
  return window.crypto.subtle.importKey(
    'raw',
    rawBuffer,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function deriveKeyFingerprint(rawKeyBase64: string): Promise<string> {
  const hash = await sha256Hex(rawKeyBase64.trim());
  return `AES256-${hash.slice(0, 12).toUpperCase()}`;
}

export async function encryptTextAesGcm(
  plaintext: string,
  rawKeyBase64: string
): Promise<{
  ivBase64: string;
  ciphertextBase64: string;
  sha256Digest: string;
  keyFingerprint: string;
}> {
  const key = await importAes256KeyFromBase64(rawKeyBase64);
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plaintext);

  const encryptedBuffer = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    encoded
  );

  const ciphertextBytes = new Uint8Array(encryptedBuffer);
  const sha256Digest = await sha256Hex(plaintext);
  const keyFingerprint = await deriveKeyFingerprint(rawKeyBase64);

  return {
    ivBase64: bytesToBase64(iv),
    ciphertextBase64: bytesToBase64(ciphertextBytes),
    sha256Digest,
    keyFingerprint,
  };
}

export async function decryptTextAesGcm(
  ciphertextBase64: string,
  ivBase64: string,
  rawKeyBase64: string
): Promise<string> {
  const key = await importAes256KeyFromBase64(rawKeyBase64);
  const iv = new Uint8Array(base64ToBytes(ivBase64));
  const ciphertext = new Uint8Array(base64ToBytes(ciphertextBase64));

  const decryptedBuffer = await window.crypto.subtle.decrypt(
    { name: 'AES-GCM', iv },
    key,
    ciphertext
  );

  return new TextDecoder().decode(decryptedBuffer);
}

/**
 * Simulazione Hybrid Post-Quantum Key Exchange (ECDH P-256 reale + Mock ML-KEM-768 / ML-DSA-65).
 * Web Crypto API non espone primitive PQC native: i blocchi ML-KEM e ML-DSA sono simulati a scopo dimostrativo.
 */
export async function runHybridPostQuantumMockHandshake(
  initiatorLabel: string,
  responderLabel: string
): Promise<HybridPqcSimulationResult> {
  // 1. Scambio ECDH P-256 reale tramite Web Crypto API
  const alicePair = await window.crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveBits']
  );
  const bobPair = await window.crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveBits']
  );

  const derivedBits = await window.crypto.subtle.deriveBits(
    { name: 'ECDH', public: bobPair.publicKey },
    alicePair.privateKey,
    256
  );
  const alicePubJwk = await window.crypto.subtle.exportKey('jwk', alicePair.publicKey);
  const ecdhSecretHex = bytesToHex(new Uint8Array(derivedBits));

  // 2. Simulazione (MOCK) incapsulamento ML-KEM-768 e firma ML-DSA-65
  // Nota esplicita: SubtleCrypto non dispone di algoritmi PQC FIPS 203/204 nativi.
  const mockKemRandom = window.crypto.getRandomValues(new Uint8Array(32));
  const mockKemSharedSecretHex = bytesToHex(mockKemRandom);
  const mockMlKemCiphertextHex = `MLKEM768-MOCK-${bytesToHex(
    window.crypto.getRandomValues(new Uint8Array(24))
  )}`;
  const mockMlDsaSignatureHex = `MLDSA65-MOCK-${bytesToHex(
    window.crypto.getRandomValues(new Uint8Array(24))
  )}`;

  // 3. Combinazione ibrida KDF tramite SHA-256 reale
  const combinedDigest = await sha256Hex(
    `${ecdhSecretHex}:${mockKemSharedSecretHex}:${initiatorLabel}:${responderLabel}`
  );

  return {
    isMockPqc: true,
    classicalAlgorithm: 'ECDH P-256 (Web Crypto reale)',
    pqcKemMockAlgorithm: 'ML-KEM-768 (SIMULATO / MOCK)',
    pqcSignatureMockAlgorithm: 'ML-DSA-65 (SIMULATO / MOCK)',
    classicalPublicJwkSummary: `P-256 x=${(alicePubJwk.x ?? '').slice(0, 14)}… y=${(
      alicePubJwk.y ?? ''
    ).slice(0, 14)}…`,
    mockMlKemCiphertextHex,
    mockMlDsaSignatureHex,
    combinedHybridFingerprint: `HYB-PQC-${combinedDigest.slice(0, 16).toUpperCase()}`,
    generatedAt: new Date().toISOString(),
    steps: [
      {
        step: '1. Accordo Classico ECDH P-256',
        detail: `Eseguito via window.crypto.subtle.deriveBits tra ${initiatorLabel} e ${responderLabel}.`,
        nativeWebCrypto: true,
      },
      {
        step: '2. Incapsulamento Chiave ML-KEM-768 (MOCK)',
        detail:
          'Simulazione didattica FIPS 203 (Web Crypto non espone primitive PQC native): generato segreto incapsulato da combinare al segreto ECDH.',
        nativeWebCrypto: false,
      },
      {
        step: '3. Firma Autenticazione ML-DSA-65 (MOCK)',
        detail:
          'Simulazione didattica FIPS 204 a protezione del canale contro attacchi Harvest-Now-Decrypt-Later.',
        nativeWebCrypto: false,
      },
      {
        step: '4. Derivazione Chiave Ibrida SHA-256 → AES-GCM 256',
        detail: `Digest combinato SHA-256 reale: ${combinedDigest.slice(0, 24)}… pronto per cifrare documenti AES-GCM.`,
        nativeWebCrypto: true,
      },
    ],
  };
}
