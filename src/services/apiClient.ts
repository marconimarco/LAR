import { firebaseAuth } from '../lib/firebase';

export interface ApiCallResult<T> {
  ok: boolean;
  data?: T;
  offlineFallback: boolean;
  error?: string;
}

async function parseApiResponse<T>(response: Response): Promise<ApiCallResult<T>> {
  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    return {
      ok: false,
      offlineFallback: true,
      error: 'Endpoint backend non raggiungibile: attivo fallback locale.',
    };
  }

  const json = (await response.json()) as {
    ok?: boolean;
    data?: T;
    offlineFallback?: boolean;
    error?: string;
  };

  if (!response.ok || json.ok === false) {
    return {
      ok: false,
      offlineFallback: Boolean(json.offlineFallback) || response.status >= 500,
      error: json.error ?? `Errore HTTP ${response.status}`,
    };
  }

  return {
    ok: true,
    data: json.data,
    offlineFallback: false,
  };
}

export async function publicFetchJson<T>(
  path: string,
  init: RequestInit = {}
): Promise<ApiCallResult<T>> {
  try {
    const headers = new Headers(init.headers);
    if (typeof init.body === 'string' && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    const response = await fetch(path, { ...init, headers });
    return await parseApiResponse<T>(response);
  } catch {
    return {
      ok: false,
      offlineFallback: true,
      error: 'Connessione al server non riuscita: dati salvati localmente.',
    };
  }
}

export async function apiFetchJson<T>(
  path: string,
  init: RequestInit = {}
): Promise<ApiCallResult<T>> {
  try {
    let token: string | null = null;
    if (firebaseAuth) {
      await firebaseAuth.authStateReady();
      if (firebaseAuth.currentUser) {
        token = await firebaseAuth.currentUser.getIdToken();
      }
    }

    if (!token) {
      return {
        ok: false,
        offlineFallback: true,
        error: 'Sessione Firebase non attiva: operazione salvata localmente.',
      };
    }

    const headers = new Headers(init.headers);
    headers.set('Authorization', `Bearer ${token}`);
    if (typeof init.body === 'string' && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    const response = await fetch(path, { ...init, headers });
    return await parseApiResponse<T>(response);
  } catch {
    return {
      ok: false,
      offlineFallback: true,
      error: 'Connessione al server non riuscita: dati salvati localmente.',
    };
  }
}
