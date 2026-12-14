// AIR's active scripts and voice selections are resolved at export time.
// Build each plan afresh so a changed platform can never reuse another plan.
const indices = new WeakMap();
export const arrivalApologyMinutes = 10;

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

function platform(train, config) {
  const n = config[train.id]?.platform ?? train.platform;
  if (!Number.isInteger(n) || n < 1 || n > 4) throw Error('乗り場は1〜4番で選択してください。');
  return n;
}

export function availableDelays(catalog, reason = '') {
  if (reason !== '' && !catalog.reasons.includes(reason)) return [];
  return Object.keys(catalog.notices[reason]).map(Number).sort((a, b) => a - b);
}

export function connectionDirection(from, to, arriving = from.platform, departing = to.platform) {
  if (Boolean(from.num) !== Boolean(to.num)) return 'bridge';
  if (!from.num && ((arriving === 3 && departing === 4) || (arriving === 4 && departing === 3))) return 'opposite';
  return 'direct';
}

export function buildPlan(catalog, trainId, kind, config = {}, lang) {
  const {trains, clips, room} = indexFor(catalog);
  const train = trains.get(trainId);
  if (!train || !['start','during','soon','approach','arrival'].includes(kind)) {
    throw Error('対象の列車と放送種別を確認してください。');
  }
  if (train.terminal && kind !== 'arrival') throw Error('長万部止まりは到着放送のみです。');

  const local = config[trainId] ?? {};
  const location = platform(train, config);
  const minutes = local.delay ?? 0;
  const reason = local.reason ?? '';
  lang ??= local.lang ?? 'ja';
  if (!['ja', 'en', 'ja-en'].includes(lang)) throw Error('放送言語を確認してください。');
  if (!Number.isInteger(minutes) || minutes < 0 || minutes > 999) throw Error('遅れ時分を確認してください。');

  const tracks = [];
  const paragraphs = [];
  const plan = {tracks, smooth:true, compress:kind === 'start' && lang !== 'en',
                contextEdges:false, join:'arrival'};
  for (const language of lang === 'ja-en' ? ['ja', 'en'] : [lang]) {
    const en = language === 'en';
    let codes, delayJoin = false;
    if (kind === 'arrival') {
      const base = catalog.arrival[trainId][minutes >= arrivalApologyMinutes ? 'late' : 'normal'];
      codes = [...base[language]];
      for (const target of train.connections) {
        if (local.connections?.[target] === false) continue;
        const next = trains.get(target);
        const n = platform(next, config);
        const side = connectionDirection(train, next, location, n);
        const transfer = catalog.transfer[`${target}-${side}-${n}`]?.[language];
        if (!transfer) throw Error('指定の乗り場に対応する乗換音声がありません。');
        if (codes.length === 1) codes.push(catalog.transfer.intro[language]);
        codes.push(transfer);
      }
    } else {
      const service = catalog.service[trainId][location];
      if (kind === 'start' && minutes > 0) {
        const notice = catalog.notices[reason]?.[minutes];
        if (!notice?.[language]?.length) {
          throw Error('この遅れ理由と時分の音声は未登録です。時分または理由を選び直してください。');
        }
        const [lead, end] = service.stem[language];
        codes = [lead, ...notice[language], end];
        delayJoin = !en;
      } else {
        codes = service[kind === 'approach' && minutes >= 3 ? 'lateApproach' : kind][language];
      }
    }

    if (!codes?.length || codes.some(id => !clips.has(id))) throw Error('現在の放送に必要な音声が未登録です。');
    const text = codes.map(id => clips.get(id).text).join(en ? ' ' : '');
    paragraphs.push(text);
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
      // Delay gain correction is confined to the Japanese three-clip join.
      // Consecutive languages always start a separate paragraph.
      let gapMs = 0;
      if (i === 0) gapMs = tracks.length ? 550 : 0;
      else if (delayJoin) gapMs = 85;
      else if (kind === 'arrival' && i === 1) gapMs = 130;
      else gapMs = 90;
      tracks.push({id, gapMs, en, roomEdges:delayJoin && plan.contextEdges && room.has(id)});
    });
  }
  plan.text = paragraphs.join('\n');
  return plan;
}
