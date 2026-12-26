import { campaign } from './levels.js'
import { bests, better, clock, compare, forget, grade, grades, items, order, packet, read, record, setAside, store, takeBack, write } from './progress.js'

// Google login needs the Firebase address of the game. Other addresses keep the offline game only.
// A preview address has "--" in its name. It must not change the data of a player.
export const available=LOCAL || location.hostname.endsWith('.firebaseapp.com') && !location.hostname.includes('--')
let cloud,opening,name='',changed=()=>{},busy,again
let role='',requests=[],redraw=()=>{} // Role: owner, player, waiting or guest. Only the owner gets requests.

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
const outside=()=>role==='guest' || role==='waiting'
const member=()=>account() && !outside() // Without an answer from the server, show the last known results.
const tidy=text=>text.replace(/\s+/g,' ').trim().slice(0,16)

async function exchange() {
  const {id,name:full}=account()
  name||=tidy(full.split(' ')[0]) || 'Agent'
  const before=role+requests.length
  role=await cloud.role()
  requests=role==='owner'?await cloud.requests():[]
  const remote=await cloud.pull()
  // Another player of this device has a separate story.
  const owner=read('owner'),other=owner && owner!==id
  if(other && !setAside(owner)) throw new Error('No storage for the story of the other player')
  write('owner',id)
  takeBack(id,!owner)
  name=remote.name || name
  write('name',name)
  label()
  const {pull,push}=compare(items(),remote.items??{},!owner)
  for(const [key,{data,at}] of Object.entries({...pull,...push})) store(key,data,at)
  // A refused score must not stop the saves.
  if(member()) await share().catch(()=>{})
  const saved=JSON.parse(remote.best??'{}')
  for(const [chapter,best] of Object.entries(saved)) record(chapter,best)
  if(Object.keys(push).length || Object.keys(better(bests(),saved)).length || name!==remote.name) await cloud.push(packet(name,push))
  if(other || Object.keys(pull).length) changed()
  if(before!==role+requests.length) redraw()
}
// The family table gets the best results of this device.
async function share() {
  const sent=Object.fromEntries((await cloud.mine()).map(score=>[score.chapter,score]))
  for(const score of Object.values(sent)) record(score.chapter,score)
  const renamed=Object.values(sent).some(score=>score.name!==name)
  for(const [chapter,best] of Object.entries(renamed?bests():better(bests(),sent))) await cloud.submit(Number(chapter),name,best).catch(()=>{})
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
  if(!member()) return
  const build=(await caches.keys()).at(-1)?.slice(-16) ?? ''
  cloud.report({...data,build,agent:navigator.userAgent.slice(0,300),screen:innerWidth+'x'+innerHeight+'@'+devicePixelRatio}).catch(()=>{})
}
// The menu button starts the login or shows the name of the player.
function label() {
  const button=document.getElementById('login')
  button.hidden=!available
  button.lastChild.textContent=read('owner')?read('name') || 'Signed in':'Sign in'
  if(requests.length) button.dataset.count=requests.length
  else delete button.dataset.count
}
// Returns true if the player comes back from the Google page. The game then opens the scores page at once.
export function begin(onChange) {
  changed=onChange
  label()
  if(!available) return
  addEventListener('online',quietly)
  document.addEventListener('visibilitychange',()=>{if(!document.hidden) quietly()})
  if(read('login')) return true
  quietly()
}

function add(parent,tag,text='',className='') {
  const node=document.createElement(tag)
  node.textContent=text
  node.className=className
  parent.append(node)
  return node
}
const reason=()=>navigator.onLine?'The server did not answer. Try again.':'Offline. Your results stay on this device.'

// The page shows results of this device first, then the family results when they arrive.
export function page(panel,chapter,home,message,direct) {
  const user=account(),returning=!user && read('login')
  panel(member()?'Family scores':'Scores','',user?'Back':returning?'Signing in…':'Sign in with Google',user?home:returning?()=>{}:()=>connect(true),true)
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
    if(!member()) return
    try {
      const scores=await cloud.table(id)
      if(shown!==id || !list.isConnected) return
      rows(scores,account()?.id)
      note.textContent=scores.length?'':'No result for '+campaign[id-1].level.name+' yet.'
    } catch { note.textContent=reason() }
  }
  async function connect(ask) {
    if(ask) note.textContent='Opening Google…'
    let problem
    try {
      await open()
      if(ask && !account()) {
        write('login','1')
        await cloud.enter(LOCAL && prompt('Test email'))
      }
      if(account()) await exchange()
    } catch { problem=reason() }
    write('login',null)
    show.page(problem)
  }
  const attempt=action=>async()=>{
    try {
      await action()
      await exchange()
    } catch { note.textContent=reason() }
  }
  // The player can leave this page before an answer arrives.
  show.page=problem=>{if(!document.getElementById('panel').hidden && root.contains(list)) page(panel,shown,home,problem)}
  redraw=()=>show.page()
  show(chapter)
  if(message) note.textContent=message
  if(returning) return connect(false)
  for(const {email,name:who} of requests) {
    const row=add(root,'div','','request')
    add(row,'span',who+' / '+email)
    for(const approve of [true,false]) add(row,'button',approve?'Approve':'Refuse').onclick=attempt(()=>cloud.decide(email,approve))
  }
  if(!user) {
    add(root,'p','Sign in to keep your story on every device. The family also has a score table.')
    if(direct) connect(true)
    return
  }
  const form=add(root,'form'),field=add(form,'input')
  field.value=name
  field.maxLength=16
  field.setAttribute('aria-label','Name in the table')
  add(form,'button','Save name')
  const out=add(form,'button','Sign out')
  out.type='button'
  out.onclick=async()=>{
    try {
      // Send the last changes first. After that, the story of a player is only in the account.
      await exchange()
      await cloud.leave()
      forget()
      changed()
      name=role=''
      requests=[]
      label()
      page(panel,shown,home)
    } catch { note.textContent=reason() }
  }
  form.onsubmit=async event=>{
    event.preventDefault()
    const old=name
    name=field.value=tidy(field.value) || old
    field.blur()
    try {
      await cloud.push({name})
      await exchange()
      show(shown)
    } catch {
      name=old
      note.textContent=reason()
    }
  }
  const reports=' frame rate, load time and errors from this device when a chapter ends.'
  if(!outside()) add(root,'p','The game sends'+reports,'small')
  else if(role==='waiting') add(root,'p','Your request to join the family table is sent. The owner must approve it.')
  else {
    const row=add(root,'div','','request')
    add(row,'span','Family table')
    add(row,'button','Ask to join').onclick=attempt(()=>cloud.ask(name))
    add(root,'p','The owner sees your name and email address. For members, the game sends'+reports,'small')
  }
}
