export type SupportedLang = 'it' | 'en' | 'de' | 'fr';

export interface CallAIOptions {
  prompt: string;
  systemInstruction: string;
  isOnline: boolean;
  responseMimeType?: 'application/json' | 'text/plain';
  imageBase64?: string;
  imageMimeType?: 'image/jpeg' | 'image/png' | 'image/webp';
  fallbackGenerator: () => string;
}

export interface CallAIResult {
  text: string;
  source: 'gemini' | 'fallback';
  apiKeyMissing: boolean;
  notice: string | null;
}

interface ServerAiResponse {
  ok?: boolean;
  configured?: boolean;
  reason?: string;
  message?: string;
  text?: string;
}

export async function callAI(options: CallAIOptions): Promise<CallAIResult> {
  const {
    prompt,
    systemInstruction,
    isOnline,
    responseMimeType,
    imageBase64,
    imageMimeType,
    fallbackGenerator,
  } = options;

  if (!isOnline) {
    return {
      text: fallbackGenerator(),
      source: 'fallback',
      apiKeyMissing: false,
      notice:
        'Modalità Offline (Campagna/Cantina) attiva: risposta generata dal catalogo locale L.A.R. senza chiamata remota.',
    };
  }

  try {
    const response = await fetch('/api/ai', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        prompt,
        systemInstruction,
        responseMimeType,
        imageBase64,
        imageMimeType,
      }),
    });

    const contentType = response.headers.get('content-type') ?? '';
    if (!response.ok || !contentType.includes('application/json')) {
      return {
        text: fallbackGenerator(),
        source: 'fallback',
        apiKeyMissing: false,
        notice:
          'Endpoint AI non disponibile al momento (modalità statica/offline): attivo il fallback locale certificato L.A.R.',
      };
    }

    const data = (await response.json()) as ServerAiResponse;

    if (data.ok && typeof data.text === 'string' && data.text.trim().length > 0) {
      return {
        text: data.text.trim(),
        source: 'gemini',
        apiKeyMissing: false,
        notice: null,
      };
    }

    if (data.configured === false || data.reason === 'MISSING_API_KEY') {
      return {
        text: fallbackGenerator(),
        source: 'fallback',
        apiKeyMissing: true,
        notice:
          data.message ??
          'GEMINI_API_KEY non configurata: risposta generata dal motore locale L.A.R.',
      };
    }

    return {
      text: fallbackGenerator(),
      source: 'fallback',
      apiKeyMissing: false,
      notice:
        data.message ??
        'Servizio AI non raggiungibile: risposta elaborata localmente sul catalogo L.A.R.',
    };
  } catch {
    return {
      text: fallbackGenerator(),
      source: 'fallback',
      apiKeyMissing: false,
      notice:
        'Connessione non riuscita verso /api/ai: attivo il fallback locale L.A.R.',
    };
  }
}
