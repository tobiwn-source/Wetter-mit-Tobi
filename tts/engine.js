/* Vorlesestimme für „Wetter mit Tobi“: deutscher Text -> Sprache, ganz auf dem Gerät gerechnet.
   Modelle: apptor-tiny-tts (Apache-2.0, apptor.at; auf Basis von tiny-voca von n4ze3m), Laut-Modell apptor-g2p (Apache-2.0),
   Klangfilter Vocos (MIT). Ablauf wie in apptor-tts.js (Apache-2.0): Zahlen in Worte -> Wörter in Laute -> Zeichenfolge ->
   Sprachmodell -> Klangfilter. Hier schlank nachgebaut, nur was ein Wetterbericht braucht.
   `ort` ist onnxruntime-web (im Browser) und wird hereingereicht. */

// ---------- Zahlen als Wörter ----------
const EIN = ['null', 'eins', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf',
  'dreizehn', 'vierzehn', 'fünfzehn', 'sechzehn', 'siebzehn', 'achtzehn', 'neunzehn'];
const ZIG = ['', '', 'zwanzig', 'dreißig', 'vierzig', 'fünfzig', 'sechzig', 'siebzig', 'achtzig', 'neunzig'];
export function zahl(n, ende = true) {          // ganze Zahl 0 … 999 999; ende=false: „ein“ statt „eins“ (einhundert, einundzwanzig)
  n = Math.round(Math.abs(n));
  if (n < 20) return n === 1 && !ende ? 'ein' : EIN[n];
  if (n < 100) { const e = n % 10; return (e ? (e === 1 ? 'ein' : EIN[e]) + 'und' : '') + ZIG[Math.floor(n / 10)]; }
  if (n < 1000) { const r = n % 100; return (Math.floor(n / 100) === 1 ? 'ein' : EIN[Math.floor(n / 100)]) + 'hundert' + (r ? zahl(r, ende) : ''); }
  if (n < 1e6) { const r = n % 1000, t = Math.floor(n / 1000); return (t === 1 ? 'ein' : zahl(t, false)) + 'tausend' + (r ? zahl(r, ende) : ''); }
  return String(n);
}
export function ordnung(n) {                    // 1 -> erste, 3 -> dritte, 7 -> siebte, 20 -> zwanzigste
  const w = zahl(n), r = n % 100;
  if (r >= 20 || r === 0) return w + 'ste';
  if (w.endsWith('eins')) return w.slice(0, -4) + 'erste';
  if (w.endsWith('drei') && r === 3) return w.slice(0, -4) + 'dritte';
  if (w.endsWith('sieben') && r === 7) return w.slice(0, -6) + 'siebte';
  if (w.endsWith('acht') && r === 8) return w + 'e';
  return w + 'te';
}
const MON = 'Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember';
const KURZ = [['km/h', 'Kilometer pro Stunde'], ['z. B.', 'zum Beispiel'], ['z.B.', 'zum Beispiel'], ['ca.', 'circa'], ['bzw.', 'beziehungsweise'],
  ['evtl.', 'eventuell'], ['°C', ' Grad'], ['°', ' Grad'], ['%', ' Prozent'], ['µg/m³', 'Mikrogramm pro Kubikmeter'], ['&', ' und ']];
/* Text so umschreiben, dass das Laut-Modell nur Buchstaben sieht */
export function sprechbar(t) {
  t = t.normalize('NFKC');
  t = t.replace(/nebelloch\.de/gi, 'Nebelloch Punkt D E');
  for (const [a, b] of KURZ) t = t.split(a).join(b);
  t = t.replace(/\s+/g, ' ');
  t = t.replace(/[‘’‚‛`´]/g, "'").replace(/[“”„‟«»]/g, '"').replace(/[–―]|\s-\s|-{2,}/g, ' — ').replace(/\.{3,}/g, '…');
  t = t.replace(/\b(\d{1,2}):(\d{2}) Uhr\b/g, (_, h, m) => (+h === 1 ? 'ein' : zahl(+h)) + ' Uhr' + (+m ? ' ' + zahl(+m) : ''));
  t = t.replace(/\b(\d{1,2}) Uhr(?: (\d{1,2}))?\b/g, (_, h, m) => (+h === 1 ? 'ein' : zahl(+h)) + ' Uhr' + (m && +m ? ' ' + zahl(+m) : ''));
  t = t.replace(/\b(\d{1,2}):(\d{2})\b/g, (_, h, m) => (+h === 1 ? 'ein' : zahl(+h)) + ' Uhr' + (+m ? ' ' + zahl(+m) : ''));
  t = t.replace(new RegExp(`\\b(am|vom|zum|bis zum|ab dem|seit dem|dem|den) (\\d{1,2})\\. (${MON})\\b`, 'gi'), (_, p, d, m) => `${p} ${ordnung(+d)}n ${m}`);
  t = t.replace(new RegExp(`\\b(Montag|Dienstag|Mittwoch|Donnerstag|Freitag|Samstag|Sonntag), (\\d{1,2})\\. (${MON})\\b`, 'g'), (_, w, d, m) => `${w}, der ${ordnung(+d)} ${m}`);
  t = t.replace(new RegExp(`\\b(\\d{1,2})\\. (${MON})\\b`, 'g'), (_, d, m) => `${ordnung(+d)} ${m}`);
  t = t.replace(/(^|[^\p{L}\p{N}])-(\d)/gu, '$1minus $2').replace(/(^|[^\p{L}\p{N}])\+(\d)/gu, '$1plus $2');
  t = t.replace(/(\d+),(\d+)/g, (_, a, b) => zahl(+a) + ' Komma ' + [...b].map(c => zahl(+c)).join(' '));
  // „1 Grad“ heißt „ein Grad“, „1 Stunde“ „eine Stunde“
  t = t.replace(/(^|[^\d])1 (Grad|Liter|Millimeter|Zentimeter|Meter|Kilometer|Prozent|Tag|Monat)\b/g, '$1ein $2');
  t = t.replace(/(^|[^\d])1 (Stunde|Woche|Minute|Sekunde|Sonnenstunde)\b/g, '$1eine $2');
  t = t.replace(/\d+/g, d => zahl(+d));
  return t.replace(/\s+/g, ' ').replace(/ ([,.!?;:])/g, '$1').trim();
}

// ---------- Sätze, nicht länger als das Modell verarbeiten kann ----------
export function saetze(t) {
  return t.split(/(?<=[.!?…])\s+/).map(s => s.trim()).filter(Boolean);
}

// ---------- Klangfilter (Vocos): feste STFT-Kerne mit periodischem Hann-Fenster ----------
function vocosKerne(ort, N = 1024) {
  const K = N / 2 + 1, re = new Float32Array(K * N), im = new Float32Array(K * N), sy = new Float32Array(2 * K * N);
  for (let k = 0; k < K; k++) {
    const c = (k === 0 || k === N / 2 ? 1 : 2) / N;
    for (let n = 0; n < N; n++) {
      const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * n / N), a = 2 * Math.PI * ((k * n) % N) / N, cs = Math.cos(a), sn = Math.sin(a);
      re[k * N + n] = w * cs; im[k * N + n] = -w * sn; sy[k * N + n] = c * cs * w; sy[(K + k) * N + n] = -c * sn * w;
    }
  }
  return {a_real: new ort.Tensor('float32', re, [K, 1, N]), a_imag: new ort.Tensor('float32', im, [K, 1, N]), synth: new ort.Tensor('float32', sy, [2 * K, 1, N])};
}

/* Nachhall nach dem letzten Laut abschneiden (letzter 10-ms-Block innerhalb 30 dB unter dem lautesten), 40 ms ausblenden.
   grenze: Anteil der lautesten Blockenergie, ab dem ein Block noch als Laut zählt (1e-3 = 30 dB, 1e-4 = 40 dB: leise Schlusslaute bleiben) */
export function ende(a, sr, grenze = 1e-3) {
  const hop = Math.round(sr / 100), e = [];
  for (let s = 0; s + hop <= a.length; s += hop) { let x = 0; for (let n = 0; n < hop; n++) x += a[s + n] * a[s + n]; e.push(x); }
  let pk = 0; for (const x of e) pk = Math.max(pk, x);
  if (!pk) return a;
  let last = e.length - 1; while (last > 0 && e[last] < pk * grenze) last--;
  const fade = Math.round(0.04 * sr), end = Math.min(a.length, (last + 1) * hop + fade);
  if (end >= a.length) return a;
  const o = a.slice(0, end);
  for (let i = 0; i < fade; i++) o[end - fade + i] *= 0.5 + 0.5 * Math.cos(Math.PI * (i + 1) / fade);
  return o;
}

/* Endet der Ton noch laut (die letzten 20 ms weniger als 40 dB unter dem lautesten Block), 30 ms weich ausblenden – sonst klingt das Satzende abgehackt */
export function ausblenden(a, sr) {
  const hop = Math.round(sr / 100), n = a.length;
  if (n < 6 * hop) return a;
  let pk = 0; for (let s = 0; s + hop <= n; s += hop) { let x = 0; for (let i = 0; i < hop; i++) x += a[s + i] * a[s + i]; pk = Math.max(pk, x); }
  let x = 0; for (let i = n - 2 * hop; i < n; i++) x += a[i] * a[i];
  if (!pk || x / 2 < pk * 1e-4) return a;
  const f = Math.round(.03 * sr);
  for (let i = 0; i < f; i++) a[n - f + i] *= 0.5 + 0.5 * Math.cos(Math.PI * (i + 1) / f);
  return a;
}

export class Sprecher {
  /* m: {g2p, g2pMeta, tts, ttsMeta, vocos (Sitzungen bzw. Metadaten), front (frontend-de.json)} */
  constructor(ort, m) {
    Object.assign(this, {ort}, m);
    this.sr = m.ttsMeta.sample_rate;
    this.cid = new Map(m.g2pMeta.chars.map((c, i) => [c, i]));
    this.sid = new Map(m.front.symbols.map((s, i) => [s, i]));
    this.phon = new Set(m.front.phones); this.vok = new Set(m.front.vowels);
    this.cache = new Map(); this.kern = m.vocos ? vocosKerne(ort) : null;
    this.eigen = m.eigen || {};               // eigene Aussprachen: Wort -> Laute mit Betonung („f øː ˈ n“)
  }
  static einheiten(s) {                    // „z oːˈ s ə“ -> [["z",0],["oː",1],["s",0],["ə",0]]
    return s.split(/\s+/).filter(Boolean).map(u => [u.replace(/[ˈˌ]/g, ''), u.includes('ˈ') ? 1 : u.includes('ˌ') ? 2 : 0]).filter(([u]) => u);
  }
  /* einfache Stimme nachträglich einsetzen (der Sprecher kann zuerst nur mit dem Laut-Modell angelegt werden) */
  mitStimme(tts, vocos) { this.tts = tts; this.vocos = vocos; this.kern = vocos ? vocosKerne(this.ort) : null; }
  /* ein Wort -> Laute, wie das Laut-Modell sie liefert (ohne eigene Aussprachen) – für die Stimme in hoher Qualität */
  async roh(w) { const e = this.eigen; this.eigen = {}; try { return await this.laute(w); } finally { this.eigen = e; } }
  /* ein Wort -> Laute (Laut-Modell, mit Zwischenspeicher) */
  async laute(w) {
    if (this.eigen[w]) return Sprecher.einheiten(this.eigen[w]);
    if (this.cache.has(w)) return this.cache.get(w);
    const L = [...w], mx = this.g2pMeta.max_len;
    let r;
    if (L.length > mx) { const h = L.length >> 1; r = [...await this.laute(L.slice(0, h).join('')), ...await this.laute(L.slice(h).join(''))]; }
    else {
      const ids = BigInt64Array.from(L.map(c => BigInt(this.cid.get(c) ?? 1)));
      const o = (await this.g2p.run({chars: new this.ort.Tensor('int64', ids, [1, ids.length])})).logp, [, T, C] = o.dims, d = o.data;
      const U = this.g2pMeta.units, blank = U.length, out = [];
      let prev = -1;
      for (let t = 0; t < T; t++) {
        let b = 0, bv = -Infinity;
        for (let c = 0; c < C; c++) { const v = d[t * C + c]; if (v > bv) { bv = v; b = c; } }
        if (b !== prev && b !== blank) out.push(U[b]);
        prev = b;
      }
      r = Sprecher.einheiten(out.join(' '));
    }
    if (this.cache.size < 20000) this.cache.set(w, r);
    return r;
  }
  kanon(p) {                               // Laut des Laut-Modells -> Zeichen des Sprachmodells
    const F = this.front.fallback;
    if (this.phon.has(p)) return [p];
    if (F[p]) return F[p];
    const s = p.normalize('NFD').replace(/\p{M}/gu, '');
    for (const c of [s, s.replaceAll('ː', ''), s + 'ː']) { if (c !== p && this.phon.has(c)) return [c]; if (c !== p && F[c]) return F[c]; }
    return null;
  }
  /* ein Satz (schon sprechbar) -> Zeichen und Betonung für das Sprachmodell */
  async zeichen(satz) {
    const {bos, eos, sp, unk} = this.front.specials, P = new Set(this.front.punctuation);
    const sym = [bos], str = [0];
    const teile = satz.split(/([,.?!;:"()—…])/).map(x => x.trim()).filter(Boolean);
    for (const t of teile) {
      if (P.has(t)) { if (sym[sym.length - 1] !== t) { sym.push(t); str.push(0); } continue; }
      for (const w of t.split(' ').filter(Boolean)) {
        const lw = await this.laute(w);
        if (!lw.length) continue;
        const last = sym[sym.length - 1];
        if (this.phon.has(last) || last === unk) { sym.push(sp); str.push(0); }
        for (const [p, s] of lw) {
          const m = this.kanon(p) ?? [unk];
          let car = m.findIndex(x => this.vok.has(x)); if (car < 0) car = 0;
          m.forEach((x, i) => { sym.push(x); str.push(i === car ? s : 0); });
        }
      }
    }
    sym.push(eos); str.push(0);
    if (!sym.some(s => this.phon.has(s))) return null;
    return {ids: sym.map(s => this.sid.get(s)), str};
  }
  /* zu lange Sätze an Kommas (notfalls in der Mitte) teilen */
  async stuecke(satz) {
    const z = await this.zeichen(satz);
    if (!z) return [];
    if (z.ids.length <= this.ttsMeta.max_tokens) return [z];
    let p = satz.split(/(?<=[,;:—])\s+/);
    if (p.length === 1) { const w = satz.split(' '), h = w.length >> 1; p = [w.slice(0, h).join(' '), w.slice(h).join(' ')]; }
    const o = []; for (const x of p) o.push(...await this.stuecke(x)); return o;
  }
  /* ein Satz -> Float32Array (sr Hz). stimme: Index in ttsMeta.voices; tempo 1 = normal; hoehe/melodie: Tonhöhe, Tonumfang.
     ausklang: Das Modell beendet etwa jeden dritten Satz mitten im letzten Laut (das Schlusszeichen bekommt dann keine Dauer) – das klingt
     abgehackt. Mit einem zweiten Schlusszeichen lässt es den letzten Laut fast immer ausklingen; was dann noch laut endet, wird weich ausgeblendet. */
  async satz(text, {stimme = 0, tempo = 1, hoehe = 0, melodie = 1, filter = true, ausklang = false} = {}) {
    const T = this.ort.Tensor, f = v => new T('float32', Float32Array.of(v), [1]), teile = [];
    for (let z of await this.stuecke(text)) {
      if (ausklang && z.ids.length < this.ttsMeta.max_tokens) z = {ids: [...z.ids, z.ids[z.ids.length - 1]], str: [...z.str, 0]};
      const n = z.ids.length;
      let a = (await this.tts.run({tokens: new T('int64', BigInt64Array.from(z.ids.map(BigInt)), [1, n]), stress: new T('int64', BigInt64Array.from(z.str.map(BigInt)), [1, n]),
        voice: new T('int64', BigInt64Array.of(BigInt(stimme)), [1]), speed: f(tempo), pitch_shift: f(hoehe), pitch_range: f(melodie)})).audio.data;
      if (filter && this.vocos) {
        const k = this.kern, c = x => new T('float32', x.data.slice(), x.dims);
        const y = (await this.vocos.run({audio: new T('float32', a.slice(), [1, a.length]), a_real: c(k.a_real), a_imag: c(k.a_imag), synth: c(k.synth)})).output.data;
        a = y.slice(0, Math.min(y.length, a.length));
      }
      teile.push(ausklang ? ausblenden(ende(a, this.sr, 1e-4), this.sr) : ende(a, this.sr));
    }
    let len = 0; for (const t of teile) len += t.length + Math.round(.08 * this.sr);
    const o = new Float32Array(Math.max(0, len - Math.round(.08 * this.sr)));
    let p = 0; for (const t of teile) { o.set(t, p); p += t.length + Math.round(.08 * this.sr); }
    let pk = 0; for (const v of o) pk = Math.max(pk, Math.abs(v));
    if (pk > .95) for (let i = 0; i < o.length; i++) o[i] *= .95 / pk;
    return o;
  }
}
