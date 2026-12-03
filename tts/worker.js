/* Vorlesestimme im Hintergrund-Thread: lädt die Modelle einmal (dann aus dem Gerätespeicher) und rechnet Satz für Satz.
   Nachrichten: {t:'init'} -> {t:'prog',got,total} … {t:'ready'} | {t:'err',m}
                {t:'say',id,s:[[abschnitt,text],…],o:{stimme,tempo,hoehe,melodie}} -> {t:'pcm',id,i,a} … {t:'done',id}
                {t:'stop'} */
import * as ort from './ort/ort.wasm.min.mjs';
const modP = import('./engine.js' + location.search);   // gleiche Fassung wie worker.js?v=… (Nachrichten-Empfang steht trotzdem sofort)
let Sprecher, sprechbar;

const V = 'wmt-tts-1', BASE = new URL('./', import.meta.url).href;
export const DATEIEN = [['ort/ort-wasm-simd-threaded.wasm', 11246032], ['apptor-g2p-de.int8.onnx', 9030531],
  ['apptor-tiny-tts-de.onnx', 21379442], ['apptor-vocos-de.int8.onnx', 16655451]];
ort.env.wasm.wasmPaths = BASE + 'ort/';
ort.env.wasm.numThreads = 1;      // ohne besondere Server-Kopfzeilen geht im Browser nur ein Rechenstrang
ort.env.wasm.proxy = false;       // wir sind schon im Hintergrund-Thread

let sp = null, laden = null, job = 0;
const fertig = {};
function meldung() {
  let got = 0, total = 0;
  for (const [f, n] of DATEIEN) { total += n; got += Math.min(n, fertig[f] || 0); }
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
async function start() {
  ({Sprecher, sprechbar} = await modP);
  meldung();
  const [front, gm, tm, eigen] = await Promise.all(['frontend-de.json', 'apptor-g2p-de.json', 'apptor-tiny-tts-de.json', 'aussprache.json'].map(json));
  const [w, g, t, v] = await Promise.all(DATEIEN.map(([f]) => holen(f)));
  ort.env.wasm.wasmBinary = w;
  const o = {executionProviders: ['wasm'], graphOptimizationLevel: 'all'};
  sp = new Sprecher(ort, {g2p: await ort.InferenceSession.create(g, o), g2pMeta: gm, tts: await ort.InferenceSession.create(t, o), ttsMeta: tm,
    vocos: await ort.InferenceSession.create(v, o), front, eigen});
}
onmessage = async e => {
  const m = e.data;
  if (m.t === 'init') {
    try { await (laden ||= start()); postMessage({t: 'ready', sr: sp.sr}); }
    catch (err) { laden = null; postMessage({t: 'err', m: String(err && err.message || err)}); }
  } else if (m.t === 'say') {
    const id = m.id; job = id;
    try {
      await (laden ||= start());
      for (let i = 0; i < m.s.length; i++) {
        if (job !== id) return;
        const t0 = performance.now(), s = sprechbar(m.s[i][1]), a = await sp.satz(s, m.o);
        if (job !== id) return;
        postMessage({t: 'pcm', id, i, a, s, ms: performance.now() - t0}, [a.buffer]);
      }
      postMessage({t: 'done', id});
    } catch (err) { postMessage({t: 'err', id, m: String(err && err.message || err)}); }
  } else if (m.t === 'stop') job = 0;
};
