import { campaign } from './levels.js'
import { bests, clock, compare, forget, grade, grades, items, order, read, record, store, write } from './progress.js'

// Google login needs the Firebase address of the game. Other addresses keep the offline game only.
export const available=LOCAL || location.hostname.endsWith('.firebaseapp.com')
let cloud,opening,name='',changed=()=>{},busy,again

function open() {
  return opening??=(async()=>{
    const module=await import('./cloud.js')
    const returning=read('login')
    write('login',null)
    await module.open(returning)
    cloud=module
  })().catch(error=>{
    opening=null
    throw error
  })
}
const account=()=>cloud?.account()
const tidy=text=>text.replace(/\s+/g,' ').trim().slice(0,16)

async function exchange() {
  const {id,name:full}=account(),remote=await cloud.pull()
  // Another player of this device has a separate story.
  const owner=read('owner'),other=owner && owner!==id
  if(other) forget()
  write('owner',id)
  name=remote.name || name || tidy(full.split(' ')[0]) || 'Agent'
  const {pull,push}=compare(items(),remote.items??{})
  for(const [key,{data,at}] of Object.entries(pull)) store(key,data,at)
  if(Object.keys(push).length || name!==remote.name) await cloud.push({name,items:push})
  const sent=Object.fromEntries((await cloud.mine()).map(score=>[score.chapter,score]))
  for(const score of Object.values(sent)) record(score.chapter,score)
  for(const [chapter,best] of Object.entries(bests())) {
    const old=sent[chapter]
    if(!old || order(best,old)<0 || old.name!==name) await cloud.submit(Number(chapter),name,best)
  }
  if(other || Object.keys(pull).length) changed()
}
// One exchange runs at a time. A change during an exchange starts one more.
export async function sync() {
  if(!available || !read('owner') && !account()) return
  if(busy) {
    again=true
    return busy
  }
  busy=(async()=>{
    await open()
    if(account()) await exchange()
  })()
  try { await busy } finally {
    busy=null
    if(again) {
      again=false
      sync().catch(()=>{})
    }
  }
}
const quietly=()=>sync().catch(()=>{}) // The device keeps the data. The next exchange sends it.

export function keep(key,data) {
  if(read(key)===(data==null?null:String(data))) return true
  const stored=store(key,data)
  quietly()
  return stored
}
export function finish(chapter,result) {
  const best=record(chapter,result)
  if(best) quietly()
  return best
}
export async function report(data) {
  if(!account()) return
  const build=(await caches.keys()).at(-1)?.slice(-16) ?? ''
  cloud.report({...data,build,agent:navigator.userAgent.slice(0,300),screen:innerWidth+'x'+innerHeight+'@'+devicePixelRatio}).catch(()=>{})
}
export function begin(onChange) {
  changed=onChange
  if(!available) return
  addEventListener('online',quietly)
  if(read('login')) return open().then(async()=>{if(account()) await exchange()})
  quietly()
}

function add(parent,tag,text='',className='') {
  const node=document.createElement(tag)
  node.textContent=text
  node.className=className
  parent.append(node)
  return node
}
const reason=error=>error.code==='permission-denied'?'This Google account is not on the family list.':
  navigator.onLine?'The family table did not answer. Try again.':'Offline. Your results stay on this device.'

// The page shows results of this device first, then the family results when they arrive.
export function page(panel,chapter,home) {
  const user=account()
  panel('Family scores','',user?'Back':'Sign in with Google',user?home:enter,true)
  const root=document.getElementById('details'),exit=document.getElementById('exit')
  exit.hidden=!!user
  exit.onclick=home
  root.className='family'
  const tabs=add(root,'div','','tabs'),list=add(root,'ol'),note=add(root,'p')
  let shown=chapter
  for(const {level} of campaign) {
    const tab=add(tabs,'button','0'+level.id)
    tab.setAttribute('aria-label',level.name)
    tab.onclick=()=>show(level.id)
  }
  function rows(scores,own) {
    list.replaceChildren()
    for(const score of scores.sort(order)) {
      const row=add(list,'li','',score.uid===own?'own':'')
      add(row,'b',score.name)
      add(row,'span',grades[grade(score)])
      add(row,'span',clock(score.time))
    }
  }
  async function show(id) {
    shown=id
    for(const [i,tab] of [...tabs.children].entries()) tab.setAttribute('aria-pressed',i+1===id)
    const best=bests()[id]
    rows(best?[{...best,name:name||'You',uid:'me'}]:[],'me')
    note.textContent=best?'':'No result for '+campaign[id-1].level.name+' yet.'
    if(!account()) return
    try {
      const scores=await cloud.table(id)
      if(shown!==id || !list.isConnected) return
      rows(scores,account()?.id)
      note.textContent=scores.length?'':'No result for '+campaign[id-1].level.name+' yet.'
    } catch(error) { note.textContent=reason(error) }
  }
  async function enter() {
    note.textContent='Opening Google…'
    try {
      await open()
      if(!account()) {
        write('login','1')
        await cloud.enter(LOCAL && prompt('Test email'))
        write('login',null)
      }
      await exchange()
      page(panel,shown,home)
    } catch(error) {
      write('login',null)
      if(account()) await cloud.leave()
      note.textContent=reason(error)
    }
  }
  show(chapter)
  if(!user) {
    add(root,'p','Sign in to keep your story on every device and to join the family table. The game then also sends frame rate, load time and errors from this device.')
    return
  }
  const form=add(root,'form'),field=add(form,'input')
  field.value=name
  field.maxLength=16
  field.setAttribute('aria-label','Name in the table')
  add(form,'button','Save name')
  const out=add(form,'button','Sign out')
  out.type='button'
  form.onsubmit=async event=>{
    event.preventDefault()
    const old=name
    name=field.value=tidy(field.value) || old
    field.blur()
    try {
      await cloud.push({name})
      await exchange()
      show(shown)
    } catch(error) {
      name=old
      note.textContent=reason(error)
    }
  }
  out.onclick=async()=>{
    // Send the last changes first. After that, the story is only in the account.
    try {
      await exchange()
      await cloud.leave()
      forget()
      name=''
      changed()
      page(panel,shown,home)
    } catch(error) { note.textContent=reason(error) }
  }
}
