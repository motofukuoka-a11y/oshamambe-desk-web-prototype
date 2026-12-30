// AIR recordings are 16-bit mono at 22.05 kHz. Decode once at the native rate,
// then render one continuous stream so a slow network cannot split a sentence.
const HZ = 22050, BLOCK = Math.floor(HZ / 100), SCALE = 32768;
const frames = ms => Math.ceil(HZ * ms / 1000);
const maxCache = 32 * 1024 * 1024;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const aborted = () => new DOMException('再生を停止しました。', 'AbortError');
const unlockMessage = '端末で音声を開始できません。画面を前面に戻して再開してください。';
const permissionError = () => Object.assign(Error(unlockMessage),{needsGesture:true});

// Estimate inter-sample peaks before playback. Three fractional phases of a
// fourfold, windowed-sinc interpolator, plus the original samples. One trim for
// the whole announcement preserves natural phrasing and the language balance.
const boost = 10 ** (3 / 20);
const peakLimit = 10 ** (-2.3 / 20);
const taps = 24, phase = [1, 2, 3].map(step => {
  const weights = new Float64Array(taps);
  let total = 0;
  for (let i=0; i<taps; ++i) {
    const x = Math.PI * (i - (taps / 2 - 1) - step / 4);
    weights[i] = Math.sin(x) / x * (.5 + .5 * Math.cos(x / (taps / 2)));
    total += weights[i];
  }
  return weights.map(x => x / total);
});
const bound = Math.max(...phase.map(values => values.reduce((sum, x) => sum + Math.abs(x), 0)));
function truePeak(samples, peak = 0) {
  const [u,v,w] = phase;
  // Skip only when even the sum of absolute FIR contributions cannot
  // exceed the current peak. Boundaries are surrounded by actual silence.
  for (let first = -taps + 1; first < samples.length; first += 64) {
    const last = Math.min(samples.length, first + 64);
    let max = 0;
    for (let k=Math.max(0,first), end=Math.min(samples.length,last+taps-1); k<end; ++k)
      max = Math.max(max, Math.abs(samples[k]));
    peak = Math.max(peak, max);
    if (max * bound <= peak) continue;
    for (let k=first; k<last; ++k) {
      let p=0, q=0, r=0;
      const end = Math.min(taps, samples.length-k);
      for (let j=Math.max(0,-k); j<end; ++j) {
        const sample = samples[k+j];
        p += sample * u[j]; q += sample * v[j]; r += sample * w[j];
      }
      peak = Math.max(peak, Math.abs(p), Math.abs(q), Math.abs(r));
    }
  }
  if (!Number.isFinite(peak)) throw Error('音声データに異常があるため再生を中止しました。');
  return peak;
}

// Reserve room for any peak growth caused by the browser's speed correction
// and optional compressor. At normal levels the curve is linear. Above the
// knee it approaches a ceiling smoothly; never clip to a 16-bit rail.
function protectedOutput(ctx, destination) {
  const trim = ctx.createGain(), safety = ctx.createWaveShaper();
  const knee = 10 ** (-2.3/20), headroom = 10 ** (-2.15/20) - knee;
  const curve = new Float32Array(65537);
  for (let i=0; i<curve.length; ++i) {
    const x = (i / 32768 - 1) * 8;
    curve[i] = Math.abs(x) <= knee ? x :
      Math.sign(x) * (knee + headroom * Math.tanh((Math.abs(x) - knee) / headroom));
  }
  safety.curve = curve;
  safety.oversample = '4x';
  trim.gain.value = 1/8;
  trim.connect(safety);
  safety.connect(destination);
  return trim;
}

function zerosAfter(a) {
  let i = a.length;
  while (i && a[i - 1] === 0) --i;
  return a.length - i;
}

function digital(a, head, tail, guardMs = 70, pad = true) {
  const guard = frames(guardMs);
  let start = 0;
  if (head) {
    while (start < a.length && a[start] === 0) ++start;
    start = Math.max(0, start - guard);
  }
  a = a.subarray(start);
  if (!tail) return a;
  const length = a.length - zerosAfter(a) + guard;
  if (length <= a.length || !pad) return a.subarray(0, length);
  const padded = new Float32Array(length);
  padded.set(a);
  return padded;
}

// Context recordings use their approved thresholds. Legacy takes require
// quieter, smoother edges, with a near-zero cut and explicit speech guards.
function roomTone(a, head, tail, legacy = false) {
  function scan(reverse, guard) {
    const noticeLead = head && tail && !reverse;
    const peak = (legacy ? 350 : noticeLead ? 1850 : 710) / SCALE;
    const maxEnergy = BLOCK * ((legacy ? 110 : noticeLead ? 490 : 153) / SCALE) ** 2;
    let pos = 0;
    while (pos + BLOCK <= a.length) {
      const first = reverse ? a.length - pos - BLOCK : pos;
      let energy = 0, variation = 0;
      for (let i = first; i < first + BLOCK; i++) {
        if (Math.abs(a[i]) >= peak) { energy = Infinity; break; }
        energy += a[i] * a[i];
        // Preserve even very quiet unvoiced consonants on older recordings.
        if (legacy && i>first) variation += (a[i]-a[i-1]) ** 2;
      }
      if (energy >= maxEnergy || variation >= (BLOCK-1) * (20/SCALE) ** 2) break;
      pos += BLOCK;
    }
    if (pos < guard + Math.floor(HZ * (legacy ? .08 : .05)) || pos + BLOCK > a.length) return 0;
    let nearest = 0, min = Infinity;
    for (let i = pos - guard - Math.floor(HZ / 120); i <= pos - guard; i++) {
      const v = Math.abs(a[reverse ? a.length - 1 - i : i]);
      if (v < min) { min = v; nearest = i; }
    }
    return legacy && min > 64/SCALE ? 0 : nearest;
  }
  const left = head ? scan(false, Math.round(HZ * (!legacy && tail ? .21 : .14))) : 0;
  const right = tail ? scan(true, Math.round(HZ * (legacy ? .21 : .19))) : 0;
  return left + right + HZ / 2 >= a.length ? a : a.subarray(left, a.length - right);
}

function speech(a) {
  let voiced = 0, power = 0;
  for (let i = 0; i + BLOCK <= a.length; i += BLOCK) {
    let total = 0;
    for (let j = i; j < i + BLOCK; j++) total += a[j] ** 2;
    const level = total / BLOCK;
    if (level >= (850 / SCALE) ** 2) { power += level; ++voiced; }
  }
  return {level: voiced ? Math.sqrt(power / voiced) : 0};
}

function fade(a, left, right, ms) {
  const n = Math.min(Math.round(HZ * ms / 1000), Math.floor(a.length / 2));
  for (let i = 0; i < n; i++) {
    if (left) a[i] *= i / n;
    if (right) a[a.length - i - 1] *= i / n;
  }
}

function delayClips(pcm, plan) {
  const metrics = pcm.slice(0, 3).map(speech);
  if (metrics.length !== 3 || !metrics.every(m => m.level > 0)) return;
  const target = Math.sqrt(metrics[0].level * metrics[2].level);
  for (let i = 0; i < 3; i++) {
    const {level} = metrics[i];
    const head = i > 0, tail = i < 2;
    let clip = pcm[i];
    // The approved middle sentence keeps its own boundary treatment
    // even when the surrounding opening and closing takes are older.
    const approved = plan.tracks[i].roomEdges;
    if (plan.contextEdges || (i === 1 && approved)) {
      clip = digital(clip, head, tail, 70);
      if (approved) clip = roomTone(clip, head, tail);
    } else {
      // Quiet consonants and nasal releases may be below the speech meter.
      // Trim zero padding first, then only verified stationary room tone.
      clip = roomTone(digital(clip, head, tail, 100, false), head, tail, true);
    }
    if (i === 1) {
      let peak = 0;
      for (const v of clip) peak = Math.max(peak, Math.abs(v));
      const gain = Math.min(clamp(target / level, .63, 1.45), 31500 / SCALE / peak);
      clip = clip.map(x => x * gain);
    }
    pcm[i] = clip;
  }
}

// Match the production Japanese gate envelope (12/130 ms, 2:1, -16 dB)
// before the optional live compressor. English recordings keep their own levels.
function production(samples, end) {
  let mean = 0;
  const attack = 4000 / (12 * HZ), release = 4000 / (130 * HZ);
  for (let i = 0; i < end; i++) {
    const sq = samples[i] ** 2;
    mean += (sq - mean) * (sq > mean ? attack : release);
    const gain = mean > .16 ** 2 ? Math.sqrt(.16 / Math.sqrt(mean)) : 1;
    const v = samples[i] * gain;
    samples[i] = Math.abs(v) <= .62 ? v : Math.sign(v) * (.62 + .08 * Math.tanh((Math.abs(v) - .62) / .08));
  }
}

function crop(a, track) {
  if (track.start == null && track.end == null) return a;
  const left = Math.round((track.start ?? 0) * HZ);
  const right = track.end == null ? a.length : Math.round(track.end * HZ);
  if (!(left >= 0 && left < right && right <= a.length + frames(10)))
    throw Error('素材の開始・終了位置を確認してください。');
  if (!left && right >= a.length) return a;
  const part = a.slice(left, right);
  fade(part, left > 0, right < a.length, 4);
  return part;
}

function leadGuard(pcm) {
  // Give the output device time to open even on legacy recordings that
  // start on the first sample. Preserve all existing leading room tone.
  const n = frames(100);
  for (let i=0; i<Math.min(n, pcm.length); ++i)
    if (Math.abs(pcm[i]) > 100 / SCALE) return n - i;
  return 0;
}

function assemble(plan, decoded) {
  const pcm = decoded.map((a, i) => crop(a, plan.tracks[i]));
  // The cause and duration share a single middle slot in the existing
  // three-part Japanese gate mix. Only shorten digital padding at this seam.
  if (plan.join === 'delay' && plan.delayPair) {
    if (pcm.length < 4 || plan.tracks.slice(0,4).some(t => t.en || t.language))
      throw Error('遅延案内の音声の順序を確認してください。');
    const cause = digital(pcm[1], false, true, 25);
    const length = digital(pcm[2], true, false, 25);
    const joined = new Float32Array(cause.length + length.length);
    joined.set(cause);
    joined.set(length, cause.length);
    pcm.splice(1, 2, joined);
    const tracks = plan.tracks.slice();
    tracks.splice(2, 1);
    plan = {...plan, tracks};
  }
  if (plan.join === 'delay') delayClips(pcm, plan);
  const gaps = pcm.map((_, i) => {
    const t = plan.tracks[i], gap = t.gapMs ?? 0;
    if (!Number.isFinite(gap) || gap < 0) throw Error('素材間の時間を確認してください。');
    if (t.language || plan.join === 'platformDelay') {
      // Preserve every non-zero sample. Keep adjacent time fragments close
      // while retaining the full guard at the end of the complete recording.
      pcm[i] = digital(pcm[i], i > 0, i < pcm.length - 1, t.guardMs);
    } else if (plan.join === 'arrival' || (plan.join === 'delay' && i >= 2 && pcm.length > 3)) {
      const head = i > 0 && (plan.smooth || !t.en) && !(plan.join === 'delay' && i === 2);
      pcm[i] = digital(pcm[i], head, i < pcm.length - 1, plan.smooth ? 85 : t.en ? 200 : 140);
    }
    return i ? Math.floor(gap * HZ / 1000) : leadGuard(pcm[i]);
  });
  const padding = Math.max(0, frames(650) - zerosAfter(pcm[pcm.length - 1]));
  const length = pcm.reduce((n, a, i) => n + a.length + gaps[i], padding);
  const result = new Float32Array(length);
  let cursor = 0, jaEnd = 0;
  for (let i = 0; i < pcm.length; i++) {
    cursor += gaps[i];
    result.set(pcm[i], cursor);
    cursor += pcm[i].length;
    if (!plan.tracks[i].en && !plan.tracks[i].language) jaEnd = cursor;
  }
  if (plan.compress) production(result, jaEnd);
  return result;
}

function writeWavHeader(data, sampleCount) {
  const word = (i, v) => data.setUint16(i, v, true);
  const long = (i, v) => data.setUint32(i, v, true);
  const tag = (i, text) => [...text].forEach((c, j) => data.setUint8(i + j, c.charCodeAt(0)));
  tag(0, 'RIFF'); long(4, 36 + sampleCount * 2); tag(8, 'WAVEfmt ');
  long(16, 16); word(20, 1); word(22, 1); long(24, HZ); long(28, HZ * 2);
  word(32, 2); word(34, 16); tag(36, 'data'); long(40, sampleCount * 2);
}

function writeSamples(data, offset, samples) {
  for (let i = 0; i < samples.length; i++) {
    data.setInt16(offset + i * 2, clamp(Math.round(samples[i] * SCALE), -32768, 32767), true);
  }
}

function wav(samples) {
  const data = new DataView(new ArrayBuffer(44 + samples.length * 2));
  writeWavHeader(data, samples.length);
  writeSamples(data, 44, samples);
  return new Blob([data.buffer], {type:'audio/wav'});
}

async function deadline(promise, ms, message) {
  let timer;
  try {
    return await Promise.race([promise, new Promise((_, reject) => {
      timer = setTimeout(() => reject(Error(message)), ms);
    })]);
  } finally { clearTimeout(timer); }
}

// Only manually selected fixed material may use the sibling Pages library.
async function download(asset, depot = 0) {
  if (depot !== 0 && depot !== 1) throw storedError();
  if (depot && (!/^[0-9a-f]{64}$/.test(asset.sha256) ||
      !/^audio\/([0-9a-f]{2})\/\1[0-9a-f]{14}\.(?:flac|odr)$/.test(asset.file))) throw storedError();
  const base = depot ? new URL('../oshamambe-desk-materials/', import.meta.url) : import.meta.url;
  const url = new URL(asset.file, base);
  if(asset.sha256) url.searchParams.set('audio',asset.sha256.slice(0,16));
  if (url.origin !== location.origin) throw Error('音声の保存先が正しくありません。');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  let bytes;
  try {
    const res = await fetch(url, {signal:controller.signal, credentials:'same-origin', redirect:'error'});
    if (!res.ok) throw Error();
    bytes = await res.arrayBuffer();
    if (asset.bytes && bytes.byteLength !== asset.bytes) throw Error();
  } catch {
    throw Error('音声を読み込めませんでした。通信状態を確認して再試行してください。');
  } finally { clearTimeout(timer); }
  if (asset.sha256) {
    if (!globalThis.crypto?.subtle) throw Error('音声の確認には HTTPS でサイトを開いてください。');
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    const hex = Array.from(digest, n => n.toString(16).padStart(2, '0')).join('');
    if (hex !== asset.sha256) throw Error('登録音声と受信した音声が一致しません。再生を中止しました。');
  }
  return bytes;
}

// ODR37 is a binary storage record, never an audio file. An old Player sees only
// about:blank, which fails its same-origin test. Only verified PCM may enter the cache.
const storedError=()=>Error('登録音声を正しく復元できないため、再生を中止しました。画面を再読み込みしてください。');
function validStoredDescriptor(id,entry) {
  return /^[0-9a-f]{16}$/.test(id) && entry.file==='about:blank' && entry.codec==='odr37' &&
    entry.store==='audio/'+id.slice(0,2)+'/'+id+'.odr' && !Object.hasOwn(entry,'prefix') &&
    Number.isSafeInteger(entry.bytes) && entry.bytes>56 && entry.bytes<14000000 &&
    Number.isFinite(entry.duration) && entry.duration>0 && entry.duration<=200 &&
    /^[0-9a-f]{64}$/.test(entry.sha256) && /^[0-9a-f]{64}$/.test(entry.pcm) && entry.pcm.startsWith(id);
}
function storedMagic(bytes) {
  if (bytes.byteLength<8) return false;
  const h=new DataView(bytes);
  return h.getUint32(0)===0x4f445233 && h.getUint32(4)===0x3700c0de;
}
function storedHex(buf) {
  return Array.from(buf,n=>n.toString(16).padStart(2,'0')).join('');
}
async function restoreStored(id,entry,bytes,cooperate=true) {
  if(!validStoredDescriptor(id,entry)||!storedMagic(bytes)||bytes.byteLength!==entry.bytes||
     !globalThis.crypto?.subtle)throw storedError();
  const view=new DataView(bytes), n=view.getUint32(16,true);
  if(view.getUint32(8,true)!==0x01011807 || view.getUint32(12,true)!==HZ ||
     !n || n>4410000 || n!==Math.round(entry.duration*HZ) ||
     view.getUint32(20,true)!==bytes.byteLength-56 || storedHex(new Uint8Array(bytes,24,32))!==entry.pcm)
    throw storedError();
  const src=new Uint8Array(bytes);
  let index=56, bits=0, count=0;
  function readBits(length) {
    while(count<length) {
      if(index>=src.length)throw storedError();
      bits|=src[index++]<<count;count+=8;
    }
    const word=bits&((1<<length)-1);
    bits>>>=length;count-=length;
    return word;
  }
  const lengths=[16,32,48,80,112,160,288,640];
  const pcm=new DataView(new ArrayBuffer(n*2));
  const prev=new Float64Array(24),num=new Float64Array(24),den=new Float64Array(24),coef=new Float64Array(24);
  let nextYield=32768;
  for(let i=0;i<n;){
    if(cooperate&&i>=nextYield) {
      nextYield=i+32768;
      await new Promise(resolve=>setTimeout(resolve,0));
    }
    const code=readBits(7), k=code&15, end=Math.min(n,i+lengths[code>>4]);
    while(i<end){
      let word=0;
      if(k===14)word=readBits(16);
      else if(k<14){
        let q=0;
        while(readBits(1)===0)if(++q>(65535>>k))throw storedError();
        word=(q<<k)|readBits(k);
      }
      const residual=(word>>1)^-(word&1);
      let prediction=0;
      for(let j=0;j<24;j++){
        const c=num[j]/(den[j]+50);
        coef[j]=c;prediction+=c*prev[j];
      }
      if(!Number.isFinite(prediction)||Math.abs(prediction)>2147480000)throw storedError();
      const y=(residual+Math.floor(prediction+0.5))<<16>>16;
      pcm.setInt16(2*i++,y,true);
      let f=y,g=y;
      for(let j=0;j<24;j++){
        const q=prev[j],c=coef[j],t=q-c*f,decay=j<10 ? .990 : .995;
        prev[j]=g;
        den[j]=den[j]*decay+(f*f+q*q);
        num[j]=num[j]*decay+(2*f*q);
        f-=c*q;g=t;
      }
    }
  }
  if(index!==src.length||bits!==0)throw storedError();
  const hash=await crypto.subtle.digest('SHA-256',pcm.buffer);
  if(storedHex(new Uint8Array(hash))!==entry.pcm)throw storedError();
  const samples=new Float32Array(n);
  for(let i=0;i<n;i++)samples[i]=pcm.getInt16(2*i,true)/SCALE;
  return samples;
}

export class Player {
  constructor(assets, onChange = () => {}) {
    this.assets = assets;
    this.onChange = onChange;
    this.cache = new Map();
    this.pending = new Map();
    this.files = new Map();
    this.cacheBytes = 0;
    this.volume = 1;
    this.rate = 1;
    this.compress = false;
    this.job = null;
  }

  get busy() { return this.job !== null; }

  addFile(id, file) {
    if (!id || Object.hasOwn(this.assets, id) || !file?.size) throw Error('音声ファイルを選び直してください。');
    this.removeFile(id);
    this.files.set(id, {file});
    return id;
  }

  removeFile(id) {
    if (this.files.delete(id)) {
      this.pending.delete(id);
      this._forget(id);
    }
  }

  duration(id) {
    return this.files.get(id)?.duration ?? this.assets[id]?.duration ?? 0;
  }

  _forget(id) {
    const audio = this.cache.get(id);
    if (audio) this.cacheBytes -= audio.byteLength;
    this.cache.delete(id);
  }

  async _decode(id, entry) {
    const local = this.files.has(id);
    if (!local && (Object.hasOwn(entry,'store') || entry.codec==='odr37' || entry.file==='about:blank')) {
      if (!validStoredDescriptor(id,entry)) throw storedError();
      // download authenticates storage length and SHA-256 before any decoding.
      const packed = await download({file:entry.store,bytes:entry.bytes,sha256:entry.sha256},entry.depot);
      const restored = await restoreStored(id,entry,packed);
      return this._rememberSamples(id,restored);
    }
    if (!local && (typeof entry.file!=='string' || !/^audio\/[0-9a-f]{2}\/[0-9a-f]{16}\.(flac|mp3)$/.test(entry.file)))
      throw storedError();
    const bytes = local ? await entry.file.arrayBuffer() : await download(entry,entry.depot);
    if (storedMagic(bytes)) throw storedError();
    const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!Offline) throw Error('このブラウザでは音声を処理できません。');
    this.decoder ??= new Offline(1, 1, HZ);
    let audio;
    try {
      audio = await deadline(new Promise((resolve, reject) => {
        this.decoder.decodeAudioData(bytes, resolve, reject)?.catch(reject);
      }), 20000, '');
      if (!audio?.length || audio.sampleRate !== HZ) throw Error();
      const seconds = entry.duration - (entry.prefix?.samples || 0) / HZ;
      if (!local && entry.duration && Math.abs(audio.duration - seconds) > .1) throw Error();
    } catch {
      throw Error(local ? 'この音声形式は読み込めません。別のファイルをお試しください。' :
        '登録音声を復元できません。FLAC・MP3対応のブラウザで再試行してください。');
    }
    let samples = audio.getChannelData(0).slice();
    for (let c = 1; c < audio.numberOfChannels; c++) {
      const other = audio.getChannelData(c);
      for (let i = 0; i < samples.length; ++i) samples[i] += other[i];
    }
    if (audio.numberOfChannels > 1) {
      for (let i = 0; i < samples.length; ++i) samples[i] /= audio.numberOfChannels;
    }
    // Chromium maps positive 16-bit FLAC samples to x/32767, while other
    // decoders use x/32768 for both halves. Restore the source's integer grid
    // before the joins and WAV conversion. Imported files can have other depths.
    if (!local && entry.file.endsWith('.flac') && samples.some(x => x > 0 && !Number.isInteger(x * SCALE))) {
      for (let i = 0; i < samples.length; ++i) {
        if (samples[i] > 0) samples[i] = Math.round(samples[i] * (SCALE - 1)) / SCALE;
      }
    }
    // MP3 decoding can leave sub-sample noise in digital padding. Count as
    // zero only the samples that already round to silence in the 16-bit WAV.
    if (!local && entry.file.endsWith('.mp3')) {
      for (let i = 0; i < samples.length; ++i) {
        if (Math.abs(samples[i]) < .5 / SCALE) samples[i] = 0;
      }
    }
    // Historical recordings in the manual materials library may share
    // an exact PCM prefix. Restore before playback, edits or speed changes.
    if (!local && entry.prefix) {
      const {id:base, samples:count, pcm:expected} = entry.prefix;
      if (!Object.hasOwn(this.assets,base) || this.assets[base].prefix ||
          !Number.isSafeInteger(count) || count < 1 || count + samples.length !== Math.round(entry.duration * HZ))
        throw Error('音声素材の共通部分を確認してください。');
      const head = await this._clip(base);
      // A bilingual parent contains the same complete voiced samples.
      // Restore leading zeroes separately, preserving the original duration.
      const {offset = 0, lead = 0} = entry.prefix;
      const end = offset + count - lead;
      if (!Number.isSafeInteger(offset) || offset < 0 || !Number.isSafeInteger(lead) ||
          lead < 0 || lead >= count || end > head.length)
        throw Error('音声素材の冒頭が不足しています。');
      const restored = new Float32Array(count + samples.length);
      restored.set(head.subarray(offset,end),lead);
      restored.set(samples,count);
      const pcm = new DataView(new ArrayBuffer(restored.length*2));
      for (let i=0; i<restored.length; i++) pcm.setInt16(i*2,Math.round(restored[i]*SCALE),true);
      const hash = new Uint8Array(await crypto.subtle.digest('SHA-256',pcm.buffer));
      if (Array.from(hash,n=>n.toString(16).padStart(2,'0')).join('') !== expected)
        throw Error('復元した音声と元の登録音声が一致しないため再生を中止しました。');
      samples = restored;
    }
    if (local) {
      if (this.files.get(id) !== entry) throw Error('素材が変更されました。選び直してください。');
      // Imported high-depth or resampled recordings can extend outside
      // 16-bit full scale. Protect the WAV encoder without clipping a crest.
      let crest = 0;
      for (let i=0; i<samples.length; ++i) crest = Math.max(crest, Math.abs(samples[i]));
      if (!Number.isFinite(crest)) throw Error('音声データに異常があります。');
      if (crest > 32767 / SCALE && samples.some(x => x > 32767 / SCALE || x < -1)) {
        const safe = (32767 / SCALE) / crest;
        for (let i=0; i<samples.length; ++i) samples[i] *= safe;
      }
      entry.duration = samples.length / HZ;
    }
    return this._rememberSamples(id,samples);
  }

  _rememberSamples(id,samples) {
    if (samples.byteLength <= maxCache) {
      while (this.cacheBytes + samples.byteLength > maxCache) this._forget(this.cache.keys().next().value);
      this.cache.set(id, samples);
      this.cacheBytes += samples.byteLength;
    }
    return samples;
  }

  async _clip(id) {
    const cached = this.cache.get(id);
    if (cached) {
      this.cache.delete(id);
      this.cache.set(id, cached);
      return cached;
    }
    const entry = this.files.get(id) || (Object.hasOwn(this.assets, id) && this.assets[id]);
    if (!entry) throw Error('この放送の音声が未登録です。');
    if (!this.pending.has(id)) {
      const work = this._decode(id, entry).finally(() => {
        if (this.pending.get(id) === work) this.pending.delete(id);
      });
      this.pending.set(id, work);
    }
    return this.pending.get(id);
  }

  async _parts(plan) {
    if (!plan?.tracks?.length) throw Error('再生する音声を選択してください。');
    const parts = [];
    for (let i = 0; i < plan.tracks.length; i += 4) {
      const group = plan.tracks.slice(i, i + 4);
      parts.push(...await Promise.all(group.map(track => this._clip(track.id))));
    }
    return parts;
  }

  async preload(plan) {
    const parts = await this._parts(plan);
    return assemble(plan, parts).length / HZ;
  }

  setVolume(value) {
    if (Number.isFinite(value)) this.volume = clamp(value, 0, 1);
    if (this.master) this.master.gain.setTargetAtTime(this.volume, this.context.currentTime, .008);
  }

  setRate(value) {
    if (Number.isFinite(value)) this.rate = clamp(value, .7, 1.3);
    if (this.media) this.media.defaultPlaybackRate = this.media.playbackRate = this.rate;
  }

  setCompression(value) {
    this.compress = !!value;
    // Changing paths while the media is audible skips or replays samples
    // because the compressor has lookahead. Switch only between playbacks.
    if (!this.input || this.job?.url) return;
    // Only one path is connected at a time. The limiter's lookahead introduces
    // a small delay, so mixing dry and compressed speech would create an echo.
    this.activeCompression = this.compress;
    // Automatic make-up in the optional browser compressor can produce
    // additional reconstructed peaks. Keep 1 dB more room in this mode.
    this.outputReserve.gain.value = this.compress ? 10 ** (-1/20) : 1;
    this.input.disconnect();
    this.input.connect(this.compress ? this.compressor : this.master);
  }

  _output() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) throw Error('このブラウザでは音声を再生できません。');
    const ctx = this.context = new Audio();
    const media = this.media = document.createElement('audio');
    media.preload = 'auto';
    media.playsInline = true;
    media.preservesPitch = media.webkitPreservesPitch = true;
    this.master = ctx.createGain();
    this.master.gain.value = this.volume;
    this.outputReserve = ctx.createGain();
    this.outputReserve.connect(ctx.destination);
    this.outputTrim = protectedOutput(ctx, this.outputReserve);
    this.master.connect(this.outputTrim);
    const comp = this.compressor = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.knee.value = 6;
    comp.ratio.value = 2;
    comp.attack.value = .012;
    comp.release.value = .13;
    comp.connect(this.master);
    this.input = ctx.createMediaElementSource(media);
    this.setCompression(this.compress);
  }

  async unlock() {
    if (this.unlocking) return this.unlocking;
    if (!this.context || this.context.state === 'closed') {
      this._output();
      this.unlocked = false;
    }
    const ctx = this.context, media = this.media;
    if (ctx.state === 'running' && this.unlocked) return;
    const resume = ctx.resume();
    // Start both the context and a silent sample in the original user gesture.
    // Subsequent previews and timed announcements reuse this exact element.
    const silent = !this.unlocked && !this.job?.url;
    let sample;
    if (silent) {
      sample = URL.createObjectURL(wav(new Float32Array(frames(120))));
      media.src = sample;
    }
    this.unlocking = (async () => {
      try {
        await deadline(Promise.all([resume, silent ? media.play() : undefined]), 8000, unlockMessage);
        if (ctx.state !== 'running') throw Error();
        this.unlocked = true;
      } catch {
        throw permissionError();
      } finally {
        if (silent) {
          media.pause();
          media.removeAttribute('src');
          media.load();
          URL.revokeObjectURL(sample);
        }
      }
    })();
    try { await this.unlocking; }
    finally { this.unlocking = null; }
  }

  play(plan, guard = null) {
    if (this.busy) return Promise.reject(Error('再生中の放送が終了するまでお待ちください。'));
    return new Promise((resolve, reject) => {
      const job = this.job = {resolve, reject, guard, state:'loading', elapsed:0, duration:0};
      this._report(job);
      this._start(job, plan).catch(error => this._finish(job, error));
    });
  }

  _report(job, error) {
    this.onChange({state:job.state, elapsed:job.elapsed, duration:job.duration, message:error?.message || ''});
  }

  // A 19-train, seven-language notice can run for more than ten minutes.
  // Keep only one batch of decoded audio outside the bounded clip cache.
  // Encode each batch into immutable Blob parts of ONE WAV. No media events
  // or network fetches are required between phrases during playback.
  async _noticeWav(job, tracks) {
    if (!tracks?.length) throw Error('再生する音声を選択してください。');
    const chunks = [];
    let sampleCount = 0, peak = peakLimit / boost;
    for (let base = 0; base < tracks.length; base += 4) {
      if (this.job !== job || (job.guard && !job.guard())) throw aborted();
      const group = tracks.slice(base, base + 4);
      const decoded = await Promise.all(group.map(track => this._clip(track.id)));
      if (this.job !== job) throw aborted();
      for (let i = 0; i < group.length; i++) {
        const track = group[i], first = base + i === 0, last = base + i + 1 === tracks.length;
        if (!track.language || !Number.isFinite(track.gapMs) || track.gapMs < 0
            || !Number.isFinite(track.guardMs) || track.guardMs < 0)
          throw Error('案内の素材間の時間を確認してください。');
        const pcm = digital(decoded[i], !first, !last, track.guardMs);
        peak = truePeak(pcm, peak);
        const leading = first ? leadGuard(pcm) : Math.floor(track.gapMs * HZ / 1000);
        const trailing = last ? Math.max(0, frames(650) - zerosAfter(pcm)) : 0;
        const count = leading + pcm.length + trailing;
        const chunk = new DataView(new ArrayBuffer(count * 2));
        writeSamples(chunk, leading * 2, pcm);
        chunks.push(new Blob([chunk.buffer]));
        sampleCount += count;
      }
    }
    const header = new DataView(new ArrayBuffer(44));
    writeWavHeader(header, sampleCount);
    job.peak = peak;
    return new Blob([header.buffer, ...chunks], {type:'audio/wav'});
  }

  async _start(job, plan) {
    const [, parts] = await Promise.all([this.unlock(),
      plan?.notice ? this._noticeWav(job, plan.tracks) : this._parts(plan)]);
    if (this.job !== job) return;
    if (job.guard && !job.guard()) throw aborted();
    let file = parts;
    if (!plan.notice) {
      const rendered = assemble(plan, parts);
      job.peak = truePeak(rendered, peakLimit / boost);
      file = wav(rendered);
    }
    // Do not modify the recordings, cached clips or user volume setting.
    // All parts share one gain. The /8 is compensated in the safety curve.
    this.outputTrim.gain.value = Math.min(boost, peakLimit / job.peak) / 8;
    job.duration = (file.size - 44) / (HZ * 2);
    if (this.activeCompression !== this.compress) this.setCompression(this.compress);
    job.url = URL.createObjectURL(file);
    const media = this.media;
    media.src = job.url;
    media.onplaying = () => { if (this.job === job) job.began = true; };
    media.defaultPlaybackRate = media.playbackRate = this.rate;
    media.preservesPitch = media.webkitPreservesPitch = true;
    media.onended = () => {
      if (media.ended) this._finish(job);
    };
    media.onerror = () => {
      if (media.error) this._finish(job, Error('音声を再生できませんでした。'));
    };
    try { await deadline(media.play(), 8000, unlockMessage); }
    catch (error) {
      if (this.job !== job) return;
      if (error.name === 'NotAllowedError' || error.name === 'SecurityError' || this.context.state !== 'running') {
        this.unlocked = false;
        throw permissionError();
      }
      throw Error('音声の再生を開始できませんでした。');
    }
    if (this.job !== job) return;
    job.state = 'playing';
    this._report(job);
    let last = performance.now();
    // The OS may briefly suspend a context. Freeze the SAME element during
    // the interruption, so that muted playback cannot run past spoken words.
    // Never restart after Stop, pagehide, an explicit pause, or a long outage.
    const context = this.context;
    let interruptedAt = null, resuming = false;
    const lost = reason => {
      if (this.job !== job) return;
      const e = Error('音声再生が中断されました。'+reason+'（'+Math.max(job.elapsed,media.currentTime||0).toFixed(1)+'秒付近）');
      if(context.state!=='running'){this.unlocked=false;e.needsGesture=true}
      this._finish(job, e);
    };
    const observe = () => {
      if (this.job !== job || media.ended) return;
      if (interruptedAt!==null && performance.now()-interruptedAt>2000)
        return lost('端末の音声処理を復帰できません。');
      if (context.state==='closed') return lost('端末の音声処理が終了しました。');
      if (context.state!=='running'){
        if(interruptedAt===null){
          interruptedAt=performance.now();
          if(!media.paused)media.pause();
        }
        return;
      }
      if(interruptedAt===null||resuming)return;
      resuming=true;
      media.play().then(()=>{
        if(this.job!==job)return;
        resuming=false;
        if(context.state!=='running'){media.pause();return}
        last=performance.now();interruptedAt=null;
      },()=>lost('端末で音声を再開できません。'));
    };
    job.removeObserver=()=>context.removeEventListener?.('statechange',observe);
    context.addEventListener?.('statechange',observe);
    job.timer = setInterval(() => {
      if (this.job !== job) return;
      if (media.ended) return this._finish(job);
      observe();
      if(this.job!==job||interruptedAt!==null)return;
      if (media.currentTime > job.elapsed) last = performance.now();
      const interruption = this.context.state !== 'running' ? '端末の音声処理が停止しました。'
        : media.paused ? 'ブラウザで音声が一時停止されました。'
        : performance.now() - last > 10000 ? '再生位置が10秒以上進みませんでした。' : '';
      if (interruption)
        return this._finish(job, Error('音声再生が中断されました。'+interruption+'（'+Math.max(job.elapsed,media.currentTime||0).toFixed(1)+'秒付近）'));
      job.elapsed = media.currentTime;
      this._report(job);
    }, 200);
  }

  _finish(job, error) {
    if (this.job !== job) return;
    clearInterval(job.timer);
    job.removeObserver?.();
    this.job = null;
    if (job.url) {
      const media = this.media;
      job.began ||= media.currentTime > 0 || job.state === 'playing';
      media.onplaying = media.onended = media.onerror = null;
      media.pause();
      media.removeAttribute('src');
      media.load();
      URL.revokeObjectURL(job.url);
    }
    if (!error) job.elapsed = job.duration;
    job.state = error && error.name !== 'AbortError' ? 'error' : 'idle';
    this._report(job, error);
    if (error) {
      // Only a positively unstarted item is eligible for another automatic try.
      const failure=Object.assign(Error(error.message),{name:error.name,
        neverStarted:!job.began,needsGesture:!!error.needsGesture});
      job.reject(failure);
    }
    else job.resolve();
  }

  stop() {
    if (this.job) this._finish(this.job, aborted());
  }
}
