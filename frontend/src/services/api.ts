import { API_BASE } from './apiBase';

const TOKEN_KEY = 'primecore_auth_token';
/** Evento que avisa a la app que la sesión ya no es válida */
export const UNAUTHORIZED_EVENT = 'primecore:unauthorized';

export function getAuthToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Ignore storage issues
  }
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  const ownAuth = headers.has('Authorization');
  if (token && !ownAuth) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: 'omit',
    cache: 'no-store',
  });

  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!res.ok) {
    const msg =
      (data && typeof data === 'object' && 'error' in data && typeof (data as { error?: unknown }).error === 'string'
        ? (data as { error: string }).error
        : null) || `Error del servidor (${res.status})`;
    if (res.status === 401 && token && !ownAuth && !path.startsWith('/api/auth/login')) {
      setAuthToken(null);
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    }
    throw new ApiError(msg, res.status);
  }

  // Una respuesta "correcta" que no es JSON significa que no contestó el servidor (dirección mal configurada)
  if (data === null) {
    throw new ApiError('No pudimos conectar con el servidor. Revisa la configuración.', res.status);
  }

  return data as T;
}
