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
export function compare(mine,theirs) {
  const pull={},push={}
  for(const key of keys) {
    const a=mine[key]?.at??0,b=theirs[key]?.at??0
    if(b>a) pull[key]=theirs[key]
    else if(a>b) push[key]=mine[key]
  }
  return {pull,push}
}

// Saves from the old address fill only the empty places. A link can contain any text, so accept only plain save data.
export function adopt(text) {
  let saves={}
  try { saves=JSON.parse(atob(text)) ?? {} } catch {}
  const plain=keys.filter(key=>typeof saves[key]==='string' && /^[\w\s".,:{}[\]+-]*$/.test(saves[key]))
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
