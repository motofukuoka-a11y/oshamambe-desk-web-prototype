// The timetable uses Japanese civil time on every device.
export const kinds = ['start','during','soon'];
export const labels = { start:'改札開始', platformDelay:'ホームへ遅れ案内', during:'改札中', soon:'まもなく', approach:'接近', arrival:'到着' };
export const jst = stamp => new Date(stamp+32400000).toISOString();
export const dayKey = stamp => jst(stamp).slice(0,10);
export const hhmm = m => [Math.floor(m/60),m%60].map(v=>String(v).padStart(2,'0')).join(':');
export const minutes = s => Number(s.slice(0,2))*60+Number(s.slice(3,5));
export function gateTimes(t,custom={}){
  if(t.terminal)return {};
  const val=(key,fallback)=>{
    if(!custom[key])return fallback;
    if(!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(custom[key]))throw Error('時刻を時・分で入力してください。');
    return minutes(custom[key]);
  };
  const start=val('start',minutes(t.time)-10), during=val('during',start+5), soon=val('soon',during+2);
  if(!(start>=0&&start<during&&during<soon&&soon<1440))
    throw Error('当日中に、改札開始・改札中・まもなくの順に異なる時刻を指定してください。');
  return {start:hhmm(start),during:hhmm(during),soon:hhmm(soon)};
}
export function defaults(trains){
  return Object.fromEntries(trains.map(t=>[t.id,{
    platform:t.platform, lang:'ja', delay:0, reason:'', connections:{}, times:{}, auto:{start:true,during:true,soon:true}
  }]));
}
export function timetable(trains,cfg,day){
  const rows=[];
  for(const t of trains) {
    if(t.terminal)continue;
    const c=cfg[t.id],times=gateTimes(t,c.times);
    for(const kind of kinds){
      const time=times[kind];
      rows.push({train:t,kind,time,enabled:c.auto[kind],at:Date.parse(day+'T'+time+':00+09:00'),key:[day,t.id,kind,time].join('/')});
    }
  }
  return rows.sort((a,b)=>a.at-b.at||a.train.time.localeCompare(b.train.time));
}
// Reservations are local to this tab and service day. A changed scheduled
// minute is a different occurrence; platform/language edits never re-arm one.
export const windowMs = 120000;
export const minuteStart = t => Math.floor(t/60000)*60000;
export class SessionQueue {
  constructor(){this.after=Infinity;this.records=new Map();this.wait=new Map()}
  get armed(){return Number.isFinite(this.after)}
  arm(stamp){this.after=minuteStart(stamp)-1;this.wait.clear()}
  disarm(){this.after=Infinity;this.wait.clear()}
  // A cached earlier entry script may still import this unversioned module.
  get claims(){return this.legacyClaims??=new Set()}
  set claims(value){this.legacyClaims=value}
  claim(e){if(!this.eligible(e))return false;this.claims.add(e.key);return true}
  status(e){return this.records.get(e.key)?.state}
  mark(e,state){this.records.set(e.key,{state});this.wait.delete(e.key)}
  retry(e,stamp){
    const count=(this.records.get(e.key)?.count||0)+1;
    const wait=Math.min(15000,2000*2**Math.min(count-1,3));
    this.records.set(e.key,{state:'retry',count,at:stamp+wait});
  }
  expedite(){
    for(const r of this.records.values())if(r.state==='retry')r.at=0;
  }
  eligible(e){
    const status=this.status(e);
    return e.enabled && e.at>this.after && !this.legacyClaims?.has(e.key) && (!status || status==='retry');
  }
  // The two-minute retry window counts time the player was available.
  // Pause it only while the shared playback channel is making progress.
  // Do not revive an already stale slot, or a slot that has been switched off.
  deadline(e){return e.at+windowMs+(this.wait.get(e.key)||0)}
  hold(rows,from,until){
    if(!this.armed||until<=from)return;
    for(const e of rows){
      if(e.at>=until||!this.eligible(e)||this.deadline(e)<from)continue;
      this.wait.set(e.key,(this.wait.get(e.key)||0)+until-Math.max(from,e.at));
    }
  }
  due(rows,stamp){
    const due=rows.filter(e=>this.eligible(e)&&e.at<=stamp&&stamp<=this.deadline(e));
    // Give another due announcement a chance before retrying a failed one.
    return due.find(e=>!this.status(e)) || due.find(e=>this.records.get(e.key).at<=stamp);
  }
  expired(rows,stamp){return rows.filter(e=>this.eligible(e)&&stamp>this.deadline(e))}
  reschedule(before,after,stamp){
    const old=new Map(before.map(e=>[e.train.id+'/'+e.kind,e]));
    for(const e of after){
      const prev=old.get(e.train.id+'/'+e.kind);
      if(!prev)continue;
      if(!e.enabled||prev.key!==e.key)this.wait.delete(prev.key);
      if(!e.enabled&&this.status(e)==='retry')this.records.delete(e.key);
      if(prev.key===e.key){
        if(!prev.enabled && e.enabled && !this.status(e) && e.at<minuteStart(stamp))
          this.mark(e,'past');
        continue;
      }
      if(this.status(prev)==='retry')this.records.delete(prev.key);
      if(this.status(e)==='past'&&e.at>=minuteStart(stamp))this.records.delete(e.key);
      if(!this.status(e)&&e.at<minuteStart(stamp))this.mark(e,'past');
    }
  }
  snapshot(day){
    return {day,after:this.armed?this.after:null,observed:this.observed,records:[...this.records],wait:[...this.wait]};
  }
  restore(saved,day){
    if(saved?.day!==day || !Array.isArray(saved.records))return false;
    let complete=true;
    const valid=['playing','done','interrupted','cancelled','missed','past','retry'];
    for(const entry of saved.records){
      if(!Array.isArray(entry)){complete=false;continue}
      const [key,r]=entry;
      if(typeof key!=='string'||!key.startsWith(day+'/')||!valid.includes(r?.state)||
         this.records.has(key)||(r.state==='retry'&&(!Number.isSafeInteger(r.at)||
         !Number.isSafeInteger(r.count)||r.count<1))){
        complete=false;continue;
      }
      // The old page disappeared after audio could be heard. Require review
      // rather than guessing that playback never started.
      this.records.set(key,r.state==='playing'?{state:'interrupted'}:r);
    }
    // A same-tab reload may interrupt a long announcement after a second
    // slot has already waited more than two minutes. Resume that wait only
    // with the paired, armed snapshot. Any fresh arm starts with no credits.
    if(saved.after!=null&&saved.wait!==undefined){
      if(!Array.isArray(saved.wait))return false;
      for(const entry of saved.wait){
        if(!Array.isArray(entry)){complete=false;continue}
        const [key,ms]=entry;
        if(typeof key!=='string'||!key.startsWith(day+'/')||this.wait.has(key)||
           !Number.isFinite(ms)||ms<=0||ms>86400000){complete=false;continue}
        this.wait.set(key,ms);
      }
    }
    return complete;
  }
}
