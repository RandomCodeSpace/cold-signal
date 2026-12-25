// Saves and best results on this device. Each item has the time of its last change, so the newest copy wins.
const prefix='cold-signal:'
const keys=['chapter',...Array.from({length:8},(_,i)=>'checkpoint:'+(i+1))]

export function read(key) {
  try { return localStorage.getItem(prefix+key) } catch { return null }
}
// Returns false if the browser refuses to store the value.
export function write(key,value) {
  try {
    if(value==null) localStorage.removeItem(prefix+key)
    else localStorage.setItem(prefix+key,value)
    return true
  } catch { return false }
}
function parse(key) {
  try { return JSON.parse(read(key)) ?? {} } catch { return {} }
}

// Saves from before this version have no time, so they count as very old.
export function items() {
  const times=parse('times'),list={}
  for(const key of keys) {
    const data=read(key),at=times[key] ?? (data==null?0:1)
    if(at) list[key]={data,at}
  }
  return list
}
export function store(key,data,at) {
  const times=parse('times')
  times[key]=at ?? Math.max(Date.now(),(times[key]??0)+1)
  return write(key,data) && write('times',JSON.stringify(times))
}
// How far a save is: the number of the chapter, or the completed objectives of a checkpoint.
function reach(key,data) {
  if(data==null) return 0
  if(key==='chapter') return Number(data) || 0
  try { return 1+(JSON.parse(data).stage || 0) } catch { return 0 }
}
// At the first sign-in on a device, the farther save wins. New guest play must not replace the story of the account.
export function compare(mine,theirs,first=false) {
  const pull={},push={}
  for(const key of keys) {
    const a=mine[key],b=theirs[key],here=a?.at??0,there=b?.at??0
    const lead=first && a && b?reach(key,a.data)-reach(key,b.data):0
    if(lead?lead<0:there>here) pull[key]=b
    // Other devices keep their own copy if this time is not later.
    else if(lead?lead>0:here>there) push[key]={data:a.data,at:Math.max(here,there+1)}
  }
  return {pull,push}
}
// The data for the account. An empty list of saves would delete all saves there, so leave it out.
export const packet=(name,push)=>({name,...Object.keys(push).length && {items:push},best:JSON.stringify(bests())})

// Saves from the old address fill only the empty places. A link can contain any text, so accept only plain save data.
export function adopt(text) {
  let saves={}
  try { saves=JSON.parse(atob(text)) ?? {} } catch {}
  // The account refuses a save with more than 20000 characters.
  const plain=keys.filter(key=>typeof saves[key]==='string' && saves[key].length<=20000 && /^[\w\s".,:{}[\]+-]*$/.test(saves[key]))
  const {pull}=compare(items(),Object.fromEntries(plain.map(key=>[key,{data:saves[key],at:1}])))
  for(const [key,{data,at}] of Object.entries(pull)) store(key,data,at)
  return Object.keys(pull).length
}

export const grades=['Ghost','Undetected','Compromised']
export const grade=({alarms,kills})=>alarms?2:kills?1:0
// A better grade always wins. The time decides between equal grades.
export const order=(a,b)=>grade(a)-grade(b) || a.time-b.time
export const clock=time=>Math.floor(time/60)+':'+String(Math.floor(time%60)).padStart(2,'0')

export const bests=()=>parse('best')
// The results of this device that the server does not have yet.
export const better=(mine,theirs)=>Object.fromEntries(Object.entries(mine).filter(([chapter,best])=>!theirs[chapter] || order(best,theirs[chapter])<0))
export function record(chapter,{time,alarms,kills}) {
  const best=bests(),result={time:Math.round(time*10)/10,alarms,kills}
  if(best[chapter] && order(result,best[chapter])>=0) return false
  best[chapter]=result
  return write('best',JSON.stringify(best))
}
export function forget() {
  for(const key of [...keys,'times','best','owner','name']) write(key,null)
}
// A different player signs in on this device. The account of the first player may not have the last changes yet,
// so keep them until that player comes back. Returns false if the browser refuses to store them.
export function setAside(owner) {
  if(!write('kept:'+owner,JSON.stringify({items:items(),best:bests()}))) return false
  forget()
  return true
}
export function takeBack(owner,first) {
  const {items:saves={},best={}}=parse('kept:'+owner)
  const stored=Object.entries(compare(items(),saves,first).pull).map(([key,{data,at}])=>store(key,data,at))
  for(const [chapter,result] of Object.entries(best)) record(chapter,result)
  if(stored.every(Boolean)) write('kept:'+owner,null)
}
