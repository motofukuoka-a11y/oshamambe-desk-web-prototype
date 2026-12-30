import {availableDelays, delayDuration, maxDelayMinutes, languages, validLanguage, temporaryNoticeIssue} from './planner.js?v=20261216-six-1-r37-11baef0892-c7759662-p5df1f7f';

export const gateWaitTitle='改札お待ちください放送';
const endings={wait:'改札開始までお待ちください',resume:'運転再開時に放送でご案内'};
const missing='改札前の音声が未登録です。画面を再読み込みしてください。';

function options(c){
  return c.gateWait??{mode:'delay',ending:'wait'};
}

// The gate is not yet open. Never use a boarding or transfer announcement
// as a substitute for a missing train, station, delay or language.
export function gateWaitPlan(catalog,train,c){
  if(!train||train.terminal||!catalog.trains.some(t=>t.id===train.id&&!t.terminal))
    throw Error('改札前の案内は発車する列車のみ対象です。');
  if(train.temporary){
    train=catalog.trains.find(t=>t.id===train.id);
    const issue=temporaryNoticeIssue(catalog,train,c);
    if(issue)throw Error(issue);
  }
  const table=catalog.gateWait;
  if(!table?.clips||!Array.isArray(table.stations))throw Error(missing);
  const {mode,station,ending}=options(c);
  if(!['delay','stop'].includes(mode)||!Object.hasOwn(endings,ending))
    throw Error('運行状況と結びの案内を選択してください。');
  const stopped=mode==='stop',reason=stopped?c.gateWait.reason:c.reason;
  if(train.temporary&&reason!==c.reason)throw Error('AIRの登録内容と理由が一致しません。');
  if(reason!==''&&!catalog.reasons.includes(reason))throw Error('遅れ理由を選択してください。');
  if(stopped){
    if(!station||!table.stations.includes(station))throw Error('運転を見合わせている駅を選択してください。');
  }else if(!availableDelays(catalog,reason).includes(c.delay)){
    throw Error('遅れ理由に対応する登録済みの時分を入力してください。');
  }
  if(!validLanguage(c.lang))throw Error('放送言語を確認してください。');
  const tracks=[],lines=[];
  const [h,m]=train.time.split(':').map(Number);
  const title=train.num?'特急北斗'+train.num+'号':'普通列車';
  const expected={
    intro:'お待ちのお客様に列車の遅れをお知らせいたします。',
    train:h+'時'+m+'分発、'+(train.route_prefix||'')+train.dest+'行き'+title+'は、',
    reason:reason+'、',
    status:stopped?'只今、'+station+'駅にて運転を見合わせております。':
      '只今'+delayDuration(c.delay)+'ほど遅れて運転しております。',
    wait:'改札開始までしばらくお待ちください。',
    resume:'運転が再開しましたら放送にてご案内いたしますので、それまでしばらくお待ちください。'
  };
  for(const lang of c.lang.split('-')){
    const ja=lang==='ja',local=table.clips[lang],base=catalog.platformDelay?.[lang];
    const old=(kind,value)=>ja||lang==='en'?
      [base?.[kind+'-'+value]]:catalog.multi?.clips?.[lang]?.[kind+'.'+value];
    const words=[];
    function add(records,part){
      if(!Array.isArray(records)||!records.length||records.some(r=>!r?.id||typeof r.text!=='string'||!r.text.trim()))
        throw Error(languages[lang]+'の'+missing);
      let script=records.map(r=>r.text).join(ja||lang==='zh'?'':' ');
      if(ja&&part==='status'&&!stopped&&script==='只今'+c.delay+'分ほど遅れて運転しております。')
        script=expected.status;
      if(ja&&script!==expected[part])throw Error('改札前の原稿と設定が一致しません。画面を再読み込みしてください。');
      records.forEach(({id},i)=>{
        const first=!words.length&&!i;
        const join=ja&&(part==='reason'||part==='status');
        tracks.push({id,language:lang,gapMs:!tracks.length?0:first?600:join?20:90,guardMs:70});
      });
      words.push(script);
    }
    add(local?.intro,'intro');
    add(train.temporary?[train.extra.titles[lang]]:train.num?old('train',train.id):local?.['train.'+train.id],'train');
    if(ja&&reason)add(old('reason',reason),'reason');
    // A stopped train has no running-time estimate. Do not read its previous
    // late-running notice, even when it is still used by the scheduled gate.
    add(stopped?local?.['stop.'+station]:ja?local?.['delay.'+c.delay]:old('delay',c.delay),'status');
    if(!ja&&reason)add(old('reason',lang==='en'?reason:catalog.reasons.indexOf(reason)+1),'reason');
    add(local?.[ending],ending);
    lines.push(words.join(ja||lang==='zh'?'':' '));
  }
  return {text:lines.join('\n'),tracks};
}

function ranges(minutes){
  const groups=[];
  for(const n of minutes){
    const last=groups.at(-1);
    if(last&&last[1]===n-1)last[1]=n;
    else groups.push([n,n]);
  }
  return groups.map(([a,b])=>(a===b?a:a+'〜'+b)+'分').join('、');
}

export function makeGateWait({catalog,assets,icon=()=>'',btn,opt,esc,modal,close,apply}){
  function card(t,c){
    if(t.terminal)return '';
    const settings=options(c),stopped=settings.mode==='stop';
    const issue=temporaryNoticeIssue(catalog,t,c);
    const blocked=t.temporary&&!stopped&&!availableDelays(catalog,c.reason).includes(c.delay);
    const ready=!issue&&!blocked&&(stopped||c.delay>0);
    const help=issue||(t.temporary?'AIRで登録済みの遅れ時分を設定して再度読み込むか、案内設定で見合わせ駅を選択してください。':
      '案内設定で遅れ時分または運転見合わせ駅を指定してください。');
    const reason=stopped?settings.reason:c.reason;
    const state=stopped?settings.station+'駅で運転見合わせ':delayDuration(c.delay)+'遅れ';
    const actions=[['script','原稿','text','plain'],['preview','試聴','phones',''],['play','放送','play','play']];
    return `<div class="action gateWait" data-stage="gateWait">
      <div class="gwTitle"><strong>${icon('hourglass')}${gateWaitTitle}</strong><small>随時</small>
        ${btn('gateSettings','案内設定','settings','gwSettings','aria-haspopup="dialog"'+(issue?' disabled':''))}</div>
      <div class="buttonRow">${actions.map(([action,label,icon,style])=>btn(action,label,icon,style,
        'data-kind="gateWait" aria-label="'+gateWaitTitle+'の'+label+'"'+(ready?'':' disabled'))).join('')}</div>
      <small class="gwStatus">${ready?'<b>'+esc(state)+'</b>　'+(reason?esc(reason)+' ／ ':'')+endings[settings.ending]:
        esc(help)}</small>
      ${stopped?'<small class="gwWarning">自動放送は設定どおりに動作します。改札開始時刻と自動設定をご確認ください。</small>':''}
    </div>`;
  }

  function edit(t,c){
    if(t.terminal||!Array.isArray(catalog.gateWait?.stations))throw Error(missing);
    const issue=temporaryNoticeIssue(catalog,t,c);
    if(issue)throw Error(issue);
    const settings=options(c),held=settings.mode==='stop';
    modal(gateWaitTitle,`<p class="dialogTrain">${esc(t.label)}</p>
      <div id="gwForm">
        <div class="gwOptions">
          <label>運行状況<select id="gwMode" autocomplete="off">
            ${opt('delay','遅れて運転',settings.mode)}${opt('stop','運転見合わせ',settings.mode)}
          </select></label>
          <label>遅れ（分）<input id="gwDelay" type="number" step="1" min="1" max="${maxDelayMinutes}" inputmode="numeric" required autocomplete="off" value="${c.delay||''}" aria-describedby="gwRange"></label>
          <label>見合わせ駅<select id="gwStation" autocomplete="off" required>
            ${opt('','駅を選択',settings.station||'')}${catalog.gateWait.stations.map(n=>opt(n,n+'駅',settings.station)).join('')}
          </select></label>
        </div>
        <label>遅れ理由<select id="gwReason" autocomplete="off">
          ${['',...catalog.reasons].map(r=>opt(r,r||'理由なし',held?settings.reason:c.reason)).join('')}
        </select></label>
        <p class="note" id="gwRange"></p>
        <label>結びの案内<select id="gwEnd" autocomplete="off">
          ${Object.entries(endings).map(([key,label])=>opt(key,label,settings.ending)).join('')}
        </select></label>
        <p class="note" id="gwScope"></p>
        <p class="amber">改札開始時刻と自動放送の設定は変わりません。</p>
        <p class="error" role="alert" id="gwError"></p>
        <div class="end">${btn('close','キャンセル')}<button type="button" class="primary" id="gwApply">設定を反映</button></div>
      </div>`);
    const el=id=>document.getElementById('gw'+id);
    function read(){
      const mode=el('Mode').value,stop=mode==='stop',ending=el('End').value,reason=el('Reason').value;
      const next={...c,gateWait:{mode,ending}};
      if(stop){
        Object.assign(next.gateWait,{reason:t.temporary?c.reason:reason,station:el('Station').value});
      }else if(!t.temporary){
        next.delay=el('Delay').valueAsNumber;
        next.reason=reason;
        if(next.delay!==c.delay||reason!==c.reason)delete next.platformDelay;
      }
      return next;
    }
    function validate(){
      const next=read(),stop=next.gateWait.mode==='stop';
      el('Delay').parentElement.hidden=stop;
      el('Delay').disabled=stop||!!t.temporary;
      el('Reason').disabled=!!t.temporary;
      el('Station').disabled=el('Station').parentElement.hidden=!stop;
      el('Range').hidden=stop;
      if(!stop)el('Range').textContent='登録済みの遅れ時分　'+ranges(availableDelays(catalog,next.reason));
      el('Scope').textContent=t.temporary?
        '遅れ時分と理由はAIRの登録内容を使います。運転見合わせを選ぶと遅れ時分は読み上げません。見合わせ設定は再読み込みで解除されます。':stop?
        '見合わせ駅と理由はこの案内だけに使い、遅れ時分は読み上げません。見合わせ設定は再読み込みで解除されます。':
        '遅れ時分と理由はこの列車のほかの放送にも反映します。';
      try{
        const p=gateWaitPlan(catalog,t,next);
        if(p.tracks.some(x=>!Object.hasOwn(assets,x.id)&&!t.extra?.audio.has(x.id)))throw Error(missing);
        el('Error').textContent='';
        el('Apply').disabled=false;
        return next;
      }catch(e){
        el('Apply').disabled=true;
        el('Error').textContent=(!stop&&el('Delay').value==='')||(stop&&!el('Station').value)?'':e.message;
      }
    }
    el('Form').oninput=validate;
    el('Mode').onchange=()=>{
      const stop=el('Mode').value==='stop';
      el('End').value=stop?'resume':'wait';
      // Never copy a suspension-only reason into a live timetable by switching modes.
      el('Reason').value=stop&&held?settings.reason:c.reason;
      validate();
    };
    el('Form').onchange=validate;
    el('Apply').onclick=()=>{
      const next=validate();
      if(next){close();apply(t,next)}
    };
    validate();
  }
  return {card,edit};
}
