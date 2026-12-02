import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { PackagePlus, Route, Thermometer, Droplets, Cpu, Sparkles, RotateCcw, ClipboardList } from 'lucide-react';
import useShipments from '../hooks/useShipments';
import { ShipmentsAPI, errorMessage } from '../services/api';
import Field, { inputCls } from '../components/common/Field';
import { Spinner } from '../components/common/Feedback';
import { ID_PATTERN, validateRanges } from '../components/shipments/validation';

// Rangos de referencia de conservación en frío (valores típicos de transporte refrigerado).
const PRESETS = [
  { p: 'Aguacate Hass', e: '🥑', t: [5, 8], h: [85, 95] },
  { p: 'Jitomate', e: '🍅', t: [10, 13], h: [85, 95] },
  { p: 'Mango', e: '🥭', t: [10, 13], h: [85, 90] },
  { p: 'Fresa', e: '🍓', t: [0, 4], h: [90, 95] },
  { p: 'Limón', e: '🍋', t: [9, 12], h: [85, 90] },
  { p: 'Plátano', e: '🍌', t: [13, 15], h: [90, 95] },
];
const EMPTY = { shipment_id: '', producto: '', origen: '', destino: '', device_id: '', temp_min: '', temp_max: '', hum_min: '', hum_max: '', observaciones: '' };

function Section({ icon: Icon, title, desc, children }) {
  return (
    <div className="glass p-5 sm:p-6">
      <div className="mb-5 flex items-center gap-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-400/15 text-emerald-300"><Icon className="h-[18px] w-[18px]" /></span>
        <div><h2 className="text-sm font-bold text-white">{title}</h2><p className="text-xs text-slate-500">{desc}</p></div>
      </div>
      {children}
    </div>
  );
}

export default function RegisterShipment() {
  const navigate = useNavigate();
  const { shipments } = useShipments();
  const [form, setForm] = useState({ ...EMPTY, shipment_id: `ENV-${new Date().getFullYear()}-` });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const devices = useMemo(() => [...new Set(shipments.map((s) => s.device_id).filter(Boolean))].sort(), [shipments]);

  const set = (k) => (e) => { setForm((f) => ({ ...f, [k]: e.target.value })); setErrors((x) => ({ ...x, [k]: undefined })); };
  const applyPreset = (x) => {
    setForm((f) => ({ ...f, producto: x.p, temp_min: x.t[0], temp_max: x.t[1], hum_min: x.h[0], hum_max: x.h[1] }));
    setErrors((e) => ({ ...e, producto: undefined, temp_min: undefined, temp_max: undefined, hum_min: undefined, hum_max: undefined }));
  };

  function validate() {
    const e = validateRanges(form);
    ['shipment_id', 'producto', 'origen', 'destino', 'device_id'].forEach((k) => { if (!String(form[k]).trim()) e[k] = 'Obligatorio'; });
    const sid = form.shipment_id.trim();
    if (!e.shipment_id && (!ID_PATTERN.test(sid) || /-$/.test(sid))) e.shipment_id = 'Formato inválido (ej. ENV-2026-001)';
    if (!e.shipment_id && shipments.some((s) => s.shipment_id === sid)) e.shipment_id = 'Ya existe un envío con este identificador';
    if (!e.device_id && !ID_PATTERN.test(form.device_id.trim())) e.device_id = 'Formato inválido (ej. AGT-ESP32-001)';
    if (!e.origen && !e.destino && form.origen.trim().toLowerCase() === form.destino.trim().toLowerCase()) e.destino = 'El destino debe ser distinto del origen';
    return e;
  }

  async function submit(ev) {
    ev.preventDefault();
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) { toast.error('Revisa los campos marcados'); return; }
    const payload = {
      ...Object.fromEntries(['shipment_id', 'producto', 'origen', 'destino', 'device_id', 'observaciones'].map((k) => [k, String(form[k]).trim()])),
      temp_min: Number(form.temp_min), temp_max: Number(form.temp_max), hum_min: Number(form.hum_min), hum_max: Number(form.hum_max),
    };
    setSaving(true);
    try {
      const created = await ShipmentsAPI.create(payload);
      toast.success(`Envío ${created.shipment_id} registrado`);
      navigate(`/envios/${encodeURIComponent(created.shipment_id)}`);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex items-center gap-4">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-cyan-400 text-ink-950 shadow-lg shadow-emerald-500/25"><PackagePlus className="h-6 w-6" /></span>
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">Registrar envío</h1>
          <p className="text-sm text-slate-400">Da de alta un nuevo proceso de transporte de productos agrícolas.</p>
        </div>
      </div>

      <form onSubmit={submit} noValidate className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <Section icon={ClipboardList} title="Datos del envío" desc="Identificador, producto y ruta">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Identificador (shipment_id)" error={errors.shipment_id} hint="Ej. ENV-2026-001" required>
                <input value={form.shipment_id} onChange={set('shipment_id')} className={inputCls(errors.shipment_id)} maxLength={40} />
              </Field>
              <Field label="Producto agrícola" error={errors.producto} required>
                <input list="productos" value={form.producto} onChange={set('producto')} placeholder="Ej. Aguacate Hass" className={inputCls(errors.producto)} maxLength={80} />
                <datalist id="productos">{PRESETS.map((p) => <option key={p.p} value={p.p} />)}</datalist>
              </Field>
              <Field label="Origen" error={errors.origen} required>
                <input value={form.origen} onChange={set('origen')} placeholder="Ciudad o almacén de partida" className={inputCls(errors.origen)} maxLength={80} />
              </Field>
              <Field label="Destino" error={errors.destino} required>
                <input value={form.destino} onChange={set('destino')} placeholder="Ciudad o almacén de llegada" className={inputCls(errors.destino)} maxLength={80} />
              </Field>
            </div>
          </Section>

          <Section icon={Cpu} title="Dispositivo IoT" desc="Sensor ESP32 asignado al vehículo">
            <Field label="device_id" error={errors.device_id} hint="Ej. AGT-ESP32-001" required>
              <input list="devices" value={form.device_id} onChange={set('device_id')} className={inputCls(errors.device_id)} maxLength={40} />
              <datalist id="devices">{devices.map((d) => <option key={d} value={d} />)}</datalist>
            </Field>
          </Section>

          <Section icon={Route} title="Rangos de tolerancia" desc="Fuera de estos límites se genera una alerta">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-rose-400/15 bg-rose-500/[0.04] p-4">
                <p className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-rose-300"><Thermometer className="h-4 w-4" /> Temperatura (°C)</p>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Mínima" error={errors.temp_min} required><input type="number" step="0.1" value={form.temp_min} onChange={set('temp_min')} className={inputCls(errors.temp_min)} /></Field>
                  <Field label="Máxima" error={errors.temp_max} required><input type="number" step="0.1" value={form.temp_max} onChange={set('temp_max')} className={inputCls(errors.temp_max)} /></Field>
                </div>
              </div>
              <div className="rounded-xl border border-cyan-400/15 bg-cyan-500/[0.04] p-4">
                <p className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-cyan-300"><Droplets className="h-4 w-4" /> Humedad relativa (%)</p>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Mínima" error={errors.hum_min} required><input type="number" step="0.1" min="0" max="100" value={form.hum_min} onChange={set('hum_min')} className={inputCls(errors.hum_min)} /></Field>
                  <Field label="Máxima" error={errors.hum_max} required><input type="number" step="0.1" min="0" max="100" value={form.hum_max} onChange={set('hum_max')} className={inputCls(errors.hum_max)} /></Field>
                </div>
              </div>
            </div>
            <div className="mt-4">
              <Field label="Observaciones" hint="Opcional, máximo 500 caracteres">
                <textarea rows={3} maxLength={500} value={form.observaciones} onChange={set('observaciones')} className={inputCls(false)} />
              </Field>
            </div>
          </Section>
        </div>

        <div className="space-y-6 lg:sticky lg:top-8 lg:self-start">
          <div className="glass p-5">
            <p className="mb-1 flex items-center gap-2 text-sm font-bold text-white"><Sparkles className="h-4 w-4 text-amber-300" /> Plantillas de producto</p>
            <p className="mb-4 text-xs text-slate-500">Rellena producto y rangos de conservación sugeridos.</p>
            <div className="grid grid-cols-2 gap-2">
              {PRESETS.map((x) => (
                <button type="button" key={x.p} onClick={() => applyPreset(x)}
                  className={`rounded-xl border p-3 text-left transition ${form.producto === x.p ? 'border-emerald-400/50 bg-emerald-400/10' : 'border-white/[0.06] bg-white/[0.02] hover:border-white/20 hover:bg-white/5'}`}>
                  <span className="text-xl">{x.e}</span>
                  <span className="mt-1 block text-xs font-semibold text-white">{x.p}</span>
                  <span className="block text-[10px] text-slate-500">{x.t[0]}–{x.t[1]} °C · {x.h[0]}–{x.h[1]}%</span>
                </button>
              ))}
            </div>
          </div>
          <div className="glass space-y-2 p-5">
            <button disabled={saving} className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-5 py-3 text-sm font-bold text-ink-950 shadow-lg shadow-emerald-500/25 hover:brightness-110 disabled:opacity-60">
              {saving ? <Spinner className="h-4 w-4" /> : <PackagePlus className="h-4 w-4" />} Registrar envío
            </button>
            <button type="button" onClick={() => { setForm(EMPTY); setErrors({}); }} className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 px-5 py-2.5 text-sm font-semibold text-slate-300 hover:bg-white/5">
              <RotateCcw className="h-4 w-4" /> Limpiar formulario
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
