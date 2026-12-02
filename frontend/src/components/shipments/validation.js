const num = (v) => (v === '' || v === null || v === undefined ? null : Number(v));

/** Valida los rangos de tolerancia. Devuelve un objeto { campo: mensaje }. */
export function validateRanges(f, { required = true } = {}) {
  const e = {};
  const v = { temp_min: num(f.temp_min), temp_max: num(f.temp_max), hum_min: num(f.hum_min), hum_max: num(f.hum_max) };
  Object.entries(v).forEach(([k, x]) => {
    if (x === null) { if (required) e[k] = 'Obligatorio'; } else if (!Number.isFinite(x)) e[k] = 'Debe ser numérico';
  });
  ['hum_min', 'hum_max'].forEach((k) => { if (!e[k] && v[k] !== null && (v[k] < 0 || v[k] > 100)) e[k] = 'Entre 0 y 100'; });
  if (!e.temp_min && !e.temp_max && v.temp_min !== null && v.temp_max !== null && v.temp_min >= v.temp_max) e.temp_max = 'Debe ser mayor que la mínima';
  if (!e.hum_min && !e.hum_max && v.hum_min !== null && v.hum_max !== null && v.hum_min >= v.hum_max) e.hum_max = 'Debe ser mayor que la mínima';
  return e;
}

export const ID_PATTERN = /^[A-Za-z0-9_-]{3,40}$/;
