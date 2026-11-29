// Vacío en desarrollo (proxy de Vite). En producción separada: VITE_API_URL=https://api.tudominio.com
export const API_BASE = ((import.meta.env.VITE_API_URL as string | undefined) || '').replace(/\/$/, '');

/** Dirección del logo del negocio; vacía si todavía no se ha subido */
export const logoUrl = (version?: string) => (version ? `${API_BASE}/api/public/logo?v=${encodeURIComponent(version)}` : '');
