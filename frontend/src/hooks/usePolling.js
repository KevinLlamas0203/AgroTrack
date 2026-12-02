import { useEffect, useRef } from 'react';

/** Ejecuta `fn` cada `ms` milisegundos mientras el componente esté montado y la pestaña visible. */
export default function usePolling(fn, ms, enabled = true) {
  const saved = useRef(fn);
  saved.current = fn;
  useEffect(() => {
    if (!enabled) return undefined;
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') saved.current();
    }, ms);
    return () => clearInterval(id);
  }, [ms, enabled]);
}
