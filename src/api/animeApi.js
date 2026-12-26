// Tenrai follows the Jikan v4 schema. Public limit: 4 req/s, 120 req/min per IP.
// We pace below that (3/s, 100/min) because one IP can be shared by many users.
const DEFAULTS = {
  baseUrl: 'https://api.tenrai.org/v1',
  maxConcurrent: 3,
  maxStartsPerSecond: 3,
  maxStartsPerMinute: 100,
  timeoutMs: 12000,
  cacheTtlMs: 5 * 60 * 1000,
  maxRetries: 2,
};

const abortError = () => {
  const err = new Error('Request aborted');
  err.name = 'AbortError';
  return err;
};

const retryAfterMs = (response) => {
  const header = response.headers.get('Retry-After');
  if (!header) return null;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return Math.min(seconds * 1000, 30000);
  const date = Date.parse(header);
  if (!Number.isNaN(date)) return Math.min(Math.max(date - Date.now(), 0), 30000);
  return null;
};

export function createAnimeApi(options = {}) {
  const config = { ...DEFAULTS, ...options };
  const fetchImpl = options.fetchImpl ?? ((...args) => fetch(...args));

  const queue = [];
  const starts = [];
  const cache = new Map();
  const inflight = new Map();
  let active = 0;
  let sequence = 0;
  let wakeTimer = null;

  const pacingWaitMs = (now) => {
    while (starts.length && now - starts[0] >= 60000) starts.shift();
    let wait = 0;
    const lastSecond = starts.filter((t) => now - t < 1000);
    if (lastSecond.length >= config.maxStartsPerSecond) {
      wait = Math.max(wait, lastSecond[0] + 1000 - now);
    }
    if (starts.length >= config.maxStartsPerMinute) {
      wait = Math.max(wait, starts[0] + 60000 - now);
    }
    return wait;
  };

  const schedule = () => {
    if (wakeTimer) {
      clearTimeout(wakeTimer);
      wakeTimer = null;
    }
    queue.sort((a, b) => b.priority - a.priority || a.sequence - b.sequence);

    while (active < config.maxConcurrent && queue.length) {
      const now = Date.now();
      if (pacingWaitMs(now) > 0) break;
      const index = queue.findIndex((entry) => entry.notBefore <= now);
      if (index === -1) break;
      const [entry] = queue.splice(index, 1);
      start(entry);
    }

    if (queue.length && active < config.maxConcurrent) {
      const now = Date.now();
      const nextReady = Math.min(...queue.map((entry) => entry.notBefore));
      const wait = Math.max(pacingWaitMs(now), nextReady - now, 10);
      wakeTimer = setTimeout(schedule, wait);
    }
  };

  const settle = (entry, error, data) => {
    if (inflight.get(entry.endpoint) === entry) inflight.delete(entry.endpoint);
    for (const subscriber of entry.subscribers) {
      subscriber.cleanup();
      if (error) subscriber.reject(error);
      else subscriber.resolve(data);
    }
    entry.subscribers.clear();
  };

  const start = async (entry) => {
    active += 1;
    starts.push(Date.now());
    entry.started = true;

    const attempt = new AbortController();
    const onEntryAbort = () => attempt.abort();
    entry.controller.signal.addEventListener('abort', onEntryAbort, { once: true });
    const timeoutId = setTimeout(() => attempt.abort(), config.timeoutMs);
    let timedOut = false;
    attempt.signal.addEventListener('abort', () => {
      timedOut = !entry.controller.signal.aborted;
    }, { once: true });

    try {
      const response = await fetchImpl(`${config.baseUrl}${entry.endpoint}`, {
        signal: attempt.signal,
        headers: { Accept: 'application/json' },
      });

      if (response.ok) {
        const result = await response.json();
        cache.set(entry.endpoint, { data: result.data, expires: Date.now() + config.cacheTtlMs });
        settle(entry, null, result.data);
        return;
      }

      const retryable = [429, 502, 503, 504].includes(response.status);
      if (retryable && entry.retries < config.maxRetries) {
        entry.retries += 1;
        const delay = retryAfterMs(response) ?? 1500 * entry.retries;
        entry.notBefore = Date.now() + delay;
        entry.started = false;
        queue.push(entry);
        return;
      }

      let message = `HTTP ${response.status} (${response.statusText})`;
      try {
        const body = await response.json();
        if (body?.error || body?.message) message = body.error || body.message;
      } catch {
        // Keep the status line when the error body is not JSON.
      }
      settle(entry, new Error(message));
    } catch (err) {
      if (entry.controller.signal.aborted) {
        settle(entry, abortError());
      } else if (timedOut || err.name === 'AbortError') {
        settle(entry, new Error('Request timeout. Please try again'));
      } else if (err instanceof TypeError) {
        settle(entry, new Error('Network error. Please check your connection'));
      } else {
        settle(entry, err);
      }
    } finally {
      clearTimeout(timeoutId);
      entry.controller.signal.removeEventListener('abort', onEntryAbort);
      active -= 1;
      schedule();
    }
  };

  const subscribe = (entry, signal) => new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError());
      return;
    }
    const subscriber = { resolve, reject, cleanup: () => {} };
    if (signal) {
      const onAbort = () => {
        entry.subscribers.delete(subscriber);
        reject(abortError());
        if (entry.subscribers.size === 0) {
          const index = queue.indexOf(entry);
          if (index !== -1) queue.splice(index, 1);
          if (inflight.get(entry.endpoint) === entry) inflight.delete(entry.endpoint);
          entry.controller.abort();
          schedule();
        }
      };
      subscriber.cleanup = () => signal.removeEventListener('abort', onAbort);
      signal.addEventListener('abort', onAbort, { once: true });
    }
    entry.subscribers.add(subscriber);
  });

  // priority: 1 = user is waiting on it, 0 = normal, -1 = background section.
  const animeFetch = (endpoint, { signal, priority = 0, force = false } = {}) => {
    if (signal?.aborted) return Promise.reject(abortError());

    if (!force) {
      const cached = cache.get(endpoint);
      if (cached && cached.expires > Date.now()) return Promise.resolve(cached.data);
      const existing = inflight.get(endpoint);
      if (existing) {
        existing.priority = Math.max(existing.priority, priority);
        return subscribe(existing, signal);
      }
    }

    const entry = {
      endpoint,
      priority,
      sequence: sequence++,
      retries: 0,
      notBefore: 0,
      started: false,
      subscribers: new Set(),
      controller: new AbortController(),
    };
    if (!force) inflight.set(endpoint, entry);
    const promise = subscribe(entry, signal);
    queue.push(entry);
    schedule();
    return promise;
  };

  return { animeFetch };
}

const defaultApi = createAnimeApi();
export const animeFetch = defaultApi.animeFetch;
