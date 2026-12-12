import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { get, post, setUnauthorizedHandler } from './api.js';

const AppCtx = createContext(null);
export const useApp = () => useContext(AppCtx);

export function AppProvider({ children }) {
  const [state, setState] = useState({ loading: true, user: null, profile: null, level: null });
  const [toasts, setToasts] = useState([]);
  const idRef = useRef(0);

  const toast = useCallback((message, type = 'info', title) => {
    const id = ++idRef.current;
    setToasts((t) => [...t, { id, message, type, title }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), type === 'error' ? 6000 : 4000);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const me = await get('/auth/me');
      setState({ loading: false, ...me });
      return me;
    } catch {
      setState({ loading: false, user: null, profile: null, level: null });
      return null;
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => setUnauthorizedHandler(() => setState((s) => (s.user ? { loading: false, user: null, profile: null, level: null } : s))), []);

  // Celebrate XP & badges returned by the API.
  const reward = useCallback((res) => {
    if (!res) return;
    if (res.xp > 0) toast(`+${res.xp} XP`, 'success', '⚡ Experience gained');
    for (const b of res.badges || []) toast(b.desc, 'success', `${b.icon} Badge unlocked: ${b.name}`);
    if (res.xp > 0 || res.badges?.length) refresh();
  }, [toast, refresh]);

  const logout = useCallback(async () => {
    try { await post('/auth/logout'); } catch { /* ignore */ }
    setState({ loading: false, user: null, profile: null, level: null });
  }, []);

  const value = useMemo(() => ({ ...state, refresh, toast, reward, logout, setProfile: (profile) => setState((s) => ({ ...s, profile })) }), [state, refresh, toast, reward, logout]);
  return (
    <AppCtx.Provider value={value}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.type}`}>
            <div>{t.title && <div className="t-title">{t.title}</div>}<div>{t.message}</div></div>
          </div>
        ))}
      </div>
    </AppCtx.Provider>
  );
}

// Data-fetching hook with loading/error state and reload.
export function useFetch(url, deps = []) {
  const [state, setState] = useState({ data: null, loading: true, error: null });
  const load = useCallback(async () => {
    if (!url) return;
    setState((s) => ({ ...s, loading: true, error: null }));
    try { const data = await get(url); setState({ data, loading: false, error: null }); return data; } catch (error) { setState({ data: null, loading: false, error }); return null; }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, ...deps]);
  useEffect(() => { load(); }, [load]);
  return { ...state, reload: load, setData: (d) => setState((s) => ({ ...s, data: typeof d === 'function' ? d(s.data) : d })) };
}
