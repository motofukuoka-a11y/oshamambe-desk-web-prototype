// The timetable uses Japanese civil time on every device.
export const kinds = ['start','during','soon'];
export const labels = { start:'改札開始', during:'改札中', soon:'まもなく', approach:'接近', arrival:'到着' };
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
      rows.push({train:t,kind,time,enabled:c.auto[kind],at:Date.parse(day+'T'+time+':00+09:00'),key:[day,t.id,kind].join('/')});
    }
  }
  return rows.sort((a,b)=>a.at-b.at||a.train.time.localeCompare(b.train.time));
}
// A claim is for the train and announcement, even when the operator later retimes it.
export class SessionQueue {
  constructor(){this.after=Infinity;this.claims=new Set()}
  arm(stamp){this.after=stamp}
  disarm(){this.after=Infinity}
  eligible(e){return e.enabled&&e.at>this.after&&!this.claims.has(e.key)}
  due(rows,now){return rows.find(e=>this.eligible(e)&&e.at<=now&&now-e.at<=120000)}
  expired(rows,now){return rows.filter(e=>this.eligible(e)&&now-e.at>120000)}
  claim(e){if(!this.eligible(e))return false;this.claims.add(e.key);return true}
  get armed(){return Number.isFinite(this.after)}
}
