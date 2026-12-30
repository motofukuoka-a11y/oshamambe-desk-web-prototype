// WEB notice forms never mutate the train timetable.
(() => {
  'use strict';
  // Pauses before the location, the item and the collection instructions, in ms.
  const lostPauses = {ja:[290,45,70], en:[305,145,180], fr:[160,145,180], ko:[160,70,80]};
  const titles = {cancel:'運休', stop:'運転見合わせ', lost:'忘れ物'};
  const languages = ['ja','en','zh','fr','ko','vi','id'];
  const escape = value => String(value ?? '').replace(/[&<>"']/g,
    c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const check = (ok, message) => {if (!ok) throw Error(message)};
  const unavailable = '原稿または音声の登録を確認できません。再読み込みしてください。';
  function validate(c) {
    check(c?.version === 'notice-1' && languages.every(lang => c.languages?.[lang] && c.clips?.[lang])
      && c.trains?.length && c.trains.every(t => t.id && t.label && !t.terminal)
      && new Set(c.trains.map(t=>t.id)).size === c.trains.length
      && ['reasons','stations','places','items','minutes'].every(k => c[k]?.length), unavailable);
    if (c.arrivals !== undefined || c.places.length !== 3) {
      check(Array.isArray(c.arrivals) && c.arrivals.length
        && c.arrivals.every(t => t.id?.startsWith('terminal-') && t.label?.trim())
        && new Set([...c.trains,...c.arrivals].map(t=>t.id)).size === c.trains.length + c.arrivals.length
        && c.places[3] === 'タクシー車内' && c.places[4] === 'バス車内', unavailable);
    }
    return c;
  }
  function draft(kind) {
    return {kind, trains:[''], reason:'', station:'', extra:false, other:'', status:'', minutes:'',
      near:'', website:false, place:'', aboard:'', item:'', languages:['ja']};
  }
  // Each phrase is chosen once, then resolved in each selected language.
  // AIR independently checks the choices, script and clip order before playback.
  function phrases(c, form, ja) {
    const {kind, trains, reason, station, extra, other, status, minutes, near, website,
           place, aboard, item} = form;
    const validTrain = id => c.trains.some(t => t.id === id && !t.terminal);
    const validIndex = (list, n) => list.some((_, i) => String(i + 1) === n);
    const rows = [];
    const add = (key, gap = 0, comma = false) => rows.push({key, gap, comma});
    const payload = {kind, languages:languages.filter(lang => form.languages.includes(lang))};
    check(Object.hasOwn(titles, kind), unavailable);
    if (kind === 'lost') {
      add('lost');
      if (place === 'train') {
        check(validTrain(aboard) || c.arrivals?.some(t => t.id === aboard), 'お忘れ物のあった列車を選んでください。');
        add('aboard.' + aboard, 160);
        payload.aboard = aboard;
      } else {
        check(validIndex(c.places, place), 'お忘れ物のあった場所を選んでください。');
        add('place.' + place, 160);
      }
      check(validIndex(c.items, item), 'お忘れ物の種類を選んでください。');
      add('item.' + item, 35);
      add('desk', 40);
      Object.assign(payload, {place, item});
    } else {
      check(trains.length && trains.every(validTrain), '対象列車を選んでください。');
      check(new Set(trains).size === trains.length, '同じ列車は複数回指定できません。');
      add('intro');
      trains.forEach((id, i) => {
        const last = i === trains.length - 1, conjunction = i > 0 && (ja ? i === 1 : last);
        if (conjunction) add('and', 30);
        add((last ? 'subject.' : 'train.') + id, i === 0 ? 160 : conjunction ? 10 : 85, i > 0 && !conjunction);
      });
      check(validIndex(c.reasons, reason), '理由を選んでください。');
      add('reason.' + reason, 35);
      Object.assign(payload, {trains:trains.slice(), reason, website});
      if (kind === 'cancel') {
        add('cancel', 30);
      } else {
        check(c.stations.includes(station), '運転を見合わせている駅を選んでください。');
        add('stop.' + station, 30);
        payload.station = station;
      }
      if (extra) {
        check(validTrain(other) && !trains.includes(other), '追加で案内する別の列車を選んでください。');
        check(['delay','hold'].includes(status), '追加列車の運行状況を選んでください。');
        add('also', 185);
        add('subject.' + other, 25);
        payload.extra = {other, status};
        if (status === 'delay') {
          check(c.minutes.some(n => String(n) === minutes), '追加列車の遅れ時分を選んでください。');
          add('delay.' + minutes, 35);
          add('change', 10);
          payload.extra.minutes = minutes;
        } else {
          check(!near || c.stations.includes(near), '駅名を確認してください。');
          add(near ? 'hold.' + near : 'hold', 35);
          add('resume', 35);
          payload.extra.near = near;
        }
      }
      if (website) add('website', 180);
      add(kind === 'cancel' ? 'sorryCancel' : 'sorryDelay', 180);
    }
    check(payload.languages.length, '放送する言語を選んでください。');
    return {rows, payload};
  }
  function compose(c, form) {
    const {rows:ja, payload} = phrases(c, form, true);
    const {rows:other} = phrases(c, form, false);
    const tracks = [], scripts = {};
    for (const lang of payload.languages) {
      const rows = lang === 'ja' ? ja : other;
      const sep = ['ja','zh'].includes(lang) ? '' : ' ';
      let text = '';
      rows.forEach(({key, gap, comma}, i) => {
        const clip = c.clips[lang]?.[key];
        check(clip?.id && clip.text?.trim(), c.languages[lang] + 'の' + unavailable);
        if (form.kind === 'lost' && i > 0) gap = lostPauses[lang]?.[i - 1] ?? gap;
        tracks.push({id:clip.id, language:lang, guardMs:30, gapMs: i === 0 && tracks.length ? 600 : gap});
        if (comma && !/[,、，]$/.test(text)) text += lang === 'ja' ? '、' : lang === 'zh' ? '，' : ',';
        let phrase = clip.text.trim();
        if (/^(train|subject)\./.test(key) && ['en','fr','vi','id'].includes(lang)) {
          const start = /[.!?]$/.test(text);
          phrase = (start ? phrase[0].toUpperCase() : phrase[0].toLowerCase()) + phrase.slice(1);
        }
        text += (i ? sep : '') + phrase;
      });
      scripts[lang] = text;
    }
    const text = Object.values(scripts).join('\n');
    return {notice:true, title:titles[form.kind]+'案内', tracks, text, scripts, payload:{...payload, text, clips:tracks.map(t => t.id)}};
  }

  function checkBox(field, text, on, css='') {
    return `<label class="sn-tick ${css}"><input type="checkbox" data-sn="${field}" ${on ? 'checked' : ''}><span>${escape(text)}</span></label>`;
  }
  const numbered = arr => arr.map((text, i) => [String(i + 1), text]);
  function select(field, title, choices, value, hint='選択してください', grouped=false) {
    const option = ([id, text, disabled]) => `<option value="${escape(id)}" ${value === id ? 'selected' : ''} ${disabled ? 'disabled' : ''}>${escape(text)}</option>`;
    const options = grouped ? choices.map(([label, list]) =>
      `<optgroup label="${escape(label)}">${list.map(option).join('')}</optgroup>`) : choices.map(option);
    const all = grouped ? choices.flatMap(([,list]) => list) : choices;
    const selection = all.find(([id]) => id === value)?.[1];
    const fullLabel = selection?.length > 12 ? '<small class="sn-full">'+escape(selection)+'</small>' : '';
    return `<label class="sn-field"><span>${escape(title)}</span><select data-sn="${field}"><option value="">${escape(hint)}</option>${options.join('')}</select>${fullLabel}</label>`;
  }
  function onboard(c, current) {
    const rows = c.arrivals || [];
    const groups = [['長万部発', c.trains.map(t => [t.id, t.label])]];
    let arrivals = '';
    if (rows.length) {
      groups.unshift(['長万部着（終着）', rows.map(t => [t.id, t.label])]);
      const choices = rows.map(({id, label}) => {
        const [when, from] = label.split('　');
        const origin = from?.split(' ')[0] || '';
        return `<button type="button" data-sn-arrival="${escape(id)}" aria-pressed="${current === id}"
                    aria-label="${escape(label)}"><strong>${escape(when)}</strong><span>${escape(origin)}</span></button>`;
      }).join('');
      arrivals = `<fieldset class="sn-arrivals"><legend>長万部着の普通列車</legend>
        <div>${choices}</div></fieldset>`;
    }
    return arrivals + select('aboard','列車一覧（長万部着・長万部発）',groups,current,'時刻・列車を選択',true);
  }
  function dependentField(c, f) {
    if (f.status === 'hold')
      return select('near','運転見合わせの場所（任意）',c.stations.map(s => [s,s+'駅付近']),f.near,'駅名の案内なし');
    if (f.status === 'delay')
      return select('minutes','遅れ時分',c.minutes.map(n => [String(n),Number(n) ? n+'分' : '遅れ時分の案内なし']),f.minutes);
    return '';
  }
  function fields(c, f) {
    const trainSelect = (name, title, value, used=[]) => select(name, title,
      c.trains.map(t => [t.id, t.label, used.includes(t.id)]), value, '発時刻・行き先・列車を選択');
    const station = (key, title, hint) => select(key,title,c.stations.map(s => [s,s+'駅付近']),f[key],hint);
    if (f.kind === 'lost') {
      return select('place', 'お忘れ物のあった場所', [['train','列車内'],...numbered(c.places)], f.place)
        + (f.place === 'train' ? onboard(c, f.aboard) : '')
        + select('item', 'お忘れ物の種類', numbered(c.items), f.item);
    }
    let html = '';
    f.trains.forEach((id, i) => {
      const used = f.trains.filter((_, j) => i !== j);
      if (f.extra) used.push(f.other);
      html += `<div class="sn-row">${trainSelect('train-'+i, '対象列車 '+(i+1),id,used)}`;
      if (f.trains.length > 1)
        html += `<button type="button" data-sn-remove="${i}" aria-label="対象列車 ${i+1} を外す">外す</button>`;
      html += '</div>';
    });
    if (f.trains.length + Number(f.extra) < c.trains.length) {
      html += checkBox('add', '対象列車を追加（'+(f.trains.length+1)+'本目）', false, 'sn-add');
    }
    html += `<div class="sn-pair">${select('reason','理由',numbered(c.reasons),f.reason)}
      ${f.kind === 'stop' ? station('station','運転見合わせの場所') : ''}</div>`;
    if (f.trains.length === c.trains.length)
      return html + checkBox('website','JR北海道のホームページを案内する',f.website);
    html += '<div class="sn-option">' + checkBox('extra','「なお」に続けて別の列車を案内する',f.extra);
    if (f.extra) {
      html += trainSelect('other','追加で案内する列車',f.other,f.trains)
        + '<div class="sn-pair">'
        + select('status','追加列車の運行状況',[['delay','運転中・きっぷの変更案内'],['hold','運転見合わせ・再開時の案内']], f.status)
        + dependentField(c, f)
        + '</div>';
    }
    return html + '</div>' + checkBox('website','JR北海道のホームページを案内する',f.website);
  }

  // Load only on opening a folder. Unavailable optional assets cannot prevent
  // the desk from booting or block the scheduled announcement loop.
  function create({load, play, context, report, stopPreview, changed = () => {}}) {
    let host, form, catalog, stamp, serial = 0, pending = false;
    async function open(node, kind) {
      if (node === host && kind && form?.kind === kind && stamp === context()) return;
      const rev = ++serial;
      if (host) {
        if (pending) changed();
        host.onchange = host.onclick = null;
        host.style.removeProperty('min-height');
        host.hidden = true;
        host.replaceChildren();
      }
      host = node;
      form = null;
      pending = false;
      if (!host || !kind) return;
      host.hidden = false;
      host.textContent = '案内を読み込んでいます…';
      try {
        catalog = catalog || validate(await load());
        if (rev !== serial || !host.isConnected) return;
        form = draft(kind);
        stamp = context();
        host.onchange = change;
        host.onclick = click;
        render();
      } catch (err) {
        if (rev !== serial) return;
        form = null;
        host.textContent = err.message || unavailable;
        const retry = document.createElement('button');
        retry.type = 'button';
        retry.textContent = '再読み込み';
        retry.onclick = () => open(node, kind);
        host.append(' ',retry);
      }
    }
    function review() {
      const c = catalog, f = form;
      let plan, issue;
      try {plan = compose(c, f)} catch (err) {issue = err.message}
      const scripts = plan && Object.entries(plan.scripts).map(([lang,text]) =>
        `<div><b>${escape(c.languages[lang])}</b><p lang="${lang}">${escape(text)}</p></div>`).join('');
      host.querySelector('.sn-review').innerHTML = `${scripts ? '<h4>放送原稿</h4>'+scripts : ''}
          <p role="status">${escape(issue || '内容を確認し、必要に応じて試聴してください。')}</p>
          <div class="sn-actions"><button type="button" data-sn-action="preview" ${plan && !pending ? '' : 'disabled'}>試聴</button>
          <button type="button" data-sn-action="play" ${plan && !pending ? '' : 'disabled'}>放送</button></div>`;
    }
    function render() {
      const c = catalog, f = form;
      const langs = languages.map(lang => checkBox('lang-'+lang,c.languages[lang],f.languages.includes(lang))).join('');
      host.innerHTML = `<div class="sn-header"><h3>${titles[f.kind]}案内</h3><span>手動・1回</span>
        <button type="button" data-sn-action="reset" aria-label="選択をクリア">クリア</button></div>
        <div class="sn-body"><div class="sn-fields">${fields(c,f)}</div>
        <fieldset class="sn-langs"><legend>放送する言語（表示順）</legend>${langs}</fieldset></div>
        <div class="sn-review"></div>`;
      review();
    }
    // Keep the native picker and its label attached, including while WebKit
    // dismisses the picker. Only dependent controls and the preview can change.
    function updateChoice(input, key) {
      const field = input.closest('.sn-field');
      field.querySelector('.sn-full')?.remove();
      const title = input.value && input.selectedOptions[0]?.text;
      if (title && title.length > 12) {
        const full = document.createElement('small');
        full.className = 'sn-full';
        full.textContent = title;
        field.append(full);
      }
      if (key === 'place') {
        host.querySelector('.sn-arrivals')?.remove();
        host.querySelector('[data-sn="aboard"]')?.closest('.sn-field').remove();
        if (form.place === 'train') field.insertAdjacentHTML('afterend', onboard(catalog, form.aboard));
      }
      if (key === 'aboard') {
        for (const b of host.querySelectorAll('[data-sn-arrival]'))
          b.setAttribute('aria-pressed', String(b.dataset.snArrival === form.aboard));
      }
      if (key.startsWith('train-') || key === 'other') {
        const used = new Set([...form.trains, form.other].filter(Boolean));
        for (const list of host.querySelectorAll('select[data-sn^="train-"],select[data-sn="other"]')) {
          for (const option of list.options)
            option.disabled = option.value !== list.value && used.has(option.value);
        }
      }
      if (key === 'status' || key === 'other') {
        const status = host.querySelector('[data-sn="status"]').closest('.sn-field');
        status.nextElementSibling?.remove();
        status.insertAdjacentHTML('afterend', dependentField(catalog, form));
      }
      review();
    }
    function keyboardFocus(target) {
      if (target && !matchMedia('(any-pointer: coarse)').matches)
        target.focus({preventScroll:true});
    }
    function stale() {
      if (context() === stamp) return false;
      open(host, form.kind);
      report('日付または放送時計が変わりました。内容を選び直してください。');
      return true;
    }
    function change(event) {
      const input = event.target, key = input.dataset.sn;
      if (!key || stale()) return;
      // A shorter preview can move the bottom of the document above the
      // viewport. Reserve only enough space in this form to avoid clamping
      // the scroll position. Recalculate on each edit, never force a scroll.
      const bottom = document.body.getBoundingClientRect().bottom;
      const floor = Math.ceil(host.getBoundingClientRect().height + innerHeight - bottom);
      host.style.minHeight = floor > 0 ? floor + 'px' : '';
      let focus = key;
      if (key === 'add') {
        focus = 'train-' + form.trains.length;
        form.trains.push('');
      } else if (key.startsWith('train-')) {
        form.trains[Number(key.slice(6))] = input.value;
      } else if (key.startsWith('lang-')) {
        const current = new Set(form.languages), lang = key.slice(5);
        if (input.checked) current.add(lang); else current.delete(lang);
        form.languages = [...current];
      } else {
        form[key] = input.type === 'checkbox' ? input.checked : input.value;
        if (key === 'extra') Object.assign(form,{other:'',status:'',minutes:'',near:''});
        if (key === 'status' || key === 'other') Object.assign(form,{minutes:'',near:''});
        if (key === 'place') form.aboard = '';
      }
      serial++;
      pending = false;
      changed();
      if (input.tagName === 'SELECT') updateChoice(input, key);
      else if (key === 'extra' || key === 'add') {
        render();
        keyboardFocus(host.querySelector('[data-sn="'+focus+'"]'));
      } else review();
    }
    async function click(event) {
      const button = event.target.closest('button');
      if (!button || stale()) return;
      if (button.hasAttribute('data-sn-arrival')) {
        const id = button.dataset.snArrival;
        if (form.kind !== 'lost' || form.place !== 'train' ||
            !catalog.arrivals?.some(t => t.id === id) || form.aboard === id) return;
        // The quick choice and the list share one value and one playback guard.
        const roster = host.querySelector('[data-sn="aboard"]');
        roster.value = id;
        roster.dispatchEvent(new Event('change', {bubbles:true}));
        return;
      }
      const action = button.dataset.snAction;
      if (action === 'reset' || button.hasAttribute('data-sn-remove')) {
        if (action === 'reset') {
          host.style.removeProperty('min-height');
          form = draft(form.kind);
        }
        else form.trains.splice(Number(button.dataset.snRemove), 1);
        serial++;
        pending = false;
        changed();
        const i = Math.min(Number(button.dataset.snRemove || 0), form.trains.length - 1);
        render();
        keyboardFocus(host.querySelector('[data-sn="train-'+i+'"]') || host.querySelector('[data-sn="place"]'));
        return;
      }
      if (pending === 'preview' && action === 'preview' && stopPreview) {
        stopPreview();
        return;
      }
      if (pending || !['preview','play'].includes(action)) return;
      const rev = ++serial;
      const valid = () => rev === serial && stamp === context() && host.isConnected && !host.hidden;
      try {
        const plan = compose(catalog,form);
        pending = action;
        host.querySelectorAll('.sn-actions button').forEach(b => {
          const canStop = stopPreview && action === 'preview' && b.dataset.snAction === 'preview';
          b.disabled = !canStop;
          if (canStop) b.textContent = '試聴を停止';
        });
        await play(plan, action === 'preview', valid);
      } catch (err) {
        if (err.name !== 'AbortError') report(err.message || unavailable);
      } finally {
        if (rev === serial) {
          pending = false;
          host.querySelectorAll('.sn-actions button').forEach(b => {
            b.disabled = false;
            if (b.dataset.snAction === 'preview') b.textContent = '試聴';
          });
        }
      }
    }
    return {open};
  }
  globalThis.SpecialNotices = {create, titles, compose, draft, validate};
})();
