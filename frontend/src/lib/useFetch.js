import { useCallback, useEffect, useRef, useState } from 'react';
import { api, errMsg } from './api';

/** Small data hook: const { data, loading, error, reload, setData } = useFetch('/path', { params }) */
export function useFetch(url, { params, enabled = true } = {}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(Boolean(url && enabled));
  const [error, setError] = useState(null);
  const key = JSON.stringify(params || {});
  const seq = useRef(0);

  const load = useCallback(async () => {
    if (!url || !enabled) return;
    const id = ++seq.current;
    setLoading(true);
    setError(null);
    try {
      const res = await api.get(url, { params: JSON.parse(key) });
      if (id === seq.current) setData(res.data);
    } catch (e) {
      if (id === seq.current) setError({ message: errMsg(e), status: e?.response?.status });
    } finally {
      if (id === seq.current) setLoading(false);
    }
  }, [url, key, enabled]);

  useEffect(() => { load(); }, [load]);
  return { data, loading, error, reload: load, setData };
}
