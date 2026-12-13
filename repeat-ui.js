// A route belongs to a single originating train and, for a transfer, one
// outbound train. Neither the selected tab nor the arrival checkboxes own it.
export function makeRepeats({trains,table,assets,getConfig,player,sound,pulse,available,lock,releaseIdle,
                             keepAwake,deadline,abortPending,modal,close,esc,btn,langTag,showError,warn}){
  const routes=new Map();
  let timer,alarm=Infinity;
  const bar=document.getElementById('repeatRunning');
  const label=r=>r.target?'乗換繰り返し':'改札繰り返し';
  const describe=r=>(r.target?r.from.time+' → ':'')+r.to.label+' ／ '+label(r);
  const auto=()=>[...routes.values()].some(r=>r.job);
  const getRoute=(from,target)=>{
    const key=from.id+'/'+(target||'gate');
    if(!routes.has(key))routes.set(key,{key,from,target,to:target?trains.get(target):from,enabled:false,seconds:10,job:null});
    return routes.get(key);
  };
  function plan(r){
    const c=getConfig(),n=c[r.to.id].platform,language=c[r.from.id].lang;
    const pair=table?.[r.target?'transfer':'gate']?.[r.to.id]?.[n];
    const platformMatches=(text,pattern)=>{
      const numbers=[...(text||'').matchAll(pattern)];
      return numbers.length===1&&numbers[0][1]===String(n);
    };
    if(!platformMatches(pair?.ja?.text,/(\d+)番乗り場/g)||!platformMatches(pair?.en?.text,/\bPlatform\s+(\d+)\b/g))
      throw Error('原稿の乗り場番号を確認できないため、繰り返し放送を中止しました。');
    const languages=language==='ja-en'?['ja','en']:[language];
    const tracks=languages.map((lang,i)=>{
      const record=pair?.[lang];
      if(!record?.text||!assets[record.id])throw Error('この列車・乗り場の繰り返し音声を読み込めません。画面を再読み込みしてください。');
      return {id:record.id,gapMs:i?550:0,en:lang==='en'};
    });
    return {tracks,text:languages.map(lang=>pair[lang].text).join('\n'),smooth:true,join:'arrival'};
  }

  function status(r){
    const job=r.job;
    if(!job)return r.enabled?'「放送」で繰り返し開始':'1回のみ';
    if(job.phase==='playing')return '放送中';
    if(job.phase==='scheduled')return '定時放送を優先';
    if(job.phase==='loading')return '音声を準備中';
    const remaining=Math.ceil((job.due-performance.now())/1000);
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
    const signature=active.map(r=>r.key).join(',');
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
  function reset(clearSettings=false){
    for(const r of routes.values()){
      r.enabled=false;
      r.job=null;
      if(clearSettings)r.seconds=10;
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
      const duration=await player.preload(p);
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
  return {card,plan,change,action,paint,tick,reset,auto};
}
