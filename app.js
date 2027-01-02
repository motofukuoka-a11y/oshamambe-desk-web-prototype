import {activeRoster,readTemporary,expireTemporary,keepTemporary,loadTemporary} from './train-ops.js?v=20261216-six-1-r48-5d329aad3379';
import {Player} from './player.js?v=20261216-six-1-r48-5d329aad3379';
import {makeRepeats} from './repeat-ui.js?v=20261216-six-1-r48-5d329aad3379';
import {kinds,labels,jst,dayKey,defaults,gateTimes,timetable,SessionQueue,windowMs,minuteStart} from './schedule.js?v=20261216-six-1-r48-5d329aad3379';
import {buildPlan,temporaryNoticeIssue,availableDelays,maxDelayMinutes,connectionDirection,arrivalApologyMinutes,languages,validLanguage,freeVoiceLabels,validFreeLanguage,freePlan,freightPlan,hasDirection} from './planner.js?v=20261216-six-1-r48-5d329aad3379';
import {gateWaitPlan,gateWaitTitle,makeGateWait} from './gate-wait.js?v=20261216-six-1-r48-5d329aad3379';
import {icon} from './icons.js?v=20261216-six-1-r48-5d329aad3379';
const previousFreeIds={"247d2e54c6918473": "af3d4e60b59ba2a7", "af3d4e60b59ba2a7": "58b32fe6194dcaff", "3f1fd87e59478777": "b5be51675189045a", "541aac9a61238c4c": "ecef4531551088f4", "2b2bb17404a5918b": "0102fd77782c3c1a", "f72896ba465bfca0": "d4f4019b98bbebdb", "0063ea047db207e4": "61ebbe8011f3723e", "192a5166789dff7e": "07a14813991b2c63", "894ec7bc5386f2af": "eba1f93df9874e3d", "cad01334b5bd9692": "a23cd5f649cec6cc", "46c081fec86b9eb2": "95e934075bd97022", "78b89853d96181ef": "83550d0cd6f16ad6", "4dc4d95999e3d089": "de802fe27f5dfad2", "3955ef7f8ef8ae84": "a397f9905a52e60b", "6853f65447192d02": "cb0ec35ca345e08b", "60135752f26a1399": "837a8f8992831a34", "752f856727232c8c": "60135752f26a1399", "a1c8d11c716bb501": "541aac9a61238c4c", "b4647bbe6c65f1af": "0063ea047db207e4", "699dc2a70d6fa2ec": "192a5166789dff7e", "05a3732c73653782": "78b89853d96181ef", "4d0d4a4aec9e8e51": "4dc4d95999e3d089", "d187a7128aa83aef": "894ec7bc5386f2af", "f534379c2bc3e156": "5564f5c046d58bfb", "9f8268125875f6b8": "dccaa5c4bf78a32c", "4dfcb49c274de37d": "26106fdc861ae31c", "84856e3bf6a74640": "3955ef7f8ef8ae84", "6da003aaf7729ada": "3f1fd87e59478777", "8044111dc17b3950": "6601ddd38f6efb9f", "95b3a8557602185b": "6853f65447192d02", "46005728b96af37b": "752f856727232c8c", "35165a17cedf82c8": "a1c8d11c716bb501", "32f845ea65b05536": "b4647bbe6c65f1af", "2dbe0d54e8415c4a": "699dc2a70d6fa2ec", "241cf0c2fb20e8e8": "05a3732c73653782", "78a794d48015dd32": "4d0d4a4aec9e8e51", "ea7b887553b00651": "d187a7128aa83aef", "d0c1616b1f44291d": "f534379c2bc3e156", "3470fda6ec85bde9": "9f8268125875f6b8", "d66a7147389c7d84": "4dfcb49c274de37d", "b81b08223a05e641": "84856e3bf6a74640", "0a81e23ae9372e64": "6da003aaf7729ada", "b636f86c60686bdb": "8044111dc17b3950", "6a9179c767003157": "95b3a8557602185b", "d6c129f7136bdd17": "46005728b96af37b", "dacce1724092bcc5": "b636f86c60686bdb", "f81a0bae6d298cca": "0a81e23ae9372e64", "fd2423452ddb9935": "35165a17cedf82c8", "5738f4f02c783113": "3470fda6ec85bde9", "346acf56642e0c59": "ea7b887553b00651", "3a983437bc829af1": "d0c1616b1f44291d", "0a6fe7c5781afb1d": "78a794d48015dd32", "8e7b956aeb0a8161": "241cf0c2fb20e8e8", "e48a40f5da0d9f50": "d6c129f7136bdd17", "0dd86ab0deadeb44": "fd2423452ddb9935", "1f0de3662b4bf676": "32f845ea65b05536", "762b208370da80eb": "2dbe0d54e8415c4a", "8f60e2f6759c80a4": "8e7b956aeb0a8161", "debb59d92e047478": "0a6fe7c5781afb1d", "3f4282f09cbcbab4": "346acf56642e0c59", "44b8c216bea05656": "3a983437bc829af1", "fa1313893e729b8f": "5738f4f02c783113", "abb92b930f3c800b": "d66a7147389c7d84", "3b8994cdde747706": "b81b08223a05e641", "c0912b4022a70718": "cad01334b5bd9692", "467b959cf80cfa3d": "46c081fec86b9eb2", "383d2f656d9838eb": "f81a0bae6d298cca", "4e409b0e747a0b5d": "dacce1724092bcc5", "67e81067867b310a": "6a9179c767003157", "80eb889dc3359ca9": "e48a40f5da0d9f50", "466a0ae7af925398": "67e81067867b310a", "8bb7619e37e31d17": "466a0ae7af925398"};
const $=id=>document.getElementById(id);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const btn=(act,txt,ic='',cls='',attrs='')=>`<button type="button" data-do="${act}" class="${cls}" ${attrs}>${ic?icon(ic):''}${txt}</button>`;
const opt=(v,s,k)=>`<option value="${esc(v)}" ${v===k?'selected':''}>${esc(s)}</option>`;
const views={desk:'放送卓',time:'放送予定',mic:'自由放送',wave:'音声素材'};
const langTag=k=>validFreeLanguage(k)?k.split('-').map(code=>freeVoiceLabels[code]).join(' → '):'音声';
const mmss=s=>String(Math.floor((s||0)/60))+':'+String(Math.floor((s||0)%60)).padStart(2,'0');
const route=t=>t.terminal?t.origin+'発 長万部止まり':t.dest+'行き';
const service=t=>t.num?'特急北斗'+t.num+'号':'普通列車';
const short=t=>t.time+(t.terminal?'着 ':'発 ')+service(t)+' '+route(t);
const platOpt=n=>[1,2,3,4].map(x=>opt(x,x+'番',n)).join('');
const selected=(v,w)=>v===w?'active':'';
const sessionKey='osh-web-desk.1.'+location.pathname.replace(/index\.html$/,'');
let q=new SessionQueue();
let cat,assets,player,trains,config,events=[],view='desk',current,day,offset=0,clockTest=false;
let freeLanguages={};
let prefs={volume:90,rate:1,compress:false},filter='all',search='',toastID,outputLabel='',releaseLock,wakeLock;
let gateWaitUI,repeatUI,lockRequest,activeRequest,outputState, nextRepeat=null,freeRun=null, repeats=1,interval=5,epoch=0,triggering=false, warmed=new Map(),custom=[],mix=[],mixTitle='',category='',materialSearch='',materialLimit=35;
const now=()=>Date.now()+offset;
q.observed=minuteStart(now());
const conf=()=>config[current];
const train=()=>trains.get(current);
const stageLabel=k=>k==='gateWait'?gateWaitTitle:k==='direction'?'行き先案内':k==='door'?'停車時間案内':labels[k];
function plan(t,k,lang){
  const p=k==='gateWait'?gateWaitPlan(cat,t,config[t.id]):buildPlan(cat,t.id,k,config,lang);
  if(p.tracks.some(track=>!Object.hasOwn(assets,track.id)&&!player.files.has(track.id)))
    throw Error(stageLabel(k)+'の音声が未登録です。画面を再読み込みしてください。');
  return p;
}
function toast(message,error=false){
  $('toast').textContent=message;
  $('toast').className=error?'bad':'';
  $('toast').hidden=false;clearTimeout(toastID);
  toastID=setTimeout(()=>$('toast').hidden=true,error?8000:3400);
}
function warn(msg){
  $('warn').hidden=!msg;
  $('warn').innerHTML=msg?esc(msg)+btn('dismiss','閉じる','x','plain'):'';
}
function modal(title,body){
  $('dialogTitle').textContent=title;
  $('dialogBody').innerHTML=body;
  if(!$('dialog').open)$('dialog').showModal();
}
function close(){ $('dialog').close() }
function showError(err){
  if(err?.name==='AbortError')return;
  const msg=err.message||String(err);
  if($('dialog').open){
    let box=$('dialogBody').querySelector('.error');
    if(!box){box=document.createElement('p');box.className='error';$('dialogBody').append(box)}
    box.textContent=msg;
  }else toast(msg,true);
}

const freshOps=()=>({cancelled:new Set(),extras:new Map()});
let regular,ops=freshOps(),pendingImport;
const registry=()=>[...regular,...ops.extras.values()];
const dailyRecord=()=>({cancelled:[...ops.cancelled],extras:[...ops.extras].map(([id,t])=>[id,t.extra.ref])});
const readExtra=file=>readTemporary(file,day,{defaults,validLanguage,gateTimes});

function applyRoster(){
  cat.trains=activeRoster(regular,ops);
  trains.clear();
  for(const t of cat.trains)trains.set(t.id,t);
  repeatUI?.prune();
  if(current&&!trains.has(current))current=cat.trains[0]?.id;
  const files=new Map();
  for(const t of ops.extras.values())for(const [id,blob] of t.extra.audio)files.set(id,blob);
  for(const id of player.files.keys())if(id.startsWith('extra-')&&!files.has(id))player.removeFile(id);
  for(const [id,blob] of files)if(!player.files.has(id))player.addFile(id,blob);
}
function resetRoster(){
  ops=freshOps();pendingImport=null;
  applyRoster();
  current??=cat.trains[0]?.id;
  if(!clockTest)expireTemporary(dayKey(now())).catch(()=>{});
}
async function restoreRoster(record,saved){
  let valid=true;
  ops=freshOps();
  const missing=[];
  for(const entry of Array.isArray(record?.extras)?record.extras:[]){
    try{
      const [id,ref]=entry;
      const t=await readExtra(await loadTemporary(ref,day));
      if(t.id!==id||!saved?.[id])throw Error();
      t.extra.ref=ref;
      ops.extras.set(id,t);
    }catch{valid=false;missing.push(entry?.[0])}
  }
  for(const id of Array.isArray(record?.cancelled)?record.cancelled:[]){
    if(registry().some(t=>t.id===id))ops.cancelled.add(id);
    else if(!missing.includes(id))valid=false;
  }
  applyRoster();
  expireTemporary(day).catch(()=>{});
  return valid;
}
function operationsMenu(){
  pendingImport=null;
  const rows=registry().sort((a,b)=>a.time.localeCompare(b.time));
  const hidden=rows.filter(t=>ops.cancelled.has(t.id));
  modal('列車追加・削除',`<div class="opsPanel">
    <p class="dialogTrain">${clockTest?'確認用時計　':''}${day}　運行 ${cat.trains.length} 本 ／ 運休 ${hidden.length} 本</p>
    <p class="note">このタブの当日限りです。運休にすると自動・手動の放送と関連する乗換案内が外れ、列車一覧から非表示になります。元の登録は残ります。</p>
    <section class="opsFile"><h3>臨時列車を追加</h3>
      <small>AIRで準備した当日の臨時列車ファイルを選択してください。乗り場や遅れを変更するときは、AIRから再度書き出して読み込みます。</small>
      <input type="file" accept=".json,application/json" id="extraInput" aria-label="AIRの臨時列車を選択">
      <div id="extraStatus" role="status"></div>
    </section>
    ${cat.trains.length?`<h3>運休列車を削除</h3>
    <select id="opsTarget" aria-label="運休する列車">${cat.trains.map(t=>opt(t.id,t.label,current)).join('')}</select>
    <div class="end">${btn('cancelAsk','運休にする','','stop')}</div>`:''}
    ${hidden.length?`<section><h3>運休中</h3>${hidden.map(t=>`<div class="opsRow"><span>${esc(t.label)}</span>${btn('restoreAsk','戻す','','','data-id="'+t.id+'"')}</div>`).join('')}</section>`:''}
    </div>`);
  $('extraInput').onchange=event=>inspectExtra(event.target).catch(showError);
}
async function inspectExtra(input){
  const file=input.files[0],status=$('extraStatus'),owner=ops,when=day;
  pendingImport=null;
  if(!file){status.textContent='';return}
  input.disabled=true;status.textContent='列車の設定・原稿・登録音声を確認しています…';
  try{
    const t=await readExtra(file);
    if(ops.cancelled.has(t.id))throw Error('運休中です。列車を戻してから更新してください。');
    if(ops.extras.has(t.id)&&ops.extras.get(t.id).label!==t.label)throw Error('更新前と列車が一致しません。AIRの設定を確認してください。');
    if(registry().some(other=>other.id!==t.id&&(t.num?t.num===other.num:
      !other.num&&other.time===t.time&&t.dest===other.dest&&t.origin===other.origin&&(t.route_prefix||'')===(other.route_prefix||''))))
      throw Error('同じ列車が登録済みです。');
    if(owner!==ops||day!==when||!input.isConnected||!$('dialog').open)return;
    if(!clockTest)t.extra.ref=await keepTemporary(file,when).catch(()=>null);
    if(owner!==ops||day!==when||!input.isConnected||!$('dialog').open)return;
    const c=t.extra.cfg,update=ops.extras.has(t.id);
    pendingImport={owner,when,t};
    status.innerHTML=`<p class="dialogTrain">${esc(t.label)} ・ ${t.platform}番</p>
      <p>${langTag(c.lang)} ・ ${c.delay?esc(c.reason)+' '+c.delay+'分遅れ':'定刻'}</p>
      <p>${t.terminal?'到着放送のみ':kinds.map(k=>labels[k]+' '+(c.auto[k]?gateTimes(t,c.times)[k]:'オフ')).join(' ／ ')}</p>
      ${!clockTest&&!t.extra.ref?'<p class="opsDanger">この環境では再読み込み時に再取込が必要です。</p>':''}
      ${update?'<p class="note">音声と設定をAIRの内容で更新します。</p>':''}
      <div class="end">${btn('addExtra',update?'この内容で更新':'この列車を追加','','primary')}</div>`;
  }catch(e){status.textContent=e.message;input.value=''}
  finally{input.disabled=false}
}
function confirmOperation(id,restore){
  const t=registry().find(t=>t.id===id);
  if(!t||ops.cancelled.has(id)!==restore)throw Error('列車一覧を開き直してください。');
  pendingImport=null;
  modal(restore?'運休を取り消す':'運休にする',`<p class="dialogTrain">${esc(t.label)}</p>
    <p>${restore?'この列車と関連する乗換案内を戻します。過去の時刻の放送と繰り返しは再開しません。':'この列車の放送と関連する乗換案内を停止し、一覧から非表示にします。'}</p>
    <div class="end">${btn('operations','戻る')}${btn(restore?'restoreTrain':'cancelTrain',restore?'運行に戻す':'運休を確定','',''+(restore?'primary':'stop'),'data-id="'+id+'"')}</div>`);
}
function changeRoster(action,id){
  if(dayKey(now())!==day||suspended)throw Error('日付を確認してもう一度選択してください。');
  let msg;
  if(action==='addExtra'){
    if(pendingImport?.owner!==ops||pendingImport.when!==day)throw Error('ファイルを選び直してください。');
    const {t}=pendingImport;
    id=t.id;
    ops.extras.set(id,t);config[id]=structuredClone(t.extra.cfg);
    current=id;view='desk';search='';filter='all';
    msg=t.label+' を反映しました。';
  }else if(action==='cancelTrain'&&trains.has(id)){
    ops.cancelled.add(id);
    msg='運休にしました。関連する乗換案内も停止しました。';
  }else if(action==='restoreTrain'&&ops.cancelled.has(id)){
    ops.cancelled.delete(id);current=id;search='';filter='all';
    msg='運行に戻しました。';
  }else throw Error('列車一覧を開き直してください。');
  pendingImport=null;
  const previous=events.filter(e=>e.train.id===id);
  applyRoster();
  if(action==='cancelTrain'){
    for(const e of previous){
      q.wait.delete(e.key);
      if(q.status(e)==='retry')q.records.delete(e.key);
    }
  }else if(!previous.length){
    for(const e of timetable([trains.get(id)],config,day)){
      if(e.at<minuteStart(now())&&!q.status(e))q.mark(e,'past');
    }
  }
  close();commit(msg);
}

// Pair the two same-day records so a missing or older platform/clock snapshot
// cannot be paired with a newer automatic reservation on reload.
let savedConfig=true,settingsRevision=0;
function remember(){
  if(clockTest)return;
  // Never restore a previous suspension, pass confirmation or ETA on reload.
  try{
    const revision=settingsRevision+1;
    sessionStorage.setItem(sessionKey,JSON.stringify({day,config,current,prefs,revision,freeLanguages,operations:dailyRecord()},
      (key,value)=>key==='platformDelay'||key==='gateWait'?undefined:value));
    settingsRevision=revision;savedConfig=true;saveQueue();
  }catch{
    savedConfig=false;saveQueue();
    warn('このブラウザでは一時保存できません。再読み込み後は当日設定を確認してください。');
  }
}
// Restore each setting on its own. A partial record must never implicitly
// disable a slot or discard the operator's explicit OFF on another slot.
async function restore(){
  day=dayKey(now());freeLanguages={};
  let old,review=false;
  try{old=JSON.parse(sessionStorage.getItem(sessionKey))}catch{review=true}
  settingsRevision=old?.day===day&&Number.isSafeInteger(old.revision)?old.revision:0;
  if(old && typeof old.day!=='string')review=true;
  const complete=await restoreRoster(old?.day===day?old.operations:null,old?.config);
  if(!complete)review=true;
  config=defaults(registry());
  if(old && old.day===day){
    for(const t of registry()){
      const saved=old.config?.[t.id],c=config[t.id];
      if(!saved){review=true;continue}
      if(t.temporary){
        Object.assign(c,structuredClone(t.extra.cfg));
        if(saved.platform!==c.platform||saved.delay!==c.delay||saved.reason!==c.reason)review=true;
      }else if([1,2,3,4].includes(saved.platform))c.platform=saved.platform;
      else review=true;
      if(validLanguage(saved.lang)&&(!t.temporary||saved.lang.split('-').every(code=>t.extra.language.split('-').includes(code))))c.lang=saved.lang;
      else review=true;
      for(const id of t.connections){
        const urgency=saved.urgency?.[id];
        if(urgency==='arrival'||urgency==='departure')(c.urgency??={})[id]=urgency;
        else if(urgency!==undefined)review=true;
        const on=saved.connections?.[id];
        if(typeof on==='boolean')c.connections[id]=on;
        else if(on!==undefined)review=true;
      }
      const {delay,reason=''}=saved;
      if(t.terminal){
        if(Number.isInteger(delay)&&delay>=0&&delay<=999)c.delay=delay;
        else review=true;
        continue;
      }
      if(!t.temporary&&delay!==0){
        if(availableDelays(cat,reason).includes(delay)){c.delay=delay;c.reason=reason}
        else review=true;
      }
      c.times={};
      for(const k of kinds){
        const on=saved.auto?.[k],time=saved.times?.[k];
        if(typeof on==='boolean')c.auto[k]=on;
        else review=true;
        if(time===undefined||time==='')continue;
        if(typeof time==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time))c.times[k]=time;
        else review=true;
      }
      try{gateTimes(t,c.times)}catch{c.times={};review=true}
    }
    for(const item of [...cat.free,...cat.manual]){
      const lang=(() => { const visited = new Set(); for (let id = item.id; id && !visited.has(id); id = previousFreeIds[id]) { visited.add(id); const langs = old.freeLanguages?.[id]; if (langs != null) return langs; } })();
      if(validFreeLanguage(lang))freeLanguages[item.id]=lang;
      else if(lang!==undefined)review=true;
    }
    if(trains.has(old.current))current=old.current;
    const {volume,rate,compress}=old.prefs||{};
    if(Number.isFinite(rate)&&rate>=.7&&rate<=1.3)prefs.rate=rate;
    if(Number.isFinite(volume)&&volume>=0&&volume<=100)prefs.volume=volume;
    if(typeof compress==='boolean')prefs.compress=compress;
  }
  rebuild();
  if(!complete)warn('臨時列車を復元できません。AIRのファイルを再度読み込み、自動放送の設定を確認してください。');
  else if(review)warn('当日設定の一部を復元できません。乗り場・遅れ・時刻・言語・個別の自動設定を確認してから、自動放送を開始してください。');
  return !review;
}
function rebuild(){
  events=timetable(cat.trains,config,day);warmed=new Map();
}
function commit(msg,refresh=render){
  const before=events;rebuild();q.reschedule(before,events,now());
  stopStaleAudio();
  remember();refresh();if(msg)toast(msg);
}
function stopStaleAudio(){
  const conflict=transferConflict(activeRequest?.free)||transferConflict(freeRun?.item)||transferConflict(nextRepeat?.item);
  if(conflict){
    if(transferConflict(activeRequest?.free)&&player.busy)player.stop();
    cancelFree();releaseIdle();warn(conflict);
  }
  // Invalidate a pending selection including connections, even if the label
  // of the arriving train is unchanged.
  if(activeRequest && !activeRequest.unbound && !activeRequest.free && player.busy){
    const {t,k,signature,event}=activeRequest;
    let stale;
    try{stale=JSON.stringify(activeRequest.repeat?repeatUI.plan(activeRequest.repeat):plan(t,k))!==signature}catch{stale=true}
    const retimed=event&&!events.some(e=>e.key===event.key&&e.at===event.at&&e.enabled);
    if(stale || (retimed && outputState==='loading')){
      const {repeat,repeatJob}=activeRequest;
      const resuming=stale&&repeatJob&&repeat.job===repeatJob;
      if(resuming)repeatJob.changed=true;
      player.stop();
      if(resuming)warn('変更前の音声を停止しました。設定した間隔の後、新しい内容で繰り返します。');
      else warn(stale?'設定変更により、変更前の音声を停止しました。放送内容をご確認ください。':'自動放送の設定が変わったため、変更前の予約を取り消しました。');
    }
  }
}
function paintClock(){
  const iso=jst(now()),d=new Date(iso);
  $('date').textContent=(clockTest?'確認用 ':'')+String(d.getUTCMonth()+1)+'月'+d.getUTCDate()+'日（'+'日月火水木金土'[d.getUTCDay()]+'）JST';
  const value=iso.slice(11,19);
  for(const clock of [$('time'),$('deskTime')]){
    if(!clock)continue;
    if(clock.textContent!==value)clock.textContent=value;
    clock.classList.toggle('amber',clockTest);
  }
}
function output(s){
  outputState=s.state;
  const scheduled=activeRequest?.event||activeRequest?.manualSlot;
  if(scheduled&&s.state==='playing'&&q.status(scheduled)!=='playing'){
    q.mark(scheduled,'playing');saveQueue();
  }
  if(activeRequest && q.armed){
    const n=now(),prev=activeRequest.progress;
    // Ignore clock jumps and time spent asleep. Only real media progress
    // can keep another due reservation in the queue, even at 0.7x.
    if(prev&&s.elapsed>prev.elapsed){
      const played=(s.elapsed-prev.elapsed)*1000/.7;
      const held=q.wait.size;
      q.hold(events,Math.max(prev.stamp,n-played),n);
      if(q.wait.size && (held!==q.wait.size || !prev.saved || n-prev.saved>=3000)){
        prev.saved=n;saveQueue();
      }
    }
    if(s.state==='playing')activeRequest.progress={stamp:n,elapsed:s.elapsed,saved:prev?.saved};
  }
  const busy=['loading','playing'].includes(s.state);
  document.body.classList.toggle('onair',busy);
  $('dialogStop').hidden=!busy;
  $('meters').classList.toggle('hot',s.state==='playing');
  $('mode').textContent=({loading:'音声を準備中',playing:'再生中',error:'音声エラー'})[s.state]||'再生待機中';
  const name=busy?outputLabel:s.message|| (nextRepeat?'繰り返し待機中　'+jst(nextRepeat.at).slice(11,19):needsTap?'音声の再開を押してください':q.armed?'自動放送を待機中':'放送する案内を選択');
  if($('playing').textContent!==name)$('playing').textContent=name;
  $('progressBox').hidden=!busy;
  $('progress').value=s.duration?s.elapsed/s.duration:0;
  $('counter').textContent=mmss(s.elapsed)+' / '+mmss(s.duration);
}
const autoKey=sessionKey+'.auto2';
let needsTap=false, suspended=false, starting=false, wakeWarning='', alertClosed='';
function saveQueue(){
  if(clockTest || suspended)return;
  try{
    const snapshot={...q.snapshot(day),revision:settingsRevision};
    // Never resume against a stale platform or times if the settings write failed.
    if(!savedConfig)snapshot.after=null;
    sessionStorage.setItem(autoKey,JSON.stringify(snapshot));
  }catch{
    try{sessionStorage.removeItem(autoKey)}catch{}
    warn('自動放送の状態を一時保存できません。再読み込み時は設定を確認してください。');
  }
}
function openQueue(){
  let saved;
  try{saved=JSON.parse(sessionStorage.getItem(autoKey))}catch{}
  const valid=q.restore(saved,day);
  if(saved?.day===day&&Number.isSafeInteger(saved.observed)&&saved.observed>=0&&saved.observed<=now()
      &&dayKey(saved.observed)===day)q.observed=saved.observed;
  const navigation=performance.getEntriesByType('navigation')[0];
  if(saved?.day===day && saved.after!=null && navigation?.type==='reload'){
    // Older releases did not write a settings record until the first edit.
    const sameSettings=saved.revision===undefined||saved.revision===settingsRevision;
    if(valid&&sameSettings&&Number.isSafeInteger(saved.after)&&saved.after<=now()&&
       saved.after>=Date.parse(day+'T00:00:00+09:00')-1)return saved.after;
    warn('自動放送の記録を復元できません。放送済みの項目を確認してから自動放送を開始してください。');
  }
  return null;
}
function eventLabel(e){return e.time+' '+(e.train.temporary?'臨時 '+service(e.train):e.train.id)+' '+labels[e.kind]}
const stateText={done:'放送完了',playing:'放送中',cancelled:'停止',missed:'未放送',past:'時刻超過',interrupted:'中断・要確認',retry:'再試行待ち'};
// Report an enabled slot missed while the console was open and stopped.
// Do not label the whole earlier timetable as missed on a fresh visit.
function unserved(e){
  return !q.status(e)&&e.at>=q.observed&&e.at<=q.after&&e.at<=now()&&activeRequest?.event?.key!==e.key;
}
function resultLabel(e){
  if(!e.enabled)return '個別オフ';
  const result=q.status(e);
  if(result)return stateText[result];
  if(activeRequest?.event?.key===e.key)return '準備中';
  if(unserved(e))return '未放送';
  if(!q.armed)return '全体停止中';
  if(!q.eligible(e))return '開始前の予定';
  if(needsTap)return '音声の再開待ち';
  return now()>=e.at?'順番待ち':'予約中';
}
function paintIssues(){
  const issues=events.filter(e=>e.enabled&&(['retry','missed','interrupted','past'].includes(q.status(e))||unserved(e)));
  const current=!q.armed&&issues.some(e=>unserved(e)&&e.at===minuteStart(now()));
  const identity=issues.map(e=>e.key+resultLabel(e)).join(',')+(current?'/current':'');
  if(!issues.length)alertClosed='';
  const retrying=issues.some(e=>q.status(e)==='retry');
  const visible=!!(issues.length && (retrying || identity!==alertClosed));
  const line=$('autoIssues');
  line.hidden=!visible;
  if(visible && line.dataset.list!==identity){
    line.dataset.list=identity;
    const items=issues.map(e=>eventLabel(e)+'（'+resultLabel(e)+'）').join('、');
    $('autoIssueText').textContent=items+(retrying?'　ほかの放送や試聴の再生時間を除き、予定から2分以内に再試行します。':current?'　予定と同じ分のうちに「自動放送を開始」を押すと、その分の案内を放送します。':'　放送内容を確認し、必要な場合は手動で放送してください。');
    $('ackIssues').hidden=retrying;
  }
  const need=needsTap && q.armed;
  $('audioRecovery').hidden=!need;
  if(need)$('audioHelp').textContent='音声の再開が必要です。ほかの放送や試聴の再生時間を除き、予定から2分を超えた放送は自動で流れません。';
  if(view==='time')for(const cell of document.querySelectorAll('[data-run-state]')){
    const e=events[Number(cell.dataset.runState)];
    if(!e)continue;
    const text=resultLabel(e);
    if(cell.textContent!==text)cell.textContent=text;
  }
}
function paintDeskSummary(e,count){
  const badge=$('deskAuto');
  if(!badge)return;
  const live=q.armed&&!needsTap&&!starting;
  const state=starting?'開始を確認中':needsTap&&q.armed?'音声の再開待ち':live?'自動放送中':'自動放送停止中';
  if(badge.textContent!==state)badge.textContent=state;
  badge.classList.toggle('running',live);
  const next=$('deskNext');
  const html=e?'<span class="slotTime">'+e.time+'</span><span>'+labels[e.kind]+'</span>'+
    (count>1?'<small>同時刻 '+count+'件</small>':'')+
    '<span class="slotTrain">'+esc(service(e.train))+'　'+esc(route(e.train))+'</span>':
    '<span class="slotTrain">本日の予定はありません</span>';
  if(next.innerHTML!==html)next.innerHTML=html;
}
function paintUpcoming(){
  const n=now(),minute=minuteStart(n);
  // While stopped, show the first scheduled slot that starting now could still play.
  const pending=events.filter(x=>x.key!==activeRequest?.event?.key && (q.armed
    ?q.eligible(x)&&n<=q.deadline(x)
    :x.enabled&&x.at>=minute&&!q.status(x)));
  const e=pending[0],count=e?pending.filter(x=>x.at===e.at).length:0;
  paintDeskSummary(e,count);
  const inactive=!q.armed||needsTap;
  $('upcomingLabel').textContent=!q.armed?'自動放送 停止中':needsTap?'音声の再開待ち':count>1?'次の自動放送・同時刻 '+count+'件':'次の自動放送';
  $('upcoming').classList.toggle('paused',inactive);
  const html=inactive?'放送予定を確認':e?'<span class="numeric">'+e.time+'</span> '+service(e.train)+' <span>'+labels[e.kind]+'</span>':'本日の予定はありません';
  if($('next').innerHTML!==html)$('next').innerHTML=html;
  $('upcoming').dataset.train=!inactive&&e?e.train.id:'';
  $('upcoming').title=!inactive&&e?e.train.label+' / '+labels[e.kind]:'放送予定を表示';
  paintIssues();
}
function paintNotice(){
  const state=!q.armed?'自動放送 停止中':needsTap?'自動放送 一時停止中':
    wakeWarning||'自動放送中・画面を開いたままにしてください';
  $('notice').textContent=(clockTest?'確認用の時計で動作中 ／ ':'')+
    (prefs.volume===0?'音量0%・音声は聞こえません ／ ':'')+state;
  $('notice').classList.toggle('attention',!q.armed||needsTap||!!wakeWarning||prefs.volume===0);
}
function armUI(){
  $('arm').innerHTML=icon('power')+(starting?'開始を確認中':needsTap?'自動放送を解除':q.armed?'自動放送 ON':'自動放送を開始');
  $('arm').classList.toggle('live',q.armed&&!needsTap);
  $('arm').disabled=starting;
  paintNotice();
  if(!player.busy)output({state:'idle'});
  paintUpcoming();
}
// Scheduled broadcasts and route repeats share the cross-tab lock.
let lastRelease=Promise.resolve();
function automaticActive(){return q.armed||repeatUI?.auto()||!!nextRepeat||!!freeRun}
function cancelFree(){nextRepeat=null;freeRun=null}
async function acquireLock(){
  if(!navigator.locks||releaseLock)return;
  if(!lockRequest){
    lockRequest=lastRelease.then(()=>new Promise((resolve,reject)=>{
      const held=navigator.locks.request('oshamambe-web-announcements',{ifAvailable:true},lock=>{
        if(!lock){reject(Error('別のタブで自動放送が有効です。'));return}
        return new Promise(release=>{
          releaseLock=()=>{lastRelease=held;release()};
          resolve();
        });
      }).catch(reject);
    })).finally(()=>lockRequest=null);
  }
  return lockRequest;
}
function releaseIdle(){
  // Keep the lock until an already speaking automatic sentence ends.
  if(!suspended&&(starting||automaticActive()||triggering||activeRequest?.repeatJob&&player.busy))return;
  releaseLock?.();releaseLock=null;
  releaseScreen();
}
function needsScreen(){return !suspended && (automaticActive()||player?.busy)}
function releaseScreen(){
  if(needsScreen())return;
  wakeLock?.release().catch(()=>{});wakeLock=null;
}
async function keepAwake(){
  if(!needsScreen()||document.visibilityState!=='visible'||wakeLock)return;
  let hint='';
  try{
    const wl=await navigator.wakeLock.request('screen');
    if(!needsScreen()||document.visibilityState!=='visible'||wakeLock){wl.release();return}
    wakeLock=wl;
    wl.addEventListener('release',()=>{
      if(wakeLock!==wl)return;
      wakeLock=null;
      if(q.armed&&!suspended){wakeWarning='画面ロックに注意・この画面を開いたままにしてください';armUI()}
    });
  }catch{hint='画面の自動ロックを防げません。画面を開いたままにしてください'}
  if(q.armed&&hint!==wakeWarning){wakeWarning=hint;armUI()}
}
function disarm(){
  q.disarm();needsTap=false;wakeWarning='';
  for(const e of events)if(q.status(e)==='retry')q.mark(e,'cancelled');
  if(activeRequest?.event && outputState==='loading')player.stop();
  releaseIdle();saveQueue();armUI();
}
function stop(){
  epoch++;cancelFree();repeatUI?.reset();disarm();player.stop();releaseIdle();output({state:'idle'});paintUpcoming();
}
async function activate(resumeAfter=null){
  if(starting||suspended)return;
  if(q.armed){disarm();toast(automaticActive()?'定時放送を停止しました。繰り返しは続きます。':'これからの自動放送を停止しました。');return}
  const rev=epoch,requested=now(),restoring=resumeAfter!==null;
  starting=true;armUI();
  try{
    // Start unlock during the user gesture. The reservation time is the tap,
    // never the time when a slow audio permission prompt happened to finish.
    const soundReady=player.unlock().then(()=>true,()=>false);
    await acquireLock();
    if(rev!==epoch||suspended)return;
    if(restoring)q.after=resumeAfter;
    else q.arm(requested);
    remember();
    const ready=await soundReady;
    if(rev!==epoch||suspended)return;
    needsTap=!ready;
    keepAwake();
    if(ready)toast(restoring?'自動放送を再開しました。':'自動放送を開始しました。画面を開いたままにしてください。');
  }catch(err){
    if(rev===epoch){q.disarm();saveQueue();warn(err.message)}
  }finally{
    starting=false;releaseIdle();armUI();
    if(!suspended)tick().catch(showError);
  }
}
async function resumeAudio(){
  if(!q.armed||suspended||starting||player.busy)return;
  const rev=epoch;
  $('retryAudio').disabled=true;
  try{
    await player.unlock();
    if(!q.armed||rev!==epoch||suspended)return;
    needsTap=false;q.expedite();saveQueue();armUI();keepAwake();
    tick().catch(showError);
  }catch{
    if(q.armed&&rev===epoch){needsTap=true;armUI();toast('音声を開始できません。端末の再生許可を確認してください。',true)}
  }finally{$('retryAudio').disabled=false}
}
async function sound(p,title,auto=false,request=null){
  if(player.busy||triggering&&!auto)throw Error('再生中の音声が終了するまでお待ちください。');
  outputLabel=title;
  const requestInfo={...request,signature:JSON.stringify(p),unbound:!request||!!request?.notice};
  activeRequest=requestInfo;
  const scheduled=request?.event;
  try{
    const playback=player.play(p,scheduled?()=>!suspended && q.eligible(scheduled)
      && now()>=scheduled.at && now()<=q.deadline(scheduled)
      && events.some(e=>e.key===scheduled.key&&e.enabled):request?.noticeGuard??null);
    if(!automaticActive())keepAwake();
    await playback;
  }catch(e){
    if(e.needsGesture&&q.armed&&!suspended){needsTap=true;armUI()}
    if(!scheduled&&e.name!=='AbortError')warn(title+'を再生できませんでした。'+e.message);
    throw e;
  }finally{
    if(activeRequest===requestInfo)activeRequest=null;
    if(request?.repeatJob)releaseIdle();
    else releaseScreen();
  }
}
function prefetch(n){
  for(const e of events.filter(e=>q.eligible(e)&&e.at>n&&e.at-n<=300000).slice(0,6)){
    if((warmed.get(e.key)||0)>n)continue;
    const batch=warmed;
    batch.set(e.key,Infinity);
    try{
      player.preload(plan(e.train,e.kind)).catch(()=>{
        if(batch!==warmed||!q.eligible(e)||now()>=e.at)return;
        batch.set(e.key,now()+10000);
        toast(eventLabel(e)+' の事前読込を再試行します。通信状態をご確認ください。',true);
      });
    }catch(err){batch.set(e.key,n+15000);warn(err.message)}
  }
}
async function dispatchScheduled(e){
  const owner=q,rev=epoch;
  triggering=true;
  try{
    const p=plan(e.train,e.kind);
    await sound(p,'自動 ｜ '+short(e.train)+' ／ '+labels[e.kind],true,{t:e.train,k:e.kind,event:e});
    owner.mark(e,'done');
  }catch(err){
    if(q!==owner||suspended)return;
    const began=owner.status(e)==='playing'||err.neverStarted===false;
    if(began){
      owner.mark(e,err.name==='AbortError'&&rev!==epoch?'cancelled':'interrupted');
      if(err.name!=='AbortError')warn(eventLabel(e)+'　'+err.message);
    }else if(err.name==='AbortError'){
      if(rev!==epoch||!q.armed)owner.mark(e,'cancelled');
      else if(now()>owner.deadline(e))owner.mark(e,'missed');
      // A still-valid slot with edited audio is rebuilt on the next tick.
    }else if(err.neverStarted===true&&q.armed&&rev===epoch){
      owner.retry(e,now());
      if(err.needsGesture)needsTap=true;
      toast(eventLabel(e)+'　'+err.message,true);
    }else{
      owner.mark(e,'interrupted');warn(eventLabel(e)+'　'+err.message);
    }
  }finally{
    triggering=false;releaseIdle();
    if(owner===q&&!suspended){saveQueue();armUI()}
  }
}
async function tick(){
  if(suspended)return;
  paintClock();
  if(!player)return;
  const n=now();
  if(day!==dayKey(n)){
    if(activeRequest?.notice||activeRequest?.repeat||activeRequest?.event&&outputState==='loading')player.stop();
    cancelFree();
    repeatUI.reset(true);repeats=1;interval=5;
    const enabled=q.armed;
    q=new SessionQueue();
    q.observed=minuteStart(n);
    if(enabled)q.arm(n);
    close();day=dayKey(n);resetRoster();config=defaults(regular);freeLanguages={};commit('日付が変わったので、当日の設定を初期化しました。');
  }
  paintUpcoming();
  repeatUI.paint();
  if(triggering||starting)return;
  if(q.armed){
    const expired=q.expired(events,n);
    if(expired.length){
      expired.forEach(e=>q.mark(e,'missed'));
      saveQueue();paintUpcoming();
    }
    prefetch(n);
    if (activeRequest?.notice && (activeRequest.preview || outputState === 'loading') && q.due(events,n)) {
      player.stop();
      toast('定時放送のため自由放送の試聴・準備を停止しました。');
    }
  }
  if(player.busy)return;
  const e=needsTap?null:q.due(events,n);
  if(e){
    await dispatchScheduled(e);
  }else if(nextRepeat&&nextRepeat.at<=n){
    const r=nextRepeat;
    if(n-r.at>windowMs){
      cancelFree();releaseIdle();output({state:'idle'});
      warn('予定時刻を過ぎたため自由放送の繰り返しを停止しました。');return;
    }
    // Free announcements can be several minutes long. As with route repeats,
    // never start one that would occupy the next scheduled slot.
    const first=events.find(e=>q.eligible(e));
    if(first&&r.duration/player.rate*1000+1500>=first.at-n)return;
    await freePlay(r.item,r.left,r.interval,true);
  }else repeatUI.tick();
}
function nextDeadline(){
  const upcoming=events.find(e=>q.eligible(e));
  return Math.min(upcoming?.at??Infinity,nextRepeat?.at??Infinity)-now();
}
function render(){
  if(view!=='mic' && activeRequest?.notice && activeRequest.preview)player.stop();
  $('tabs').innerHTML=Object.entries(views).map(([k,v])=>btn('view',v,k,selected(k,view),'data-id="'+k+'"'+(k===view?' aria-current="page"':''))).join('');
  if(view==='desk')desk();
  if(view==='time')schedule();
  if(view==='mic')freeView();
  if(view==='wave')materials();
  repeatUI.paint();
  paintUpcoming();
}
function goTrain(id){
  if(!trains.has(id))return;
  view='desk';current=id;remember();render();
  if(matchMedia('(max-width: 870px)').matches)$('detail').scrollIntoView({block:'start'});
  else $('roster')?.querySelector('.active')?.scrollIntoView({block:'nearest'});
}
function badge(t){
  return `<span class="type ${t.num?'express':t.terminal?'terminal':'local'}">${t.temporary?'臨時 ':''}${t.num?'特急':t.terminal?'終着':'普通'}</span>`;
}
function roster(){
  const s=search.normalize('NFKC').trim().toLowerCase();
  const ts=cat.trains.filter(t=>(filter==='all'||(filter==='express'?!!t.num:!t.num))&&
    (t.label+' '+t.id+' '+t.time.replace(':','')).toLowerCase().includes(s));
  $('roster').innerHTML=ts.map(t=>{
    const c=config[t.id];
    const changed=c.platform!==t.platform,active=t.id===current;
    const title=t.label+'　'+(changed?'変更後 ':'')+c.platform+'番乗り場'+(c.delay?'　'+c.delay+'分遅れ':'');
    return `<button class="train ${selected(t.id,current)}" data-do="select" data-id="${t.id}" aria-pressed="${active}" aria-label="${esc(title)}">
    <span class="trainTime">${t.time}<small>${t.terminal?'着':'発'}</small>${active?'<span class="trainSelected">'+icon('check')+'選択中</span>':''}</span>
    <span class="destination"><strong>${t.terminal?esc(t.origin)+'発 <span>長万部止まり</span>':route(t)}</strong><small>${badge(t)} ${t.num?'北斗'+t.num+'号':t.route_prefix||'普通列車'} ${c.delay?'<em>+'+c.delay+'分</em>':''}</small></span>
    <span class="trackNumber"><span class="platform ${changed?'changed':''}">${c.platform}</span>${changed?'<em>変更</em>':''}</span></button>`
  }).join('')||'<p class="empty">該当する列車がありません。</p>';
}
function platformDelayCard(c){
  const t=train(),checked=c.platformDelay||{};
  const issue=temporaryNoticeIssue(cat,t,c)||(t.temporary&&!availableDelays(cat,c.reason).includes(c.delay)
    ?'AIRで登録済みの遅れ時分を設定し、列車追加・削除で読み込んでください。':'');
  const disabled=c.delay&&!issue?'':' disabled';
  const attrs='data-kind="platformDelay"'+disabled;
  return `<div class="action platformDelay" data-stage="platformDelay" role="group" aria-label="${labels.platformDelay}">
    <div class="platformHeading"><strong>${icon('clock')}${labels.platformDelay}</strong><small>随時</small>
      ${t.temporary?c.delay?'<small>'+c.delay+'分遅れ</small>':'':btn('times',c.delay?c.delay+'分遅れ':'遅れを設定','','link')}</div>
    ${issue?'<small class="platformReason" role="status">'+esc(issue)+'</small>':''}
    <div class="buttonRow">${btn('script','原稿','text','plain',attrs)}${btn('preview','試聴','phones','',attrs)}${btn('play','放送','play','play',attrs)}</div>
    ${c.delay&&c.reason?'<small class="platformReason">'+esc(c.reason)+'</small>':''}
    <div class="platformOptions">
      <label class="check"><input id="platformPassed" type="checkbox" autocomplete="off"${checked.passed?' checked':''}${disabled}>お隣駅を通過</label>
      <label class="check"><input id="platformEta" type="checkbox" autocomplete="off"${checked.eta?' checked':''}${disabled}>到着見込みを案内</label>
      <div class="platformTime" ${checked.eta?'':'hidden'}>
        <input type="time" id="platformTime" aria-label="到着見込み時刻" value="${esc(checked.time)}" required autocomplete="off" ${checked.eta?'':'disabled'}>
        <small>到着見込み時刻を入力してください。所定の発車時刻は変わりません。</small>
      </div>
    </div></div>`;
}
function updatePlatformOptions(){
  const t=train(),c=conf();
  if(!t.num||!c.delay)return;
  const eta=$('platformEta').checked,time=$('platformTime');
  if(!eta||!c.platformDelay?.eta)time.value='';
  time.disabled=!eta;
  c.platformDelay={passed:$('platformPassed').checked,eta,time:time.value};
  time.parentElement.hidden=!eta;
  if(activeRequest?.k==='platformDelay'&&activeRequest.t.id===current)stopStaleAudio();
  checkPlatformOptions();
}
function checkPlatformOptions(){
  if(!$('platformTime'))return;
  const invalid=$('platformEta').checked&&(!$('platformTime').validity.valid||!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test($('platformTime').value));
  const blocked=$('platformEta').disabled||!conf().delay||invalid;
  document.querySelectorAll('.platformDelay [data-kind]').forEach(b=>b.disabled=blocked);
}
function languageChecks(lang,item=null,index=null){
  const name=(item?.title||train().label)+'の放送言語';
  const active=lang.split('-');
  return `<div class="languages" role="group" aria-label="${esc(name)}"${item?' data-free="'+index+'"':''}>
    ${Object.entries(item&&freeAvailable(item,'id')?freeVoiceLabels:languages).map(([code,label])=>{
      const on=active.includes(code);
      const available=item?freeAvailable(item,code):train().temporary?train().extra.language.split('-').includes(code):['ja','en'].includes(code)||cat.multi?.clips?.[code];
      return `<label><input type="checkbox" data-language="${code}" autocomplete="off"${on?' checked':''}${available?'':' data-missing'+(on?'':' disabled')}>${available?label:'<span>'+label+'<small>未登録</small></span>'}</label>`;
    }).join('')}</div>`;
}
function chooseLanguage(input){
  const group=input.closest('.languages');
  const index=group.dataset.free;
  const next=[...group.querySelectorAll('input:checked')].map(x=>x.dataset.language).join('-');
  if(!(index===undefined?validLanguage:validFreeLanguage)(next)){
    input.checked=!input.checked;
    toast('放送言語を1つ以上選んでください。別の言語に切り替える場合は先に追加してください。',true);
    return;
  }
  if(index!==undefined){
    const item=items()[+index];
    if(activeRequest?.free===item||freeRun?.item===item){
      input.checked=!input.checked;
      toast('この案内の再生が終わってから放送言語を変更してください。',true);
      return;
    }
    freeLanguages[item.id]=next;
    paintFreeCard(group.closest('article'),item);
  }else{
    conf().lang=next;
    // No change of times, reservations or focus. Invalidate the old
    // preparation so a scheduled slot always fetches its new selection.
    warmed=new Map();stopStaleAudio();
    $('spoken').textContent=langTag(next);
    const row=$('directionNotice');
    if(row)row.outerHTML=directionCard(train(),conf());
  }
  const door=$('doorNotice');
  if(index===undefined&&door)door.outerHTML=doorCard(train(),conf());
  if(input.hasAttribute('data-missing'))input.disabled=true;
  remember();
}
let freightLanguage='ja';
function freightCard(){
  const langs=freightLanguage.split('-');
  const choices=Object.entries(languages).map(([code,name])=>
    `<label><input type="checkbox" data-freight-language="${code}" ${langs.includes(code)?'checked':''}>${name}</label>`).join('');
  return `<section class="panel deskFreight" aria-label="貨物注意放送">
    <div class="spread"><h2>${icon('train')}貨物注意放送</h2><small>随時 ・ 列車の選択と独立</small></div>
    <div class="languages" role="group" aria-label="貨物注意放送の言語">${choices}</div>
    <div class="freightSlots">${[1,2].map(n=>{
      const attrs='data-id="'+n+'"';
      return `<div class="freightSlot" role="group" aria-label="${n}番乗り場の貨物注意">
        <b>${n}番乗り場</b>
        ${btn('freightScript','原稿','text','plain',attrs)}
        ${btn('freightPreview','試聴','phones','',attrs)}
        ${btn('freightPlay','放送','play','play',attrs)}
      </div>`;
    }).join('')}</div></section>`;
}

function doorCard(t,c) {
  if(!t.num||t.terminal)return '';
  let reason='';
  try{plan(t,'door')}catch(err){reason=err.message}
  const attrs='data-kind="door"'+(reason?' disabled':'');
  return `<div id="doorNotice" class="action serviceRow" data-stage="door" role="group" aria-label="${esc(short(t))}の停車時間案内">
    <strong>${icon('clock')}停車時間はわずかです</strong><div class="when"><small>随時</small></div>
    <div class="buttonRow">${btn('script','原稿','text','plain',attrs)}${btn('preview','試聴','phones','',attrs)}${btn('play','放送','play','play',attrs)}</div>
    ${reason?'<small class="amber" role="status">'+esc(reason)+'</small>':''}
  </div>`;
}

function directionCard(t,c){
  if(!hasDirection(t))return '';
  let reason='';
  try{plan(t,'direction')}catch(err){reason=err.message}
  const title=reason?'行き先案内':c.platform+'番乗り場は'+t.dest+'行きです。';
  const attrs='data-kind="direction"'+(reason?' disabled':'');
  return `<div id="directionNotice" class="action serviceRow" data-stage="direction" role="group" aria-label="${esc(short(t))}の行き先案内">
    <strong>${icon('arrow')}${esc(title)}</strong><div class="when"><small>随時</small></div>
    <div class="buttonRow">${btn('script','原稿','text','plain',attrs)}${btn('preview','試聴','phones','',attrs)}${btn('play','放送','play','play',attrs)}</div>
    ${reason?'<small class="amber" role="status">'+esc(reason)+'</small>':''}
  </div>`;
}
function desk(){
  if(!train()){
    $('root').innerHTML=freightCard()+'<div class="panel empty">本日運行する列車はありません。'+btn('operations','列車追加・削除')+'</div>';
    return;
  }
  const t=train(),c=conf(),times=gateTimes(t,c.times),pos=$('roster')?.scrollTop;
  const kindsHere=t.terminal?['arrival']:[...kinds,'approach','arrival'];
  $('root').innerHTML=`<div class="desk">
    <aside class="deskSide">
      <div class="panel lineup">
        <div class="pad"><div class="spread"><h2>${icon('train')}列車一覧</h2><small>全 ${cat.trains.length} 列車</small></div>
          <div class="search">${icon('search')}<input id="search" type="search" value="${esc(search)}" placeholder="時刻・行き先・列車番号" aria-label="列車を検索"></div>
          <div class="tabs">${[['all','すべて'],['express','特急'],['local','普通']].map(([i,n])=>btn('filter',n,'',selected(filter,i),'data-id="'+i+'" aria-pressed="'+(filter===i)+'"')).join('')}</div></div>
        <div class="rosterHead"><span>時刻</span><span>列車・行き先</span><span>番線</span></div>
        <div id="roster"></div>
      </div>
      <section class="panel deskSummary" aria-label="放送卓の時計と自動放送">
        <div class="summaryTop">
          <div class="summaryClock"><span>${icon('clock')}${clockTest?'確認用時刻':'現在時刻'}</span><time id="deskTime"></time></div>
          <strong id="deskAuto" role="status"></strong>
        </div>
        <button type="button" data-do="view" data-id="time" class="summaryNext">
          <span class="summaryLabel">次の放送予定 ${icon('arrow')}</span>
          <span id="deskNext"></span>
        </button>
      </section>
    </aside>
    <div class="right" id="detail">
      ${freightCard()}
      <section class="panel info">
        <div class="spread top"><div>
        <div class="trainMeta">${badge(t)} ${service(t)} ${!t.terminal&&!t.temporary?'<small>'+t.id+'</small>':''}</div>
        <h1><span>${t.time}</span><small>${t.terminal?'着':'発'}</small> ${route(t)}</h1>
        ${t.route_prefix?'<p class="via">'+esc(t.route_prefix)+'</p>':''}</div>
        <div class="platforms"><label>乗り場 ${c.platform===t.platform?'':'<em>変更中</em>'}</label>
        <div class="tabs">${[1,2,3,4].map(n=>btn('platform',n,'',selected(c.platform,n),`data-id="${n}" aria-label="${n}番乗り場" aria-pressed="${c.platform===n}"${t.temporary?' disabled':''}`)).join('')}</div></div></div>
        <div class="spread bottom"><div><strong>放送言語</strong> <small>選んだ言語を表示順に放送</small></div>
        ${t.temporary?t.terminal?'':btn('times','放送時刻設定','clock'):btn('times',t.terminal?(c.delay?c.delay+'分遅れ ／ 変更':'遅れ設定'):(c.delay?c.delay+'分遅れ ／ 時刻設定':'遅れ・時刻設定'),'clock',c.delay?'amber':'')}</div>
        ${t.temporary?`<small>臨時列車 ・ ${c.delay?c.delay+'分遅れ':'定刻'}　乗り場・遅れの変更はAIRで再作成し、列車追加・削除から再度読み込んでください。</small>`:''}
        ${languageChecks(c.lang)}
      </section>
      <section class="panel announcements"><div class="spread title">
        <h2>${icon('desk')}放送メニュー</h2>
        <small>${t.terminal?'手動放送':Object.values(c.times).some(Boolean)?'時刻指定あり':'所定時刻'} ・ <span id="spoken">${langTag(c.lang)}</span></small></div>
        <div class="menuTrain"><b>${t.time}${t.terminal?'着':'発'}</b><span>${t.terminal?route(t):service(t)+'　'+route(t)}</span>
          <b class="${c.platform===t.platform?'':'amber'}">${c.platform===t.platform?'':'変更 '}${c.platform}番</b></div>
        ${gateWaitUI.card(t,c)}
        ${kindsHere.map(k=>{
          const timed=kinds.includes(k),on=c.auto[k],a=`data-kind="${k}"`;
          const symbol={start:'start',during:'during',soon:'clock',approach:'train',arrival:'pin'}[k];
          return `<div class="action serviceRow" data-stage="${k}" role="group" aria-label="${esc(short(t))}の${labels[k]}"><strong>${icon(symbol)}${labels[k]}</strong><div class="when">
            ${timed?btn('times',times[k],'','clockBtn '+(c.times[k]?'mint':''),a)+
            `<label class="toggle"><input type="checkbox" data-auto="${k}" aria-label="${labels[k]}を自動放送" ${on?'checked':''}><i></i>自動</label>`:'<small>随時</small>'}
          </div><div class="buttonRow">${btn('script','原稿','text','plain',a)}${btn('preview','試聴','phones','',a)}${btn('play','放送','play','play',a)}</div></div>${k==='start'&&t.num?platformDelayCard(c):''}${k==='during'?repeatUI.card(t):''}${k==='approach'?doorCard(t,c):''}`
        }).join('')}
        ${directionCard(t,c)}
      </section>
      ${connections(t)}
    </div></div>`;
  checkPlatformOptions();roster();paintClock();
  if(pos!==undefined)$('roster').scrollTop=pos;
  else if($('roster').querySelector('.active'))$('roster').scrollTop=Math.max(0,$('roster').querySelector('.active').offsetTop-90);
}
function transferDetails(t,id){
  const x=trains.get(id),n=config[id].platform,check=conf().connections[id]!==false;
  const urgency=conf().urgency?.[id];
  const way=urgency?'':{bridge:'橋を渡り',opposite:'向かい側',direct:''}[connectionDirection(t,x,conf().platform,n)];
  const status=urgency?(check?'到着時の乗換案内と下の放送に反映中':'下の放送にのみ反映中'):'当日限り';
  return {x,n,check,urgency,way,status};
}
// Replacing the desk while a mobile picker closes drops focus and changes
// the viewport. Refresh the affected transfer without detaching its controls.
function refreshTransfer(input){
  const row=input.closest('.transfer')||input.closest('.urgent-transfer').previousElementSibling;
  const picker=row.querySelector('select'),id=picker.dataset.conn,t=train();
  const {n,check,urgency,way,status}=transferDetails(t,id);
  const urgent=row.nextElementSibling,action=urgent.querySelector('select');
  row.querySelector('input').checked=check;
  row.querySelector('small').textContent=way;
  if(+picker.value!==n)picker.value=n;
  urgent.classList.toggle('is-urgent',!!urgency);
  urgent.querySelector('input').checked=!!urgency;
  urgent.querySelector('small').textContent=status;
  action.disabled=!urgency;
  if(action.value!==(urgency||'departure'))action.value=urgency||'departure';
  if(input.dataset.conn)roster();
  if(input.closest('.urgent-transfer'))urgent.nextElementSibling.outerHTML=repeatUI.card(t,id);
  repeatUI.paint();
  paintUpcoming();
}
function connections(t){
  if(!t.connections.length)return '';
  return `<section class="panel transfers"><div class="spread title"><h2>${icon('transfer')}乗換案内</h2><small>チェックで到着放送に続けて再生</small></div>
    ${t.connections.map(id=>{
      const {x,n,check,urgency,way,status}=transferDetails(t,id);
      return `<div class="transfer"><label><input type="checkbox" data-target="${id}" ${check?'checked':''}><span>${x.time}発 ${x.route_prefix||''}${route(x)} ${service(x)}</span></label>
      <small>${way}</small><select data-conn="${id}" aria-label="${x.label}の乗り場">${platOpt(n)}</select></div>
      <div class="urgent-transfer${urgency?' is-urgent':''}">
        <label><input type="checkbox" data-urgent-check="${esc(id)}" ${urgency?'checked':''} aria-label="${esc(x.label)}のお急ぎ">お急ぎ</label>
        <select data-urgent-action="${esc(id)}" aria-label="${esc(x.label)}の到着・発車" ${urgency?'':'disabled'}>
          ${opt('departure','まもなく発車',urgency||'departure')}${opt('arrival','まもなく到着',urgency)}
        </select>
        <small>${status}</small>
      </div>${repeatUI.card(t,id)}`
    }).join('')}<p class="note">乗り場の変更は、乗換先の列車の放送にも反映されます。乗換繰り返しは到着放送のチェックに関係なく使用できます。</p></section>`;
}
function editTimes(kind){
  const c=conf(),t=train();
  const rules=['所定発車の10分前','改札開始の5分後','改札中の2分後'];
  modal(t.terminal?'到着放送の遅れ設定':'遅れ・放送時刻の設定',`<p class="dialogTrain">${esc(t.label)}</p>
  <div class="fields"><label>遅れ（分）<input type="number" id="delay" inputmode="numeric" step="1" min="0" max="${t.terminal?999:maxDelayMinutes}" value="${c.delay}"></label>
  ${t.terminal?'':`<label>遅れ理由<select id="reason">${['',...cat.reasons].map(r=>opt(r,r||'理由なし',c.reason)).join('')}</select></label>`}</div>
  <div class="row quick">${[0,3,5,10,15,20,30,60,90,maxDelayMinutes].map(n=>btn('minutes',n===0?'定刻':n+'分','','','data-id="'+n+'"')).join('')}</div>
  <p class="note">到着時のお詫びは${arrivalApologyMinutes}分以上の遅れで入ります。</p>
  ${t.terminal?'<p class="note">到着放送は手動です。設定は当日限りで、0分で遅れを解除します。</p>':`<p id="ranges" class="note"></p>
  <h3>自動放送の開始時刻</h3>
  <p class="note">変更する時刻だけを入力してください。遅れ分数だけでは開始時刻は変わりません。</p>
  <div class="gateTimes">${kinds.map((k,i)=>`<div><label>${labels[k]}<input type="time" id="time-${k}" value="${esc(c.times[k])}"></label><div class="result" id="result-${k}"></div><small>${rules[i]}</small>${btn('clear',i?'連動に戻す':'所定に戻す','','link','data-kind="'+k+'"')}</div>`).join('')}</div>
  <p class="note">変更は当日限りです。放送済みでも開始時刻を変更すると、連動する項目を含めて再予約します。現在の分より前の時刻には放送しません。</p>`}
  <p class="error" id="timeError"></p>
  <div class="end">${btn('close','キャンセル')}${btn('apply','反映する','check','primary','id="apply"')}</div>`);
  if(t.temporary){
    $('delay').disabled=true;
    if($('reason'))$('reason').disabled=true;
    $('dialogBody').querySelector('.quick').remove();
    $('ranges').textContent='乗り場や遅れの変更はAIRから再度読み込んでください。';
  }
  updateTimeForm();
  if(kind)$('time-'+kind).focus();
}
function updateTimeForm(){
  const t=train(),fields=t.terminal?[]:kinds;
  const delay=$('delay').valueAsNumber,reason=t.temporary?conf().reason:$('reason')?.value||'';
  const times=Object.fromEntries(fields.map(k=>[k,$('time-'+k).value]));
  try{
    if(!t.terminal&&!t.temporary){
      const ds=availableDelays(cat,reason),ranges=[];
      for(const n of ds){
        const prev=ranges.at(-1);
        if(prev&&prev.end+1===n)prev.end=n;
        else ranges.push({start:n,end:n});
      }
      $('ranges').textContent='登録済み　'+ranges.map(({start,end})=>(start===end?start:start+'〜'+end)+'分').join('、')+' ／ 0分で遅れを解除';
      document.querySelectorAll('[data-do="minutes"]').forEach(b=>b.disabled=!!+b.dataset.id&&!ds.includes(+b.dataset.id));
      if(delay!==0&&!ds.includes(delay))throw Error('この時分と理由の組み合わせは未登録です。登録済みの範囲で入力してください。');
    }
    const tm=gateTimes(t,times);
    for(const k of fields){
      $('result-'+k).textContent=tm[k]+(!conf().auto[k]?' オフ':times[k]?' 指定':'');
      if(!$('time-'+k).validity.valid)throw Error('時刻を最後まで入力してください。');
    }
    const changed={...conf(),times,delay,reason:delay?reason:''};
    if(changed.delay!==conf().delay||changed.reason!==conf().reason){
      delete changed.platformDelay;
      delete changed.gateWait;
    }
    const upcoming={...config,[current]:changed};
    if(!t.terminal)buildPlan(cat,current,'start',upcoming,changed.lang);
    buildPlan(cat,current,'arrival',upcoming,changed.lang);
    $('timeError').textContent='';$('apply').disabled=false;
    return changed;
  }catch(e){
    $('apply').disabled=true;$('timeError').textContent=e.message;
    for(const k of fields)$('result-'+k).textContent='—';
  }
}
function schedule(){
  const count=events.filter(e=>e.enabled).length;
  $('root').innerHTML=`<div class="panel schedule"><div class="title spread"><h2>${icon('time')}本日の放送予定</h2><span>${day}　自動 ${count} / ${events.length} 件</span></div>
    <p class="note">列車を選ぶと放送卓に移動します。改札お待ちください放送・ホームへ遅れ案内・接近・到着は随時放送です。</p>
    <div class="tableBox"><table><thead><tr><th>開始</th><th>放送種別</th><th>列車</th><th>乗り場</th><th>放送言語</th><th>自動</th><th>実行状況</th></tr></thead>
    <tbody>${events.map((e,i)=>`<tr class="${e.enabled?'':'dim'}"><td class="numeric">${e.time}</td><td>${labels[e.kind]}</td>
    <td>${btn('select',esc(e.train.label),'','link','data-id="'+e.train.id+'"')}</td><td>${config[e.train.id].platform}番</td>
    <td class="spoken">${langTag(config[e.train.id].lang)}</td><td><label class="toggle"><input aria-label="${e.train.id} ${labels[e.kind]}の自動放送" type="checkbox" data-auto="${e.kind}" data-id="${e.train.id}" ${e.enabled?'checked':''}><i></i></label></td><td data-run-state="${i}">${resultLabel(e)}</td></tr>`).join('')}</tbody></table></div></div>`;
}
function settings(){
  const iso=jst(now());
  modal('時計・再生設定',`<h3>再生設定</h3>
  <div class="sliders">${sliders()}</div>
  <label class="check"><input type="checkbox" id="compress" ${prefs.compress?'checked':''}>コンプレッサーで音量差を抑える</label>
  <h3>放送デスクの時計</h3>
  <p class="note">${clockTest?'確認用の時計を使用中':'端末の現在時刻を使用中'} ／ 日本時間。時計の変更で音声と自動放送を停止します。</p>
  <div class="fields equal"><label>日付<input id="dateSet" type="date" value="${iso.slice(0,10)}"></label><label>時刻<input id="clockSet" type="time" step="1" value="${iso.slice(11,19)}"></label></div>
  <div class="end">${btn('realClock','現在時刻に戻す')}${btn('testClock','確認用時計に変更','clock')}</div>
  <p class="note">確認用時計では当日設定のコピーを使います。自動放送を開始すると、この端末から実際に音が出ます。</p>
  <div class="end">${btn('resetAsk','当日設定を初期化','','plain danger')}${btn('close','閉じる','','primary')}</div>`);
}
function sliders(){
  return `<label>音量 <span data-volume>${prefs.volume}%</span><input type="range" value="${prefs.volume}" data-pref="volume" min="0" max="100" step="1"></label>
  <label>再生速度 <span data-rate>${prefs.rate.toFixed(2)}倍</span><input type="range" value="${prefs.rate}" data-pref="rate" min="0.7" max="1.3" step=".05"></label>`;
}
function setClock(test){
  let target;
  if(test){
    target=new Date($('dateSet').value+'T'+$('clockSet').value+'+09:00').getTime();
    if(!Number.isFinite(target))throw Error('確認する日時を選択してください。');
  }
  stop();
  // Test edits must be isolated even when sessionStorage is unavailable.
  if(!clockTest){
    for(const c of Object.values(config)){delete c.platformDelay;delete c.gateWait}
    liveState={day,config,current,prefs,q,repeats,interval,freeLanguages,ops,routeIntervals:repeatUI.intervals()};
    if(test){ops={cancelled:new Set(ops.cancelled),extras:new Map(ops.extras)};config=structuredClone(config);prefs={...prefs};freeLanguages={...freeLanguages}}
  }
  clockTest=test;offset=test?target-Date.now():0;
  if(!test){
    ({day,config,current,prefs,q,repeats,interval,freeLanguages,ops}=liveState);
    applyRoster();
    repeatUI.reset(true,liveState.routeIntervals);
  }
  const changedDay=day!==dayKey(now());
  if(changedDay){
    resetRoster();config=defaults(regular);freeLanguages={};repeatUI.reset(true);repeats=1;interval=5;
  }
  if(test||changedDay){
    q=new SessionQueue();q.observed=minuteStart(now());
    for(const c of Object.values(config)){delete c.platformDelay;delete c.gateWait}
  }
  day=dayKey(now());rebuild();
  close();paintClock();applyPreferences();armUI();render();
  toast('時計を変更しました。自動放送は停止中です。');
}
let liveState;
function applyPreferences(){
  // Reconnecting the compressor on every slider input briefly disconnects
  // the active source. A gain or speed adjustment needs only its own control.
  if(player.volume!==prefs.volume/100)player.setVolume(prefs.volume/100);
  if(player.rate!==prefs.rate)player.setRate(prefs.rate);
  if(player.compress!==prefs.compress)player.setCompression(prefs.compress);
  paintNotice();
  document.querySelectorAll('[data-volume]').forEach(x=>x.textContent=prefs.volume+'%');
  document.querySelectorAll('[data-rate]').forEach(x=>x.textContent=prefs.rate.toFixed(2)+'倍');
  document.querySelectorAll('[data-pref]').forEach(x=>x.value=prefs[x.dataset.pref]);
}
const items=()=>[...cat.free,...cat.manual,...custom].filter(item=>!hiddenTransfer(item));
function freeAvailable(item,code){
  return cat.multi?.free?.[item.id]?.[code]?.length || item.lang===code;
}
function itemLanguage(item){
  return freeLanguages[item.id]??Object.keys(freeVoiceLabels).find(code=>freeAvailable(item,code))??'ja';
}
// These two recordings explicitly name one platform in all six languages.
// Bind only the reviewed audio, never a similarly titled upload.
const recordedTransfers=new Map([
  ['383d2f656d9838eb',{id:'2943D',from:'11D',time:'14:45',platform:4}],
  ['4e409b0e747a0b5d',{id:'12D',time:'14:37',platform:1}]
]);
function hiddenTransfer(item){
  const rec=recordedTransfers.get(item?.id);
  return rec&&(!trains.has(rec.id)||(rec.from&&!trains.has(rec.from)));
}
function transferConflict(item){
  const rec=recordedTransfers.get(item?.id);
  if(!rec)return '';
  if(hiddenTransfer(item))return '運休中の列車に関連する乗換案内は放送できません。';
  const selected=config[rec.id]?.platform;
  if(selected===rec.platform&&trains.get(rec.id)?.time===rec.time)return '';
  return '録音は'+rec.time+'発・'+rec.platform+'番です。放送卓の設定と異なるため放送できません。';
}
function transferNote(item){
  const rec=recordedTransfers.get(item.id);
  if(!rec)return '';
  const message=transferConflict(item);
  return message?'<em>'+esc(message)+'</em>':'<small>'+rec.time+'発　'+rec.platform+'番乗り場（固定音声）</small>';
}
function itemPlan(item){
  if(custom.includes(item))return item.plan||{text:item.text,tracks:[{id:item.id}]};
  const p=freePlan(cat,item,itemLanguage(item));
  if(p.tracks.some(t=>!Object.hasOwn(assets,t.id)))
    throw Error('この言語の音声が未登録です。選択を確認してください。');
  return p;
}
// Use a conservative bound including joins and the final guard when
// deciding whether the next repeat fits before a scheduled announcement.
function freeDuration(item,p){
  if(custom.includes(item))return item.duration;
  return p.tracks.reduce((n,t)=>n+player.duration(t.id)+t.gapMs/1000+.07,0)+.65;
}
function paintFreeCard(card,item){
  const text=card.querySelector('.transcript'),duration=card.querySelector('[data-length]');
  const pending=nextRepeat?.item===item;
  let error=false;
  try{
    const p=itemPlan(item),seconds=freeDuration(item,p);
    text.textContent=p.text||'原稿なし';
    duration.textContent='約 '+mmss(seconds);
    if(pending)nextRepeat.duration=seconds;
  }catch(err){
    error=true;
    text.textContent=err.message;
    duration.textContent='言語を確認';
    if(pending){cancelFree();releaseIdle();warn('音声が未登録のため自由放送の繰り返しを停止しました。')}
  }
  duration.classList.toggle('error',error);
  for(const b of card.querySelectorAll('[data-do="hearFree"],[data-do="playFree"]'))b.disabled=error||(b.dataset.do==='playFree'&&!!transferConflict(item));
}
// Selection-based free notices are optional. Only fetch their manifest when
// a folder is opened and keep all unrelated free cards and schedules usable.
const noticeFolders = new Map(Object.entries(globalThis.SpecialNotices?.titles || {})
  .map(([kind,title]) => ['notice/'+kind,{kind,title}]));
const noticeUI = globalThis.SpecialNotices?.create({
  async load() {
    const pack = await extension('special-notices','notice-1');
    // This static pack intentionally includes cancelled services, so that
    // the operator can still announce their cancellation.
    const roster = regular.filter(t=>!t.terminal);
    const arrivals = regular.filter(t=>t.terminal);
    if (!pack || JSON.stringify(pack.reasons)!==JSON.stringify(cat.reasons)
        || pack.arrivals?.length!==arrivals.length || arrivals.some((t,i)=>
          t.id!==pack.arrivals[i]?.id || pack.arrivals[i].label!==t.time+'着　'+t.origin+'発 '+t.dest+'行き普通列車')
        || pack.trains?.length!==roster.length || roster.some((t,i)=>
          t.id!==pack.trains[i].id || t.label!==pack.trains[i].label))
      throw Error('案内データを読み込めません。通信状態を確認して再読み込みしてください。');
    return pack;
  },
  context:()=>dayKey(now()),
  report:message=>toast(message,true),
  stopPreview:()=>{if(activeRequest?.notice && activeRequest.preview)player.stop()},
  changed:()=>{if(activeRequest?.notice && (activeRequest.preview || outputState==='loading'))player.stop()},
  async play(plan,preview,valid) {
    if (suspended || starting || triggering || player.busy || freeRun || nextRepeat)
      throw Error('再生中の放送や自由放送の繰り返しが終了してから操作してください。');
    if (plan.tracks.some(t=>!assets[t.id] || !player.duration(t.id)))
      throw Error('一部の音声が未登録です。再読み込みしてください。');
    const seconds = freeDuration(null,plan);
    function noticeGuard(){
      if (!valid() || suspended || view!=='mic') return false;
      const n = now(), first = q.armed && events.find(e=>q.eligible(e));
      if (first && first.at-n <= (preview ? 0 : seconds/player.rate*1000+2000))
        throw Error('自動放送の予定と重なります。終了後に放送してください。');
      return true;
    }
    if (noticeGuard()) await sound(plan,(preview?'試聴 ｜ ':'自由放送 ｜ ')+plan.title,false,
      {notice:true, preview, noticeGuard});
  }
});
let freeFilter='all', freeFolder='', freeQuery='';
const folderOrder=['札幌行き乗車口案内','函館行き乗車口案内','貨物注意放送','乗り換え案内','運休・代替乗車案内','遅れ案内','乗り場案内','その他','一時追加'];
function folderOf(item){
  if(custom.includes(item))return '一時追加';
  if(typeof item.folder==='string'&&item.folder.trim())return item.folder.trim();
  const title=item.title.normalize('NFKC').replace(/\s/g,'');
  if(/乗車口|乗車ぐち|乗り口/.test(title)){
    if(/札幌|さっぽろ/.test(title))return '札幌行き乗車口案内';
    if(/函館|はこだて/.test(title))return '函館行き乗車口案内';
  }
  if(title.startsWith('運休・代替乗車案内|')||title==='大雪による一部運休と運行見込み')return '運休・代替乗車案内';
  if(title.includes('貨物'))return '貨物注意放送';
  if(/乗り?換え?|乗りかえ/.test(title))return '乗り換え案内';
  if(/遅れ|遅延|運転見合|改札開始まで/.test(title))return '遅れ案内';
  return /乗り?場|番線/.test(title)?'乗り場案内':'その他';
}
function folderButtons(list){
  const counts=new Map();
  for(const item of list){
    const name=folderOf(item);
    counts.set(name,(counts.get(name)||0)+1);
  }
  if(!counts.has(freeFolder)&&!noticeFolders.has(freeFolder))freeFolder='';
  const names=[...new Set([...folderOrder,...counts.keys()])].filter(name=>counts.has(name));
  const saved = ['',...names].map(name=>btn('folder',
    '<span>'+esc(name||'すべて').replace('乗車口案内','<wbr>乗車口案内')+'</span><b>'+(counts.get(name)||list.length)+'</b>',
    name?'folder':'list','','data-id="'+esc(name)+'"')).join('');
  return saved + [...noticeFolders].map(([id,{title}]) => btn('folder',
    '<span>'+esc(title)+'</span><b>選択式</b>','folder','','data-id="'+id+'"')).join('');
}
const matchText=text=>text.normalize('NFKC').toLowerCase();
function resetFreeFilter(){
  freeFilter='all';freeFolder='';freeQuery='';
}
const matchesPrecision=new WeakSet();
// Some older public recordings are byte-identical to a checked AIR take.
// Only show the match for that exact audio, language and original script.
async function checkFreeMatches(){
  if(!globalThis.crypto?.subtle)return;
  for(const item of cat.free){
    const audio=assets[item.id];
    if(item.generationMode!=null||!audio?.precisionMatch||!audio.sha256)continue;
    const raw=new TextEncoder().encode(JSON.stringify([audio.sha256,item.lang,item.text]));
    const hash=await crypto.subtle.digest('SHA-256',raw);
    const hex=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
    if(hex===audio.precisionMatch)matchesPrecision.add(item);
  }
}
function freeMode(item){
  if(!cat.free.includes(item))return 'other';
  return item.generationMode==='precision'||matchesPrecision.has(item)?'precision':'normal';
}
function freeSource(item){
  if(custom.includes(item))return '一時追加';
  if(!cat.free.includes(item))return '案内ライブラリ';
  if(matchesPrecision.has(item))return '高精度版と一致';
  return item.generationMode==='precision'?'高精度生成':'通常生成';
}
function filterFree(mode){
  freeFilter=mode;
  const list=items(),words=matchText(freeQuery).trim().split(/\s+/).filter(Boolean);
  const counts={all:0,precision:0,normal:0};
  // Keep the DOM in catalog order. Every language or playback control uses
  // the original item index even when its neighbours are hidden.
  let visible=0;
  for(const card of document.querySelectorAll('.freeGrid [data-generation]')){
    const item=list[Number(card.dataset.item)],kind=card.dataset.generation,folder=card.dataset.folder;
    let match=!freeFolder||freeFolder===folder;
    if(match&&words.length){
      const haystack=matchText([folder,item.title,item.text].join(' '));
      match=words.every(word=>haystack.includes(word));
    }
    if(match){
      counts.all++;
      if(kind!=='other')counts[kind]++;
    }
    card.hidden=!match||(mode!=='all'&&mode!==kind);
    if(!card.hidden)visible++;
  }
  for(const tab of document.querySelectorAll('[data-do="freeFilter"],[data-do="folder"]')){
    const byMode=tab.dataset.do==='freeFilter',on=tab.dataset.id===(byMode?mode:freeFolder);
    tab.setAttribute('aria-pressed',String(on));tab.classList.toggle('active',on);
    if(byMode)tab.querySelector('span').textContent=counts[tab.dataset.id];
  }
  const folder=noticeFolders.get(freeFolder);
  noticeUI?.open($('noticeBuilder'),folder?.kind);
  for(const el of document.querySelectorAll('.freeToolbar,.freeControls>label,.freeResults>.resultBar,.freeResults>.freeGrid')){
    el.hidden=!!folder;
  }
  document.querySelector('.freeControls')?.classList.toggle('sn-once',!!folder);
  $('folderResult').textContent=(folder?.title||freeFolder||'全フォルダ')+'　'+visible+'件';
  $('freeClear').hidden=!freeFolder&&!freeQuery&&mode==='all';
  $('freeEmpty').hidden=!!folder||visible>0;
  $('freeEmpty').textContent=visible?'':list.length?'一致する案内がありません。フォルダ、検索語、生成方法を確認してください。':'公開音声がありません。AIR版で音声を準備・登録し、「自由放送をWEBに反映」で公開してください。';
}
function freeView(){
  const list=items();
  $('root').innerHTML=`<div class="panel"><div class="spread title"><h2>${icon('mic')}自由放送</h2>
    ${btn('import','音声を追加','upload')}</div>
    <div class="freeControls"><div class="sliders">${sliders()}</div>
      <label>放送回数<select id="repeat">${[1,2,3,4,5,6,7,8,9,10].map(i=>opt(i,i+'回',repeats)).join('')}</select></label>
      <label>繰り返し間隔<select id="interval">${[1,2,3,5,10,15,20,30,60].map(i=>opt(i,i+'分',interval)).join('')}</select></label>
    </div>
    <div class="freeBrowser">
    <aside class="folders">
      <h3>${icon('folder')}フォルダ</h3>
      <div class="folderList" role="group" aria-label="案内のフォルダ">${folderButtons(list)}</div>
    </aside>
    <div class="freeResults">
    <section class="special-notices" id="noticeBuilder" aria-label="選択式の自由放送" hidden></section>
    <div class="freeToolbar">
      <div class="search">${icon('search')}<input id="freeQuery" type="search" value="${esc(freeQuery)}" aria-label="自由放送のタイトル・原稿を検索" placeholder="タイトル・原稿を検索"></div>
      <div class="tabs" role="group" aria-label="公開音声を生成方法で絞り込む">
        ${[['all','すべて'],['normal','通常生成'],['precision','高精度生成']].map(([key,name])=>
          btn('freeFilter',name+' <span></span>','','','data-id="'+key+'"')).join('')}
      </div>
    </div>
    <div class="resultBar"><strong role="status" id="folderResult"></strong>
      ${btn('freeClear','絞り込み解除','x','link','id="freeClear" hidden')}</div>
    <p class="note" id="freeEmpty" hidden></p>
    <input type="file" accept="audio/*,.flac" id="audioFile" hidden multiple>
    <div class="freeGrid">${list.map((item,i)=>{
      const attrs=`data-id="${i}"`;
      return `<article data-generation="${freeMode(item)}" data-item="${i}" data-folder="${esc(folderOf(item))}">
      <div class="spread"><small><b>${freeSource(item)}</b></small><small data-length></small></div>
      <h3>${esc(item.title)}</h3>${transferNote(item)}${/12\/11/.test(item.title)?'<em>日付指定の過去の案内です。放送前に内容を確認してください。</em>':''}
      ${custom.includes(item)?'':languageChecks(itemLanguage(item),item,i)}
      <details><summary>放送原稿</summary><p class="transcript"></p></details>
      <div class="end">${custom.includes(item)?btn('removeTemp','削除','','plain',attrs):''}${btn('hearFree','試聴','phones','',attrs)}${btn('playFree','放送','play','play',attrs)}</div></article>`;
    }).join('')}</div></div></div>
    <div class="freeHelp">
      <details><summary>音声の生成とWEBへの反映</summary>
        <p>放送デスク AIR の「自由放送」で生成方法を選び、「音声を準備」を押します。登録後に「自由放送をWEBに反映」で公開すると、この一覧に表示されます。</p>
        <p>AIRの高精度生成は、選んだ言語ごとに全文を複数回読み上げ、原稿との一致、抑揚、間、語尾、音質を比べて選びます。乗車口の定型案内では5候補を作り、号車と記号、読み上げ速度のばらつきも確認します。「高精度版と一致」は、高精度生成で確認した原稿・音声と同じ既存の登録です。</p>
        <p>「音声を追加」で読み込んだファイルはこの端末でのみ使えます。再読み込みで消えます。繰り返しの中止は「全停止」です。</p>
      </details>
    </div>
    <p class="note">案内ごとに選んだ言語を表示順に放送します。生成方法は元の登録音声のものです。</p>
    </div>`;
  document.querySelectorAll('.freeGrid article').forEach((card,i)=>paintFreeCard(card,list[i]));
  filterFree(freeFilter);
}
async function freePlay(item,left,gap,auto=false){
  if(!item||player.busy||freeRun)throw Error('再生中の音声が終了してから操作してください。');
  nextRepeat=null;
  const run=auto||left>1?{item}:null;
  freeRun=run;
  try{
    if(run&&!auto){
      await player.unlock();
      if(freeRun!==run)return;
      await acquireLock();
      if(freeRun!==run)return;
      keepAwake();
    }
    const mismatch=transferConflict(item);
    if(mismatch)throw Error(mismatch);
    const p=itemPlan(item);
    await sound(p,'自由放送 ｜ '+item.title,auto,{free:item});
    if(run&&freeRun===run&&left>1){
      const duration=freeDuration(item,p);
      nextRepeat={item,duration,left:left-1,interval:gap,at:now()+gap*60000};
      output({state:'idle'});toast('あと'+(left-1)+'回 ／ 次回 '+jst(nextRepeat.at).slice(11,19));
    }
  }catch(e){if(e.name!=='AbortError')showError(e)}
  finally{if(freeRun===run)freeRun=null;releaseIdle()}
}
async function upload(files,editor=false){
  for(const f of files){
    const id='session-'+crypto.randomUUID();
    if(f.size>40000000)throw Error('追加できる音声は1本40 MBまでです。');
    player.addFile(id,f);
    try{
      const plan={tracks:[{id}]};await player.preload(plan);
      const item={id,title:f.name,text:'',lang:'file',duration:player.duration(id)};
      custom.push(item);if(editor)addClip(item);
    }catch(e){player.removeFile(id);showError(e)}
  }
  if(view==='mic'){resetFreeFilter();freeFolder='一時追加';freeView()}
  if(view==='wave')materials();
}
function materials(){
  const tags=[...new Set(cat.materials.map(m=>m.category))];
  $('root').innerHTML=`<div class="studio"><section class="panel"><div class="title spread"><h2>${icon('wave')}音声素材</h2><small id="matches"></small></div>
    <div class="finder"><select id="category" aria-label="素材の種類">${['',...tags].map(s=>opt(s,s||'すべての種類',category)).join('')}</select>
    <input type="search" id="query" placeholder="原稿・列車名を検索" aria-label="素材を検索" value="${esc(materialSearch)}"></div>
    <div id="library"></div></section>
    <section class="panel editor"><div class="title spread"><h2>放送を組み立てる</h2>${btn('import','音声を追加','upload')}</div>
    <input type="file" accept="audio/*,.flac" id="audioFile" hidden multiple>
    <div class="pad"><label>放送名<input id="mixTitle" placeholder="新しい放送" maxlength="80" value="${esc(mixTitle)}"></label>
    <p class="note">素材を追加し、開始・終了秒と直前の間隔を指定します。元の音声は変更されません。</p>
    <div id="clips"></div><div class="end">${btn('hearMix','試聴','phones')}${btn('saveMix','自由放送に一時追加','plus','primary')}</div></div></section></div>`;
  showMaterials();showClips();
}
function showMaterials(){
  const query=materialSearch.normalize('NFKC').toLowerCase().trim().split(/\s+/);
  const list=cat.materials.filter(m=>(!category||m.category===category)&&query.every(w=>(m.title+' '+m.text+' '+langTag(m.lang)).normalize('NFKC').toLowerCase().includes(w)));
  $('matches').textContent=list.length.toLocaleString('ja-JP')+' 件';
  $('library').innerHTML=list.slice(0,materialLimit).map(m=>{
    const attrs='data-id="'+m.id+'"';
    return `<article class="clip"><div><small>${esc(m.category)}　${langTag(m.lang)} ／ ${mmss(m.duration)}</small>
    <h4>${esc(m.title)}</h4><details><summary>原稿を見る</summary>${esc(m.text)}</details></div>
    ${btn('hearClip','試聴','phones','',attrs)}${btn('addClip','追加','plus','play',attrs)}</article>`;
  }).join('')+(list.length>materialLimit?btn('more','さらに表示','down','wide'):list.length?'':'<p class="empty">該当する音声がありません。</p>');
}
function addClip(m){
  if(mix.length>=20)throw Error('1つの放送には20本まで追加できます。');
  mix.push({item:m,id:m.id,start:0,end:m.duration,gapMs:mix.length?240:0});
  showClips();
}
function showClips(){
  if(!$('clips'))return;
  $('clips').innerHTML=mix.map((c,i)=>`<div class="cut"><div class="spread"><h4>${i+1}. ${esc(c.item.title)}</h4>
  <div class="row">${[['raise','up','上へ'],['lower','down','下へ'],['drop','x','外す']].map(([a,ic,n])=>btn(a,'',ic,'icon',`aria-label="${n}" data-id="${i}"`)).join('')}</div></div>
  <div class="crop">${[['start','開始（秒）'],['end','終了（秒）'],['gapMs','間隔（ms）']].map(([key,txt])=>`<label>${txt}<input type="number" min="0" step="any" data-cut="${i}" data-key="${key}" value="${Number(c[key].toFixed(4))}"></label>`).join('')}</div></div>`).join('')||'<p class="empty">音声素材から「追加」を選択</p>';
  document.querySelectorAll('[data-do="hearMix"],[data-do="saveMix"]').forEach(b=>b.disabled=!mix.length);
}
function mixPlan(){
  const tracks=mix.map(({item,id,start,end,gapMs},i)=>{
    if(![start,end,gapMs].every(Number.isFinite)||start<0||end<=start||end>item.duration+0.0001||gapMs<0||gapMs>10000)
      throw Error((i+1)+'本目の範囲または間隔を確認してください。音声の長さは'+item.duration.toFixed(3)+'秒、間隔の上限は10秒です。');
    return {id,start,end:Math.min(item.duration,end),gapMs:i?gapMs:0};
  });
  if(!tracks.length||tracks.reduce((a,t)=>a+t.end-t.start+t.gapMs/1000,0)>300)throw Error('長さを5分以内にしてください。');
  return {tracks,text:mix.map(c=>c.item.text).join('\n')};
}

async function act(b){
  const {id,kind,do:a}=b.dataset;
  const item=items()[+id];
  switch(a){
    case 'operations':operationsMenu();break;
    case 'cancelAsk':confirmOperation($('opsTarget').value,false);break;
    case 'restoreAsk':confirmOperation(id,true);break;
    case 'addExtra':case 'cancelTrain':case 'restoreTrain':changeRoster(a,id);break;
    case 'view':
      view=id;render();
      if(b.classList.contains('summaryNext')&&$('root').getBoundingClientRect().top<0)$('root').scrollIntoView({block:'start'});
      break;
    case 'freeFilter':filterFree(id);break;
    case 'folder':{
      freeFolder=id;filterFree(freeFilter);
      const section=document.querySelector('.freeBrowser');
      if(matchMedia('(max-width:940px)').matches||section.getBoundingClientRect().top<0)
        section.scrollIntoView({block:'start'});
      break;
    }
    case 'freeClear':resetFreeFilter();$('freeQuery').value='';filterFree('all');$('freeQuery').focus();break;
    case 'select':goTrain(id);break;
    case 'dismiss':warn('');break;
    case 'filter':filter=id;render();$('roster').scrollTop=0;break;
    case 'gateSettings':gateWaitUI.edit(train(),conf());break;
    case 'times':editTimes(kind);break;
    case 'minutes':$('delay').value=id;updateTimeForm();break;
    case 'clear':$('time-'+kind).value='';updateTimeForm();break;
    case 'apply':{
      const next=updateTimeForm();if(!next)return;
      config[current]=next;close();
      if(train().terminal){
        commit(`${train().time}着　${next.delay?next.delay+'分の遅れを反映しました。':'遅れを解除しました。'}`);
        break;
      }
      const x=gateTimes(train(),next.times);
      commit(`${service(train())}　改札開始 ${x.start} ／ 改札中 ${x.during} ／ まもなく ${x.soon}`);break;
    }
    case 'close':close();break;
    case 'realClock':setClock(false);break;
    case 'testClock':setClock(true);break;
    case 'resetAsk':modal('当日設定を初期化',`<p>全列車の乗り場、遅れ、時刻、言語、乗換、自動放送の選択と自由放送の言語を初期状態に戻します。運休を取り消し、臨時列車を外します。再生と自動放送は停止します。</p><div class="end">${btn('close','キャンセル')}${btn('reset','初期化','','stop')}</div>`);break;
    case 'repeat':return repeatUI.action(b);
    case 'reset':stop();repeatUI.reset(true);resetRoster();config=defaults(regular);freeLanguages={};close();commit('当日設定を初期化しました。');break;
    case 'platform':if(train().temporary)break;conf().platform=Number(id);commit(train().time+' '+service(train())+'　'+id+'番乗り場');break;
    case 'script':{
      const p=plan(train(),kind);
      modal(stageLabel(kind)+' ／ '+langTag(conf().lang),`<p class="dialogTrain">${esc(train().label)} ・ ${conf().platform}番</p><p class="transcript">${esc(p.text)}</p>
        <div class="end">${btn('preview','試聴','phones','',`data-kind="${kind}"`)}${btn('close','閉じる','','primary')}</div>`);
      break;
    }
    case 'preview':case 'play':{
      const p=plan(train(),kind),title=short(train())+' ／ '+stageLabel(kind);
      if($('dialog').open)close();
      // A manual broadcast covering a due slot consumes it only after audio
      // actually starts. A failed download or a preview cannot drop its retry.
      const owner=q,rev=epoch,n=now();
      const manualSlot=a==='play'&&events.find(e=>e.train.id===current&&e.kind===kind&&
        q.eligible(e)&&e.at<=n&&n<=q.deadline(e));
      try{
        await sound(p,(a==='preview'?'試聴 ｜ ':'手動 ｜ ')+title,false,{t:train(),k:kind,manualSlot});
        if(manualSlot)owner.mark(manualSlot,'done');
      }catch(err){
        if(manualSlot&&err.neverStarted===false)owner.mark(manualSlot,rev===epoch?'interrupted':'cancelled');
        throw err;
      }finally{
        if(manualSlot&&owner===q&&!suspended){saveQueue();paintUpcoming()}
      }
      break;
    }
    case 'freightScript':case 'freightPreview':case 'freightPlay':{
      const number=Number(id), title=number+'番乗り場 貨物注意放送';
      const p=freightPlan(cat,number,freightLanguage);
      if(p.tracks.some(track=>!Object.hasOwn(assets,track.id)))throw Error('貨物注意放送の音声が見つかりません。');
      if(a==='freightScript'){
        modal(title+' ／ '+langTag(freightLanguage),`<p class="transcript">${esc(p.text)}</p>
          <div class="end">${btn('freightPreview','試聴','phones','','data-id="'+number+'"')}${btn('close','閉じる','','primary')}</div>`);
        break;
      }
      close();
      return sound(p,(a==='freightPreview'?'試聴 ｜ ':'手動 ｜ ')+title,false,{notice:true,freight:true,preview:a==='freightPreview'});
    }
    case 'import':$('audioFile').click();break;
    case 'removeTemp':
      if(nextRepeat?.item===item||player.busy)throw Error('再生を停止してから削除してください。');
      if(!item.plan&&(custom.some(m=>m.plan?.tracks.some(t=>t.id===item.id))||mix.some(m=>m.id===item.id)))throw Error('編集中または追加済みの放送で使用しています。');
      custom=custom.filter(m=>m!==item);player.removeFile(item.id);freeView();break;
    case 'hearFree':return sound(itemPlan(item),'試聴 ｜ '+item.title,false,{free:item});
    case 'playFree':
      if(/12\/11/.test(item.title)||nextRepeat){
        modal('放送内容の確認',`<h3>${esc(item.title)}</h3><p class="transcript">${esc(itemPlan(item).text)}</p>
        <p class="amber">${/12\/11/.test(item.title)?'過去の遅延案内です。現在の運行状況と一致するか確認してください。':''}${nextRepeat?'進行中の繰り返しを置き換えます。':''}</p>
        <div class="end">${btn('close','キャンセル')}${btn('confirmed','放送する','play','play','data-id="'+id+'"')}</div>`);break;
      }
      return freePlay(item,repeats,interval);
    case 'confirmed':close();return freePlay(item,repeats,interval);
    case 'hearClip':return sound({tracks:[{id}]},'素材試聴 ｜ '+cat.materials.find(m=>m.id===id).title);
    case 'addClip':addClip(cat.materials.find(m=>m.id===id));toast('素材を追加しました ／ '+mix.length+'本');break;
    case 'more':materialLimit+=40;showMaterials();break;
    case 'drop':mix.splice(+id,1);showClips();break;
    case 'raise':case 'lower':{
      const x=+id,y=x+(a==='raise'?-1:1);
      if(y>=0&&y<mix.length)[mix[x],mix[y]]=[mix[y],mix[x]];
      showClips();break;
    }
    case 'hearMix':return sound(mixPlan(),'試聴 ｜ '+(mixTitle||'組み合わせ放送'));
    case 'saveMix':{
      const p=mixPlan(),title=mixTitle.trim()||'組み合わせ放送 '+(custom.length+1);
      const duration=await player.preload(p);
      custom.push({title,text:p.text,id:crypto.randomUUID(),lang:'file',duration,plan:p});
      mix=[];mixTitle='';view='mic';resetFreeFilter();freeFolder='一時追加';render();toast('自由放送に追加しました。再読み込みで解除されます。');break;
    }
  }
}
function listen(){
  document.addEventListener('click',e=>{
    const b=e.target.closest('button[data-do]');
    if(b)act(b).catch(showError);
  });
  document.addEventListener('input',e=>{
    const x=e.target,d=x.dataset;
    if(d.pref){prefs[d.pref]=Number(x.value);applyPreferences();remember()}
    if(x.id==='search'){search=x.value;roster()}
    if(x.id==='freeQuery'){freeQuery=x.value;filterFree(freeFilter)}
    if(x.id==='delay'||x.id.startsWith('time-'))updateTimeForm();
    if(x.id==='platformTime')updatePlatformOptions();
    if(x.id==='query'){materialSearch=x.value;materialLimit=35;showMaterials()}
    if(x.id==='mixTitle')mixTitle=x.value;
    if(d.cut!=null)mix[+d.cut][d.key]=x.valueAsNumber;
  });
  document.addEventListener('change',e=>{
    const x=e.target,d=x.dataset;
    if(d.freightLanguage){
      const next=[...x.closest('.languages').querySelectorAll('input:checked')].map(y=>y.dataset.freightLanguage).join('-');
      if(!validLanguage(next)||activeRequest?.freight){
        x.checked=!x.checked;
        toast(activeRequest?.freight?'貨物注意放送の終了後に変更してください。':'放送言語を1つ以上選んでください。',true);
        return;
      }
      freightLanguage=next;
      return;
    }
    if(d.language){chooseLanguage(x);return}
    if(x.closest('.repeatCard')){repeatUI.change(x);return}
    if(['platformPassed','platformEta','platformTime'].includes(x.id))updatePlatformOptions();
    if(d.auto){
      const tid=d.id||current;
      config[tid].auto[d.auto]=x.checked;
      commit(labels[d.auto]+'の自動放送を'+(x.checked?'有効':'無効')+'にしました。');
    }
    if(d.conn){config[d.conn].platform=+x.value;commit(trains.get(d.conn).label+' ／ '+x.value+'番に変更しました。',()=>refreshTransfer(x))}
    if(d.urgentCheck||d.urgentAction){
      const id=d.urgentCheck||d.urgentAction;
      if(!train().connections.includes(id)||!trains.has(id))return;
      const settings=conf().urgency??={};
      if(d.urgentCheck&&!x.checked)delete settings[id];
      else {
        const prior=settings[id];
        settings[id]=d.urgentAction?x.value:'departure';
        try{repeatUI.plan({from:train(),to:trains.get(id),target:id})}
        catch(err){
          if(prior)settings[id]=prior;else delete settings[id];
          refreshTransfer(x);showError(err);return;
        }
      }
      commit(settings[id]?'お急ぎ案内に変更しました。':'通常の乗換案内に戻しました。',()=>refreshTransfer(x));
      return;
    }
    if(d.target){conf().connections[d.target]=x.checked;commit(null,()=>refreshTransfer(x))}
    if(x.id==='reason'||x.id.startsWith('time-'))updateTimeForm();
    if(x.id==='repeat')repeats=+x.value;
    if(x.id==='interval')interval=+x.value;
    if(x.id==='category'){category=x.value;materialLimit=35;showMaterials()}
    if(x.id==='audioFile')upload([...x.files],view==='wave').catch(showError);
    if(x.id==='compress'){prefs.compress=x.checked;applyPreferences();remember()}
  });
  $('arm').onclick=()=>activate().catch(showError);
  $('retryAudio').onclick=()=>resumeAudio().catch(showError);
  $('ackIssues').onclick=()=>{alertClosed=$('autoIssues').dataset.list;paintIssues()};
  $('showPlan').onclick=()=>{view='time';render()};

  $('stop').onclick=()=>{stop();toast('再生・繰り返し・自動放送を停止しました。')};
  $('dialogStop').onclick=$('stop').onclick;
  $('controls').onclick=settings;
  $('upcoming').onclick=()=>{
    const id=$('upcoming').dataset.train;
    if(id){filter='all';search='';goTrain(id)}
    else{view='time';render()}
  };
  $('close').onclick=close;
  document.addEventListener('keydown',e=>{
    if(e.key!=='Escape'||e.repeat||e.isComposing||e.defaultPrevented||$('dialog').open)return;
    if(e.target.closest?.('input,textarea,select,[contenteditable]'))return;
    stop();toast('再生・繰り返し・自動放送を停止しました。');
  });
  document.addEventListener('visibilitychange',()=>{
    if(automaticActive()&&document.hidden)warn('画面が背面に移りました。自動放送中はこのタブを前面に表示してください。');
    if(!document.hidden&&!suspended){
      keepAwake();
      if(q.armed&&!player.busy&&(needsTap||player.context?.state!=='running'))resumeAudio().catch(showError);
      tick().catch(showError);
    }
  });
  addEventListener('online',()=>{warmed=new Map();q.expedite();tick().catch(showError)});
  addEventListener('pagehide',()=>{
    // Preserve the operator's intent and the played keys on a reload, but
    // release hardware and the cross-tab lock. Never restart route repeats.
    saveQueue();suspended=true;epoch++;cancelFree();repeatUI.reset();
    q.disarm();releaseIdle();player.stop();
  });
  addEventListener('pageshow',async event=>{
    if(!event.persisted||!suspended)return;
    needsTap=false;
    // A later history entry may have changed the platform or disabled a slot.
    // Restore its same-tab settings, but never restart broadcasts on "Back".
    close();
    let valid=true;
    if(!clockTest){
      $('trainOpsOpen').disabled=true;
      valid=await restore();$('trainOpsOpen').disabled=false;applyPreferences();
      q=new SessionQueue();q.observed=minuteStart(now());openQueue();saveQueue();
    }
    for(const c of Object.values(config)){delete c.platformDelay;delete c.gateWait}
    suspended=false;render();armUI();saveQueue();
    if(valid)warn('画面に戻りました。放送予定を確認して自動放送を開始してください。');
  });
  addEventListener('offline',()=>warn('ネットワークに接続できません。未読込の音声は再生できません。'));
}
const version='20261216-six-1';
async function extension(name,expectedVersion=version){
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),8000);
  try{
    const r=await fetch('./'+name+'.json?v='+version+'-r54-247d2e54c691',{cache:'no-cache',signal:controller.signal});
    if(!r.ok)return null;
    const data=await r.json();
    return expectedVersion===null||data.version===expectedVersion?data:null;
  }catch{return null}
  finally{clearTimeout(timeout)}
}
async function boot(){
  for(const b of document.querySelectorAll('[data-icon]'))b.insertAdjacentHTML('afterbegin',icon(b.dataset.icon));
  $('meters').innerHTML=[12,24,15,33,45,19,30,22,10].map(h=>`<i style="height:${h}px"></i>`).join('');
  paintClock();
  [cat,assets]=await Promise.all(['catalog','assets'].map(async name=>{
    const r=await fetch('./'+name+'.json?v='+version+'-r54-247d2e54c691',{cache:'no-cache'});
    if(!r.ok)throw Error('登録データを取得できませんでした。');
    return r.json();
  }));
  if([...cat.free,...cat.manual,...cat.materials].some(x=>!assets[x.id]))throw Error('音声目録の更新中です。時間をおいて再読み込みしてください。');
  // This optional label must never block timetable playback.
  await checkFreeMatches().catch(()=>{});
  regular=cat.trains;
  trains=new Map(cat.trains.map(t=>[t.id,t]));
  player=new Player(assets,output);
  const [repeat,multi,deskClips]=await Promise.all([extension('repeat'),extension('multi'),extension('desk-clips',null)]);
  if(deskClips?.ja)cat.deskClips=deskClips;
  else warn('停車時間・変更先の行き先・お急ぎの音声目録を確認できません。画面を再読み込みしてください。');
  const table=repeat?.gate_lead&&repeat.gate_end&&repeat.notices?repeat:null;
  if(!table)warn('繰り返し音声の目録を取得できません。再読み込みしてください。');
  // Delay reasons are keyed by their position in the source list. Never
  // play a pack built with a different ordering, even if IDs still exist.
  if(multi?.clips&&multi.free&&JSON.stringify(multi.reasons)===JSON.stringify(cat.reasons))cat.multi=multi;
  else warn('多言語音声の目録を確認できません。放送言語を確認し、再読み込みしてください。');
  const pulse=()=>tick().catch(showError);
  gateWaitUI=makeGateWait({catalog:cat,assets,btn,opt,esc,icon,modal,close,apply(t,next){
    config[t.id]=next;
    commit('改札前の案内を設定しました。時刻と自動放送の設定は変わりません。');
  }});
  repeatUI=makeRepeats({trains,table,assets,catalog:cat,getConfig:()=>config,player,sound,pulse,
    available:()=>!player.busy&&!triggering,lock:acquireLock,releaseIdle,keepAwake,deadline:nextDeadline,
    abortPending:job=>{if(activeRequest?.repeatJob===job&&outputState==='loading')player.stop()},
    modal,close,esc,btn,langTag,showError,warn});
  const settingsValid=await restore();applyPreferences();
  current??=events.find(e=>e.at>=now()&&e.enabled)?.train.id||cat.trains.find(t=>!t.terminal)?.id||cat.trains[0]?.id;
  const resumeAfter=openQueue();
  listen();render();armUI();$('trainOpsOpen').disabled=false;
  if(!settingsValid)saveQueue();
  if(settingsValid&&resumeAfter!==null)activate(resumeAfter).catch(showError);
  setInterval(pulse,500);
}
boot().catch(err=>{
  $('arm').disabled=true;
  warn('起動できません。'+err.message);
  if($('load'))$('load').textContent='通信状態を確認して再読み込みしてください。';
});
