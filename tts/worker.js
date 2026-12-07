/* Vorlesestimme im Hintergrund-Thread: lädt die Modelle einmal (dann aus dem Gerätespeicher) und rechnet Satz für Satz.
   Zwei Stimmen: die einfache (apptor-tiny-tts, Standard) und – auf Wunsch – die in hoher Qualität (Piper „Thorsten“, o.hq).
   Geladen wird nur, was die gewählte Stimme braucht; das Laut-Modell teilen sich beide.
   Nachrichten: {t:'init',hq} -> {t:'prog',got,total} … {t:'ready',sr,hq} | {t:'err',m}
                {t:'say',id,s:[[abschnitt,text],…],o:{stimme,tempo,hoehe,melodie,ausklang,hq}} -> {t:'pcm',id,i,a,sr} … {t:'done',id}
                {t:'stop'} */
import * as ort from './ort/ort.wasm.min.mjs';
const modP = import('./engine.js' + location.search);   // gleiche Fassung wie worker.js?v=… (Nachrichten-Empfang steht trotzdem sofort)
let Sprecher, sprechbar;

const V = 'wmt-tts-1', BASE = new URL('./', import.meta.url).href;
const BASIS = [['ort/ort-wasm-simd-threaded.wasm', 11246032], ['apptor-g2p-de.int8.onnx', 9030531]],
  EINF = [['apptor-tiny-tts-de.onnx', 21379442], ['apptor-vocos-de.int8.onnx', 16655451]],
  HOCH = [['hq/de_DE-thorsten-medium.onnx', 63221984]];
export const DATEIEN = [...BASIS, ...EINF];
let brauch = DATEIEN;             // wofür der Fortschritt gerade gilt
ort.env.wasm.wasmPaths = BASE + 'ort/';
ort.env.wasm.numThreads = 1;      // ohne besondere Server-Kopfzeilen geht im Browser nur ein Rechenstrang
ort.env.wasm.proxy = false;       // wir sind schon im Hintergrund-Thread

let sp = null, hq = null, job = 0;
const fertig = {};
function meldung() {
  let got = 0, total = 0;
  for (const [f, n] of brauch) { total += n; got += Math.min(n, fertig[f] || 0); }
  postMessage({t: 'prog', got, total});
}
/* Datei aus dem Gerätespeicher oder aus dem Netz (mit Fortschritt), danach gespeichert */
async function holen(f) {
  const url = BASE + f;
  let c = null;
  try { c = await caches.open(V); const h = await c.match(url); if (h) { const b = new Uint8Array(await h.arrayBuffer()); fertig[f] = b.length; meldung(); return b; } } catch (e) {}
  const r = await fetch(url, {cache: 'no-cache'});
  if (!r.ok) throw new Error(f + ': ' + r.status);
  const rd = r.body.getReader(), teile = [];
  let n = 0, last = 0;
  for (;;) {
    const {done, value} = await rd.read();
    if (done) break;
    teile.push(value); n += value.length; fertig[f] = n;
    if (n - last > 400e3) { last = n; meldung(); }
  }
  const b = new Uint8Array(n); let o = 0; for (const t of teile) { b.set(t, o); o += t.length; }
  fertig[f] = n; meldung();
  try { if (c) await c.put(url, new Response(b.slice(), {headers: {'content-type': 'application/octet-stream'}})); } catch (e) {}
  return b;
}
const json = async f => (await fetch(BASE + f)).json();
const O = {executionProviders: ['wasm'], graphOptimizationLevel: 'all'};
// jede Stufe nur einmal; nach einem Fehlschlag darf sie neu versucht werden
const einmal = f => { let p = null; return () => p || (p = f().catch(e => { p = null; throw e; })); };
const basis = einmal(async () => {
  ({Sprecher, sprechbar} = await modP);
  const [front, gm, tm, eigen] = await Promise.all(['frontend-de.json', 'apptor-g2p-de.json', 'apptor-tiny-tts-de.json', 'aussprache.json'].map(json));
  const [w, g] = await Promise.all(BASIS.map(([f]) => holen(f)));
  ort.env.wasm.wasmBinary = w;
  sp = new Sprecher(ort, {g2p: await ort.InferenceSession.create(g, O), g2pMeta: gm, tts: null, ttsMeta: tm, vocos: null, front, eigen});
});
const einfach = einmal(async () => {
  await basis();
  const [t, v] = await Promise.all(EINF.map(([f]) => holen(f)));
  sp.mitStimme(await ort.InferenceSession.create(t, O), await ort.InferenceSession.create(v, O));
});
const hoch = einmal(async () => {
  await basis();
  const [{SprecherHQ}, meta, [m]] = await Promise.all([import('./hq.js' + location.search), json('hq/de_DE-thorsten-medium.onnx.json'), Promise.all(HOCH.map(([f]) => holen(f)))]);
  hq = new SprecherHQ(ort, sp, await ort.InferenceSession.create(m, O), meta);
});
const bereit = h => { brauch = [...BASIS, ...(h ? HOCH : EINF)]; meldung(); return h ? hoch() : einfach(); };
onmessage = async e => {
  const m = e.data;
  if (m.t === 'init') {
    try { await bereit(!!m.hq); postMessage({t: 'ready', sr: (m.hq ? hq : sp).sr, hq: !!m.hq}); }
    catch (err) { postMessage({t: 'err', m: String(err && err.message || err)}); }
  } else if (m.t === 'say') {
    const id = m.id; job = id;
    try {
      const H = !!(m.o && m.o.hq);
      await bereit(H);
      const st = H ? hq : sp;
      for (let i = 0; i < m.s.length; i++) {
        if (job !== id) return;
        const t0 = performance.now(), s = sprechbar(m.s[i][1]), a = await st.satz(s, m.o);
        if (job !== id) return;
        postMessage({t: 'pcm', id, i, a, s, sr: st.sr, ms: performance.now() - t0}, [a.buffer]);
      }
      postMessage({t: 'done', id});
    } catch (err) { postMessage({t: 'err', id, m: String(err && err.message || err)}); }
  } else if (m.t === 'stop') job = 0;
};
