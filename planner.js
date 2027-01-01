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

export function addLanguages(catalog, plan, lang, keys, temporaryTrain = null) {
  for (const code of lang.split('-')) {
    if (code === 'ja' || code === 'en') continue;
    const clips = catalog.multi?.clips?.[code];
    for (const key of keys) {
      const records = temporaryTrain && key === 'train.'+temporaryTrain.id ?
        [temporaryTrain.extra.titles[code]] : clips?.[key];
      append(plan, code, records, key.startsWith('hour.') || key.startsWith('minute.'));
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

// Use the reviewed free recordings for all expresses on their normal platforms.
// Their spoken platforms are fixed. Never substitute the other direction.
const hakodate = {platform:1, dest:'函館', voice:'c0912b4022a70718',
  clips:{ja:'49b4d97fdde2a0f0', en:'2f59b51967dc07d0', zh:'8bc83288ace94d55', fr:'82f7ee62682ee280', ko:'9dcdf7703364cace', vi:'c57323a7660affcb'}};
const sapporo = {platform:2, dest:'札幌', voice:'467b959cf80cfa3d',
  clips:{ja:'10584278df85cbe6', en:'1cc849a4088604b5', zh:'82d77bfbc04b0a12', fr:'d6447b6c14eee543', ko:'d7080bf8f9f276ab', vi:'562a3c2a89cf3888'}};
export function hasDirection(train) {
  return !!train && !train.terminal && Number.isInteger(train.num) && train.num>0 &&
    ['函館','札幌'].includes(train.dest) && (train.id===train.num+'D'||train.temporary===true);
}

function fixedStationPlan(catalog, key, lang, validate) {
  if (!validLanguage(lang)) throw Error('放送言語を確認してください。');
  const result={tracks:[],text:'',smooth:true,join:'arrival'};
  for(const code of lang.split('-')){
    const item=catalog.deskClips?.[code]?.[key];
    if(!item?.text || !validate(item.text,code))
      throw Error(languages[code]+'の登録内容を確認できません。画面を再読み込みしてください。');
    append(result,code,[item]);
  }
  return result;
}

function directionPlan(catalog, train, location, lang) {
  if (!hasDirection(train)) throw Error('列車と行き先を確認してください。');
  const fixed=train.dest==='函館'?hakodate:sapporo;
  if (location !== fixed.platform) {
    const marker={
      ja:location+'番乗り場の列車は'+train.dest+'行きです。',
      en:'Platform '+location+' is bound for '+(fixed===hakodate?'Hakodate':'Sapporo'),
      zh:'一二三四'[location-1]+'号站台的列车开往'+(fixed===hakodate?'函馆':'札幌'),
      fr:'voie '+['une','deux','trois','quatre'][location-1]+' est à destination de '+(fixed===hakodate?'Hakodate':'Sapporo'),
      ko:'일이삼사'[location-1]+' 번 승강장의 열차는 '+(fixed===hakodate?'하코다테':'삿포로')+'행',
      vi:'sân ga số '+location+' đi '+(fixed===hakodate?'Hakodate':'Sapporo')
    };
    return fixedStationPlan(catalog,'direction.'+fixed.platform+'.'+location,lang,
      (text,code)=>text.includes(marker[code]));
  }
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

// These are fixed crossing warnings. Their track is independent of the selected train.
const freightIds = {1:'2b2bb17404a5918b',2:'f72896ba465bfca0'};
export function freightPlan(catalog,n,mode) {
  if(![1,2].includes(n)||!validLanguage(mode))throw Error('貨物注意放送の乗り場と放送言語を確認してください。');
  const item = catalog.free.find(r=>r.id===freightIds[n]);
  if(!item?.text?.normalize('NFKC').startsWith(n+'番乗り場ご注意ください。貨物列車が通過します。'))
    throw Error('貨物注意放送の乗り場と登録音声が一致しません。');
  const result=freePlan(catalog,item,mode);
  const paragraphs=result.text.normalize('NFKC').split('\n');
  if(paragraphs.length!==mode.split('-').length || paragraphs.some(line=>line.match(/\d+/g)?.join(',')!==String(n)))
    throw Error('貨物注意放送の乗り場番号を照合できません。');
  return result;
}

function indexFor(catalog) {
  if (indices.get(catalog)?.roster !== catalog.trains) {
    indices.set(catalog, {
      roster: catalog.trains,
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

export function temporaryNoticeIssue(catalog,train,c,lang=c.lang){
  if(!train?.temporary)return '';
  const extra=train.extra;
  if(!extra||!validLanguage(lang)||lang.split('-').some(code=>!extra.audio.has(extra.titles?.[code]?.id)))
    return '列車名の音声が必要です。AIRから再度書き出し、列車追加・削除で読み込んでください。';
  const source=extra.cfg;
  if(c.platform!==source.platform||c.delay!==source.delay||c.reason!==source.reason)
    return 'AIRから読み込んだ乗り場・遅れと一致しません。列車データを再度読み込んでください。';
  if(c.reason&&!catalog.reasons.includes(c.reason))
    return 'この理由の音声は未登録です。AIRで登録済みの理由を指定し、再度読み込んでください。';
  return '';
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
      const clip = train.temporary && key === 'train-'+train.id ? train.extra.titles[language] : parts?.[key];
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
  return addLanguages(catalog,{tracks, text:paragraphs.join('\n'), join:'platformDelay'},lang,keys,train.temporary?train:null);
}

// The arrival announcement and its independent repeat both resolve the same
// two whole sentences. The number spoken is today's departure platform.
function urgentRecords(catalog, train, action, n, code) {
  if (!['arrival','departure'].includes(action) || ![1,2,3,4].includes(n))
    throw Error('乗換案内の到着・発車と乗り場を確認してください。');
  const bank = catalog.deskClips?.[code];
  const start = bank?.['rush.'+action+'.'+train.id], end = bank?.['rush.platform.'+n];
  if (!start?.text || !end?.text || !start.id || !end.id)
    throw Error(languages[code]+'のお急ぎの音声が未登録です。画面を再読み込みしてください。');
  const [h,m] = train.time.split(':').map(Number), mm = train.time.slice(3);
  const name = (train.route_prefix||'')+train.dest+'行き'+(train.num?'特急北斗'+train.num+'号':'普通列車');
  const departure = action==='departure';
  const timing = {
    ja:[h+'時'+m+'分発、'+name, departure?'はまもなくの発車です。':'はまもなくの到着です。',n+'番乗り場へお急ぎください。'],
    en:[(h%12||12)+':'+mm+(h<12?' AM':' PM'), departure?'will depart shortly.':'will arrive shortly.', 'Platform '+n+' '],
    zh:[h+'点'+mm+'分',departure?'即将发车。':'即将到站。',n+'号站台'],
    fr:[h+' h '+mm, departure?'va bientôt partir.':'va bientôt entrer en gare.', 'voie '+n+'.'],
    ko:[h+'시 '+m+'분', departure?'곧 출발합니다.':'곧 도착합니다.',n+'번 승강장'],
    vi:[train.time, departure?'sắp khởi hành.':'sắp vào ga.', 'sân ga số '+n+'.']
  }[code];
  if (!timing || !start.text.includes(timing[0]) || !start.text.endsWith(timing[1]) ||
      !end.text.includes(timing[2]) || end.text.match(/[0-9]+/g)?.join(',')!==String(n))
    throw Error('お急ぎ原稿の列車・乗り場が現在の設定と一致しません。');
  return [start,end];
}

export function urgentPlan(catalog, train, action, n, mode) {
  if (!validLanguage(mode)) throw Error('放送言語を確認してください。');
  const plan = {tracks:[], text:'', smooth:true, join:'arrival'};
  for (const code of mode.split('-')) append(plan,code,urgentRecords(catalog,train,action,n,code));
  return plan;
}

// Mixed normal/urgent transfers retain the original order and include one
// introduction per selected language, after all the arrival sections.
function appendTransfers(catalog, plan, source, choices, mode) {
  const {clips} = indexFor(catalog);
  for (const code of mode.split('-')) {
    const primary = code === 'ja' || code === 'en', table = catalog.multi?.clips?.[code];
    const intro = primary ? [clips.get(catalog.transfer.intro[code])] : table?.connections;
    append(plan,code,intro);
    for (const {next,n,side,action} of choices) {
      if (action) append(plan,code,urgentRecords(catalog,next,action,n,code));
      else if (primary) {
        const id = catalog.transfer[next.id+'-'+side+'-'+n]?.[code];
        const actual = code === 'ja' ? connectionVoice(catalog,source,id,clips.get(id)?.text) : id;
        append(plan,code,[clips.get(actual)]);
      } else {
        append(plan,code,table?.['transfer.'+next.id]);
        append(plan,code,table?.['route.'+side+'.'+n]);
      }
    }
  }
  return plan;
}

export function buildPlan(catalog, trainId, kind, config = {}, lang) {
  const {trains, clips, room} = indexFor(catalog);
  const train = trains.get(trainId);
  if (!train || !['start','platformDelay','during','soon','approach','door','arrival','direction'].includes(kind)) {
    throw Error('対象の列車と放送種別を確認してください。');
  }
  if (train.terminal && kind !== 'arrival') throw Error('長万部止まりは到着放送のみです。');

  const local = config[trainId] ?? {};
  const location = platform(train, config);
  const minutes = local.delay ?? 0;
  const reason = local.reason ?? '';
  lang ??= local.lang ?? 'ja';
  if (!validLanguage(lang)) throw Error('放送言語を確認してください。');
  if (train.temporary && kind === 'platformDelay') {
    const issue=temporaryNoticeIssue(catalog,train,local,lang);
    if(issue)throw Error(issue);
  } else if (train.temporary && kind !== 'door' && kind !== 'direction') return train.extra.plan(kind, local, lang);
  if (!Number.isInteger(minutes) || minutes < 0 || minutes > (train.temporary || train.terminal ? 999 : maxDelayMinutes))
    throw Error('遅れ時分を確認してください。');
  if (kind === 'door') {
    if (!train.num || train.terminal) throw Error('停車時間案内は特急列車専用です。');
    return fixedStationPlan(catalog,'door',lang,
      (text,code)=>code!=='ja'||text==='停車時間はわずかとなります。お近くのドアからご乗車ください。');
  }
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
      tracks.push({id, gapMs, en, roomEdges:delayJoin && (plan.contextEdges || i === 1) && room.has(id)});
    });
  }

  const keys = [];
  if (kind === 'arrival') {
    const late = minutes >= arrivalApologyMinutes;
    const base = catalog.arrival[trainId][late ? 'late' : 'normal'];
    keys.push(train.num ? 'arrival.express' : 'arrival.local');
    if (late) keys.push('apology');

    const transfers = [], transferKeys = [], choices = [];
    for (const target of train.connections) {
      if (local.connections?.[target] === false) continue;
      const next = trains.get(target);
      if (!next) continue;
      const n = platform(next, config);
      const side = connectionDirection(train, next, location, n);
      choices.push({next,n,side,action:local.urgency?.[target]});
      if (!transfers.length) transferKeys.push('connections');
      transferKeys.push('transfer.'+target,'route.'+side+'.'+n);
      transfers.push(catalog.transfer[target+'-'+side+'-'+n]);
    }
    if (choices.some(choice=>choice.action)) {
      for (const language of primary) addPrimary(language, base[language]);
      addLanguages(catalog,plan,lang,keys);
      return appendTransfers(catalog,plan,trainId,choices,lang);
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
