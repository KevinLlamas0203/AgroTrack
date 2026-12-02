import { useCallback, useEffect, useState } from 'react';
import { ShipmentsAPI, errorMessage } from '../services/api';

export default function useShipments() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const reload = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      setData(await ShipmentsAPI.list());
      setError(null);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { reload(); }, [reload]);

  return { shipments: data, loading, error, reload, setShipments: setData };
}
