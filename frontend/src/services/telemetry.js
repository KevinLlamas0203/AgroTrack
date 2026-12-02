// Reglas de negocio de telemetría compartidas por dashboard, mapa y gráficas.

export const STATUS = {
  EN_TRANSITO: { label: 'En tránsito', cls: 'bg-sky-400/10 text-sky-300 ring-sky-400/30', dot: 'bg-sky-400', color: '#38bdf8' },
  EN_REVISION: { label: 'En revisión', cls: 'bg-amber-400/10 text-amber-300 ring-amber-400/30', dot: 'bg-amber-400', color: '#fbbf24' },
  ENTREGADO: { label: 'Entregado', cls: 'bg-emerald-400/10 text-emerald-300 ring-emerald-400/30', dot: 'bg-emerald-400', color: '#34d399' },
  CANCELADO: { label: 'Cancelado', cls: 'bg-rose-400/10 text-rose-300 ring-rose-400/30', dot: 'bg-rose-400', color: '#fb7185' },
};

/** Minutos sin lecturas para considerar un dispositivo desconectado. */
export const ONLINE_WINDOW_MIN = 10;

export const toDate = (ts) => (ts ? new Date(ts) : null);

export function isOnline(latest, now = Date.now()) {
  const d = toDate(latest?.timestamp);
  return !!d && now - d.getTime() <= ONLINE_WINDOW_MIN * 60_000;
}

export function hasRanges(s) {
  return ['temp_min', 'temp_max', 'hum_min', 'hum_max'].every((k) => typeof s?.[k] === 'number');
}

/** Devuelve las incidencias de una lectura frente a los rangos del envío. */
export function readingIssues(shipment, r) {
  if (!r || !hasRanges(shipment)) return [];
  const out = [];
  const t = Number(r.temperature_c);
  const h = Number(r.humidity_pct);
  if (Number.isFinite(t) && t > shipment.temp_max)
    out.push({ type: 'temp', level: 'alta', value: t, limit: shipment.temp_max, unit: '°C' });
  if (Number.isFinite(t) && t < shipment.temp_min)
    out.push({ type: 'temp', level: 'baja', value: t, limit: shipment.temp_min, unit: '°C' });
  if (Number.isFinite(h) && h > shipment.hum_max)
    out.push({ type: 'hum', level: 'alta', value: h, limit: shipment.hum_max, unit: '%' });
  if (Number.isFinite(h) && h < shipment.hum_min)
    out.push({ type: 'hum', level: 'baja', value: h, limit: shipment.hum_min, unit: '%' });
  return out.map((i) => ({ ...i, shipment_id: shipment.shipment_id, timestamp: r.timestamp, device_id: r.device_id }));
}

export function validGps(r) {
  const lat = Number(r?.latitude);
  const lng = Number(r?.longitude);
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);
}

export function fmtDate(ts) {
  const d = toDate(ts);
  return d ? d.toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }) : '—';
}

export function timeAgo(ts, now = Date.now()) {
  const d = toDate(ts);
  if (!d) return 'sin lecturas';
  const m = Math.round((now - d.getTime()) / 60000);
  if (m < 1) return 'hace segundos';
  if (m < 60) return `hace ${m} min`;
  const h = Math.round(m / 60);
  if (h < 48) return `hace ${h} h`;
  return `hace ${Math.round(h / 24)} días`;
}

export function haversineKm(a, b) {
  const R = 6371;
  const r = (x) => (x * Math.PI) / 180;
  const dLat = r(b[0] - a[0]);
  const dLng = r(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a[0])) * Math.cos(r(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Avance de la ruta (0-100) si el envío tiene coordenadas de origen y destino. */
export function routeProgress(s, latest) {
  if (s?.status === 'ENTREGADO') return 100;
  if (![s?.origen_lat, s?.origen_lng, s?.destino_lat, s?.destino_lng].every((v) => typeof v === 'number') || !validGps(latest)) return null;
  const total = haversineKm([s.origen_lat, s.origen_lng], [s.destino_lat, s.destino_lng]);
  const left = haversineKm([Number(latest.latitude), Number(latest.longitude)], [s.destino_lat, s.destino_lng]);
  return { pct: Math.max(0, Math.min(99, Math.round((1 - left / total) * 100))), leftKm: Math.round(left), totalKm: Math.round(total) };
}
