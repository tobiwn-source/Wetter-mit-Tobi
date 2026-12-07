/* Stimme in hoher Qualität für „Wetter mit Tobi“: Piper „Thorsten“ (mittlere Größe, 22 kHz; Datensatz Thorsten-Voice, CC0),
   ganz auf dem Gerät gerechnet. Piper erwartet die Laute in der Schreibweise von espeak. Die kommen hier – wie bei der einfachen Stimme –
   aus dem Laut-Modell (apptor-g2p) und werden an zwei Stellen an espeak angeglichen (geprüft an 350 Wörtern des Wetterberichts gegen
   das Original-Programm: danach stimmen alle Laute überein):
     · „r“ direkt nach einem Mitlaut ist das gerollte r (ɡrˈɑːt, drˈaɪ), nach Selbstlaut bleibt ɾ (fyːɾ, mˈɔɾɡən)
     · kurzes ü heißt ʏ (fˈʏnf), langes bleibt yː
   Zeichenfolge wie bei Piper: ^ _ Laut _ Laut _ … $   (_ = Füllzeichen zwischen allen Zeichen). */
import {saetze} from './engine.js';

const SATZZ = new Set([',', '.', '?', '!', ';', ':']);

export class SprecherHQ {
  /* sp: Sprecher aus engine.js (Laut-Modell, eigene Aussprachen), sitzung: ONNX-Sitzung der Stimme, meta: ihre .onnx.json */
  constructor(ort, sp, sitzung, meta) {
    Object.assign(this, {ort, sp, sitzung, meta});
    this.sr = meta.audio.sample_rate;
    this.map = meta.phoneme_id_map;
    this.bund = (meta.vowel_clusters || []).map(c => c.join(''));   // Doppellaute mit eigenem Zeichen (aɪ, aʊ …)
  }
  /* ein Wort -> Laute in espeak-Schreibweise („vˈɛtɜ“) */
  async wort(w) {
    const E = this.sp.eigen[w];
    let u;                                                           // [[Laut, Betonung 0/1/2], …]
    if (E) u = E.split(/\s+/).filter(Boolean).map(x => [x.replace(/[ˈˌ]/g, ''), x.includes('ˈ') ? 1 : x.includes('ˌ') ? 2 : 0]);
    else u = await this.sp.roh(w);
    let s = '';
    u.forEach(([p, b], i) => {
      if (p === '??') p = 'ʊɐ';
      if (p === 'ɾ' && i > 0 && !this.sp.vok.has(u[i - 1][0]) && !/[aeiouyøœɑɔəɛɜɪʊɐ]/.test(u[i - 1][0])) p = 'r';
      if (p === 'y') p = 'ʏ';
      s += (b === 1 ? 'ˈ' : b === 2 ? 'ˌ' : '') + p;
    });
    return s;
  }
  /* ein Satz (schon sprechbar) -> Laute als Text, wie espeak sie schreibt */
  async laute(satz) {
    const teile = satz.split(/([,.?!;:"()—…])/).map(x => x.trim()).filter(Boolean);
    let o = '';
    for (const t of teile) {
      if (t.length === 1 && '",.?!;:()—…'.includes(t)) { if (SATZZ.has(t)) o += t; else if (t === '—' || t === '…') o += ','; continue; }
      for (const w of t.split(' ').filter(Boolean)) { const l = await this.wort(w); if (l) o += (o && !o.endsWith(' ') ? ' ' : '') + l; }
    }
    return o;
  }
  /* Laute -> Zeichennummern */
  ids(laute) {
    const z = [...laute.normalize('NFD')], o = [...this.map['^'], ...this.map['_']];
    for (let i = 0; i < z.length; i++) {
      let p = z[i];
      const b = this.bund.find(c => laute && z.slice(i, i + [...c].length).join('') === c);
      if (b && this.map[b]) { p = b; i += [...b].length - 1; }
      const n = this.map[p];
      if (n) o.push(...n, ...this.map['_']);
    }
    o.push(...this.map['$']);
    return o;
  }
  /* ein Eintrag des Berichts (ein oder mehrere Sätze) -> Float32Array (sr Hz). tempo 1 = normal */
  async satz(text, {tempo = 1} = {}) {
    const T = this.ort.Tensor, inf = this.meta.inference || {}, teile = [];
    for (const s of saetze(text)) {
      const l = await this.laute(s);
      if (!/[^\s,.?!;:]/.test(l)) continue;
      const ids = this.ids(l), n = ids.length;
      const aus = await this.sitzung.run({input: new T('int64', BigInt64Array.from(ids.map(BigInt)), [1, n]), input_lengths: new T('int64', BigInt64Array.of(BigInt(n)), [1]),
        scales: new T('float32', Float32Array.of(inf.noise_scale ?? 0.667, (inf.length_scale ?? 1) / tempo, inf.noise_w ?? 0.8), [3])});
      teile.push(Float32Array.from(aus.output.data));
    }
    const pause = Math.round(.22 * this.sr);
    let len = 0; for (const t of teile) len += t.length + pause;
    const o = new Float32Array(Math.max(0, len - pause));
    let p = 0; for (const t of teile) { o.set(t, p); p += t.length + pause; }
    // Ränder weich (5 ms), Spitzen begrenzen
    const f = Math.min(Math.round(.005 * this.sr), o.length >> 1);
    for (let i = 0; i < f; i++) { o[i] *= i / f; o[o.length - 1 - i] *= i / f; }
    // die Stimme ist leise (Spitzen um 0,4): auf 0,8 anheben, höchstens 2,5-fach
    let pk = 0; for (const v of o) pk = Math.max(pk, Math.abs(v));
    const g = pk > 0 ? Math.min(2.5, .8 / pk) : 1;
    if (g !== 1) for (let i = 0; i < o.length; i++) o[i] *= g;
    return o;
  }
}
