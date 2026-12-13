import { useCallback, useEffect, useRef, useState } from "react";
import { DEFAULTS } from "./store.js";
import { sb, pull, push, errText } from "./sync.js";

// Girişliyken veriyi Supabase'deki tek satırla eşitler.
// Kural: savedAt damgası yeni olan kazanır. Damgasız yerel veri buluttakine yenilir.
export default function useSync(state, setState) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState({ kind: "off" }); // off | busy | ok | err
  const stateRef = useRef(state);
  stateRef.current = state;
  const ready = useRef(false);
  const skipNext = useRef(false);
  const timer = useRef(null);

  useEffect(() => {
    if (!sb) return;
    sb.auth.getSession().then(({ data }) => setUser(data.session?.user || null));
    const { data } = sb.auth.onAuthStateChange((_e, session) => setUser(session?.user || null));
    return () => data.subscription.unsubscribe();
  }, []);

  const upload = useCallback(async (uid) => {
    let local = stateRef.current;
    if (!local.savedAt) {
      local = { ...local, savedAt: Date.now() };
      skipNext.current = true;
      setState(local);
    }
    await push(uid, local);
  }, [setState]);

  const merge = useCallback(async (uid) => {
    setStatus({ kind: "busy" });
    try {
      const remote = await pull(uid);
      const local = stateRef.current;
      const rAt = remote?.savedAt || 0;
      const lAt = local.savedAt || 0;
      if (remote && rAt > lAt) {
        skipNext.current = true;
        setState({ ...DEFAULTS, ...remote });
      } else if (remote ? lAt > rAt : local.tx.length > 0 || lAt > 0) {
        await upload(uid);
      }
      ready.current = true;
      setStatus({ kind: "ok", at: new Date() });
    } catch (e) {
      setStatus({ kind: "err", msg: errText(e) });
    }
  }, [setState, upload]);

  // Giriş yapılınca birleştir; çıkışta dur.
  useEffect(() => {
    ready.current = false;
    if (!user) { setStatus({ kind: "off" }); return; }
    merge(user.id);
  }, [user, merge]);

  // Değişiklikleri kısa bir beklemeyle buluta yaz.
  useEffect(() => {
    if (skipNext.current) { skipNext.current = false; return; }
    if (!user || !ready.current) return;
    clearTimeout(timer.current);
    setStatus({ kind: "busy" });
    timer.current = setTimeout(async () => {
      try {
        await push(user.id, stateRef.current);
        setStatus({ kind: "ok", at: new Date() });
      } catch (e) {
        setStatus({ kind: "err", msg: errText(e) });
      }
    }, 1200);
    return () => clearTimeout(timer.current);
  }, [state, user]);

  // Uygulamaya geri dönülünce diğer cihazdaki değişiklikleri çek.
  useEffect(() => {
    if (!user) return;
    const on = () => { if (document.visibilityState === "visible" && ready.current) merge(user.id); };
    document.addEventListener("visibilitychange", on);
    window.addEventListener("focus", on);
    return () => { document.removeEventListener("visibilitychange", on); window.removeEventListener("focus", on); };
  }, [user, merge]);

  return { user, status, syncNow: () => user && merge(user.id) };
}
