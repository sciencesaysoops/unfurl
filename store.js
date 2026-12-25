// Everything saved lives here: finished sessions (k:'s'), custom routines (k:'r') and settings (k:'p').
// Each item has an id and an updated time `u`; the newest copy wins when two sources are merged.
const KEY = 'unfurl.v1';
const Store = {
  items: {}, cloud: null, onchange() {},
  load() { try { this.merge(JSON.parse(localStorage.getItem(KEY)) || {}); } catch {} },
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.items)); return true; } catch { return false; } },
  // Accept only well-formed items, since backups are pasted in by hand.
  clean(o, id) {
    if (!o || typeof o !== 'object' || !/^[a-z0-9-]{1,40}$/.test(id) || !Number.isFinite(o.u)) return null;
    const num = (v, a, b, d) => Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d, base = { id, u: o.u, k: o.k, del: !!o.del };
    if (o.k === 's' && /^\d{4}-\d\d-\d\d$/.test(o.day)) return { ...base, day: o.day, t: num(o.t, 0, 9e12, 0), name: String(o.name || 'Stretching').slice(0, 60), sec: num(o.sec, 0, 86400, 0), n: num(o.n, 0, 500, 0) };
    if (o.k === 'r' && Array.isArray(o.items)) return { ...base, name: String(o.name || 'My routine').slice(0, 40), items: o.items.filter(x => x && Object.hasOwn(STRETCHES, x.id)).slice(0, 60).map(x => ({ id: x.id, s: num(x.s, 0, 600, 0) })) };
    if (o.k === 'p') return { ...base, hold: num(o.hold, 10, 120, 30), gap: num(o.gap, 3, 20, 5), sound: o.sound !== false, loud: o.loud !== false, voice: !!o.voice };
    return null;
  },
  merge(map) {
    let n = 0;
    for (const id of Object.keys(map)) { const o = this.clean(map[id], id); if (o && (!this.items[id] || o.u > this.items[id].u)) { this.items[id] = o; n++; } }
    return n;
  },
  put(o) { o = { ...o, u: Date.now() }; this.items[o.id] = o; const ok = this.save(); this.push(o); this.onchange(); return ok; },
  list(k) { return Object.values(this.items).filter(o => o.k === k && !o.del); },
  get prefs() { return { id: 'prefs', k: 'p', hold: 30, gap: 5, sound: true, loud: true, voice: false, ...this.items.prefs }; },
  chain: Promise.resolve(),
  push(o) { if (this.cloud) this.chain = this.chain.then(() => this.cloud.doc(o.id).set({ ...o })).catch(() => {}); },
  // On claude.ai the same items are also kept in the viewer's private storage. Elsewhere this does nothing.
  async connect() {
    if (!window.claude?.use) return;
    try {
      const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
      const me = db && user && await user.id();
      if (!me) return;
      const col = db.collection('data/users/' + me);
      let first = true;
      col.onSnapshot(snap => {
        const map = {};
        snap.docs.forEach(d => { map[d.id] = d.data(); });
        if (this.merge(map)) { this.save(); this.onchange(); }
        if (first && !snap.metadata?.fromCache) {
          first = false;
          this.cloud = { doc: id => db.doc('data/users/' + me + '/' + id) };
          for (const o of Object.values(this.items)) if (!map[o.id] || map[o.id].u < o.u) this.push(o);
        }
      }, () => {});
    } catch {}
  },
};
