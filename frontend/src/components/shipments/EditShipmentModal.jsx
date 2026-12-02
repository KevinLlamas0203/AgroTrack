import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import Modal from '../common/Modal';
import Field, { inputCls } from '../common/Field';
import { Spinner } from '../common/Feedback';
import { ShipmentsAPI, errorMessage } from '../../services/api';
import { STATUS } from '../../services/telemetry';
import { validateRanges } from './validation';

const KEYS = ['temp_min', 'temp_max', 'hum_min', 'hum_max'];

export default function EditShipmentModal({ open, shipment, onClose, onSaved }) {
  const [form, setForm] = useState({});
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open && shipment) {
      setForm({
        status: shipment.status,
        observaciones: shipment.observaciones || '',
        ...Object.fromEntries(KEYS.map((k) => [k, shipment[k] ?? ''])),
      });
      setErrors({});
    }
  }, [open, shipment]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    const errs = validateRanges(form, { required: false });
    if (!STATUS[form.status]) errs.status = 'Selecciona un estado válido';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const payload = { status: form.status, observaciones: form.observaciones.trim() };
    KEYS.forEach((k) => { if (form[k] !== '' && form[k] !== null) payload[k] = Number(form[k]); });
    setSaving(true);
    try {
      const updated = await ShipmentsAPI.updateStatus(shipment.shipment_id, payload);
      toast.success(`Envío ${shipment.shipment_id} actualizado`);
      onSaved(updated);
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={`Modificar envío ${shipment?.shipment_id ?? ''}`} subtitle="Estado operativo, límites de tolerancia y observaciones">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Estado del envío" error={errors.status} required>
          <select value={form.status || ''} onChange={set('status')} className={inputCls(errors.status)}>
            {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k} className="bg-ink-900">{v.label} ({k})</option>)}
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Temp. mínima (°C)" error={errors.temp_min}><input type="number" step="0.1" value={form.temp_min ?? ''} onChange={set('temp_min')} className={inputCls(errors.temp_min)} /></Field>
          <Field label="Temp. máxima (°C)" error={errors.temp_max}><input type="number" step="0.1" value={form.temp_max ?? ''} onChange={set('temp_max')} className={inputCls(errors.temp_max)} /></Field>
          <Field label="Humedad mín. (%)" error={errors.hum_min}><input type="number" step="0.1" value={form.hum_min ?? ''} onChange={set('hum_min')} className={inputCls(errors.hum_min)} /></Field>
          <Field label="Humedad máx. (%)" error={errors.hum_max}><input type="number" step="0.1" value={form.hum_max ?? ''} onChange={set('hum_max')} className={inputCls(errors.hum_max)} /></Field>
        </div>
        <Field label="Observaciones del viaje" hint="Máximo 500 caracteres">
          <textarea rows={3} maxLength={500} value={form.observaciones ?? ''} onChange={set('observaciones')} className={inputCls(false)} />
        </Field>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="rounded-xl border border-white/10 px-4 py-2.5 text-sm font-semibold text-slate-300 hover:bg-white/5">Cancelar</button>
          <button disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-5 py-2.5 text-sm font-bold text-ink-950 shadow-lg shadow-emerald-500/20 hover:brightness-110 disabled:opacity-60">
            {saving && <Spinner className="h-4 w-4" />} Guardar cambios
          </button>
        </div>
      </form>
    </Modal>
  );
}
