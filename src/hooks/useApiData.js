import { useState, useEffect, useCallback, useRef } from 'react';
import { animeFetch } from '../api/animeApi';

export const useApiData = (endpoint, { priority = 0, enabled = true } = {}) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const controllerRef = useRef(null);

  const load = useCallback(async (force) => {
    if (!endpoint) return;
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;

    setLoading(true);
    setError(null);
    try {
      const result = await animeFetch(endpoint, { signal: controller.signal, priority, force });
      if (controller.signal.aborted) return;
      setData(result);
    } catch (err) {
      if (err.name === 'AbortError' || controller.signal.aborted) return;
      let type = 'unknown';
      if (err.message.includes('timeout')) type = 'timeout';
      else if (err.message.includes('Network error')) type = 'network';
      setError({ message: err.message, type });
      setData(null);
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [endpoint, priority]);

  useEffect(() => {
    setData(null);
    if (enabled) load(false);
    return () => controllerRef.current?.abort();
  }, [load, enabled]);

  const refetch = useCallback(() => load(true), [load]);

  return { data, loading, error, refetch };
};
