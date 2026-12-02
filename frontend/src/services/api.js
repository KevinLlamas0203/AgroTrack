import axios from 'axios';

const baseURL = (import.meta.env.VITE_API_GATEWAY_URL || '').replace(/\/$/, '');

const api = axios.create({ baseURL, timeout: 15000, headers: { 'Content-Type': 'application/json' } });

/** Convierte errores de red / 4xx / 5xx en un mensaje legible. */
export function errorMessage(err) {
  if (!baseURL) return 'Falta configurar VITE_API_GATEWAY_URL en el archivo .env';
  if (err?.response) {
    const { status, data } = err.response;
    const detail = data?.error || data?.message;
    if (status >= 500) return `Error del servidor (${status})${detail ? `: ${detail}` : ''}`;
    return detail || `Solicitud rechazada (${status})`;
  }
  if (err?.code === 'ECONNABORTED') return 'La API tardó demasiado en responder';
  return 'No se pudo conectar con la API. Revisa tu conexión.';
}

export const ShipmentsAPI = {
  list: () => api.get('/shipments').then((r) => r.data),
  create: (payload) => api.post('/shipments', payload).then((r) => r.data),
  get: (id) => api.get(`/shipments/${encodeURIComponent(id)}`).then((r) => r.data),
  latest: (id) => api.get(`/shipments/${encodeURIComponent(id)}/latest`).then((r) => r.data),
  telemetry: (id, limit = 500) =>
    api.get(`/shipments/${encodeURIComponent(id)}/telemetry`, { params: { limit } }).then((r) => r.data),
  updateStatus: (id, payload) =>
    api.patch(`/shipments/${encodeURIComponent(id)}/status`, payload).then((r) => r.data),
};

export default api;
