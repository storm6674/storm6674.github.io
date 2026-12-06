import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, TABLE } from "./config.js";
const btn = document.getElementById("cloudAuthBtn");
const statusEl = document.getElementById("cloudStatus");
const retryButton = document.getElementById("cloudRetry");
const configured = SUPABASE_URL.includes("YOUR_PROJECT_REF") === false &&
  SUPABASE_PUBLISHABLE_KEY !== "YOUR_SUPABASE_PUBLISHABLE_KEY";
let supabase = null, activeUser = null, saveTimer = null, loadedUser = null, syncing = false, syncReady = false;

let remoteVersion = null, refreshing = false, revision = 0;
let lastSync = null, retryTimer = null, pending = false, uploading = false, retryAction = null;
const ownerKey="rschecklist-v2.cloud-owner", dirtyKey="rschecklist-v2.cloud-dirty";
const readKey=k=>{
  try{
    return localStorage.getItem(k)
  }catch{
    return null
  }
};
const writeKey=(k,v)=>{
  try{
    localStorage.setItem(k,v)
  }catch{}
};
function retry(){
  clearTimeout(retryTimer);
  if(activeUser&&navigator.onLine)retryTimer=setTimeout(()=>{
    retryTimer=null;
    if(!activeUser)return;
    if(syncReady)flush();else handleSession({user:activeUser})
  },15000)
}
async function flush(){
  if(!activeUser||!syncReady||uploading||!pending)return;
  if(!navigator.onLine){
    status("offline");
    return;
  }
  const id=activeUser.id;
  uploading=true;
  pending=false;
  status("pending");
  try{
    await uploadCurrent(id);
    if(activeUser?.id===id&&!pending){
      writeKey(dirtyKey,"");
      status("ok");
    }
  }catch(e){
    if(activeUser?.id===id){
      pending=true;
      status("error","Could not upload changes",retrySync);
      retry();
    }
    console.error(e);
  }finally{
    uploading=false;
    if(pending&&activeUser?.id===id&&navigator.onLine&&!retryTimer)saveTimer=setTimeout(flush,650);
  }
}
const card = document.getElementById("accountCard"), menuBtn = document.getElementById("cloudMenuBtn"), signOut = document.getElementById("cloudSignOut");
function status(state, detail="", retry=null) {
  const labels={local:"Saved on this device",pending:"Syncing…",ok:"Synced just now",offline:"Offline · saved on this device",error:"Sync failed · saved on this device",paused:"Sync paused · saved on this device"};
  if(state==="ok")lastSync=new Date();
  statusEl.textContent=labels[state];
  statusEl.dataset.state=card.dataset.state=state;
  statusEl.title=[detail||labels[state],lastSync&&"Last successful sync: "+lastSync.toLocaleString()].filter(Boolean).join(" · ");
  retryAction=retry;
  retryButton.hidden=!retryAction;
}
retryButton.onclick=()=>{
  retryAction?.();
  if(retryButton.hidden)btn.focus();
};
function retrySync(){
  if(!activeUser)return;
  if(!navigator.onLine){
    status("offline");
    return;
  }
  clearTimeout(retryTimer);
  retryTimer=null;
  clearTimeout(saveTimer);
  if(!syncReady)handleSession({user:activeUser});
  else if(pending)flush();
  else refreshCloud();
}
function localSnapshot() {
  return window.RSChecklist.getRoot();
}
function showAccount(user) {
  activeUser = user || null;
  menuBtn.hidden=!user;
  if(!user){
    document.getElementById("cloudMenu").hidden=true;
    menuBtn.setAttribute("aria-expanded","false");
  }
  const label = user ? "Discord connected" : "Connect Discord";
  document.getElementById("cloudAuthLabel").textContent = label;
  btn.setAttribute("aria-label", label);
  btn.title = user ? `Signed in as ${user.user_metadata?.full_name || user.email || "Discord user"}` : "Sign in with Discord and sync this checklist";
}

async function uploadCurrent(userId) {
  const payload = localSnapshot();
  const version = new Date().toISOString();
  const { error } = await supabase.from(TABLE).upsert({
    user_id: userId, data: payload, updated_at: version
  }, { onConflict: "user_id" });
  if (error) throw error;
  if(activeUser?.id===userId)remoteVersion=version;
}

async function loadOrMigrate(user) {
  if (loadedUser === user.id) return;
  loadedUser = user.id;
  status("pending","Checking cloud data");
  const { data, error } = await supabase.from(TABLE)
    .select("data, updated_at").eq("user_id", user.id).maybeSingle();
  if(activeUser?.id!==user.id)return;
  if(error)throw error;
  const sameOwner=readKey(ownerKey)===user.id;
  if(data?.data && sameOwner && readKey(dirtyKey)===user.id){
    const localTime=Number(readKey("rschecklist-v2.modified"))||0;
    if(localTime>=Date.parse(data.updated_at||0)){
      syncReady=true;
      pending=true;
      await flush();
      return;
    }
    // Both copies may contain edits. Keep a recoverable local snapshot and require a choice.
    const keep=await window.rsConfirm("Both checklists may have changed. Choose which copy to keep. A backup of this device’s checklist is retained.","Keep this device’s copy",{cancel:"Load cloud copy"});
    if(activeUser?.id!==user.id)return;
    if(keep){
      try{
        localStorage.setItem("rschecklist-v2.pre-cloud-backup",JSON.stringify(localSnapshot()))
      }catch{}
      syncReady=true;
      pending=true;
      await flush();
      return;
    }
  }
  if (data?.data) {
    try {
      localStorage.setItem("rschecklist-v2.pre-cloud-backup", JSON.stringify(localSnapshot()));
    } catch {}
    syncing = true;
    try {
      window.RSChecklist.setRoot(data.data);
    }
    finally {
      syncing = false;
    }
    remoteVersion=data.updated_at;
    syncReady = true;
    writeKey(ownerKey,user.id);
    writeKey(dirtyKey,"");
    pending=false;
    status("ok","Cloud checklist loaded");
  } else {
    // First sign-in: move the existing local checklist into this Discord account.
    if(readKey(ownerKey)&&!sameOwner&&!(await window.rsConfirm("Copy this device’s checklist into the new Discord account? Cancel leaves cloud sync disconnected.","Copy checklist"))){
      if(activeUser?.id===user.id){
        loadedUser=null;
        status("paused");
      }
      return;
    }
    if(activeUser?.id!==user.id)return;
    await uploadCurrent(user.id);
    if(activeUser?.id!==user.id)return;
    writeKey(ownerKey,user.id);
    writeKey(dirtyKey,"");
    pending=false;
    syncReady = true;
    status("ok","Checklist backed up to cloud");
  }
}

// Refresh the account snapshot when returning to this device, without replacing unsaved edits.
function canRefresh(){
  return activeUser&&syncReady&&!pending&&!uploading&&!syncing&&navigator.onLine&&!document.hidden&&!document.querySelector("dialog[open]")&&!document.body.classList.contains("edit")&&!document.activeElement?.closest("input,textarea,[contenteditable]")&&readKey(dirtyKey)!==activeUser.id;
}
async function refreshCloud(){
  if(refreshing||!canRefresh())return;
  const id=activeUser.id, start=revision;
  const canApply=()=>activeUser?.id===id&&revision===start&&canRefresh();
  refreshing=true;
  try{
    const {data:version,error:versionError}=await supabase.from(TABLE).select("updated_at").eq("user_id",id).maybeSingle();
    if(!canApply())return;
    if(versionError)throw versionError;
    if(!version){
      status("error","Could not find the cloud checklist",retrySync);
      return;
    }
    if(version.updated_at===remoteVersion){
      if(statusEl.dataset.state!=="ok")status("ok");
      return;
    }
    if(remoteVersion&&Date.parse(version.updated_at)<Date.parse(remoteVersion))return;

    const {data,error}=await supabase.from(TABLE).select("data, updated_at").eq("user_id",id).maybeSingle();
    if(!canApply())return;
    if(error)throw error;
    if(!data?.data){
      status("error","Could not find the cloud checklist",retrySync);
      return;
    }
    // Older server snapshots must not replace a just-uploaded local snapshot.
    if(remoteVersion&&Date.parse(data.updated_at)<=Date.parse(remoteVersion))return;
    try{
      localStorage.setItem("rschecklist-v2.pre-cloud-backup",JSON.stringify(localSnapshot()))
    }catch{}
    syncing=true;
    try{
      window.RSChecklist.setRoot(data.data);
      remoteVersion=data.updated_at;
    }finally{
      syncing=false;
    }
    status("ok","Cloud changes loaded");
  }catch(e){
    console.error(e);
    if(canApply())status("error","Could not refresh cloud data",retrySync);
  }finally{
    refreshing=false;
  }
}

async function handleSession(session) {
  const user = session?.user || null;
  if(activeUser?.id!==user?.id){
    clearTimeout(saveTimer);
    clearTimeout(retryTimer);
    retryTimer=null;
    syncReady=false;
    pending=false;
    remoteVersion=null;
    lastSync=null;
    revision++;
  }
  showAccount(user);
  if (!user) {
    loadedUser = null;
    status("local","Discord is disconnected");
    return;
  }
  if (loadedUser === user.id) return;
  try {
    await loadOrMigrate(user);
  }
  catch (e) {
    if(activeUser?.id!==user.id)return;
    loadedUser=null;
    status("error","Could not load cloud data",retrySync);
    console.error(e);
    retry();
  }
}

if (!configured) {
  btn.addEventListener("click", () => window.rsNotice("Database not synced."));
  status("local","Cloud sync is not configured");
} else {
  supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });
  async function authAction() {
    btn.disabled = true;
    try {
      if (activeUser) {
        clearTimeout(saveTimer);
        if(pending&&!uploading)await flush();
        const { error } = await supabase.auth.signOut();
        if (error) throw error;
      } else {
        const { error } = await supabase.auth.signInWithOAuth({
          provider: "discord",
          options: { redirectTo: window.location.origin + window.location.pathname }
        });
        if (error) throw error;
      }
    } catch (e) {
      status(activeUser?"error":"local",activeUser?"Could not sign out":"Could not sign in");
      window.rsNotice("Discord account action failed: " + e.message,"error");
    }
    finally {
      btn.disabled = false;
      signOut.disabled=false;
    }
  }
  btn.addEventListener("click",()=>{
    if(activeUser){
      menuBtn.click();
      return;
    }
    authAction();
  });
  signOut.addEventListener("click",()=>{
    document.getElementById("cloudMenu").hidden=true;
    menuBtn.setAttribute("aria-expanded","false");
    signOut.disabled=true;
    authAction();
  });
  supabase.auth.onAuthStateChange((_event, session) => {
    queueMicrotask(() => handleSession(session));
  });
  async function checkSession(){
    status("pending","Checking Discord sign-in");
    const {data,error}=await supabase.auth.getSession();
    if(error){
      status("error","Could not check Discord sign-in",checkSession);
      console.error(error);
    }
    else handleSession(data.session);
  }
  checkSession();
  window.addEventListener("rschecklist:save", () => {
    if(syncing)return;
    revision++;
    const owner=activeUser?.id||readKey(ownerKey);
    if(owner)writeKey(dirtyKey,owner);
    if (!activeUser || !syncReady) return;
    pending=true;
    clearTimeout(saveTimer);
    clearTimeout(retryTimer);
    retryTimer=null;
    status(navigator.onLine?"pending":"offline");
    saveTimer=setTimeout(flush,650);
  });
  window.addEventListener("focus",refreshCloud);
  document.addEventListener("visibilitychange",()=>{
    if(!document.hidden)refreshCloud()
  });
  setInterval(()=>{
    if(statusEl.textContent==="Synced just now"&&lastSync&&Date.now()-lastSync.getTime()>=60000){
      const time=lastSync.toLocaleTimeString(undefined,{hour:"numeric",minute:"2-digit"});
      statusEl.textContent="Last synced at "+time;
    }
    refreshCloud();
  },30000);
  window.addEventListener("offline",()=>{
    if(activeUser)status("offline")
  });
  window.addEventListener("online",()=>{
    if(!activeUser)return;
    clearTimeout(retryTimer);
    retryTimer=null;
    if(syncReady){
      if(pending)flush();else refreshCloud()
    }else handleSession({user:activeUser})
  });
}
