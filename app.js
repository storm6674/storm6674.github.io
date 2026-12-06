const $=id=>document.getElementById(id);
const ICO=d=>`<svg class="ico" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const EYE=ICO('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>');
const EYEOFF=ICO('<path d="M17.9 17.9A10.1 10.1 0 0 1 12 19c-6.5 0-10-7-10-7a17.6 17.6 0 0 1 5.1-5.9M9.9 5.2A9.7 9.7 0 0 1 12 5c6.5 0 10 7 10 7a17.7 17.7 0 0 1-2.2 3.2M1 1l22 22"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>');
const PEN=ICO('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>');
const TRASH=ICO('<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/>');
const WIKI_S="https://runescape.wiki/w/Special:Search?search=";
const autoWiki=n=>WIKI_S+encodeURIComponent(n);
function wikiBtn(t){
  if(!t.wiki)return`<span class="a wk ph" aria-hidden="true">${BOOK}</span>`;
  const tt=t.wiki.indexOf(WIKI_S)===0?"Search the RS Wiki":"Open wiki page";
  return `<a class="a wk" href="${esc(t.wiki)}" target="_blank" rel="noopener" title="${tt}" aria-label="${tt}: ${esc(t.name)}">${BOOK}</a>`
}
const BOOK=ICO('<path d="M2 4h7a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H2z"/><path d="M22 4h-7a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h8z"/>');
const ACC={gold:["#f2b84b","#805600"],blue:["#5aa9ff","#1a62c9"],green:["#5fd38d","#1d7a45"],red:["#ff7a7a","#c02f2f"],purple:["#b794f6","#6b3fc0"],teal:["#4fd1c5","#0f7f78"],
  orange:["#ff9f45","#b45309"],yellow:["#ffe066","#806600"],lime:["#b5e655","#4d7c0f"],emerald:["#34d399","#047857"],cyan:["#38d9f5","#0e7490"],
  indigo:["#8c9eff","#3f51b5"],magenta:["#e879f9","#a21caf"],pink:["#ff8cc6","#be185d"],coral:["#ff8a70","#bf4328"],silver:["#c9d1d9","#4b5563"]};
const BTNS=[["wk","Wiki",()=>BOOK],["hd","Hide / show entry",()=>EYE]];

function readable(hex,light){
  let c=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
  const lum=a=>{
    const v=a.map(x=>{
      x/=255;
      return x<=.03928?x/12.92:Math.pow((x+.055)/1.055,2.4)
    });
    return .2126*v[0]+.7152*v[1]+.0722*v[2]
  };
  const bg=light?lum([245,244,240]):lum([18,18,18]),ratio=a=>(Math.max(lum(a),bg)+.05)/(Math.min(lum(a),bg)+.05);
  for(let i=0;i<30&&ratio(c)<4.5;i++)c=c.map(x=>Math.round(light?x*.9:x+(255-x)*.1));
  return "#"+c.map(x=>x.toString(16).padStart(2,"0")).join("")
}
const mq=window.matchMedia?matchMedia("(prefers-color-scheme: light)"):null;
const KEY="rschecklist-v2";
const RECENT_ONE_TIME_LIMIT=5;

let S,ROOT,RS=[],editK,DRAG,POP,TICK=null,Q="",UNDO=null,UT,PM=null;const SEL=new Set();
const trackerViews=new Map();
let trackerView;
const rankOf=(k,t)=>ROOT.doneLast&&S.done[k][t.id]?1:0;
const uid=()=>Math.random().toString(36).slice(2,9);
function defaultSubs(name){
  return (DEFAULT_SUBS[name]||[]).map(x=>({id:uid(),name:x[0],note:x[1]||""}))
}
function subs(t){
  return Array.isArray(t.subs)?t.subs:[]
}
function subCount(t,d){
  return subs(t).filter(s=>d[s.id]).length
}
function setParent(t,d,on){
  for(const s of subs(t)){
    if(on)d[s.id]=true;else delete d[s.id]
  }
  if(on){
    d[t.id]=true;
    trackerView.openShopRuns.delete(t.id)
  }else delete d[t.id]
}
function clearTask(t,d){
  setParent(t,d,false)
}
function defaultTask(t){
  return {id:uid(),name:t.name,url:t.url||"",note:t.note||"",wiki:t.wiki!==undefined?t.wiki:autoWiki(t.name),hidden:false,subs:defaultSubs(t.name)}
}
function fresh(){
  const s={tasks:{},done:{},cycle:{},showHidden:{},weeklyShopRunsMigrated:true};
  for(const k in DEFAULTS){
    s.tasks[k]=DEFAULTS[k].map(defaultTask);
    s.done[k]={};
    s.cycle[k]=0;
    s.showHidden[k]=false
  }
  return s
}
function clearSavedExpansion(data){
  if(!data||typeof data!=="object")return false;
  let changed=false;
  for(const key of ["collapsed","autoCol","oneTimeOpen"]){
    if(Object.hasOwn(data,key)){
      delete data[key];
      changed=true
    }
  }
  for(const tasks of Object.values(data.tasks||{})){
    if(!Array.isArray(tasks))continue;
    for(const task of tasks){
      if(task&&Object.hasOwn(task,"subOpen")){
        delete task.subOpen;
        changed=true
      }
    }
  }
  return changed;
}
function cleanProfileExpansion(root){
  let changed=false;
  for(const profile of Object.values(root.profiles)){
    if(clearSavedExpansion(profile?.data))changed=true;
  }
  return changed;
}
function load(){
  let o=null;
  try{
    o=JSON.parse(localStorage.getItem(KEY))
  }catch{}
  const savedRoot=o?.profiles?.[o.current]?o:null;
  const legacyData=o?.tasks&&o.done?o:null;
  ROOT=savedRoot||{current:"p1",profiles:{p1:{name:"Main",data:legacyData||fresh()}}};
  const linksChanged=normalizeQuickLinks(ROOT);
  const hadSavedExpansion=cleanProfileExpansion(ROOT);
  const needsShopRuns=!ROOT.profiles[ROOT.current].data.weeklyShopRunsMigrated;
  activateProfile();
  if(((savedRoot||legacyData)&&linksChanged)||hadSavedExpansion||(needsShopRuns&&S.weeklyShopRunsMigrated)){
    // Preserve the last user edit timestamp used for cloud conflict resolution.
    persistLocal();
  }
}
function migrateTask(profileData,from,to,name){
  profileData.tasks[from]=profileData.tasks[from].filter(task=>{
    if(task.name.toLowerCase()!==name)return true;
    clearTask(task,profileData.done[from]);
    profileData.tasks[to].push(task);
    return false;
  });
}
function migrateProfileData(profileData){
  profileData.showHidden=profileData.showHidden||{};
  profileData.streak=profileData.streak||{};
  profileData.oneTime=Array.isArray(profileData.oneTime)?profileData.oneTime.filter(validSavedOneTime).map(entry=>
    typeof entry==="string"?{id:"one-time-"+uid(),name:entry}:entry):[];
  profileData.oneTimeRecent=Array.isArray(profileData.oneTimeRecent)?profileData.oneTimeRecent
    .filter(validOneTime).slice(0,RECENT_ONE_TIME_LIMIT):[];
  for(const tasks of Object.values(profileData.tasks))for(const task of tasks){
    if(task.name!=="Dream of Iaia XP")continue;
    const oldName=task.name;
    task.name="Dream Of Iaia";
    if(task.wiki===autoWiki(oldName))task.wiki=autoWiki(task.name);
  }
  if(!profileData.weeklyTasksMigrated){
    migrateTask(profileData,"monthly","weekly","dream of iaia");
    migrateTask(profileData,"daily","weekly","crystal tree blossom");
    profileData.weeklyTasksMigrated=true;
  }
  if(!profileData.waterFiltrationMigrated){
    migrateTask(profileData,"weekly","monthly","water filtration");
    profileData.waterFiltrationMigrated=true;
  }
  if(!profileData.weeklyShopRunsMigrated){
    const existing=new Set(profileData.tasks.weekly.map(task=>task.name.trim().toLowerCase()));
    const shopRuns=DEFAULTS.weekly.filter(task=>["Herblore Shop run","Bloodweed Seed Shop run"].includes(task.name));
    for(const task of shopRuns){
      if(!existing.has(task.name.toLowerCase()))profileData.tasks.weekly.push(defaultTask(task));
    }
    // Retry on reload if the browser is still using an older defaults.js.
    profileData.weeklyShopRunsMigrated=shopRuns.length===2;
  }
  for(const task of profileData.tasks.monthly){
    if(task.name!=="God Statues"||task.godStatuesMigrated)continue;
    const existing=subs(task);
    const names=new Set(existing.map(sub=>sub.name.trim().toLowerCase()));
    task.subs=existing.concat(defaultSubs(task.name).filter(sub=>!names.has(sub.name.toLowerCase())));
    task.godStatuesMigrated=true;
    if(profileData.done.monthly[task.id])setParent(task,profileData.done.monthly,true);
  }
  for(const tasks of Object.values(profileData.tasks))for(const task of tasks){
    if(task.name!=="Invention Shop Run")continue;
    for(const shop of subs(task)){
      if(shop.name!=="Slayer Equipment"||!shop.note)continue;
      shop.note=shop.note
        .replace(/(^|[\r\n]|,\s*)[ \t]*Broad arrowheads[ \t]*,\s*/gi,"$1")
        .replace(/,[ \t]*Broad arrowheads[ \t]*(?=\r?$|\n)/gi,"")
        .replace(/^[ \t]*Broad arrowheads[ \t]*(?:\r?\n|$)/gim,"");
    }
  }
  for(const k in profileData.tasks)profileData.tasks[k].forEach(t=>{
    delete t.pinned;
    delete t.skipped;
    if(t.name==="Rune Shop Run"&&t.note==="Mage Bank, Wizards’ Guild, Lunar Isle, Mage of Zamorak, Pest Control, and Ali’s Discount Wares after The Feud")t.note="";
    if(t.name==="Invention Shop Run"&&t.note==="Slayer Equipment (any slayer master, or Burthorpe for separate stock): Enchanted gem pack, Broad arrowheads, Insulated boots\nZaff’s Superior Spellcasting (Varrock): Armour, staves, wands, orbs\nBetty’s Magic Emporium (Port Sarim): Armour, staves, wands, orbs\nLowe’s Archery Emporium (Varrock): Armour, crossbows, bows\nMartin Thwait’s Lost and Found (Rogue’s Den): Knives and claws\nWhite Knight Master Armoury (White Knights’ Castle): All items\nAli Morrisane, after Ali the Trader (Al Kharid): Blackjacks")t.note="";
    if(t.subs===undefined||(t.name==="Broad Arrowheads"&&Array.isArray(t.subs)&&t.subs.length===0&&!t.broadShopMigrated)){
      t.subs=defaultSubs(t.name);
      if(t.name==="Broad Arrowheads")t.broadShopMigrated=true;
      if(profileData.done[k][t.id])setParent(t,profileData.done[k],true)
    }
    delete t.autoSub;
    if(subs(t).length){
      const d=profileData.done[k];
      if(subCount(t,d)===subs(t).length)d[t.id]=true;else delete d[t.id]
    }
    for(const sub of subs(t))delete sub.wiki;
    if(t.name==="Fort BXP"&&(t.wiki===undefined||t.wiki===autoWiki(t.name)))t.wiki="";
    if(t.wiki===undefined)t.wiki=t.name==="Invention Shop Run"?"":autoWiki(t.name)
  })
}
function activateProfile(){
  S=ROOT.profiles[ROOT.current].data;
  if(!trackerViews.has(ROOT.current))trackerViews.set(ROOT.current,{collapsedSections:new Set(),openShopRuns:new Set(),showToDo:false});
  trackerView=trackerViews.get(ROOT.current);
  migrateProfileData(S);
}
function clearUndoOnSave(){
  if(UNDO?.bulk){
    UNDO=null;
    $("bulkUndo").hidden=true
  }
  if(UNDO?.oneTime){
    UNDO=null;
    $("toast").classList.remove("show")
  }
}
function persistLocal(modified){
  let failed=false;
  try{
    localStorage.setItem(KEY,JSON.stringify(ROOT));
    if(modified!==undefined)localStorage.setItem(KEY+".modified",String(modified));
  }catch{
    failed=true;
  }
  const status=$("localSaveError");
  if(status&&status.hidden===failed){
    status.hidden=!failed;
    status.textContent=failed?"Could not save changes in this browser. Export a backup from Backup & Restore to keep your changes.":"";
  }
}
function save(){
  clearUndoOnSave();
  persistLocal(Date.now());
  try{
    window.dispatchEvent(new CustomEvent("rschecklist:save"))
  }catch{}
}
function checkResets(){
  const n=new Date();
  let ch=false;
  for(const k in CYCLES){
    const l=CYCLES[k].last(n);
    if((S.cycle[k]||0)<l){
      S.done[k]={};
      S.cycle[k]=l;
      ch=true;
      RS.push(CYCLES[k].title)
    }
  }
  if(ch)save();
  return ch
}
function streakOf(k){
  return S.streak[k]||(S.streak[k]={n:0,best:0,last:0,p:null})
}
const UTC_DAY=864e5;
function vacationPeriods(){
  return Array.isArray(ROOT.vacations)?ROOT.vacations:[]
}
function vacationActive(now=Date.now()){
  return vacationPeriods().some(period=>period&&period.start<=now&&now<period.end);
}
function protectedReset(reset){
  return vacationPeriods().some(period=>period&&period.start<reset&&reset<=period.end);
}
function continuesStreak(k,last,current){
  if(!last||last>current)return false;
  let reset=current;
  while(reset>last){
    const previous=CYCLES[k].prev(reset);
    if(previous===last)return true;
    if(!protectedReset(reset))return false;
    reset=previous;
  }
  return reset===last;
}
function syncStreak(k,vis){
  const L=S.cycle[k];
  if(!L)return false;
  if(vacationActive())return false;
  const st=streakOf(k),d=S.done[k],full=vis.length>0&&vis.every(t=>d[t.id]);
  if(full&&st.last!==L){
    st.p={n:st.n,best:st.best,last:st.last};
    st.n=continuesStreak(k,st.last,L)?st.n+1:1;
    st.last=L;
    st.best=Math.max(st.best,st.n);
    return true
  }
  if(!full&&st.last===L&&st.p){
    st.n=st.p.n;
    st.best=st.p.best;
    st.last=st.p.last;
    st.p=null;
    return true
  }
  return false
}
function curStreak(k){
  const st=S.streak[k];
  return st&&continuesStreak(k,st.last,S.cycle[k])?st.n:0
}
const calendarDateOptions={year:"numeric",month:"short",day:"numeric"};
const localDateFormat=new Intl.DateTimeFormat(undefined,calendarDateOptions);
const vacationDateFormat=new Intl.DateTimeFormat(undefined,{...calendarDateOptions,timeZone:"UTC"});
const resetDateFormat=new Intl.DateTimeFormat(undefined,{
  ...calendarDateOptions,weekday:"short",hour:"numeric",minute:"2-digit",timeZoneName:"short"
});
function undoSnapshot(){
  return {cur:ROOT.current,p:JSON.stringify(ROOT.profiles)}
}
function snap(msg){
  UNDO=undoSnapshot();
  $("bulkUndo").hidden=true;
  toast(msg)
}
function toast(msg){
  const snapshot=UNDO;
  $("tmsg").textContent=msg;
  $("toast").classList.add("show");
  clearTimeout(UT);
  UT=setTimeout(()=>{
    $("toast").classList.remove("show");
    if(snapshot?.oneTime&&UNDO===snapshot)UNDO=null;
  },8000);
}
function applyTheme(){
  const t=ROOT.theme||"dark";
  const light=t==="light"||(t==="auto"&&mq&&mq.matches),custom=/^#[0-9a-f]{6}$/i.test(ROOT.accent||""),name=ACC[ROOT.accent]?ROOT.accent:"gold";
  document.documentElement.dataset.theme=light?"light":"dark";
  document.documentElement.style.setProperty("--accent",custom?readable(ROOT.accent,light):ACC[name][light?1:0]);
  document.querySelector('meta[name=theme-color]').content=light?"#f6f7f9":"#000000";
  const cp=$("acCustom");
  cp.classList.toggle("on",custom);
  cp.value=custom?ROOT.accent:ACC[name][0];
  cp.setAttribute("aria-label",custom?"Custom accent colour, selected":"Custom accent colour");
  document.querySelectorAll("[data-th]").forEach(b=>{
    const active=b.dataset.th===t;
    b.classList.toggle("on",active);
    b.setAttribute("aria-pressed",String(active))
  });
  document.querySelectorAll(".swb").forEach(b=>{
    const selected=!custom&&b.dataset.ac===name;
    b.style.background=ACC[b.dataset.ac][light?1:0];
    b.setAttribute("aria-pressed",String(selected));
  })
}
function buildSwatches(){
  const r=$("acRow");
  r.innerHTML="";
  for(const k of ["gold","blue","green","red","purple","teal"]){
    const b=document.createElement("button");
    b.className="swb";
    b.dataset.ac=k;
    b.title=k[0].toUpperCase()+k.slice(1);
    b.setAttribute("aria-label",b.title+" accent");
    r.appendChild(b)
  }
  const c=document.createElement("input");
  c.type="color";
  c.id="acCustom";
  c.value="#f2b84b";
  c.title="Custom colour";
  c.setAttribute("aria-label","Custom accent colour");
  c.oninput=()=>{
    ROOT.accent=c.value;
    save();
    applyTheme()
  };
  const picker=document.createElement("span");
  picker.className="accent-picker";
  picker.innerHTML='<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 7 5 5M9 10l6.5-6.5a2.8 2.8 0 0 1 4 4L13 14l-4-4Z"/><path d="m10 11-6 6v3h3l6-6"/></svg>';
  picker.appendChild(c);
  r.appendChild(picker)
}
function fmt(ms){
  const seconds=Math.max(0,Math.ceil(ms/1000));
  if(ms<60000)return `${seconds}s`;
  const minutes=Math.floor(ms/60000),days=Math.floor(minutes/1440),hours=Math.floor(minutes/60)%24;
  const remainingMinutes=minutes%60;
  if(days)return `${days}d ${hours}h ${remainingMinutes}m`;
  return hours?`${hours}h ${remainingMinutes}m`:`${remainingMinutes}m`;
}
const esc=t=>String(t).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const fixUrl=u=>u&&!/^https?:\/\//i.test(u)?"https://"+u:u;


function celebrate(sec){
  if(ROOT.celebrations===false||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  sec.querySelector(":scope > .celebration")?.remove();
  sec.classList.add("pop");
  const burst=document.createElement('div');
  burst.className='celebration';
  burst.setAttribute('aria-hidden','true');
  for(let i=0;i<28;i++){
    const piece=document.createElement('i'),angle=Math.PI*2*i/28,dist=35+Math.random()*90;
    piece.style.setProperty('--dx',Math.cos(angle)*dist+'px');
    piece.style.setProperty('--dy',Math.sin(angle)*dist-25+'px');
    piece.style.setProperty('--spin',(Math.random()*720-360)+'deg');
    piece.style.setProperty('--piece',['var(--accent)','var(--ok)','#ffd166','#ffffff'][i%4]);
    burst.appendChild(piece);
  }
  sec.appendChild(burst);
  setTimeout(()=>{
    if(burst.parentNode===sec)sec.classList.remove("pop");
    burst.remove();
  },950);
}
const mobileTouch=matchMedia("(pointer: coarse)");
function canSwipe(){
  return mobileTouch.matches&&navigator.maxTouchPoints>0&&ROOT.swipeActions!==false
}
function bindSwipe(li,onRight){
  let start=null;
  const clear=()=>{
    start=null;
    li.classList.remove('swipe-right');
    li.style.removeProperty('--swipe-x')
  };
  li.addEventListener('touchstart',e=>{
    clear();
    if(!canSwipe()||document.body.classList.contains('edit')||e.touches.length!==1||e.target.closest('button,input,a,.info'))return;
    const t=e.touches[0];
    start={x:t.clientX,y:t.clientY,id:t.identifier,locked:false};
  },{passive:true});
  li.addEventListener('touchmove',e=>{
    if(!start)return;
    if(!canSwipe()||e.touches.length!==1){
      clear();
      return
    }
    const t=e.touches[0],dx=t.clientX-start.x,dy=t.clientY-start.y;
    if(!start.locked){
      if(Math.abs(dy)>12&&Math.abs(dy)>Math.abs(dx)){
        clear();
        return
      }
      if(Math.abs(dx)<12||Math.abs(dx)<Math.abs(dy)*1.5)return;
      start.locked=true
    }
    if(dx<0){
      clear();
      return
    }
    if(e.cancelable)e.preventDefault();
    li.classList.toggle('swipe-right',dx>0);
    li.style.setProperty('--swipe-x',Math.min(75,dx)+'px');
  },{passive:false});
  li.addEventListener('touchcancel',clear,{passive:true});
  li.addEventListener('touchend',e=>{
    if(!start)return;
    const t=Array.from(e.changedTouches).find(t=>t.identifier===start.id);
    const dx=t?t.clientX-start.x:0,dy=t?t.clientY-start.y:0;
    const valid=start.locked&&Math.abs(dx)>=65&&Math.abs(dx)>Math.abs(dy)*1.5;
    clear();
    if(!valid||dx<0||!canSwipe()||document.body.classList.contains('edit'))return;
    if(e.cancelable)e.preventDefault();
    if(onRight()){
      try{
        navigator.vibrate?.(18)
      }catch{}
    }
  },{passive:false});
}

const UI_ICONS={daily:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>',weekly:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-13 4h2m4 0h2m-8 3h2"/>',monthly:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',all:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>'};
function validSavedOneTime(entry){
  return typeof entry==="string"?!!entry.trim():validOneTime(entry);
}
function validOneTime(entry){
  return typeof entry?.id==="string"&&!!entry.id&&typeof entry.name==="string"&&!!entry.name.trim();
}
let oneTimeEditor;
function applyOneTimeChange(message,change){
  const snapshot={...undoSnapshot(),oneTime:true};
  $("toast").classList.remove("show");
  change();
  save();
  render();
  UNDO=snapshot;
  toast(message);
}
function openOneTimeEditor(entry=null){
  if(vacationActive())return;
  const field=$("oneTimeName");
  oneTimeEditor={entries:S.oneTime,entry};
  $("oneTimeDialogTitle").textContent=entry?"Edit to-do":"Add to-do";
  $("oneTimeSave").textContent=entry?"Save to-do":"Add to-do";
  field.value=entry?.name||"";
  $("oneTimeDialog").showModal();
  field.select();
}
$("oneTimeAdd").onclick=()=>openOneTimeEditor();
$("oneTimeCancel").onclick=()=>$("oneTimeDialog").close();
$("oneTimeDialog").addEventListener("close",()=>{
  if(!$("oneTimeDialog").open)oneTimeEditor=null;
});
$("oneTimeForm").onsubmit=e=>{
  e.preventDefault();
  const name=$("oneTimeName").value.trim();
  if(!name||vacationActive()||!oneTimeEditor)return;
  const {entries,entry}=oneTimeEditor;
  $("oneTimeDialog").close();
  if(S.oneTime!==entries||entry&&!entries.includes(entry))return;
  if(!entry){
    applyOneTimeChange(`Added “${name}”`,()=>entries.push({id:"one-time-"+uid(),name}));
  }else if(name!==entry.name){
    applyOneTimeChange(`Renamed to “${name}”`,()=>{
      entry.name=name
    });
  }
  const target=entry?$("oneTimeList").querySelector(`li[data-task-id="${CSS.escape(entry.id)}"] .en`):$("oneTimeAdd");
  (target||$("searchReset")).focus({preventScroll:true});
};
function removeOneTime(entry,completed){
  const index=S.oneTime.indexOf(entry);
  if(index<0||vacationActive())return;
  const list=$("oneTimeList"),panel=$("oneTime");
  const position=Array.from(list.children).findIndex(row=>row.dataset.taskId===entry.id);
  applyOneTimeChange(`${completed?"Completed":"Deleted"} “${entry.name}”`,()=>{
    SEL.delete(entry.id);
    S.oneTime.splice(index,1);
    if(completed){
      S.oneTimeRecent.unshift(entry);
      S.oneTimeRecent.splice(RECENT_ONE_TIME_LIMIT);
    }
  });
  if(completed)celebrate(panel.hidden?$("searchStatus"):panel);
  const next=list.children[Math.min(position,list.children.length-1)];
  (next?.querySelector(completed?'input[type="checkbox"]':".del")||(Q?$("searchReset"):$("oneTimeAdd"))).focus({preventScroll:true});
}
function restoreOneTime(entry){
  const index=S.oneTimeRecent.indexOf(entry);
  if(index<0||vacationActive())return;
  applyOneTimeChange(`Reopened “${entry.name}”`,()=>{
    S.oneTimeRecent.splice(index,1);
    S.oneTime.unshift(entry);
  });
  $("oneTimeList").querySelector("input.dc")?.focus();
}
function renderOneTimeRecent(hidden){
  const recent=$("oneTimeRecent"),list=$("oneTimeRecentList");
  recent.hidden=hidden||!S.oneTimeRecent.length;
  list.replaceChildren();
  if(recent.hidden)return;
  for(const entry of S.oneTimeRecent){
    const row=document.createElement("li"),label=document.createElement("label");
    const checkbox=document.createElement("input"),name=document.createElement("span");
    checkbox.type="checkbox";
    checkbox.checked=true;
    checkbox.setAttribute("aria-label",entry.name+" (uncheck to reopen)");
    checkbox.onchange=()=>{
      if(!checkbox.checked)restoreOneTime(entry)
    };
    name.textContent=entry.name;
    label.append(checkbox,name);
    row.append(label);
    list.append(row);
  }
}
function oneTimeGrip(entry,entries,list,row){
  const grip=document.createElement("button");
  grip.type="button";
  grip.className="one-time-grip";
  grip.textContent="⠿";
  grip.setAttribute("aria-label","Reorder "+entry.name+". Alt plus Up or Down.");
  grip.setAttribute("aria-keyshortcuts","Alt+ArrowUp Alt+ArrowDown");
  const move=destination=>{
    const from=entries.indexOf(entry);
    if(entries!==S.oneTime||vacationActive()||Q||from<0||destination<0||destination>=entries.length||destination===from)return;
    applyOneTimeChange("Moved “"+entry.name+"” to position "+(destination+1),()=>{
      entries.splice(from,1);
      entries.splice(destination,0,entry);
    });
    list.children[destination]?.querySelector(".one-time-grip")?.focus({preventScroll:true});
  };
  grip.onkeydown=e=>{
    if(!e.altKey||!["ArrowUp","ArrowDown"].includes(e.key))return;
    e.preventDefault();
    move(entries.indexOf(entry)+(e.key==="ArrowUp"?-1:1));
  };
  let drag;
  grip.onpointerdown=e=>{
    if(e.button!==0||!e.isPrimary||drag||vacationActive())return;
    e.preventDefault();
    grip.focus({preventScroll:true});
    grip.setPointerCapture(e.pointerId);
    const from=entries.indexOf(entry);
    drag={id:e.pointerId,from,to:from};
    row.classList.add("dragging");
  };
  grip.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    if(e.clientY<48)window.scrollBy(0,-16);
    else if(e.clientY>document.documentElement.clientHeight-48)window.scrollBy(0,16);
    drag.to=markReorderTarget([...list.children],drag.from,e);
  };
  const stop=(e,cancel=false)=>{
    if(drag?.id!==e.pointerId)return;
    const destination=drag.to;
    drag=null;
    if(grip.hasPointerCapture(e.pointerId))grip.releasePointerCapture(e.pointerId);
    row.classList.remove("dragging");
    list.querySelectorAll("[data-drop-side]").forEach(item=>delete item.dataset.dropSide);
    if(!cancel)move(destination);
  };
  grip.onpointerup=e=>stop(e);
  grip.onpointercancel=grip.onlostpointercapture=e=>stop(e,true);
  return grip;
}
function renderOneTime(query,editMode){
  const panel=$("oneTime"),list=$("oneTimeList");
  const entries=S.oneTime;
  const canReorder=entries.length>1&&!query&&!vacationActive();
  const rows=[];
  entries.forEach(entry=>{
    const {id,name}=entry;
    if(query&&!name.toLowerCase().includes(query))return;
    const row=document.createElement("li"),checkbox=document.createElement("input");
    const remove=document.createElement("button");
    remove.type="button";
    remove.className="a del";
    remove.setAttribute("data-destructive","");
    remove.title="Delete entry";
    remove.setAttribute("aria-label","Delete "+name);
    remove.innerHTML=TRASH;
    remove.onclick=()=>removeOneTime(entry,false);
    const grip=canReorder?[oneTimeGrip(entry,entries,list,row)]:[];
    row.dataset.taskId=id;
    checkbox.type="checkbox";
    if(editMode){
      checkbox.className="sc";
      checkbox.checked=SEL.has(id);
      checkbox.setAttribute("aria-label","Select "+name);
      row.classList.toggle("sel",checkbox.checked);
      checkbox.onchange=()=>{
        if(checkbox.checked)SEL.add(id);else SEL.delete(id);
        row.classList.toggle("sel",checkbox.checked);
        updateBulk();
      };
      const title=document.createElement("span"),edit=document.createElement("button");
      title.className="n";
      title.textContent=name;
      edit.type="button";
      edit.className="a ed en";
      edit.setAttribute("aria-label","Edit "+name);
      edit.innerHTML=PEN+'<span class="entry-action-label">Edit</span>';
      edit.onclick=()=>openOneTimeEditor(entry);
      row.append(checkbox,title,edit,...grip,remove);
      rows.push(row);
      return;
    }
    checkbox.className="dc";
    checkbox.id="one-time-check-"+rows.length;
    checkbox.setAttribute("aria-label","Complete "+name);
    checkbox.onchange=()=>{
      if(checkbox.checked)removeOneTime(entry,true)
    };
    row.onclick=event=>{
      if(!event.target.closest("input,label,button"))checkbox.click();
    };
    const label=document.createElement("label");
    label.className="task-name-toggle";
    label.htmlFor=checkbox.id;
    label.textContent=name;
    const title=document.createElement("span"),text=document.createElement("b");
    title.className="n";
    text.append(label);
    title.append(text);
    row.append(checkbox,title,...grip,remove);
    rows.push(row);
  });
  list.replaceChildren(...rows);
  panel.hidden=!!query&&!rows.length;
  const expanded=editMode||!!query||trackerView.showToDo;
  $("oneTimeContent").hidden=!expanded;
  $("oneTimeToggle").setAttribute("aria-expanded",String(expanded));
  $("oneTimeToggle").disabled=editMode||!!query;
  const count=$("oneTimeCount");
  count.hidden=expanded;
  count.textContent=entryCount(entries.length);
  const empty=$("oneTimeEmpty"),add=$("oneTimeAdd");
  empty.hidden=entries.length>0||!!query;
  empty.querySelector("strong").textContent=S.oneTimeRecent.length?"No active to-dos":"No entries yet";
  if(!entries.length&&add.parentElement!==empty)empty.append(add);
  if(entries.length&&add.previousElementSibling!==list)list.after(add);
  add.hidden=!!query;
  renderOneTimeRecent(!expanded||editMode||!!query);
  return rows.length;
}
$("oneTimeToggle").onclick=()=>{
  trackerView.showToDo=!trackerView.showToDo;
  render();
  $("oneTimeToggle").focus({preventScroll:true});
};
function followTrackerJump(event){
  if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  const link=event.currentTarget;
  const target=$(link.hash.slice(1));
  if(!target)return;
  event.preventDefault();
  if(target.id==="oneTime"&&$("oneTimeContent").hidden)$("oneTimeToggle").click();
  target.scrollIntoView({block:"start"});
  target.focus({preventScroll:true});
}
$("jumpOneTime").onclick=followTrackerJump;
$("jumpResets").onclick=followTrackerJump;

function createRecurringTaskRow(task,checkboxId,{cycleKey,sectionTasks,done,visibleTasks,editMode,locked,query}){
  const isDone=!!done[task.id];
  const row=document.createElement("li");
  row.className=[isDone?"done":"",task.hidden?"hid":"",SEL.has(task.id)?"sel":""].filter(Boolean).join(" ");
  if(TICK&&TICK.id===task.id&&POP!==cycleKey)row.classList.add("just");
  const hasSubtasks=subs(task).length>0,canTapName=!hasSubtasks&&!editMode&&!locked;
  const label=canTapName?`<label class="task-name-toggle" for="${checkboxId}">${esc(task.name)}</label>`:hasSubtasks?"":esc(task.name);
  const entryLink=task.url?`<a href="${esc(task.url)}" target="_blank" rel="noopener" class="subparentlink" title="Open entry link" aria-label="Open entry link">↗</a>`:"";
  row.innerHTML=`<input type="checkbox" id="${checkboxId}" class="dc" aria-label="${esc(task.name)} complete" ${isDone?"checked":""}><input type="checkbox" class="sc" aria-label="Select" ${SEL.has(task.id)?"checked":""}><span class="n"><b${task.note?` title="${esc(task.note)}"`:""}>${label}${entryLink}</b>${task.hidden?'<span class="hidden-tag">Hidden</span>':""}${task.note?`<span class="info" title="Show notes">ⓘ</span><span class="note">${esc(task.note)}</span>`:""}</span>
    <button class="a ed en" title="Edit entry" aria-label="Edit entry">${PEN}<span class="entry-action-label">Edit</span></button>${wikiBtn(task)}<button class="a hd" title="${task.hidden?"Unhide":"Hide"}" aria-label="${task.hidden?"Unhide entry":"Hide entry"}" aria-pressed="${!!task.hidden}">${task.hidden?EYEOFF:EYE}<span class="entry-action-label">${task.hidden?"Unhide":"Hide"}</span></button><button class="a ed del" data-destructive title="Delete entry" aria-label="Delete entry">${TRASH}<span class="entry-action-label">Delete</span></button>`;
  row.querySelector(".sc").onchange=e=>{
    if(e.target.checked)SEL.add(task.id);else SEL.delete(task.id);
    row.classList.toggle("sel",e.target.checked);
    updateBulk()
  };
  const setTaskDone=checked=>{
    const wasFull=visibleTasks.length>0&&visibleTasks.every(x=>done[x.id]);
    if(checked&&ROOT.hideDone)snap("Task completed");
    setParent(task,done,checked);
    save();
    TICK=checked?{k:cycleKey,id:task.id}:null;
    if(!wasFull&&visibleTasks.length&&visibleTasks.every(x=>done[x.id]))POP=cycleKey;
    render();
  };
  row.querySelector(".dc").onchange=e=>setTaskDone(e.target.checked);
  if(!locked)bindSwipe(row,()=>{
    if(done[task.id])return false;
    setTaskDone(true);
    return true
  });
  const noteToggle=row.querySelector(".info");
  if(noteToggle)noteToggle.onclick=()=>row.classList.toggle("open");
  row.querySelector(".hd").onclick=()=>{
    task.hidden=!task.hidden;
    save();
    render()
  };
  row.querySelector(".en").onclick=()=>openEdit(cycleKey,task);
  row.querySelector(".del").onclick=()=>{
    {
      SEL.delete(task.id);
      snap("Entry deleted");
      S.tasks[cycleKey]=sectionTasks.filter(a=>a.id!==task.id);
      clearTask(task,done);
      save();
      render()
    }
  };
  row.dataset.taskId=task.id;
  row.draggable=!locked;
  row.ondragstart=e=>{
    DRAG={k:cycleKey,id:task.id};
    row.classList.add("dragging");
    e.dataTransfer.effectAllowed="move";
    try{
      e.dataTransfer.setData("text/plain",task.id)
    }catch{}
  };
  row.ondragend=()=>{
    setTaskDropTarget();
    DRAG=null;
    row.classList.remove("dragging")
  };
  row.ondragover=e=>{
    if(!DRAG)return;
    e.preventDefault();
    e.stopPropagation();
    setTaskDropTarget(DRAG.id===task.id?null:row,taskDropSide(row,e));
  };
  row.ondragleave=e=>{
    if(DRAG?.target===row&&!row.contains(e.relatedTarget))setTaskDropTarget()
  };
  row.ondrop=e=>{
    if(!DRAG)return;
    e.preventDefault();
    e.stopPropagation();
    const drag=DRAG,after=taskDropSide(row,e)==="after";
    setTaskDropTarget();
    DRAG=null;
    moveTask(drag.k,drag.id,cycleKey,task.id,after);
  };
  if(hasSubtasks){
    const expanded=trackerView.openShopRuns.has(task.id)||!!Q;
    const toggle=document.createElement("button");
    toggle.type="button";
    toggle.className="subtoggle";
    toggle.setAttribute("aria-expanded",String(expanded));
    toggle.innerHTML=`<span class="subname">${esc(task.name)}</span> <span class="subcount">${subCount(task,done)}/${subs(task).length}</span> <span class="subchevron" aria-hidden="true">${ICO('<path d="m9 4 8 8-8 8"/>')}</span>`;
    toggle.onclick=()=>{
      if(Q)return;
      if(expanded)trackerView.openShopRuns.delete(task.id);else trackerView.openShopRuns.add(task.id);
      render()
    };
    row.querySelector(".n>b").prepend(toggle);
    const panel=document.createElement("div");
    panel.className="subpanel";
    panel.hidden=!expanded;
    for(const sub of subs(task)){
      const subtaskButton=document.createElement("button");
      subtaskButton.type="button";
      subtaskButton.className="subitem";
      subtaskButton.setAttribute("aria-pressed",String(!!done[sub.id]));
      subtaskButton.innerHTML=`<span>${esc(sub.name)}</span>${sub.note?`<small>${esc(sub.note)}</small>`:""}`;
      subtaskButton.onclick=()=>{
        snap("Subtask updated");
        const wasFull=visibleTasks.length>0&&visibleTasks.every(x=>done[x.id]);
        if(done[sub.id])delete done[sub.id];else done[sub.id]=true;
        if(subCount(task,done)===subs(task).length){
          done[task.id]=true;
          trackerView.openShopRuns.delete(task.id)
        }else if(subCount(task,done)<subs(task).length)delete done[task.id];
        if(!wasFull&&visibleTasks.length&&visibleTasks.every(x=>done[x.id]))POP=cycleKey;
        save();
        render();
        if(subtaskButton.isConnected===false){
          const next=document.querySelector(`[data-sub-id="${CSS.escape(sub.id)}"]`);
          if(next&&!next.closest("[hidden]"))next.focus({preventScroll:true})
        }
      };
      subtaskButton.dataset.subId=sub.id;
      panel.appendChild(subtaskButton)
    }
    row.querySelector(".n").appendChild(panel);
    panel.addEventListener("touchstart",e=>e.stopPropagation(),{passive:true});
    panel.addEventListener("dragstart",e=>e.preventDefault());
  }
  if(Q){
    for(const node of row.querySelectorAll(".n b:not(:has(.subtoggle)),.subname,.subitem span,.subitem small,.note")){
      const walker=document.createTreeWalker(node,NodeFilter.SHOW_TEXT);
      const texts=[];
      while(walker.nextNode())texts.push(walker.currentNode);
      for(const text of texts){
        const raw=text.nodeValue,lower=raw.toLowerCase();
        let pos=0,at;
        const frag=document.createDocumentFragment();
        while((at=lower.indexOf(query,pos))!==-1){
          frag.append(raw.slice(pos,at));
          const mark=document.createElement("mark");
          mark.textContent=raw.slice(at,at+query.length);
          frag.append(mark);
          pos=at+query.length
        }
        if(pos){
          frag.append(raw.slice(pos));
          text.replaceWith(frag)
        }
      }
    }
  }
  return row
}

function renderRecurringSection(cycleKey,{app,streakPanel,firstUse,editMode,locked,query,nextCheckboxId,visibleTasks}){
  const section=document.createElement("section");
  if(cycleKey==="daily"){
    section.id="tracker-daily";
    section.tabIndex=-1;
  }
  const tasks=S.tasks[cycleKey],done=S.done[cycleKey];
  const hiddenCount=tasks.filter(t=>t.hidden).length,shownTasks=[],showHidden=!!S.showHidden[cycleKey];
  const completedCount=visibleTasks.filter(t=>done[t.id]).length,complete=visibleTasks.length>0&&completedCount===visibleTasks.length;
  section.dataset.k=cycleKey;
  section.toggleAttribute("data-incomplete",completedCount<visibleTasks.length);
  section.classList.toggle("empty-section",!tasks.length);
  const currentStreak=curStreak(cycleKey),bestStreak=S.streak[cycleKey]?S.streak[cycleKey].best:0;
  const shopRuns=tasks.filter(t=>subs(t).length),allShopRunsOpen=shopRuns.length>0&&shopRuns.every(t=>trackerView.openShopRuns.has(t.id));
  const collapsed=trackerView.collapsedSections.has(cycleKey)&&!Q;
  const sectionActions=cycleKey.charAt(0).toUpperCase()+cycleKey.slice(1)+" actions";
  const resetDetail=`Next reset: ${resetDateFormat.format(CYCLES[cycleKey].next(S.cycle[cycleKey]))}`;
  section.innerHTML=`<div class="head"><button class="h2c" aria-label="Toggle ${CYCLES[cycleKey].title}" aria-expanded="${!collapsed}"><span class="section-icon">${ICO(UI_ICONS[cycleKey])}</span><span class="section-title">${CYCLES[cycleKey].title}<span class="section-chevron">${ICO('<path d="m6 9 6 6 6-6"/>')}</span></span></button><div class="section-total"><strong aria-label="${completedCount} of ${visibleTasks.length} entries complete" style="--count-width:${String(visibleTasks.length).length*2+1}ch">${complete?ICO('<path d="m5 12 4 4L19 6"/>'):""}<span>${completedCount}/${visibleTasks.length}</span></strong></div><details class="section-menu"><summary title="${sectionActions}" aria-label="${sectionActions}">${ICO('<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>')}</summary><div class="section-actions"><button data-all ${visibleTasks.length?"":"disabled"}>${complete?"Unmark all":"Mark all complete"}</button>${shopRuns.length?`<button data-shop-toggle ${Q?"disabled":""}>${allShopRunsOpen?"Collapse":"Expand"} all shop runs</button>`:""}${hiddenCount&&!editMode&&!Q?`<button data-sh class="${showHidden?"on":""}">${showHidden?"Hide":"Show"} hidden (${hiddenCount})</button>`:""}<button class="ed" data-sel>Select all</button></div></details></div>
      <div class="bar"><i style="width:${visibleTasks.length?completedCount/visibleTasks.length*100:0}%"></i></div><div class="sub" ${ROOT.showResetCountdowns===false?"hidden":""}><span class="reset-time" tabindex="0" role="group" aria-describedby="reset-detail-${cycleKey}">Resets in <span class="timer" data-k="${cycleKey}"></span><span class="reset-detail" id="reset-detail-${cycleKey}" role="tooltip">${esc(resetDetail)}</span></span></div><ul></ul>
      <div class="add"><button type="button" data-new>＋ Add entry</button></div>`;
  const streakDetails=()=>{
    const unit=CYCLES[cycleKey].unit;
    $("streakTitle").textContent=CYCLES[cycleKey].title+" streak";
    $("streakCurrent").textContent=currentStreak+" "+unit+(currentStreak===1?"":"s");
    $("streakBest").textContent=bestStreak+" "+unit+(bestStreak===1?"":"s");
    $("dlgStreak").showModal()
  };
  const streakButton=document.createElement("button");
  streakButton.type="button";
  streakButton.className="tracker-streak-item";
  streakButton.innerHTML=`<small>${({day:"Daily",week:"Weekly",month:"Monthly"})[CYCLES[cycleKey].unit] || CYCLES[cycleKey].title}</small><strong>${ICO('<path d="M12 22c4 0 7-3 7-7 0-4-3-7-5-10 0 3-1 5-3 6 0-3-2-6-3-7 0 4-4 7-4 11 0 4 3 7 8 7Z"/>')}<span>${currentStreak}</span></strong>`;
  streakButton.setAttribute("aria-label",CYCLES[cycleKey].title+" streak: "+currentStreak+" "+CYCLES[cycleKey].unit+(currentStreak===1?"":"s"));
  streakButton.title="Personal best: "+bestStreak;
  streakButton.onclick=streakDetails;
  streakPanel.appendChild(streakButton);
  const shopToggle=section.querySelector("[data-shop-toggle]");
  if(shopToggle)shopToggle.onclick=()=>{
    if(Q)return;
    for(const task of shopRuns){
      if(allShopRunsOpen)trackerView.openShopRuns.delete(task.id);else trackerView.openShopRuns.add(task.id)
    }
    render()
  };
  const menu=section.querySelector(".section-menu");
  menu.addEventListener("toggle",()=>{
    if(menu.open)document.querySelectorAll(".section-menu[open]").forEach(other=>{
      if(other!==menu)other.open=false
    })
  });
  if(collapsed)section.classList.add("col");
  section.querySelector(".h2c").onclick=()=>{
    if(Q)return;
    if(collapsed)trackerView.collapsedSections.delete(cycleKey);else trackerView.collapsedSections.add(cycleKey);
    render()
  };
  const taskList=section.querySelector("ul");
  if(complete)section.classList.add("full");
  if(POP===cycleKey&&complete)celebrate(section);
  if(TICK&&TICK.k===cycleKey&&POP!==cycleKey){
    section.classList.add("tk");
    const progressBar=section.querySelector(".bar i");
    if(progressBar)progressBar.style.setProperty("--from",(visibleTasks.length?Math.max(0,completedCount-1)/visibleTasks.length*100:0)+"%")
  }
  tasks.map((t,i)=>[t,i]).sort((a,b)=>rankOf(cycleKey,a[0])-rankOf(cycleKey,b[0])||a[1]-b[1]).map(x=>x[0]).forEach(t=>{
    if(t.hidden&&!showHidden&&!editMode&&!Q)return;
    if(ROOT.hideDone&&done[t.id]&&!Q&&!editMode)return;
    if(Q&&!(t.name+" "+(t.note||"")+" "+subs(t).map(s=>s.name+" "+(s.note||"")).join(" ")).toLowerCase().includes(query))return;
    shownTasks.push(t);
    const checkboxId=nextCheckboxId();
    taskList.appendChild(createRecurringTaskRow(t,checkboxId,{cycleKey,sectionTasks:tasks,done,visibleTasks,editMode,locked,query}))
  });
  if(!shownTasks.length&&!Q){
    const empty=document.createElement("li");
    empty.className="empty-state";
    const message=document.createElement("span"),action=document.createElement("button");
    action.type="button";
    if(!tasks.length){
      message.textContent=`No ${cycleKey} tasks yet`;
      action.hidden=true;
    }else if(!editMode&&ROOT.hideDone&&visibleTasks.length){
      message.textContent="No entries match your filters";
      action.textContent="Clear Filters";
      action.dataset.viewAction="";
      action.onclick=()=>$("searchReset").click();
    }else if(hiddenCount&&!showHidden){
      message.textContent="All entries are hidden";
      action.textContent="Show hidden entries";
      action.dataset.viewAction="";
      action.onclick=()=>{
        S.showHidden[cycleKey]=true;
        save();
        render()
      };
    }else{
      message.textContent="No entries in this view";
      action.hidden=true;
    }
    empty.append(message,action);
    taskList.appendChild(empty);
  }
  section.querySelector("[data-all]").onclick=()=>{
    if(!visibleTasks.length)return;
    const wasFull=visibleTasks.every(t=>done[t.id]);
    snap(CYCLES[cycleKey].title+(wasFull?" unmarked":" marked complete"));
    visibleTasks.forEach(t=>setParent(t,done,!wasFull));
    if(!wasFull){
      POP=cycleKey
    }
    save();
    render()
  };
  const showHiddenButton=section.querySelector("[data-sh]");
  if(showHiddenButton)showHiddenButton.onclick=()=>{
    S.showHidden[cycleKey]=!showHidden;
    save();
    render()
  };
  const selectAll=section.querySelector("[data-sel]");
  selectAll.hidden=shownTasks.length<2;
  selectAll.onclick=()=>{
    const every=shownTasks.every(t=>SEL.has(t.id));
    shownTasks.forEach(t=>every?SEL.delete(t.id):SEL.add(t.id));
    render()
  };
  section.querySelector("[data-new]").onclick=()=>openNewEntry(cycleKey);
  section.ondragover=e=>{
    if(DRAG){
      e.preventDefault();
      setTaskDropTarget(section,"after")
    }
  };
  section.ondragleave=e=>{
    if(DRAG?.target===section&&!section.contains(e.relatedTarget))setTaskDropTarget()
  };
  section.ondrop=e=>{
    if(DRAG){
      e.preventDefault();
      const drag=DRAG;
      setTaskDropTarget();
      DRAG=null;
      moveTask(drag.k,drag.id,cycleKey,null)
    }
  };
  section.hidden=firstUse||(!!Q&&!shownTasks.length);
  app.appendChild(section);
  return shownTasks.length
}

function render(){
  const locked=vacationActive();
  if(locked&&document.body.classList.contains("edit")){
    $("edit").onclick();
    return
  }
  document.body.classList.add("compact");
  syncQuickActions();
  syncView();
  syncSidebar();
  syncQuick();
  document.body.classList.toggle("searching",!!Q);
  const editMode=document.body.classList.contains("edit"),query=Q.toLowerCase();
  const firstUse=!editMode&&!Q&&!locked&&Object.keys(CYCLES).every(k=>!S.tasks[k].length);
  const app=$("app"),bulk=$("bulk"),vacationBanner=$("vacationBanner"),firstTask=$("firstTask"),oneTime=$("oneTime");
  bulk.hidden=!editMode;
  firstTask.hidden=!firstUse;
  firstTask.tabIndex=-1;
  oneTime.tabIndex=-1;
  $("trackerJumps").hidden=app.hidden||editMode||!!Q;
  $("jumpResets").hash=firstUse?"firstTask":"tracker-daily";
  if(firstUse)firstTask.querySelector("h3").textContent=S.oneTime.length||S.oneTimeRecent.length?"No recurring entries yet":"Your tracker is empty!";
  app.replaceChildren(bulk,vacationBanner,firstTask);
  app.classList.toggle("vacation-locked",locked);
  vacationBanner.hidden=!locked;
  $("edit").disabled=locked;
  $("actionMenu").querySelector('[data-action="add"]').hidden=locked;
  if(locked){
    DRAG=null;
    UNDO=null;
    $("toast").classList.remove("show");
    if($("dlgE").open)$("dlgE").close();
    if($("oneTimeDialog").open)$("oneTimeDialog").close();
  }
  app.classList.toggle("show-task-notes",ROOT.showTaskNotesInline===true);
  let taskNumber=0;
  const nextCheckboxId=()=>`task-done-${++taskNumber}`;
  const streakPanel=document.createElement("div");
  streakPanel.className="tracker-streak-summary";
  streakPanel.setAttribute("role","group");
  streakPanel.setAttribute("aria-label","Streak summary");
  streakPanel.hidden=firstUse||ROOT.showStreakSummary===false;
  app.appendChild(streakPanel);
  app.appendChild(oneTime);
  let matches=renderOneTime(query,editMode);
  for(const cycleKey in CYCLES){
    const visibleTasks=S.tasks[cycleKey].filter(task=>!task.hidden);
    if(syncStreak(cycleKey,visibleTasks))save();
    matches+=renderRecurringSection(cycleKey,{
      app,streakPanel,firstUse,editMode,locked,query,nextCheckboxId,visibleTasks
    });
  }
  const filters=[];
  if(Q)filters.push([`Search: “${Q.trim()}”`,clearSearch]);
  else if(!editMode){
    if(Object.keys(CYCLES).some(k=>S.showHidden[k]))filters.push(["Showing hidden entries",()=>{
      for(const k in CYCLES)S.showHidden[k]=false;
      save();
      render();
    }]);
    if(ROOT.hideDone)filters.push(["Completed entries hidden",()=>$("sideDone").click()]);
  }
  $("searchStatus").hidden=!filters.length||quickOpen||!!personalView;
  const resultCount=matches===0?"No entries match your filters":matches===1?"1 entry":`${matches} entries`;
  $("searchLabel").textContent=filters.length?resultCount:"";
  const chips=$("filterChips");
  chips.replaceChildren(...filters.map(([label,remove])=>{
    const button=document.createElement("button"),icon=document.createElement("span");
    button.type="button";
    button.textContent=label;
    button.setAttribute("aria-label",`Remove filter: ${label}`);
    icon.textContent="×";
    icon.setAttribute("aria-hidden","true");
    button.append(icon);
    button.onclick=()=>{
      remove();
      (chips.querySelector("button")||$("vbtn")).focus()
    };
    return button;
  }));
  if(locked){
    app.querySelectorAll("button:not(#vacationManage,[data-view-action]),input").forEach(control=>{
      control.disabled=true
    });
    app.querySelectorAll("a,summary,.info").forEach(control=>{
      control.inert=true
    });
  }
  POP=null;
  TICK=null;
  updateBulk();
  tick()
}

function tick(){
  const n=new Date();
  if(checkResets()){
    if(RS.length)notify(RS.join(", ")+" reset");
    RS=[];
    render();
    return
  }
  if(vacationActive(n.getTime())!==$("app").classList.contains("vacation-locked")){
    render();
    return
  }
  remindBeforeReset(n);
  document.querySelectorAll(".timer").forEach(el=>{
    const k=el.dataset.k,l=CYCLES[k].last(n),ms=CYCLES[k].next(l)-n.getTime();
    const countdown=fmt(ms);
    if(el.textContent!==countdown)el.textContent=countdown;
    const sc=el.closest("section");
    if(sc)sc.classList.toggle("warn",ms<WARN_MS[k]&&sc.hasAttribute("data-incomplete"))
  })
}

let editing=null,adding=false,draftSubs=[];
function drawSubs(){
  $("subError").textContent="";
  const host=$("subFields");
  host.hidden=!$("eMulti").checked;
  const list=$("subRows");
  list.innerHTML="";
  draftSubs.forEach((s,i)=>{
    const row=document.createElement("div");
    row.className="subeditor";
    row.innerHTML=`<input type="text" placeholder="Subtask name" aria-label="Subtask name" value="${esc(s.name)}"><input type="text" placeholder="Notes (optional)" aria-label="Subtask notes" value="${esc(s.note||"")}"><div class="row"><button type="button" data-remove>Remove</button></div>`;
    const inputs=row.querySelectorAll("input");
    ["name","note"].forEach((k,j)=>inputs[j].oninput=()=>{
      s[k]=inputs[j].value;
      if(k==="name")$("subError").textContent=""
    });
    row.querySelector("[data-remove]").onclick=()=>{
      draftSubs.splice(i,1);
      drawSubs()
    };
    list.appendChild(row)
  })
}
$("eMulti").onchange=()=>{
  if($("eMulti").checked&&!draftSubs.length)draftSubs.push({id:uid(),name:""});
  drawSubs()
};
$("subAdd").onclick=()=>{
  draftSubs.push({id:uid(),name:""});
  drawSubs()
};
function openNewEntry(k){
  openEdit(k,{id:uid(),name:"",hidden:false},true)
}
function updateEntryDuplicateHint(){
  const hint=$("entryDuplicateHint"),name=$("eN").value.trim().toLowerCase(),k=$("eL").value;
  const duplicate=!!name&&S.tasks[k]?.some(t=>t!==editing&&String(t.name).trim().toLowerCase()===name);
  hint.hidden=!duplicate;
  hint.textContent=duplicate?`A task with this name already exists in ${CYCLES[k].title}.`:"";
}
$("eN").addEventListener("input",updateEntryDuplicateHint);
$("eL").addEventListener("change",updateEntryDuplicateHint);
function openEdit(k,t,isNew=false){
  if(vacationActive())return;
  editing=t;
  editK=k;
  adding=isNew;
  $("entryTitle").textContent=adding?"Add entry":"Edit entry";
  $("eSave").textContent=adding?"Add entry":"Save entry";
  $("eDuplicate").hidden=adding;
  draftSubs=subs(t).map(s=>({...s}));
  $("eMulti").checked=!!draftSubs.length;
  drawSubs();
  $("eN").value=t.name;
  $("eU").value=t.url||"";
  $("eT").value=t.note||"";
  $("eW").value=t.wiki||"";
  $("eL").value=k;
  updateEntryDuplicateHint();
  $("entryOptions").open=!!(t.url||t.wiki||t.note||draftSubs.length);
  $("dlgE").showModal()
}
$("fE").onsubmit=e=>{
  const n=$("eN").value.trim();
  if(vacationActive()||!editing||!n){
    e.preventDefault();
    return
  }
  const next=$("eMulti").checked?draftSubs.filter(s=>s.name.trim()).map(s=>({id:s.id,name:s.name.trim(),note:(s.note||"").trim()})):[];
  if($("eMulti").checked&&!next.length){
    e.preventDefault();
    $("entryOptions").open=true;
    $("subError").textContent="Add at least one named subtask.";
    return
  }
  const d=S.done[editK],wasDone=!!d[editing.id],old=subs(editing);
  snap(adding?"Entry added":"Entry edited");
  for(const s of old)if(!next.some(x=>x.id===s.id))delete d[s.id];
  editing.name=n;
  editing.url=fixUrl($("eU").value.trim());
  editing.note=$("eT").value.trim();
  editing.wiki=fixUrl($("eW").value.trim());
  editing.subs=next;
  delete editing.autoSub;
  if(!old.length&&wasDone)setParent(editing,d,true);else if(next.length){
    if(subCount(editing,d)<next.length)delete d[editing.id];else{
      d[editing.id]=true;
      if(!wasDone)trackerView.openShopRuns.delete(editing.id)
    }
  }
  const nk=$("eL").value;
  if(adding){
    S.tasks[nk].push(editing);
    save();
    render()
  }else if(nk!==editK)moveTask(editK,editing.id,nk,null);else{
    save();
    render()
  }
};
$("eDuplicate").onclick=()=>{
  if(!editing||adding)return;
  const copy={...editing,id:uid(),name:$("eN").value.trim()+" (copy)",url:$("eU").value,note:$("eT").value,wiki:$("eW").value,subs:$("eMulti").checked?draftSubs.map(s=>({...s,id:uid()})):[]};
  const target=$("eL").value;
  $("dlgE").close();
  openEdit(target,copy,true)
};
$("eC").onclick=()=>$("dlgE").close();
$("firstTask").insertAdjacentHTML("afterbegin",ICO(UI_ICONS.all));
$("addFirstTask").onclick=()=>openNewEntry("daily");
$("eWa").onclick=()=>{
  const n=$("eN").value.trim();
  if(!n){
    $("eN").focus();
    $("eN").reportValidity();
    return
  }
  $("eW").value=autoWiki(n);
  $("eW").dispatchEvent(new Event("input",{bubbles:true}));
  $("eW").focus()
};
{
  const header=$("hdr"),toolbar=$("trackerToolbar"),jumps=$("trackerJumps"),workspace=$("workspace");
  const updateStickyOffsets=()=>{
    workspace.style.setProperty("--tracker-sticky-top",header.getBoundingClientRect().height+"px");
    workspace.style.setProperty("--tracker-toolbar-height",toolbar.getBoundingClientRect().height+"px");
    workspace.style.setProperty("--tracker-jumps-height",jumps.getBoundingClientRect().height+"px");
  };
  const observer=new ResizeObserver(updateStickyOffsets);
  observer.observe(header,{box:"border-box"});
  observer.observe(toolbar,{box:"border-box"});
  observer.observe(jumps,{box:"border-box"});
  updateStickyOffsets();
}
$("edit").onclick=()=>{
  const on=document.body.classList.toggle("edit");
  $("edit").classList.toggle("on",on);
  $("edit").setAttribute("aria-pressed",String(on));
  $("manageLabel").textContent=on?"Done":"Manage entries";
  $("edit").title=on?"Done editing (E)":"Manage entries (E)";
  $("manageIcon").setAttribute("d",on?"M5 12l4 4L19 6":"M9 6h12M9 12h12M9 18h12M3 6l1 1 2-2M3 12l1 1 2-2M3 18l1 1 2-2");
  if(!on)SEL.clear();
  render()
};
function undoChange(){
  if(vacationActive()||!UNDO)return;
  const {cur,p,bulk,oneTime}=UNDO;
  UNDO=null;
  SEL.clear();
  ROOT.profiles=JSON.parse(p);
  ROOT.current=ROOT.profiles[cur]?cur:Object.keys(ROOT.profiles)[0];
  if(bulk)$("bulkMessage").textContent="Bulk change undone";
  activateProfile();
  save();
  fillProf();
  render();
  $("toast").classList.remove("show");
  if(bulk)$("bulk").focus({preventScroll:true});
  if(oneTime)$(Q?"searchReset":"oneTimeAdd").focus({preventScroll:true});
}
$("tundo").onclick=undoChange;
$("bulkUndo").onclick=undoChange;
const trackerDisplayDefaults={showResetCountdowns:true,showStreakSummary:true,showTaskNotesInline:false};
function pendingVacation(now=Date.now()){
  return vacationPeriods().find(period=>period&&period.end>now);
}
const utcDate=timestamp=>new Date(timestamp).toISOString().slice(0,10);
function syncVacationSettings(){
  const now=Date.now(),period=pendingVacation(now),today=utcDate(now);
  $("vacationDates").hidden=!!period;
  $("vacationStop").hidden=!period;
  if(!$("vacationStart").value)$("vacationStart").value=today;
  if(period){
    const active=period.start<=now;
    const lastDay=Math.max(period.start,period.end-UTC_DAY);
    const dates=lastDay===period.start?vacationDateFormat.format(period.start):vacationDateFormat.formatRange(period.start,lastDay);
    $("vacationStatus").textContent=(active?"Active":"Scheduled")+" · "+dates+" UTC";
    $("vacationStop").textContent=active?"End vacation now":"Cancel scheduled vacation";
  }else{
    $("vacationStatus").textContent="";
  }
}
function syncVacationLength(){
  const custom=$("vacationLength").value==="custom";
  $("vacationDaysField").hidden=!custom;
  $("vacationDays").disabled=!custom;
}
$("vacationLength").onchange=syncVacationLength;
$("vacationForm").onsubmit=e=>{
  e.preventDefault();
  const now=Date.now(),date=$("vacationStart").value,start=Date.parse(date+"T00:00:00Z");
  const length=$("vacationLength").value;
  const days=length==="custom"?$("vacationDays").valueAsNumber:Number(length);
  const end=start+days*UTC_DAY;
  if(pendingVacation(now))return syncVacationSettings();
  if(!Number.isFinite(start)||utcDate(start)!==date||start<CYCLES.daily.last(new Date(now))){
    $("vacationStatus").textContent="Enter today or a future date in YYYY-MM-DD format.";
    return;
  }
  if(!Number.isSafeInteger(days)||days<1||end>Date.UTC(9999,11,31)+UTC_DAY){
    $("vacationStatus").textContent="Enter a valid vacation length in whole days.";
    return;
  }
  ROOT.vacations=[...vacationPeriods(),{start,end}];
  e.target.reset();
  syncVacationLength();
  save();
  syncVacationSettings();
  render();
};
$("vacationStop").onclick=()=>{
  const now=Date.now(),period=pendingVacation(now);
  if(!period)return syncVacationSettings();
  if(period.start>=now)ROOT.vacations=vacationPeriods().filter(item=>item!==period);
  else period.end=now;
  save();
  syncVacationSettings();
  render();
};
for(const key of Object.keys(trackerDisplayDefaults)){
  $(key).onchange=e=>{
    ROOT[key]=e.target.checked;
    save();
    render()
  };
}
$("theme").onclick=()=>{
  $("celebrations").checked=ROOT.celebrations!==false;
  for(const [key,defaultValue] of Object.entries(trackerDisplayDefaults))$(key).checked=ROOT[key]??defaultValue;
  $("swipeSetting").hidden=!mobileTouch.matches||!(navigator.maxTouchPoints>0);
  $("swipeActions").checked=ROOT.swipeActions!==false;
  $("dlgT").showModal();
};
$("tClose").onclick=()=>$("dlgT").close();
$("celebrations").onchange=e=>{
  ROOT.celebrations=e.target.checked;
  save()
};
$("swipeActions").onchange=e=>{
  ROOT.swipeActions=e.target.checked;
  save()
};
$("showQuickActions").onchange=e=>{
  ROOT.showQuickActions=e.target.checked;
  syncQuickActions();
  save()
};
$("quickLinksSameTab").onchange=e=>{
  ROOT.quickLinksSameTab=e.target.checked;
  save();
  quickLinks.drawLinks()
};
$("dlgT").addEventListener("click",e=>{
  const b=e.target.closest("[data-th],[data-ac]");
  if(!b)return;
  if(b.dataset.th)ROOT.theme=b.dataset.th;
  if(b.dataset.ac)ROOT.accent=b.dataset.ac;
  save();
  applyTheme()
});
if(mq&&mq.addEventListener)mq.addEventListener("change",()=>applyTheme());
$("dlast").onchange=e=>{
  ROOT.doneLast=e.target.checked;
  save();
  render()
};
function buildBtnOpts(){
  BTNS.forEach(([k,label,ico])=>{
    const l=document.createElement("label");
    l.className="opt";
  l.innerHTML=`<input type="checkbox" data-btn="${k}">${ico()}<span>${label}</span>`;
  l.querySelector("input").onchange=e=>{
    ROOT.btnOff=ROOT.btnOff||{};
    ROOT.btnOff[k]=!e.target.checked;
    save();
    render()
  };
  $("btnOpts").appendChild(l)
  })
}
function syncView(){
  const off=ROOT.btnOff||{};
  $("dlast").checked=!!ROOT.doneLast;
  BTNS.forEach(([k])=>{
    document.body.classList.toggle("no-"+k,!!off[k]);
    const i=document.querySelector(`[data-btn="${k}"]`);
    if(i)i.checked=!off[k]
  })
}
function encodeBackup(data){
  const bytes=new TextEncoder().encode(JSON.stringify(data));
  let binary="";
  for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(binary)
}
function showExport(){
  $("tok").value=encodeBackup(ROOT);
  $("copyStatus").textContent=""
}
function syncImportInput(){
  $("go").disabled=!$("imp").value.trim();
  $("err").hidden=true;
}
function openIO(){
  $("backupStatus").textContent="";
  showExport();
  $("imp").value="";
  syncImportInput();
  $("dlg").showModal()
}
$("io").onclick=openIO;
$("close").onclick=()=>$("dlg").close();
$("imp").oninput=syncImportInput;
$("copy").onclick=async()=>{
  $("backupStatus").textContent="";
  $("copyStatus").textContent="";
  $("tok").select();
  let copied=false;
  try{
    await navigator.clipboard.writeText($("tok").value);
    copied=true
  }
  catch{
    try{
      copied=document.execCommand("copy")
    }catch{}
  }
  if(copied)$("backupStatus").textContent="Backup copied";
  else $("copyStatus").textContent="Couldn’t copy automatically. Copy the selected code manually.";
};
function parseImport(text){
  const t=text.replace(/^\uFEFF/,"").trim();
  if(t[0]==="{")return JSON.parse(t);
  const bytes=Uint8Array.from(atob(t),char=>char.charCodeAt(0));
  return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes))
}
// Checks imported lists and fills in anything a hand-edited file left out
function cleanData(d){
  const obj=v=>v&&typeof v==="object"&&!Array.isArray(v);
  if(!obj(d)||!obj(d.tasks)||Object.keys(d.tasks).some(k=>!Object.prototype.hasOwnProperty.call(CYCLES,k)))throw 0;
  if(d.oneTime!==undefined&&(!Array.isArray(d.oneTime)||!d.oneTime.every(validSavedOneTime)))throw 0;
  if(d.oneTimeRecent!==undefined&&(!Array.isArray(d.oneTimeRecent)||
    !d.oneTimeRecent.every(validOneTime)))throw 0;
  d.done=obj(d.done)?d.done:{};
  d.cycle=obj(d.cycle)?d.cycle:{};
  for(const k in CYCLES){
    const L=d.tasks[k]===undefined?[]:d.tasks[k];
    if(!Array.isArray(L))throw 0;
    d.tasks[k]=L.map(t=>{
      if(!obj(t)||typeof t.name!=="string"||!t.name.trim())throw 0;
      t.id=String(t.id||uid());
      t.url=fixUrl(String(t.url||""));
      t.note=String(t.note||"");
      if(t.wiki!==undefined)t.wiki=fixUrl(String(t.wiki||""));
      if(t.subs!==undefined){
        if(!Array.isArray(t.subs))throw 0;
        t.subs=t.subs.map(s=>{
          if(!obj(s)||typeof s.name!=="string"||!s.name.trim())throw 0;
          return {id:String(s.id||uid()),name:s.name,note:String(s.note||"")}
        })
      }
      return t
    });
    d.done[k]=obj(d.done[k])?d.done[k]:{}
  }
  clearSavedExpansion(d);
  return d
}
$("go").onclick=async()=>{
  if($("go").disabled)return;
  $("err").hidden=true;
  let backup,isRoot;
  try{
    backup=parseImport($("imp").value);
    isRoot=!!(backup?.profiles&&typeof backup.current==="string"&&Object.prototype.hasOwnProperty.call(backup.profiles,backup.current));
    if(isRoot){
      Object.values(backup.profiles).forEach(p=>{
        p.name=String(p.name||"Character");
        cleanData(p.data)
      });
      normalizeQuickLinks(backup);
    }
    else cleanData(backup);
  }catch{
    $("err").hidden=false;
    return
  }
  const scope=isRoot?"all characters and their checklist progress":`the checklist and progress for “${ROOT.profiles[ROOT.current].name}”`;
  if(!await askConfirm(`Restoring this backup will replace ${scope}.`,"Restore backup",{destructive:true}))return;
  snap("Data imported");
  if(isRoot)ROOT=backup;else ROOT.profiles[ROOT.current].data=backup;
  SEL.clear();
  activateProfile();
  applyTheme();
  checkResets();
  RS=[];
  save();
  fillProf();
  render();
  $("dlg").close()
};
$("defs").onclick=async()=>{
  if(await askConfirm(`Replace the tasks and progress for “${ROOT.profiles[ROOT.current].name}” with the default checklist?`,"Reset checklist",{destructive:true})){
    snap("Reset to defaults");
    ROOT.profiles[ROOT.current].data=fresh();
    activateProfile();
    checkResets();
    RS=[];
    save();
    render();
    $("dlg").close()
  }
};

function setTaskDropTarget(target=null,side){
  if(!DRAG)return;
  if(DRAG.target&&DRAG.target!==target)delete DRAG.target.dataset.dropSide;
  DRAG.target=target;
  if(target)target.dataset.dropSide=side;
}
function taskDropSide(row,event){
  const bounds=row.getBoundingClientRect();
  return event.clientY<bounds.top+bounds.height/2?"before":"after";
}
function markReorderTarget(rows,from,event){
  const firstBelow=rows.findIndex(row=>taskDropSide(row,event)==="before");
  const slot=firstBelow<0?rows.length:firstBelow;
  const destination=slot>from?slot-1:slot;
  rows.forEach((row,index)=>{
    if(index===destination&&destination!==from)row.dataset.dropSide=destination>from?"after":"before";
    else delete row.dataset.dropSide;
  });
  return destination;
}
function moveTask(fk,id,tk,target,after=false){
  if(target===id)return;
  const from=S.tasks[fk],i=from.findIndex(x=>x.id===id);
  if(i<0)return;
  const [t]=from.splice(i,1);
  if(fk!==tk)clearTask(t,S.done[fk]);
  const to=S.tasks[tk],j=target?to.findIndex(x=>x.id===target):-1;
  to.splice(j<0?to.length:j+Number(after),0,t);
  save();
  render()
}
const RESET_REMINDER_MS=2*60*60*1000,resetReminders=new Map();
function notificationsEnabled(){
  return ROOT.notif&&"Notification" in window&&Notification.permission==="granted"
}
function remindBeforeReset(now){
  if(!notificationsEnabled()||vacationActive(now.getTime()))return;
  for(const [key,cycle] of Object.entries(CYCLES)){
    const deadline=cycle.next(cycle.last(now)),remaining=deadline-now.getTime();
    if(remaining<=0||remaining>RESET_REMINDER_MS)continue;
    const reminderKey=KEY+".reset-reminder."+ROOT.current+"."+key;
    if(resetReminders.get(reminderKey)===deadline)continue;
    if(!S.tasks[key].some(task=>!task.hidden&&!S.done[key][task.id]))continue;
    resetReminders.set(reminderKey,deadline);
    try{
      if(localStorage.getItem(reminderKey)===String(deadline))continue;
      localStorage.setItem(reminderKey,String(deadline));
    }catch{}
    const minutes=Math.ceil(remaining/60000);
    const time=minutes>=60?Math.floor(minutes/60)+" hr"+(minutes%60?" "+minutes%60+" min":""):minutes+" min";
    notify(`${ROOT.profiles[ROOT.current].name}: ${cycle.title} reset in ${time}. You still have unfinished tasks.`,reminderKey+"."+deadline);
  }
}
function notify(m,tag){
  if(!notificationsEnabled())return;
  const options={body:m,icon:"icon-192.png"};
  if(tag)options.tag=tag;
  const plain=()=>{
    try{
      new Notification("RSChecklist",options)
    }catch{}
  };
  if(!("serviceWorker" in navigator)){
    plain();
    return
  }
  navigator.serviceWorker.getRegistration().then(r=>r&&r.active?r.showNotification("RSChecklist",options):plain()).catch(plain)
}
function runePixelsUrl(name){
  return "https://runepixels.com/players/"+encodeURIComponent(String(name).trim().toLowerCase())+"/skills"
}
function fillProf(){
  const rp=$("runePixels"),name=ROOT.profiles[ROOT.current].name;
  const unnamed=!name.trim()||name.trim().toLowerCase()==="main";
  rp.hidden=unnamed;
  if(unnamed)rp.removeAttribute("href");else rp.href=runePixelsUrl(name);
  rp.title="View "+name+" on RunePixels (opens in new tab)";
  rp.setAttribute("aria-label",rp.title);
  const m=$("pmenu"),ids=Object.keys(ROOT.profiles),many=ids.length>1;
  const switchButton=$("charSwitch"),singleCharacter=$("singleCharacter");
  $("pname").textContent=singleCharacter.textContent=name;
  singleCharacter.hidden=many;
  $("charRename").hidden=many||!unnamed;
  switchButton.hidden=!many;
  switchButton.title="Switch character: "+name;
  switchButton.setAttribute("aria-label",switchButton.title);
  switchButton.setAttribute("aria-expanded","false");
  $("bell").classList.toggle("on",!!ROOT.notif);
  m.innerHTML='<div class="mh">Character settings</div>';
  ids.forEach(id=>{
    const p=ROOT.profiles[id],cur=id===ROOT.current,r=document.createElement("div");
    r.className="mi"+(cur?" cur":"");
    r.innerHTML=`<span class="sw"><span class="ck">${cur?"✓":""}</span><span class="pnm">${esc(p.name)}</span></span><button class="a mr" title="Rename" aria-label="Rename ${esc(p.name)}">${PEN}</button>${many?`<button class="a md" data-destructive title="Delete" aria-label="Delete ${esc(p.name)}">${TRASH}</button>`:""}`;
    r.querySelector(".mr").onclick=()=>openProf("ren",id);
    const d=r.querySelector(".md");
    if(d)d.onclick=()=>delProf(id);
    m.appendChild(r)
  });
  const add=document.createElement("button");
  add.className="mnew";
  add.textContent="＋ Add character";
  add.onclick=()=>openProf("new");
  m.appendChild(add);
  const sm=$("switchMenu");
  sm.hidden=true;
  sm.replaceChildren();
  if(!many)return;
  sm.innerHTML='<div class="mh">Switch character</div>';
  ids.forEach(id=>{
    const b=document.createElement("button");
    b.className="sw";
    b.textContent=(id===ROOT.current?"✓ ":"")+ROOT.profiles[id].name;
    b.onclick=()=>switchProf(id);
    sm.appendChild(b)
  });
}
$("charRename").onclick=()=>openProf("ren",ROOT.current);
const MENUS=[["pmenu","pbtn"],["vmenu","vbtn"],["switchMenu","charSwitch"],["cloudMenu","cloudMenuBtn"]];
function closeMenu(){
  MENUS.forEach(([m,b])=>{
    $(m).hidden=true;
    $(b).setAttribute("aria-expanded","false")
  })
}
MENUS.forEach(([mi,bi])=>$(bi).onclick=()=>{
  const m=$(mi),open=m.hidden;
  closeMenu();
  if(!open||(bi==="charSwitch"&&$(bi).hidden))return;
  m.hidden=false;
  const r=$(bi).getBoundingClientRect();
  m.style.top=Math.max(8,Math.min(r.bottom+6,innerHeight-Math.min(m.scrollHeight+12,innerHeight-16)-8))+"px";
  m.style.left=Math.max(8,Math.min(r.left,innerWidth-m.offsetWidth-8))+"px";
  m.style.maxHeight=Math.max(160,innerHeight-parseFloat(m.style.top)-8)+"px";
  $(bi).setAttribute("aria-expanded","true")
});
document.addEventListener("pointerdown",e=>{
  if(MENUS.some(([m,b])=>$(m).contains(e.target)||$(b).contains(e.target)))return;
  closeMenu()
});
$("vbtn").addEventListener("click",()=>{
  if(!$("vmenu").hidden)$("vmenu").querySelector("input:not(:disabled)")?.focus({preventScroll:true})
});
document.addEventListener("keydown",e=>{
  if(e.key!=="Escape")return;
  const filtersOpen=!$("vmenu").hidden;
  closeMenu();
  if(filtersOpen)$("vbtn").focus();
});
const mobileNav=matchMedia("(max-width: 700px)"), tabletNav=matchMedia("(max-width: 1100px)");
let navPref=null, drawerOpen=false, quickOpen=false, personalView="";
try{
  localStorage.removeItem("rschecklist-sidebar")
}catch{}

function navExpanded(){
  return mobileNav.matches?drawerOpen:navPref===null?!tabletNav.matches:navPref==="open"
}
function syncNav(){
  hideSidebarTooltip();
  const open=navExpanded();
  document.body.classList.toggle("nav-expanded",open);
  document.body.classList.toggle("nav-mobile",mobileNav.matches);
  $("mnu").setAttribute("aria-expanded",String(open));
  $("sideBackdrop").hidden=!(mobileNav.matches&&open);
  $("tb").inert=mobileNav.matches&&!open;
}
let tooltipControl=null,tooltipTitle="";
function hideSidebarTooltip(){
  if(tooltipControl&&tooltipTitle&&!tooltipControl.hasAttribute("title"))tooltipControl.title=tooltipTitle;
  tooltipControl=null;
  $("sidebarTooltip").hidden=true;
}
function showSidebarTooltip(control){
  if(mobileNav.matches||navExpanded()||tooltipControl===control)return;
  hideSidebarTooltip();
  const label=control.getAttribute("aria-label")||control.title;
  if(!label)return;
  tooltipControl=control;
  tooltipTitle=control.title;
  control.removeAttribute("title");
  const tooltip=$("sidebarTooltip"),rect=control.getBoundingClientRect();
  tooltip.textContent=label;
  tooltip.style.left=`${rect.right+8}px`;
  tooltip.hidden=false;
  tooltip.style.top=`${Math.max(4,Math.min(rect.top+(rect.height-tooltip.offsetHeight)/2,innerHeight-tooltip.offsetHeight-4))}px`;
}
for(const control of $("tb").querySelectorAll("button[title],a[title]")){
  if(control.closest(".cmenu"))continue;
  if(!control.hasAttribute("aria-label"))control.setAttribute("aria-label",control.title);
  control.addEventListener("pointerenter",e=>{
    if(e.pointerType!=="touch")showSidebarTooltip(control)
  });
  control.addEventListener("pointerleave",()=>{
    if(tooltipControl===control&&!control.matches(":focus-visible"))hideSidebarTooltip()
  });
  control.addEventListener("focus",()=>{
    if(control.matches(":focus-visible"))showSidebarTooltip(control)
  });
  control.addEventListener("blur",()=>{
    if(tooltipControl===control)hideSidebarTooltip()
  });
}
$("tb").addEventListener("scroll",hideSidebarTooltip);
$("tb").addEventListener("click",hideSidebarTooltip);
document.addEventListener("keydown",e=>{
  if(e.key==="Escape")hideSidebarTooltip()
});
function closeDrawer(){
  if(mobileNav.matches){
    drawerOpen=false;
    syncNav()
  }
}
$("mnu").onclick=()=>{
  closeMenu();
  if(mobileNav.matches)drawerOpen=!drawerOpen;else navPref=navExpanded()?"closed":"open";
  syncNav()
};
$("sideBackdrop").onclick=()=>{
  closeMenu();
  closeDrawer();
  $("mnu").focus()
};
mobileNav.addEventListener("change",()=>{
  drawerOpen=false;
  closeMenu();
  syncNav()
});tabletNav.addEventListener("change",syncNav);
addEventListener("resize",()=>{
  hideSidebarTooltip();
  closeMenu()
});
$("tb").addEventListener("click",e=>{
  const b=e.target.closest("button");
  if(b&&!["pbtn","charSwitch"].includes(b.id))closeDrawer()
});
document.addEventListener("keydown",e=>{
  if(e.key==="Escape"&&drawerOpen&&!document.querySelector("dialog[open]")){
    closeDrawer();
    $("mnu").focus()
  }
});
document.querySelector("[data-view=all]").onclick=()=>{
  quickOpen=false;
  personalView="";
  Q="";
  render();
};
function syncQuick(){
  $("quickLinksSameTab").checked=!!ROOT.quickLinksSameTab;
  $("quickLinks").hidden=!quickOpen;
  $("app").hidden=quickOpen||!!personalView;
  $("trackerToolbar").hidden=$("app").hidden;
  if($("app").hidden&&!$("vmenu").hidden)closeMenu();
  if(quickOpen)quickLinks.refreshPatchLink();
  const vacationOpen=personalView==="vacation";
  $("vacationPage").hidden=!vacationOpen;
  $("vacationNav").classList.toggle("on",vacationOpen);
  $("vacationNav").setAttribute("aria-pressed",String(vacationOpen));
  if(vacationOpen)syncVacationSettings();
  notes.syncNotesView();
  quickLinks.drawLinks();
  $("quickNav").classList.toggle("on",quickOpen);
  $("quickNav").setAttribute("aria-pressed",String(quickOpen));
}
$("quickNav").onclick=()=>{
  if(document.body.classList.contains("edit"))$("edit").click();
  Q="";
  personalView="";
  quickOpen=true;
  render()
};
$("sideHidden").onchange=e=>{
  Object.keys(CYCLES).forEach(k=>S.showHidden[k]=e.target.checked);
  save();
  render()
};
$("sideDone").onchange=e=>{
  ROOT.hideDone=e.target.checked;
  save();
  render()
};
function syncSidebar(){
  const keys=Object.keys(CYCLES),showHidden=keys.every(k=>S.showHidden[k]);
  const showingAnyHidden=keys.some(k=>S.showHidden[k]);
  $("sideHidden").checked=showHidden;
  $("sideHidden").indeterminate=showingAnyHidden&&!showHidden;
  $("sideDone").checked=!!ROOT.hideDone;
  $("sideHidden").disabled=!!Q;
  $("sideDone").disabled=!!Q;
  $("vbtn").classList.toggle("on",!!(showingAnyHidden||ROOT.hideDone||ROOT.doneLast));
  const trackerActive=!quickOpen&&!personalView;
  const trackerNav=document.querySelector("[data-view=all]");
  trackerNav.classList.toggle("on",trackerActive);
  trackerNav.setAttribute("aria-pressed",String(trackerActive));
}
syncNav();
function switchProf(id){
  closeMenu();
  if(id===ROOT.current)return;
  $("toast").classList.remove("show");
  UNDO=null;
  $("bulkMessage").textContent="";
  SEL.clear();
  ROOT.current=id;
  activateProfile();
  checkResets();
  RS=[];
  save();
  fillProf();
  render()
}
function openProf(mode,id){
  PM={mode,id};
  closeMenu();
  $("pTitle").textContent=mode==="ren"?"Rename character":"New character";
  $("pStart").hidden=mode==="ren";
  $("pHint").textContent=mode==="ren"?"Update the name of this character.":"Create a separate checklist for another RuneScape character.";
  $("pSave").textContent=mode==="ren"?"Save name":"Add character";
  $("fP").querySelector("[value=default]").checked=true;
  $("pN").value=mode==="ren"?ROOT.profiles[id].name:"";
  $("dlgP").showModal();
  $("pN").select()
}
$("fP").onsubmit=e=>{
  const n=$("pN").value.trim();
  if(!n||!PM){
    e.preventDefault();
    return;
  }
  if(PM.mode==="ren"){
    ROOT.profiles[PM.id].name=n;
    save();
    fillProf()
  }
  else{
    const id="p"+uid();
    const data=fresh(),start=$("fP").querySelector("[name=start]:checked").value;
    for(const k in data.tasks){
      if(start==="empty")data.tasks[k]=[];
      if(start==="copy")data.tasks[k]=S.tasks[k].map(t=>({...JSON.parse(JSON.stringify(t)),id:uid(),subs:subs(t).map(x=>({...x,id:uid()}))}));
    }
    ROOT.profiles[id]={name:n,data};
    SEL.clear();
    ROOT.current=id;
    activateProfile();
    checkResets();
    RS=[];
    save();
    fillProf();
    render()
  }
};
$("pC").onclick=()=>$("dlgP").close();
async function delProf(id){
  if(Object.keys(ROOT.profiles).length<2)return;
  const p=ROOT.profiles[id];
  if(!await askConfirm(`Delete “${p.name}” and all its data?`,"Delete character",{destructive:true}))return;
  snap("Deleted “"+p.name+"”");
  delete ROOT.profiles[id];
  if(ROOT.current===id){
    ROOT.current=Object.keys(ROOT.profiles)[0];
    activateProfile();
    SEL.clear()
  }
  save();
  fillProf();
  render();
  closeMenu()
}

// ---- Bulk actions (Edit mode) ----
function selTasks(){
  const r=[];
  for(const k in S.tasks)S.tasks[k].forEach(t=>{
    if(SEL.has(t.id))r.push({k,t})
  });
  return r
}
function selectedOneTime(){
  return S.oneTime.filter(entry=>SEL.has(entry.id))
}
function updateBulk(){
  if($("bulk").hidden)return;
  const selected=selTasks(),oneTimeCount=selectedOneTime().length;
  const total=selected.length+oneTimeCount,canChangeSection=selected.length>0&&!oneTimeCount;
  const count=total+" selected";
  if($("bcnt").textContent!==count)$("bcnt").textContent=count;
  $("bClr").disabled=$("bDel").disabled=!total;
  $("bHide").disabled=$("bmove").disabled=!canChangeSection;
  for(const option of $("bmove").options){
    if(option.value)option.disabled=!selected.some(({k})=>k!==option.value);
  }
  $("bHide").textContent=selected.length&&selected.every(({t})=>t.hidden)?"Unhide":"Hide";
  $("bulkUndo").hidden=!UNDO?.bulk;
}
function applyBulk(message,change){
  const snapshot=undoSnapshot();
  UNDO=null;
  $("toast").classList.remove("show");
  change();
  SEL.clear();
  save();
  render();
  UNDO={...snapshot,bulk:true};
  $("bulkMessage").textContent=message;
  updateBulk();
  $("bulkUndo").focus({preventScroll:true});
}
const entryCount=count=>count+(count===1?" entry":" entries");
$("bHide").onclick=()=>{
  const selected=selTasks();
  if(!selected.length||selectedOneTime().length)return;
  const hide=!selected.every(({t})=>t.hidden);
  const changed=selected.filter(({t})=>!!t.hidden!==hide);
  applyBulk((hide?"Hidden ":"Unhidden ")+entryCount(changed.length),()=>{
    changed.forEach(({t})=>{
      t.hidden=hide
    });
  });
};
$("bmove").onchange=e=>{
  const tk=e.target.value;
  e.target.value="";
  const L=selTasks().filter(x=>x.k!==tk);
  if(!tk||!L.length||selectedOneTime().length)return;
  applyBulk("Moved "+entryCount(L.length)+" to "+CYCLES[tk].title,()=>{
    L.forEach(x=>{
      S.tasks[x.k]=S.tasks[x.k].filter(a=>a.id!==x.t.id);
      clearTask(x.t,S.done[x.k]);
      S.tasks[tk].push(x.t)
    });
  });
};
$("bDel").onclick=()=>{
  const L=selTasks(),oneTime=selectedOneTime();
  const count=L.length+oneTime.length;
  if(!count)return;
  applyBulk("Deleted "+entryCount(count),()=>{
    L.forEach(x=>{
      S.tasks[x.k]=S.tasks[x.k].filter(a=>a.id!==x.t.id);
      clearTask(x.t,S.done[x.k])
    });
    if(oneTime.length)S.oneTime=S.oneTime.filter(entry=>!SEL.has(entry.id));
  });
};
$("bClr").onclick=()=>{
  SEL.clear();
  render()
};
$("bell").onclick=async()=>{
  if(ROOT.notif){
    ROOT.notif=false
  }else{
  if(!("Notification" in window)){
    showNotice("This browser doesn’t support notifications.");
    return
  }
  let p=Notification.permission;
    if(p!=="granted")p=await Notification.requestPermission();
  if(p==="granted"){
    ROOT.notif=true;
    notify("Notifications on. While RSChecklist is open, you’ll get reminders for unfinished lists in the final two hours and a notification at reset.")
  }else showNotice("Notifications are blocked. Allow them in your browser’s site settings.","error")
  }
  save();
  fillProf()
};

// ---- Install to home screen and offline use ----
const UA=navigator.userAgent,IOS=/iPad|iPhone|iPod/.test(UA)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1),MOBILE=IOS||/Android|Mobi/i.test(UA);
const standalone=()=>navigator.standalone===true||!!(window.matchMedia&&matchMedia("(display-mode: standalone)").matches);
let INSTALL=null;
$("inst").hidden=!MOBILE||standalone();
addEventListener("beforeinstallprompt",e=>{
  e.preventDefault();
  INSTALL=e;
  if(MOBILE)$("inst").hidden=false
});
addEventListener("appinstalled",()=>{
  INSTALL=null;
  $("inst").hidden=true
});
$("inst").onclick=async()=>{
  if(INSTALL){
    const p=INSTALL;
    INSTALL=null;
    p.prompt();
    await p.userChoice;
    return
  }
  $("iText").textContent=(IOS?"1. Open this page in Safari.\n2. Tap the Share button.\n3. Choose “Add to Home Screen”, then tap Add.":"1. Open your browser menu (⋮).\n2. Choose “Add to Home screen” or “Install app”.")
    +"\n\nIf the installed app starts with a fresh list, use Export here and Import there.";
  $("dlgI").showModal()
};
$("iClose").onclick=()=>$("dlgI").close();
if("serviceWorker" in navigator&&/^https?:$/.test(location.protocol)){
  const workers=navigator.serviceWorker;
  const updateButton=$("appUpdate");
  let controller=workers.controller;
  let reloadRequested=false;
  workers.addEventListener("controllerchange",()=>{
    const previous=controller;
    controller=workers.controller;
    if(!previous||!controller||previous===controller)return;
    if(reloadRequested){
      location.reload();
      return
    }
    // An update approved in another window still needs a reload in this one.
    if(updateButton)updateButton.hidden=false;
  });
  workers.register("sw.js",{updateViaCache:"none"}).then(registration=>{
    if(!updateButton)return;
    const showWaitingUpdate=()=>{
      if(registration.waiting&&workers.controller)updateButton.hidden=false;
    };
    const watchInstall=()=>{
      const installing=registration.installing;
      if(installing)installing.addEventListener("statechange",showWaitingUpdate);
    };
    registration.addEventListener("updatefound",watchInstall);
    watchInstall();
    showWaitingUpdate();
    updateButton.onclick=()=>{
      const waiting=registration.waiting;
      if(!waiting){
        location.reload();
        return
      }
      reloadRequested=true;
      updateButton.disabled=true;
      waiting.postMessage("ACTIVATE_UPDATE");
    };
    document.addEventListener("visibilitychange",()=>{
      if(document.visibilityState!=="visible")return;
      showWaitingUpdate();
      registration.update().catch(()=>{});
    });
  }).catch(()=>{});
}

window.RSChecklist={
  getRoot:()=>JSON.parse(JSON.stringify(ROOT)),
  setRoot:value=>{
    if(!value||!value.profiles||!value.current||!value.profiles[value.current])throw new Error("Invalid checklist data from cloud");
    normalizeQuickLinks(value);
    $("bulkMessage").textContent="";
    ROOT=value;
    cleanProfileExpansion(ROOT);
    activateProfile();
    applyTheme();
    checkResets();
    RS=[];
    save();
    fillProf();
    render();
  }
};
function askConfirm(message,action,{cancel="Cancel",destructive=false}={}){
  const dialog=$("dlgConfirm");
  $("confirmText").textContent=message;
  $("confirmAction").textContent=action;
  $("confirmAction").toggleAttribute("data-danger",destructive);
  $("confirmCancel").textContent=cancel;
  dialog.returnValue="cancel";
  return new Promise(resolve=>{
    dialog.addEventListener("close",()=>resolve(dialog.returnValue==="yes"),{once:true});
    dialog.showModal();
  });
}
let noticeTimer;
function showNotice(message,tone="info"){
  const el=$("notice");
  el.dataset.feedback=tone;
  el.textContent=message;
  el.hidden=false;
  clearTimeout(noticeTimer);
  noticeTimer=setTimeout(()=>el.hidden=true,6500);
}
window.rsNotice=showNotice;
$("searchReset").onclick=()=>{
  if(ROOT.hideDone||Object.keys(CYCLES).some(k=>S.showHidden[k])){
    for(const k in CYCLES)S.showHidden[k]=false;
    ROOT.hideDone=false;
    save();
  }
  clearSearch();
  $("paletteOpen").focus();
};
function clearSearch(){
  Q="";
  render()
}
document.addEventListener("keydown",e=>{
  if(quickOpen||personalView||e.ctrlKey||e.metaKey||e.altKey||e.target.closest("input,textarea,select,[contenteditable]")||document.querySelector("dialog[open]"))return;
  if(e.key==="/"){
    e.preventDefault();
    $("paletteOpen").click()
  }
  if(e.key.toLowerCase()==="e"&&!e.repeat){
    e.preventDefault();
    $("edit").click()
  }
});
for(const b of document.querySelectorAll("[data-view]"))b.querySelector(".sideicon").innerHTML=ICO(UI_ICONS[b.dataset.view]);
const sidePaths={
  pbtn:'<path d="M5 12h.01M12 12h.01M19 12h.01"/>',
  runePixels:'<path d="M13 5h6v6m0-6-9 9M19 13v6H5V5h6"/>',
  inst:'<path d="M12 3v12m-4-4 4 4 4-4M5 16v5h14v-5"/>',
  cloudAuthBtn:'<path d="M7 18h11a4 4 0 0 0 0-8 6 6 0 0 0-11-2 5 5 0 0 0 0 10z"/>',
  cloudMenuBtn:'<path d="M5 12h.01M12 12h.01M19 12h.01"/>',
  cloudRetry:'<path d="M20 7v5h-5m5 0a8 8 0 1 0-2 5"/>'
};
for(const [id,path] of Object.entries(sidePaths))$(id).querySelector(".sideicon").innerHTML=ICO(path);
function openPersonal(view){
  if(document.body.classList.contains("edit"))$("edit").click();
  Q="";
  quickOpen=false;
  personalView=view;
  render();
  closeDrawer()
}
$("vacationNav").onclick=()=>openPersonal("vacation");
$("vacationManage").onclick=()=>{
  openPersonal("vacation");
  $("vacationLabel").focus();
};
const notes=createNotesEditor({
  $,save,uid,esc,localDateFormat,askConfirm,
  getProfileData:()=>S,
  openNotesView:()=>openPersonal("notes"),
  isNotesOpen:()=>personalView==="notes"
});
const quickLinks=createQuickLinks({
  $,getRoot:()=>ROOT,save,uid,esc,icon:ICO,askConfirm,markReorderTarget
});
const menuIcons={
  tracker:UI_ICONS.all,
  search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
  add:'<path d="M12 5v14M5 12h14"/>',
  entry:'<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8 12 3 3 5-6"/>',
  character:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
  appearance:'<path d="M20 16A9 9 0 0 1 8 4a9 9 0 1 0 12 12Z"/>'
};
for(const [name,id] of Object.entries({notes:"notesNav",links:"quickNav",vacation:"vacationNav",settings:"theme",backup:"io"})){
  menuIcons[name]=$(id).querySelector("svg").innerHTML;
}
for(const [action,icon] of Object.entries({search:"search",notes:"notes",add:"add",wiki:"search",links:"links"})){
  $("actionMenu").querySelector(`[data-action="${action}"] .action-icon`).innerHTML=ICO(menuIcons[icon]);
}
const appleKeyboard=/Mac|iPhone|iPad|iPod/i.test(navigator.userAgentData?.platform||navigator.platform);
const searchShortcut=appleKeyboard?"⌘ + K":"Ctrl + K";
$("quickSearchShortcut").textContent=searchShortcut;
const paletteButton=$("paletteOpen");
paletteButton.querySelector("kbd").textContent=searchShortcut;
paletteButton.title="Command palette ("+searchShortcut+")";
paletteButton.setAttribute("aria-keyshortcuts",appleKeyboard?"Meta+K":"Control+K");
function actionClose(){
  $("actionMenu").hidden=true;
  $("actionToggle").setAttribute("aria-expanded","false")
}
const visualViewport=window.visualViewport;
function syncKeyboardViewport(){
  const keyboardOpen=Math.abs(visualViewport.scale-1)<0.01&&innerHeight-visualViewport.height>100;
  document.body.classList.toggle("keyboard-open",keyboardOpen);
  if(keyboardOpen){
    document.body.style.setProperty("--keyboard-viewport-height",`${visualViewport.height}px`);
    document.body.style.setProperty("--keyboard-viewport-top",`${visualViewport.offsetTop}px`);
    actionClose();
  }
}
visualViewport?.addEventListener("resize",syncKeyboardViewport);
visualViewport?.addEventListener("scroll",syncKeyboardViewport);
function syncQuickActions(){
  const show=ROOT.showQuickActions!==false;
  $("showQuickActions").checked=show;
  $("quickActions").hidden=!show;
  if(!show)actionClose();
}
$("actionToggle").onclick=()=>{
  const open=$("actionMenu").hidden;
  $("actionMenu").hidden=!open;
  $("actionToggle").setAttribute("aria-expanded",String(open))
};document.addEventListener("click",e=>{
  if(!$("quickActions").contains(e.target))actionClose()
});document.addEventListener("keydown",e=>{
  if(e.key==="Escape")actionClose()
});$("actionMenu").onclick=e=>{
  const a=e.target.closest("[data-action]")?.dataset.action;
  if(!a)return;
  actionClose();
  if(a==="notes"){
    notes.newNote()
  }else if(a==="links"){
    $("quickNav").click();
    closeDrawer()
  }else if(a==="add"){
    document.querySelector('[data-view="all"]').click();
    openNewEntry("daily")
  }else{
    $("paletteOpen").click();
    if(a==="wiki"){
      $("palQuery").value="wiki ";
      $("palQuery").dispatchEvent(new Event("input"))
    }
  }
};
load();buildSwatches();buildBtnOpts();applyTheme();checkResets();RS=[];fillProf();render();setInterval(tick,1000);

// Dismiss modal dialogs only when a pointer gesture starts and ends outside.
document.querySelectorAll("dialog").forEach(d=>{
  let outsideStart=false;
  const outside=e=>{
    const r=d.getBoundingClientRect();
    return e.target===d&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)
  };
  d.addEventListener("pointerdown",e=>{
    outsideStart=outside(e)
  });
  d.addEventListener("pointercancel",()=>{
    outsideStart=false
  });
  d.addEventListener("click",e=>{
    if(d.open&&outsideStart&&outside(e))d.close();
    outsideStart=false
  });
  d.addEventListener("close",()=>{
    outsideStart=false
  });
});

// Dismiss section menus without interfering with their actions.
document.addEventListener("click",e=>{
  document.querySelectorAll(".section-menu[open]").forEach(m=>{
    if(!m.contains(e.target))m.open=false
  })
});
document.addEventListener("keydown",e=>{
  if(e.key==="Escape")document.querySelectorAll(".section-menu[open]").forEach(m=>{
    m.open=false;
    m.querySelector("summary").focus()
  })
});
window.rsConfirm=askConfirm;

function getPaletteCommands(){
  const nav=()=>{
    document.querySelector('[data-view="all"]').click();
    closeDrawer()
  };
  const jump=(k,t,sub)=>{
    nav();
    Q=t.name;
    render();
    const row=[...document.querySelectorAll(`#app section[data-k="${k}"] li[data-task-id]`)].find(el=>el.dataset.taskId===String(t.id));
    if(row){
      row.scrollIntoView({block:"center"});
      const target=sub?[...row.querySelectorAll(".subitem")][subs(t).indexOf(sub)]:row.querySelector(".dc");
      if(target&&!target.disabled)target.focus({preventScroll:true});
      row.classList.add("pal-highlight");
      setTimeout(()=>row.classList.remove("pal-highlight"),1800)
    }
  };
  const out=[];
  const add=(id,name,group,run,extra,icon)=>out.push({id,name,group,run,extra,icon});
  add("nav:all","Tracker","Navigation",nav,"all checklist","tracker");
  add("notes","Notes","My Vault",notes.openNotes,"notes personal","notes");
  add("newnote","New note","Actions",notes.newNote,"create quick note","add");
  for(const n of notes.noteItems())add("note:"+n.id,n.title||"Untitled note","Notes",()=>notes.showNote(n.id),noteText(n.html),"notes");

  add("links","Quick Links","Navigation",()=>{
    $("quickNav").click();
    closeDrawer()
  },"bookmarks websites","links");
  for(const x of quickLinks.links()){
    const u=safeURL(x.url);
    if(u)add("link:"+x.id,x.name,"Quick Links",()=>{
      if(quickLinks.quickLinkTarget()==="_self")window.location.assign(u);else window.open(u,"_blank","noopener,noreferrer");
    },u,"links")
  }
  for(const k of Object.keys(CYCLES)){
    if(!vacationActive())add("new:"+k,"Add entry · "+CYCLES[k].title,"Actions",()=>{
      nav();
      openNewEntry(k)
    },"new task create","add");
    for(const t of S.tasks[k]){
      const group=CYCLES[k].title+(S.done[k][t.id]?" · Completed":"")+(t.hidden?" · Hidden":"");
      add("task:"+k+":"+t.id,t.name,group,()=>jump(k,t),t.note||"","entry");
      for(const sub of subs(t))add("sub:"+k+":"+t.id+":"+sub.id,sub.name,group+" · "+t.name,()=>jump(k,t,sub),sub.note||"","entry");
    }
  }
  for(const [id,p] of Object.entries(ROOT.profiles))add("char:"+id,p.name,"Switch character"+(id===ROOT.current?" · Current":""),()=>{
    nav();
    switchProf(id)
  },"profile account","character");
  add("newchar","Add character","Actions",()=>openProf("new"),"profile","add");
  if(!vacationActive())add("manage","Manage entries","Actions",()=>{
    nav();
    if(!document.body.classList.contains("edit"))$("edit").click()
  },"edit tasks","entry");
  add("vacation","Vacation mode","Navigation",()=>$("vacationNav").click(),"pause protect streak","vacation");
  add("theme","Site settings","Settings",()=>$("theme").click(),"theme accent colour appearance celebrations quick actions reset countdowns streak summary task notes inline","settings");
  for(const theme of ["dark","light","auto"])add("theme:"+theme,theme==="auto"?"Use system theme":"Use "+theme+" mode","Appearance",()=>{
    ROOT.theme=theme;
    save();
    applyTheme()
  },"theme","appearance");
  add("backup","Backup & Restore","Settings",()=>$("io").click(),"export import settings","backup");
  return out;
}

function getPaletteSearchCommand(raw){
  const match=raw.match(/^(wiki|pvme)\s+(\S.*)$/i);
  if(!match)return;
  const [,provider,term]=match;
  if(provider.toLowerCase()==="wiki"){
    return {id:"wiki-search",name:"Search Wiki: "+term,group:"RuneScape Wiki",icon:"search",run:()=>window.open("https://runescape.wiki/w/Special:Search?search="+encodeURIComponent(term),"_blank","noopener,noreferrer")};
  }
  return {id:"pvme-search",name:"Search PvME: "+term,group:"PvM Encyclopedia",icon:"search",run:()=>window.open("https://pvme.io/?q="+encodeURIComponent(term),"_blank","noopener,noreferrer")};
}

initializeCommandPalette({
  $,closeMenu,closeDrawer,
  getCommands:getPaletteCommands,
  getSearchCommand:getPaletteSearchCommand,
  renderIcon:name=>ICO(menuIcons[name])
});
