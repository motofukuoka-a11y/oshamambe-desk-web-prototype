// AIR's active scripts and voice selections are resolved at export time.
// Build each plan afresh so a changed platform can never reuse another plan.
const indices = new WeakMap();
export const arrivalApologyMinutes = 10;
// Delay settings are always total minutes. Share the spoken duration
// across the gate, repeat, platform and pre-gate announcements.
export const maxDelayMinutes = 120;
export function delayDuration(minutes) {
  const hours = Math.floor(minutes / 60), rest = minutes % 60;
  return (hours ? hours + '時間' : '') + (rest || !hours ? rest + '分' : '');
}
export function gateDelayText(minutes, reason) {
  return (reason ? '列車は、' + reason : '列車は現在') + delayDuration(minutes) + 'ほど遅れて運転しております。';
}
export const languages = Object.freeze({ja:'日本語',en:'英語',zh:'中国語',fr:'フランス語',ko:'韓国語',vi:'ベトナム語'});
// The free library may contain an Indonesian recording. Timetable and
// transfer plans still require one of the six registered service voices.
export const freeVoiceLabels = Object.freeze({...languages,id:'インドネシア語'});
export function validFreeLanguage(value) {
  if (typeof value !== 'string' || !value) return false;
  const selected = value.split('-');
  return Object.keys(freeVoiceLabels).filter(code=>selected.includes(code)).join('-') === value;
}
const order = Object.keys(languages);
export function validLanguage(value) {
  if (typeof value !== 'string' || !value) return false;
  const selected = value.split('-');
  return order.filter(code => selected.includes(code)).join('-') === value;
}

// Read preview text and playback IDs from exactly the same records. Missing
// translations must never fall back to a different language or train.
function append(plan, code, records, clock = false) {
  if (!Array.isArray(records) || !records.length ||
      records.some(r => !r?.id || typeof r.text !== 'string' || !r.text.trim()))
    throw Error(freeVoiceLabels[code]+'の音声が未登録です。放送言語を確認してください。');
  const separator = code === 'zh' || code === 'ja' ? '' : ' ';
  records.forEach(({id,text}, i) => {
    const first = plan.tracks.at(-1)?.language !== code;
    const gapMs = !plan.tracks.length ? 0 : first ? 600 : clock && i === 0 ? 0 : 100;
    plan.tracks.push({id, language:code, gapMs, guardMs:clock ? 20 : 70});
    plan.text += (plan.text ? first ? '\n' : separator : '') + text;
  });
}

export function addLanguages(catalog, plan, lang, keys) {
  for (const code of lang.split('-')) {
    if (code === 'ja' || code === 'en') continue;
    const clips = catalog.multi?.clips?.[code];
    for (const key of keys) {
      append(plan, code, clips?.[key], key.startsWith('hour.') || key.startsWith('minute.'));
    }
  }
  return plan;
}

export function delayKeys(catalog, minutes, reason) {
  if (!minutes) return [];
  if (!availableDelays(catalog, reason).includes(minutes))
    throw Error('この遅れ理由と時分の音声は未登録です。');
  const keys = ['delay.'+minutes];
  if (reason) keys.push('reason.'+(catalog.reasons.indexOf(reason)+1));
  return keys;
}

export function freePlan(catalog, item, lang) {
  if (!validFreeLanguage(lang)) throw Error('放送言語を確認してください。');
  const records = catalog.multi?.free?.[item.id];
  const plan = {tracks:[], text:''};
  // Retain the original combined Japanese/English recording, including
  // its approved pause, if those two languages are requested together.
  const combined = item.lang === 'ja-en' && (lang === 'ja-en' || lang.startsWith('ja-en-'));
  for (const code of lang.split('-')) {
    if (combined && code === 'en') continue;
    if (combined && code === 'ja') {
      const ja = records?.ja?.map(r => r.text).join('');
      const en = records?.en?.map(r => r.text).join(' ');
      plan.text = ja && en ? ja+'\n'+en : item.text;
      plan.tracks.push({id:item.id, gapMs:0, language:'ja-en', guardMs:70});
    } else if (!records?.[code] && item.lang === code) {
      append(plan, code, [item]);
    } else append(plan, code, records?.[code]);
  }
  return plan;
}

// Use the reviewed free recordings only for the four opposing services.
// Their spoken platforms are fixed. Never substitute the other direction.
const hakodate = {platform:1, dest:'函館', voice:'cad01334b5bd9692',
  clips:{ja:'09a58cb1568f2cd0', en:'2f59b51967dc07d0', zh:'8bc83288ace94d55', fr:'82f7ee62682ee280', ko:'9dcdf7703364cace', vi:'c57323a7660affcb'}};
const sapporo = {platform:2, dest:'札幌', voice:'46c081fec86b9eb2',
  clips:{ja:'7faf9b0c0a302c2e', en:'1cc849a4088604b5', zh:'82d77bfbc04b0a12', fr:'d6447b6c14eee543', ko:'d7080bf8f9f276ab', vi:'562a3c2a89cf3888'}};
const directions = new Map([['3D',sapporo],['4D',hakodate],['8D',hakodate],['9D',sapporo]]);
export function hasDirection(train) {
  return !train.terminal && directions.has(train.id);
}

function directionPlan(catalog, train, location, lang) {
  const fixed = directions.get(train.id);
  if (!fixed || train.dest !== fixed.dest || train.id !== train.num+'D')
    throw Error('列車と行き先が録音に一致しません。');
  if (location !== fixed.platform)
    throw Error('現在は'+location+'番乗り場です。録音は'+fixed.platform+'番乗り場のため使用できません。');
  const item = catalog.free.find(row => row.id === fixed.voice);
  const title = location+'番乗り場は'+train.dest+'行きです。';
  if (item?.lang !== 'ja-en' || item.title.normalize('NFKC') !== title ||
      !item.text.normalize('NFKC').startsWith(location+'番乗り場の列車は'+train.dest+'行きです。'))
    throw Error('対応する自由放送の登録を確認してください。');
  const plan = freePlan(catalog, item, lang);
  // Each language has its own asset. A mismatched or partially updated
  // language table must not announce the other platform.
  for (const track of plan.tracks) {
    const expected = track.language === 'ja-en' ? fixed.voice : fixed.clips[track.language];
    if (track.id !== expected) throw Error('選択した言語の録音と乗り場を照合できません。');
  }
  return plan;
}

function indexFor(catalog) {
  if (!indices.has(catalog)) {
    indices.set(catalog, {
      trains: new Map(catalog.trains.map(t => [t.id, t])),
      clips: new Map(catalog.materials.map(m => [m.id, m])),
      room: new Set(catalog.roomEdges)
    });
  }
  return indices.get(catalog);
}

// Several arrivals share the same outbound train and text. Resolve a
// replacement only for the arriving train, without changing the shared clip.
export function connectionVoice(catalog, trainId, id, text) {
  const overrides = catalog.connection_voice_overrides?.[trainId];
  if (!overrides || !Object.hasOwn(overrides, id)) return id;
  const selected = overrides[id];
  const clip = indexFor(catalog).clips.get(selected);
  if (!text || clip?.lang !== 'ja' || clip.text !== text)
    throw Error('この到着列車の乗換案内に一致する登録音声がありません。');
  return selected;
}

function platform(train, config) {
  const n = config[train.id]?.platform ?? train.platform;
  if (!Number.isInteger(n) || n < 1 || n > 4) throw Error('乗り場は1〜4番で選択してください。');
  return n;
}

export function availableDelays(catalog, reason = '') {
  if (reason !== '' && !catalog.reasons.includes(reason)) return [];
  return Object.keys(catalog.notices?.[reason] ?? {}).map(Number)
    .filter(n => Number.isInteger(n) && n > 0 && n <= maxDelayMinutes).sort((a,b) => a - b);
}

export function connectionDirection(from, to, arriving = from.platform, departing = to.platform) {
  // Tracks 1/2 share one island and 3/4 the other. A platform change can
  // move either train, so type alone cannot determine a bridge crossing.
  if (![arriving, departing].every(n => Number.isInteger(n) && n >= 1 && n <= 4))
    throw Error('乗り場は1〜4番で選択してください。');
  if (arriving === departing) return 'direct';
  if ((arriving <= 2) !== (departing <= 2)) return 'bridge';
  return !from.num && !to.num ? 'opposite' : 'direct';
}

function platformDelayPlan(catalog, train, location, minutes, reason, lang, options = {}) {
  if (!train.num) throw Error('ホームへ遅れ案内は特急列車のみです。');
  if (!minutes) throw Error('遅れ時分を設定してください。');
  if (!availableDelays(catalog, reason).includes(minutes))
    throw Error('この遅れ理由と時分の音声は未登録です。');
  if (![options.passed,options.eta].every(v => v === undefined || typeof v === 'boolean'))
    throw Error('お隣駅の通過と到着見込みの設定を確認してください。');
  // The scheduled departure is not an arrival estimate. Require an explicit
  // time from the operator every time this optional sentence is enabled.
  const estimate = options.time;
  if (options.eta && (typeof estimate !== 'string' || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(estimate)))
    throw Error('到着見込み時刻を時・分で入力してください。');
  const [h,m] = train.time.split(':').map(Number);
  const destination = {函館:'Hakodate', 札幌:'Sapporo'}[train.dest];
  const departure = `${h%12 || 12}:${train.time.slice(3)} ${h < 12 ? 'AM' : 'PM'}`;
  const english = catalog.notices[reason][minutes].en.map(id => indexFor(catalog).clips.get(id)?.text);
  const tracks = [], paragraphs = [];
  for (const language of lang.split('-').filter(code => code === 'ja' || code === 'en')) {
    const en = language === 'en', parts = catalog.platformDelay?.[language];
    let text = '';
    // Use the same records for the visible script, preview and actual playback.
    function add(key, expected, gapMs = 90, separator = en ? ' ' : '') {
      const clip = parts?.[key];
      if (!clip?.id || !clip.text) throw Error('ホームへ遅れ案内の音声が未登録です。画面を再読み込みしてください。');
      if (clip.text !== expected) throw Error('ホームへ遅れ案内の原稿と設定が一致しません。画面を再読み込みしてください。');
      const clock = key.startsWith('hour-') || key.startsWith('minute-');
      tracks.push({id:clip.id, en, gapMs:tracks.length ? gapMs : 0, guardMs:clock ? 20 : 70});
      text += (text ? separator : '') + clip.text;
    }
    add('intro-' + location, en ? `May I have your attention, please, on Platform ${location}.`
      : `${location}番乗り場で列車をお待ちのお客様にご案内いたします。`, 550);
    add('train-' + train.id, en ? `The ${departure} Limited Express Hokuto No. ${train.num} is bound for ${destination}.`
      : `${h}時${m}分発、${train.dest}行き特急北斗${train.num}号は、`);
    if (!en && reason) add('reason-' + reason, reason + '、', 20);
    add('delay-' + minutes, en ? english[0] : delayDuration(minutes) + 'ほど遅れまして、', en ? 90 : 20);
    if (en && reason) add('reason-' + reason, english[1]);
    if (options.passed) add('travel-1', en ? 'The train has passed the previous station and is on its way here.'
      : 'お隣駅を通過し、当駅へ向かっております。', en ? 90 : 20);
    else add('travel-0', en ? 'The train is on its way to this station.' : '当駅へ向かっております。', en ? 90 : 20);
    if (options.eta) {
      const [hour, minute] = estimate.split(':').map(Number);
      const period = hour < 12 ? 'AM' : 'PM';
      add('eta', en ? 'If the delay stays the same, the train is expected to arrive here at around'
        : 'このままの遅れで参りますと、当駅へは');
      add('hour-' + hour, en ? String(hour%12 || 12) : hour + '時', 0);
      add('minute-' + minute + (en ? '-' + period : ''),
        en ? `:${estimate.slice(3)} ${period}.` : minute + '分前後の到着見込みです。', 0, '');
    }
    add('end', en ? 'Thank you for your patience while you wait for the train.' : '列車到着までしばらくお待ちください。');
    paragraphs.push(text);
  }
  const keys = ['attention.'+location,'train.'+train.id, ...delayKeys(catalog, minutes, reason),
    'travel.'+Number(!!options.passed)];
  if (options.eta) {
    const [hour,minute] = estimate.split(':').map(Number);
    keys.push('eta', 'hour.'+hour, 'minute.'+minute);
  }
  keys.push('end');
  return addLanguages(catalog,{tracks, text:paragraphs.join('\n'), join:'platformDelay'},lang,keys);
}

export function buildPlan(catalog, trainId, kind, config = {}, lang) {
  const {trains, clips, room} = indexFor(catalog);
  const train = trains.get(trainId);
  if (!train || !['start','platformDelay','during','soon','approach','arrival','direction'].includes(kind)) {
    throw Error('対象の列車と放送種別を確認してください。');
  }
  if (train.terminal && kind !== 'arrival') throw Error('長万部止まりは到着放送のみです。');

  const local = config[trainId] ?? {};
  const location = platform(train, config);
  const minutes = local.delay ?? 0;
  const reason = local.reason ?? '';
  lang ??= local.lang ?? 'ja';
  if (!validLanguage(lang)) throw Error('放送言語を確認してください。');
  if (!Number.isInteger(minutes) || minutes < 0 || minutes > (train.terminal ? 999 : maxDelayMinutes))
    throw Error('遅れ時分を確認してください。');
  if (kind === 'direction') return directionPlan(catalog, train, location, lang);
  if (kind === 'platformDelay')
    return platformDelayPlan(catalog, train, location, minutes, reason, lang, local.platformDelay);

  const tracks = [];
  const plan = {tracks, text:'', smooth:true, compress:kind === 'start' && lang.startsWith('ja'),
                contextEdges:false, join:'arrival'};
  const primary = lang.split('-').filter(code => code === 'ja' || code === 'en');
  function addPrimary(language, codes, {delayJoin = false, transferCount = 0} = {}) {
    const en = language === 'en';
    if (!codes?.length || codes.some(id => !clips.has(id))) throw Error('現在の放送に必要な音声が未登録です。');
    const text = codes.map(id => clips.get(id).text).join(en ? ' ' : '');
    plan.text += (plan.text ? '\n' : '') + text;
    const full = catalog.full[language][text];
    if (full) {
      if (clips.get(full)?.text !== text) throw Error('全文音声と原稿が一致しません。');
      codes = [full];
      delayJoin = false;
    }
    if (delayJoin) {
      plan.join = 'delay';
      plan.contextEdges = catalog.service[trainId][location].stem.contextEdges;
    }
    codes.forEach((id, i) => {
      // A full arrival takes precedence over individual transfer sentences.
      if (!en && transferCount && (full || i >= codes.length - transferCount))
        id = connectionVoice(catalog, trainId, id, clips.get(id).text);
      // Delay gain correction is confined to the Japanese three-clip join.
      // Consecutive languages always start a separate paragraph.
      let gapMs = 0;
      if (i === 0) gapMs = tracks.length ? 550 : 0;
      else if (delayJoin) gapMs = 85;
      else if (transferCount && id === catalog.transfer.intro[language]) gapMs = 130;
      else if (transferCount && codes[i-1] === catalog.transfer.intro[language]) gapMs = 200;
      else gapMs = 90;
      tracks.push({id, gapMs, en, roomEdges:delayJoin && plan.contextEdges && room.has(id)});
    });
  }

  const keys = [];
  if (kind === 'arrival') {
    const late = minutes >= arrivalApologyMinutes;
    const base = catalog.arrival[trainId][late ? 'late' : 'normal'];
    keys.push(train.num ? 'arrival.express' : 'arrival.local');
    if (late) keys.push('apology');

    const transfers = [], transferKeys = [];
    for (const target of train.connections) {
      if (local.connections?.[target] === false) continue;
      const next = trains.get(target);
      const n = platform(next, config);
      const side = connectionDirection(train, next, location, n);
      if (!transfers.length) transferKeys.push('connections');
      transferKeys.push('transfer.'+target,'route.'+side+'.'+n);
      transfers.push(catalog.transfer[target+'-'+side+'-'+n]);
    }
    function transferIds(language) {
      if (!transfers.length) return [];
      const ids = [catalog.transfer.intro?.[language], ...transfers.map(pair => pair?.[language])];
      if (ids.some(id => !id)) throw Error('指定の乗り場に対応する乗換音声がありません。');
      return ids;
    }

    // A single language can use the existing full-length arrival with transfers.
    // For multiple languages, finish every arrival before any transfer is read.
    if (!transfers.length || !lang.includes('-')) {
      for (const language of primary)
        addPrimary(language, [...base[language], ...transferIds(language)], {transferCount:transfers.length});
      return addLanguages(catalog, plan, lang, keys.concat(transferKeys));
    }
    for (const language of primary) addPrimary(language, base[language]);
    addLanguages(catalog, plan, lang, keys);
    for (const language of primary)
      addPrimary(language, transferIds(language), {transferCount:transfers.length});
    return addLanguages(catalog, plan, lang, transferKeys);
  }

  if (kind === 'start') {
    keys.push('start.'+trainId, ...delayKeys(catalog,minutes,reason), 'enter.'+location);
  } else if (kind === 'during') keys.push('during.'+trainId,'go.'+location);
  else if (kind === 'soon') keys.push('soon.'+trainId);
  else {
    if (minutes >= 3) keys.push('waited');
    keys.push('attention.'+location,'approach.'+trainId);
  }
  for (const language of primary) {
    const en = language === 'en';
    let codes, delayJoin = false;
    const service = catalog.service[trainId][location];
    if (kind === 'start' && minutes > 0) {
      const notice = catalog.notices[reason]?.[minutes];
      if (!notice?.[language]?.length) {
        throw Error('この遅れ理由と時分の音声は未登録です。時分または理由を選び直してください。');
      }
      if (!en && notice.ja.map(id=>clips.get(id)?.text).join('') !== gateDelayText(minutes,reason))
        throw Error('改札開始の遅れ理由・時分が設定と一致しません。画面を再読み込みしてください。');
      const [lead, end] = service.stem[language];
      codes = [lead, ...notice[language], end];
      delayJoin = !en;
      if (delayJoin && notice.ja.length === 2) plan.delayPair = true;
    } else {
      codes = service[kind === 'approach' && minutes >= 3 ? 'lateApproach' : kind][language];
    }
    addPrimary(language, codes, {delayJoin});
  }
  return addLanguages(catalog,plan,lang,keys);
}
