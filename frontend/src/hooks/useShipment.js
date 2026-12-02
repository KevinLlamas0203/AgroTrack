import { useCallback, useEffect, useState } from 'react';
import { ShipmentsAPI, errorMessage } from '../services/api';
import usePolling from './usePolling';

export const POLL_MS = 30_000;

/** Detalle + última lectura + historial de un envío, con polling de la posición cada 30 s. */
export default function useShipment(id) {
  const [shipment, setShipment] = useState(null);
  const [latest, setLatest] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastSync, setLastSync] = useState(null);

  const fetchLive = useCallback(async () => {
    if (!id) return;
    const [l, h] = await Promise.allSettled([ShipmentsAPI.latest(id), ShipmentsAPI.telemetry(id)]);
    setLatest(l.status === 'fulfilled' ? l.value : null);
    if (h.status === 'fulfilled') setHistory(h.value);
    if (l.status === 'rejected' && l.reason?.response?.status !== 404) throw l.reason;
    setLastSync(new Date());
  }, [id]);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    setShipment(null);
    setLatest(null);
    setHistory([]);
    try {
      setShipment(await ShipmentsAPI.get(id));
      await fetchLive();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [id, fetchLive]);

  useEffect(() => { load(); }, [load]);

  usePolling(() => fetchLive().catch((e) => setError(errorMessage(e))), POLL_MS, !!id && !!shipment);

  return { shipment, setShipment, latest, history, loading, error, reload: load, lastSync };
}
