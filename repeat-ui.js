import {urgentPlan,validLanguage,addLanguages,delayKeys,gateDelayText,maxDelayMinutes,connectionVoice} from './planner.js?v=20261216-six-1-r37-11baef0892-c7759662-p5df1f7f';

// A route belongs to a single originating train and, for a transfer, one
// outbound train. Neither the selected tab nor the arrival checkboxes own it.
export function makeRepeats({trains,table,assets,catalog,getConfig,player,sound,pulse,available,lock,releaseIdle,
                             keepAwake,deadline,abortPending,modal,close,esc,btn,langTag,showError,warn}){
  const routes=new Map();
  // A tab opened during deployment may still have the previous entry script.
  // Keep the ordinary timetable available until the repeat catalog is ready.
  const scripts=new Map(catalog?.materials?.map(m=>[m.id,m.text]));
  let timer,alarm=Infinity;
  const bar=document.getElementById('repeatRunning');
  const label=r=>{
    if(!r.target)return '改札繰り返し';
    const action=getConfig()[r.from.id]?.urgency?.[r.target];
    return action?'お急ぎ（'+(action==='arrival'?'到着':'発車')+'）':'乗換繰り返し';
  };
  const describe=r=>(r.target?r.from.time+' → ':'')+r.to.label+' ／ '+label(r);
  const auto=()=>[...routes.values()].some(r=>r.job);
  const getRoute=(from,target)=>{
    const key=from.id+'/'+(target||'gate');
    if(!routes.has(key))routes.set(key,{key,from,target,to:target?trains.get(target):from,enabled:false,seconds:10,job:null});
    return routes.get(key);
  };
  function delayNotice(minutes,reason){
    const notice=table.notices?.[reason]?.[minutes];
    const original=catalog.notices[reason]?.[minutes];
    if(!original||!Array.isArray(notice?.ja)||![1,2].includes(notice.ja.length)||notice.ja.length!==original.ja?.length||!Array.isArray(notice.en)
       ||notice.en.length!==original.en.length||notice.en.length!==(reason?2:1))
      throw Error('この遅れ理由・時分の繰り返し音声が未登録です。設定を確認してください。');
    // Only the Japanese lead-in changes. English reuses the start announcement's
    // exact minute and cause recordings, in the same order.
    const start=original.ja.map(id=>scripts.get(id));
    const text='現在列車は、'+start.join('').replace(/^列車は(?:現在|、)/,'');
    if(start.some(t=>!t)||start.join('')!==gateDelayText(minutes,reason)||notice.ja.map(r=>r?.text).join('')!==text||
       (start.length===2&&(notice.ja[1]?.id!==original.ja[1]||notice.ja[1]?.text!==start[1]))||
       notice.en.some((record,i)=>
        record?.id!==original.en[i]||record.text!==scripts.get(record.id)))
      throw Error('繰り返し案内の遅れ理由・時分が改札開始の原稿と一致しません。');
    return notice;
  }
  function plan(r){
    if(!table||!catalog)throw Error('繰り返し音声の目録を取得できません。再読み込みしてください。');
    if(!trains.has(r.from.id)||!trains.has(r.to.id)||
        (r.target&&!trains.get(r.from.id).connections.includes(r.target)))
      throw Error('運休または本日の対象外の列車です。');
    const c=getConfig(),to=r.to,n=c[to.id].platform,language=c[r.from.id].lang;
    if(to.terminal||(r.target&&!r.from.connections.includes(to.id))||!validLanguage(language))
      throw Error('繰り返し放送の対象列車と言語を確認してください。');
    if(![1,2,3,4].includes(n))throw Error('乗り場は1〜4番で選択してください。');
    if(to.temporary&&!r.target)return to.extra.plan('gate',c[to.id],language);
    const urgency=r.target&&c[r.from.id].urgency?.[r.target];
    if(urgency){
      const urgent=urgentPlan(catalog,to,urgency,n,language);
      if(urgent.tracks.some(track=>!Object.hasOwn(assets,track.id)))
        throw Error('お急ぎ音声が未登録です。画面を再読み込みしてください。');
      return urgent;
    }
    const pair=table[r.target?'transfer':'gate']?.[to.id]?.[n];
    // Keep the scheduled departure time even after a gate time change or delay.
    const [h,m]=to.time.split(':').map(Number);
    const name=(to.route_prefix||'')+to.dest+'行き'+(to.num?'特急北斗'+to.num+'号':'普通列車');
    const title=`繰り返しご案内いたします。${h}時${m}分発、${name}`;
    const ja=title+(r.target?`は、${n}番乗り場からのお乗り換えです。`:
      `、只今改札中です。ご利用のお客様は${n}番乗り場へおいでください。`);
    const start=scripts.get(catalog.service[to.id]?.[n]?.stem?.en?.[0]);
    const enName=start?.replace(/^Boarding is now open for the /,'').replace(/\.$/,'');
    const en=r.target?`Once again, passengers transferring to the ${enName}, please proceed to Platform ${n}.`:
      `Once again, boarding is in progress for the ${enName}. Please proceed to Platform ${n}.`;
    if(!start||pair?.ja?.text!==ja||pair?.en?.text!==en)
      throw Error('繰り返し原稿の列車または乗り場番号が設定と一致しません。画面を再読み込みしてください。');
    const minutes=r.target?0:c[to.id].delay;
    if(!Number.isInteger(minutes)||minutes<0||minutes>maxDelayMinutes)throw Error('遅れ時分を確認してください。');
    const notice=minutes?delayNotice(minutes,c[to.id].reason??''):null;
    const tracks=[],paragraphs=[];
    for(const lang of language.split('-').filter(code=>code==='ja'||code==='en')){
      const en=lang==='en',separator=en?' ':'';
      let parts=[pair[lang]];
      if(notice){
        const lead=table.gate_lead?.[to.id]?.[lang],end=table.gate_end?.[n]?.[lang];
        if(!lead?.text||!end?.text||lead.text+separator+end.text!==pair[lang].text)
          throw Error('遅延時の繰り返し音声が列車・乗り場の原稿と一致しません。');
        parts=[lead,...notice[lang],end];
      }
      parts.forEach((record,i)=>{
        const id=r.target&&!en?connectionVoice(catalog,r.from.id,record?.id,record?.text):record?.id;
        if(!record?.text||!Object.hasOwn(assets,id)||!assets[id])
          throw Error('この列車・乗り場の繰り返し音声を読み込めません。画面を再読み込みしてください。');
        const continuation=!en && notice?.ja.length===2 && i===2;
        tracks.push({id,gapMs:continuation?0:i?90:tracks.length?550:0,en});
      });
      paragraphs.push(parts.map(record=>record.text).join(separator));
    }
    const keys=['again',(r.target?'transfer.':'during.')+to.id,
      ...delayKeys(catalog,minutes,c[to.id].reason??''),'go.'+n];
    const result=addLanguages(catalog,{tracks,text:paragraphs.join('\n'),smooth:true,join:'arrival'},language,keys);
    if(result.tracks.some(track=>!Object.hasOwn(assets,track.id)))
      throw Error('繰り返し音声が未登録です。画面を再読み込みしてください。');
    return result;
  }

  function status(r){
    const job=r.job;
    if(!job)return r.enabled?'「放送」で繰り返し開始':'1回のみ';
    if(job.phase==='playing')return '放送中';
    if(job.phase==='scheduled')return '定時放送を優先';
    if(job.phase==='loading')return '音声を準備中';
    const remaining=Math.ceil((job.due-performance.now())/1000);
    if(job.failures)return remaining>0?'読込再試行まで '+remaining+' 秒':'読込再試行待ち';
    return remaining>0?'次回まで '+remaining+' 秒':'ほかの放送を待機中';
  }
  function card(from,target=null){
    const r=getRoute(from,target),full=esc(describe(r));
    const attrs='data-repeat-key="'+esc(r.key)+'"';
    const controls=[['script','原稿','text','plain'],['preview','試聴','phones',''],['play','放送','play','play']];
    return `<div class="action repeatCard ${target?'repeatTransfer':''}" ${attrs}>
      <div class="repeatHeading"><strong>${label(r)}</strong>
      <label class="toggle"><input type="checkbox" data-repeat-auto ${r.enabled?'checked':''} aria-label="${full}の自動繰り返し"><i></i>自動</label></div>
      <div class="repeatInterval"><span>終了後</span>
        <label><input type="number" inputmode="numeric" min="0" max="99" step="1" value="${Math.floor(r.seconds/60)}" data-repeat-minutes aria-label="${full}の間隔（分）">分</label>
        <label><input type="number" inputmode="numeric" min="0" max="59" step="1" value="${r.seconds%60}" data-repeat-seconds aria-label="${full}の間隔（秒）">秒</label>
      </div>
      <div class="buttonRow">${controls.map(([a,text,ic,style])=>btn('repeat',text,ic,style,
        'data-repeat-action="'+a+'" aria-label="'+full+'の'+text+'"'+(a==='play'&&r.job?' disabled':''))).join('')}</div>
      <small data-repeat-state>${status(r)}</small>
    </div>`;
  }

  // Wake the existing scheduler at the nearest future due time. The normal
  // clock still handles timetable priority, date changes, and busy retries.
  function schedule(active){
    const now=performance.now();
    let next=Infinity;
    for(const {job} of active){
      if(job.phase==='waiting'&&job.due>now)next=Math.min(next,job.due);
    }
    if(next===alarm)return;
    clearTimeout(timer);
    alarm=next;
    if(Number.isFinite(next)){
      timer=setTimeout(()=>{alarm=Infinity;pulse()},Math.ceil(next-now));
    }
  }

  function paint(){
    document.querySelectorAll('.repeatCard').forEach(el=>{
      const r=routes.get(el.dataset.repeatKey);
      if(!r)return;
      el.querySelector('[data-repeat-auto]').checked=r.enabled;
      el.querySelector('[data-repeat-action="play"]').disabled=!!r.job;
      el.classList.toggle('repeatLive',!!r.job);
      const node=el.querySelector('[data-repeat-state]'),value=status(r);
      if(node.textContent!==value)node.textContent=value;
    });
    const active=[...routes.values()].filter(r=>r.job);
    schedule(active);
    bar.hidden=!active.length;
    const signature=active.map(r=>r.key+'-'+label(r)).join(',');
    if(signature!==bar.dataset.signature){
      bar.dataset.signature=signature;
      bar.innerHTML=active.map(r=>`<div><span>${esc(describe(r))}</span><strong data-repeat-countdown></strong>
        ${btn('repeat','自動 OFF','','stop','data-repeat-off="'+esc(r.key)+'" aria-label="'+esc(describe(r))+'の自動繰り返しをオフ"')}</div>`).join('');
    }
    bar.querySelectorAll('[data-repeat-countdown]').forEach((node,i)=>{
      const msg=status(active[i]);
      if(node.textContent!==msg)node.textContent=msg;
    });
  }

  function disable(r){
    // OFF removes the pending job, but a spoken sentence is allowed to finish.
    const pending=r.job;
    r.enabled=false;
    r.job=null;
    if(pending)abortPending(pending);
    releaseIdle();
    paint();
  }
  function prune(){
    for(const [key,r] of routes){
      const from=trains.get(r.from.id),to=trains.get(r.to.id);
      if(!from||!to||(r.target&&!from.connections.includes(r.target))){
        disable(r);
        routes.delete(key);
      }else{
        r.from=from;
        r.to=to;
      }
    }
    paint();
  }
  const intervals=()=>new Map([...routes].map(([id,r])=>[id,r.seconds]));
  function reset(clearSettings=false,prior=null){
    for(const r of routes.values()){
      r.enabled=false;
      r.job=null;
      if(clearSettings)r.seconds=prior?.get(r.key)??10;
    }
    releaseIdle();
    paint();
  }
  function setIntervalFields(el,r){
    const m=el.querySelector('[data-repeat-minutes]'),s=el.querySelector('[data-repeat-seconds]');
    const minutes=m.valueAsNumber,seconds=s.valueAsNumber;
    if(!Number.isInteger(minutes)||minutes<0||minutes>99||!Number.isInteger(seconds)||seconds<0||seconds>59||minutes+seconds<1){
      m.value=Math.floor(r.seconds/60);s.value=r.seconds%60;
      throw Error('間隔は1秒以上です。分は0〜99、秒は0〜59で入力してください。');
    }
    r.seconds=60*minutes+seconds;
    if(r.job?.lastEnd!=null&&['waiting','scheduled'].includes(r.job.phase)){
      r.job.due=r.job.lastEnd+r.seconds*1000;
      r.job.phase='waiting';
    }
  }
  function change(input){
    const el=input.closest('.repeatCard');
    if(!el)return;
    const r=routes.get(el.dataset.repeatKey);
    if(input.hasAttribute('data-repeat-auto')&&!input.checked){disable(r);return}
    try{
      setIntervalFields(el,r);
      if(input.hasAttribute('data-repeat-auto'))r.enabled=true;
    }catch(err){showError(err)}
    paint();
  }

  // Repeats reuse the dashboard tick and the same audio element as train and
  // free broadcasts. Preload without reserving the player: a scheduled event
  // may become due while the network is slow.
  async function dispatch(r,job){
    job.phase='loading';paint();
    try{
      const p=plan(r);
      const signature=JSON.stringify(p);
      if(job.loaded===signature&&job.duration/player.rate*1000+1000>=deadline()){
        job.phase='scheduled';return;
      }
      let duration;
      try{
        duration=await player.preload(p);
      }catch(error){
        // No playback was requested. Only retry this preflight, never an
        // interrupted sentence. An OFF, stop, day or clock change drops the job.
        if(r.job!==job)return;
        job.failures=(job.failures||0)+1;
        if(job.failures>3)throw error;
        job.phase='waiting';job.lastEnd=null;
        job.due=performance.now()+2000*2**(job.failures-1);
        return;
      }
      job.failures=0;
      job.loaded=signature;job.duration=duration;
      if(r.job!==job)return;
      if(!available()||JSON.stringify(plan(r))!==signature){
        job.phase='waiting';return;
      }
      if(duration/player.rate*1000+1000>=deadline()){
        job.phase='scheduled';return;
      }
      job.phase='playing';paint();
      try{
        await sound(p,'繰り返し ｜ '+describe(r),true,{repeat:r,repeatJob:job});
      }catch(error){
        // A changed route invalidates the old recording immediately. Treat
        // this interruption as the end of the run, provided it is still armed.
        if(error.name!=='AbortError'||!job.changed)throw error;
        job.changed=false;
      }
      if(r.job!==job)return;
      job.lastEnd=performance.now();
      job.due=job.lastEnd+r.seconds*1000;
      job.phase='waiting';
    }catch(error){
      if(r.job===job){
        disable(r);
        warn(describe(r)+'の繰り返しを停止しました。'+(error.name==='AbortError'?'変更後の内容を確認して再開してください。':error.message));
      }
    }finally{paint()}
  }
  function tick(){
    if(!available())return;
    const due=performance.now(),list=[...routes.values()].filter(r=>r.job);
    if(list.some(r=>r.job.phase==='loading'||r.job.phase==='playing'))return;
    const first=list.filter(r=>r.job.due<=due).sort((a,b)=>a.job.due-b.job.due)[0];
    if(first)void dispatch(first,first.job);
  }
  async function action(button){
    if(button.dataset.repeatOff){disable(routes.get(button.dataset.repeatOff));return}
    const card=button.closest('[data-repeat-key]');
    const r=routes.get(card.dataset.repeatKey);
    const what=button.dataset.repeatAction;
    const p=plan(r);
    if(what==='script'){
      modal(label(r)+' ／ '+langTag(getConfig()[r.from.id].lang),
        `<p class="dialogTrain">${esc(r.to.label)} ・ ${getConfig()[r.to.id].platform}番</p>
        <p class="transcript">${esc(p.text)}</p><div class="end">
        ${btn('repeat','試聴','phones','','data-repeat-action="preview" data-repeat-key="'+esc(r.key)+'"')}
        ${btn('close','閉じる','','primary')}</div>`);
      return;
    }
    if(what==='preview'){
      close();
      return sound(p,'試聴 ｜ '+describe(r),false,{repeat:r});
    }
    if(what!=='play'||r.job)return;
    setIntervalFields(card,r);
    if(!available())throw Error('ほかの放送が終了してから操作してください。');
    if(!r.enabled)return sound(p,'手動 ｜ '+describe(r),false,{repeat:r});
    const job=r.job={phase:'loading',due:performance.now()};
    paint();
    try{
      await player.unlock();
      if(r.job!==job)return;
      await lock();
      if(r.job!==job)return;
      keepAwake();
      await dispatch(r,job);
    }catch(error){
      if(r.job===job){disable(r);throw error}
    }finally{releaseIdle()}
  }
  return {card,plan,change,action,paint,tick,reset,prune,auto,intervals};
}
