// AIR packages are self-contained and day-bound. Never read a URL from one.
const stops='函館 五稜郭 新函館北斗 大沼公園 森 八雲 洞爺 伊達紋別 東室蘭 登別 白老 苫小牧 南千歳 新札幌 札幌 室蘭 倶知安 ニセコ 小樽 駒ヶ岳 渡島砂原'.split(' ');
const via={'駒ヶ岳経由':'函館','渡島砂原経由':'函館','ニセコ方面':'倶知安','ニセコ倶知安方面':'小樽'};
const automatic=['start','during','soon'];
const encoder=new TextEncoder();
const validClock=t=>typeof t==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(t);
const check=ok=>{if(!ok)throw Error('臨時列車の設定・原稿と音声を照合できません。AIRからもう一度書き出してください。')};
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const hex=a=>Array.from(a,n=>n.toString(16).padStart(2,'0')).join('');
const hash=async a=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',a)));
const sorted=(key,v)=>v&&typeof v==='object'&&!Array.isArray(v)?
  Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v;

async function checksum(data){
  const {checksum,clips,...fields}=data;
  fields.clips=Object.fromEntries(Object.entries(clips).map(([kind,{wav,seconds,...meta}])=>[kind,meta]));
  return hash(encoder.encode(JSON.stringify(fields,sorted)));
}

// Keep the entire language section, including its guards. Reuse the
// verified PCM without decoding or introducing an extra lossy encode.
function titleWave(pcm,[offset,length]){
  const header=pcm.slice(0,44),view=new DataView(header.buffer);
  view.setUint32(4,36+length*2,true);
  view.setUint32(40,length*2,true);
  return new Blob([header,pcm.subarray(44+offset*2,44+(offset+length)*2)],{type:'audio/wav'});
}

export async function readTemporary(file,day,{validLanguage,gateTimes,defaults}){
  if(!file||!file.size||file.size>64*1024*1024)throw Error('AIRの臨時列車ファイル（64 MB以内）を選んでください。');
  let data;
  try{data=JSON.parse(await file.text())}catch{throw Error('AIRの臨時列車ファイル（JSON）を選んでください。')}
  if(data?.format!=='osh-extra-v1'||!data.train||!data.clips)throw Error('AIRの列車追加・削除メニューから書き出したファイルを選んでください。');
  if(data.day!==day)throw Error('運転日が異なります。'+day+' のファイルを選んでください。');
  check(data.checksum===await checksum(data));
  const {id,time,dest,terminal=false,num,platform,origin,route_prefix:route=''}=data.train;
  const {language,clips,delay,reason,gate_times:times,disabled}=data;
  check(data.train.temporary===true&&typeof id==='string'&&/^extra-[a-f0-9]{32}$/.test(id));
  check([1,2,3,4].includes(platform)&&typeof terminal==='boolean'&&validClock(time));
  check(terminal?stops.includes(origin)&&dest==='長万部':stops.includes(dest)&&time>='00:10'&&origin===undefined);
  check(num===undefined||Number.isInteger(num)&&num>0&&num<=999&&['函館','札幌'].includes(dest));
  check(route===''||(!num&&!terminal&&typeof route==='string'&&Object.hasOwn(via,route)&&via[route]===dest));
  check(validLanguage(language)&&Number.isInteger(delay)&&delay>=0&&delay<=999&&typeof reason==='string'&&reason.length<=500);
  check(Array.isArray(disabled)&&disabled.every(k=>automatic.includes(k))&&times);
  check(terminal||automatic.every(k=>validClock(times[k])));
  const label='臨時　'+time+(terminal?'着 '+origin+'発 長万部止まり':'発 '+route+dest+'行き')+(num?' 特急北斗'+num+'号':' 普通列車');
  const t={id,time,dest,terminal,num,origin,route_prefix:route,platform,label,connections:[],temporary:true};
  const cfg=defaults([t])[id];
  const minute=t=>Number(t.slice(0,2))*60+Number(t.slice(3));
  if(!terminal)for(const k of automatic){
    const expected=k==='start'?minute(time)-10:k==='during'?minute(times.start)+5:minute(times.during)+2;
    if(minute(times[k])!==expected)cfg.times[k]=times[k];
    cfg.auto[k]=!disabled.includes(k);
  }
  gateTimes(t,cfg.times);
  Object.assign(cfg,{delay,reason,lang:language});
  const codes=language.split('-'), audio=new Map(), names={};
  const kinds=terminal?['arrival']:[...automatic,'approach','arrival','gate'];
  const titles={};
  if(!terminal&&Object.hasOwn(clips,'train'))kinds.push('train');
  check(Object.keys(clips).length===kinds.length);
  for(const k of kinds){
    const clip=clips[k];
    check(clip&&clip.language_frames&&clip.scripts&&typeof clip.wav==='string');
    check(codes.map(code=>clip.scripts[code]).join('\n')===clip.text);
    const pcm=bytes(clip.wav),view=new DataView(pcm.buffer);
    const n=(pcm.length-44)/2;
    check(n>0&&Number.isInteger(n)&&view.getUint32(0)===0x52494646&&view.getUint32(4,true)===pcm.length-8&&
      view.getUint32(8)===0x57415645&&view.getUint32(12)===0x666d7420&&view.getUint32(16,true)===16&&
      view.getUint16(20,true)===1&&view.getUint16(22,true)===1&&view.getUint32(24,true)===22050&&
      view.getUint16(34,true)===16&&view.getUint32(36)===0x64617461&&view.getUint32(40,true)===2*n);
    let end=0;
    for(const code of codes){
      const pair=clip.language_frames[code];
      check(typeof clip.scripts[code]==='string'&&clip.scripts[code].trim()&&Array.isArray(pair)&&
        Number.isInteger(pair[0])&&pair[0]>=end&&Number.isInteger(pair[1])&&pair[1]>0);
      end=pair[0]+pair[1];
    }
    check(end===n&&Math.abs(n/22050-clip.seconds)<0.00001&&await hash(pcm)===clip.sha256);
    names[k]=id+'-'+k+'-'+data.checksum;
    if(k==='train'){
      const [hour,min]=time.split(':').map(Number);
      if(codes.includes('ja'))check(clip.scripts.ja===hour+'時'+min+'分発、'+route+dest+'行き'+
        (num?'特急北斗'+num+'号':'普通列車')+'は、');
      if(num&&codes.includes('en')){
        const clock=(hour%12||12)+':'+time.slice(3)+(hour<12?' AM':' PM');
        check(clip.scripts.en==='The '+clock+' Limited Express Hokuto No. '+num+' is bound for '+
          (dest==='札幌'?'Sapporo':'Hakodate')+'.');
      }
      for(const code of codes){
        const key=names[k]+'-'+code;
        titles[code]={id:key,text:clip.scripts[code]};
        audio.set(key,titleWave(pcm,clip.language_frames[code]));
      }
    }else audio.set(names[k],new Blob([pcm],{type:'audio/wav'}));
    delete clip.wav;
  }
  function plan(kind,c,lang){
    const chosen=lang.split('-'),clip=clips[kind];
    if(kind==='train'||!clip||!chosen.every(code=>codes.includes(code))||!validLanguage(lang)||
       c.platform!==platform||c.delay!==delay||c.reason!==reason)
      throw Error('臨時列車の指定に対応した音声をAIRから読み込んでください。');
    const id=names[kind];
    if(lang===language)return {tracks:[{id}],text:clip.text};
    return {tracks:chosen.map((code,i)=>{
      const [offset,length]=clip.language_frames[code];
      return {id,start:offset/22050,end:(offset+length)/22050,language:code,gapMs:i?420:0,guardMs:95};
    }),text:chosen.map(code=>clip.scripts[code]).join('\n')};
  }
  t.extra={audio,plan,language,cfg,titles};
  return t;
}

export function activeRoster(base,ops){
  return [...base,...ops.extras.values()].filter(t=>!ops.cancelled.has(t.id))
    .map(t=>({...t,connections:t.connections.filter(id=>!ops.cancelled.has(id))}))
    .sort((a,b)=>a.time.localeCompare(b.time));
}

// A full multilingual WAV package exceeds sessionStorage. Only an encrypted
// temporary copy is kept on disk. The key lives in this tab's daily session.
const cacheName='osh-air-temporary-';
async function bucket(day){return caches.open(cacheName+day)}
export async function expireTemporary(day){
  for(const key of await caches.keys())if(key.startsWith(cacheName)&&key<cacheName+day)await caches.delete(key);
}
export async function keepTemporary(file,day){
  const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},true,['encrypt','decrypt']);
  const iv=crypto.getRandomValues(new Uint8Array(12)),token=hex(iv);
  const body=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,await file.arrayBuffer());
  await (await bucket(day)).put('./.extra-'+token,new Response(body));
  return {token,key:await crypto.subtle.exportKey('jwk',key)};
}
export async function loadTemporary(ref,day){
  check(/^[0-9a-f]{24}$/.test(ref?.token));
  const iv=Uint8Array.from(ref.token.match(/../g),x=>parseInt(x,16));
  const key=await crypto.subtle.importKey('jwk',ref.key,'AES-GCM',false,['decrypt']);
  const response=await (await bucket(day)).match('./.extra-'+ref.token);
  check(response);
  return new Blob([await crypto.subtle.decrypt({name:'AES-GCM',iv},key,await response.arrayBuffer())]);
}
