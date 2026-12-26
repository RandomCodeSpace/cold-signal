import { campaign } from './levels.js'
import { target, level, chapter, blocks, selectMission, checkpoint as retry, tick, reload, objectives, angle, bearing, distance, interaction, nearbyPickup, pickupName, collect, clamp, restore, stance, guns, nextGun, swap, heal, assistChapter, autoReloads, throwGrenade, sight } from './mission.js'
import { drawMap } from './map.js'
import { createView } from './view.js'
import { progress } from './models.js'
import { createPace } from './pace.js'
import { audio, play } from './audio.js'
import * as family from './family.js'
import { adopt, read } from './progress.js'

const $=id=>document.getElementById(id)
let key
let s,view,active=false,loading=false,updatePending=false,stale=false,checkpoint,sound=true,touch=navigator.maxTouchPoints>0
let frameId,pace,nextMap=0,message=0,hurt=0,attacker,hit=0,steps=0,warm=3,stats
const input={x:0,z:0,scope:false,fire:false,use:false},keys=new Set()
const fingers=new Map(), stick={x:0,z:0}
// Phones and tablets need the installed app: it has no browser bars, and the browser does not delete its saves.
const {userAgent,platform}=navigator
const apple=/iPhone|iPad/.test(userAgent) || (platform==='MacIntel' && navigator.maxTouchPoints>1)
// Chrome, Firefox and the browsers inside other apps have their own names here, or no Safari name.
const safari=apple && /Version\/.+Safari\//.test(userAgent) && !/CriOS|FxiOS|EdgiOS|OPT\/|OPiOS|GSA\/|DuckDuckGo|YaBrowser/.test(userAgent)
// Large Android tablets can use the name of a Linux computer.
const mobile=apple || /Android/.test(userAgent) || (/Linux/.test(platform) && touch && matchMedia('(pointer: coarse)').matches)
const {installed,move,ready}=window // index.html sets these before the first picture.
const blocked=family.available && mobile && !installed
const rotated=matchMedia('(orientation: portrait)')
if(touch) screen.orientation?.lock?.('landscape').catch(()=>{}) // CSS rotates the game if refused.
rotated.addEventListener('change',resetPointers)
try {
  sound=localStorage.getItem('cold-signal:audio')!=='off'
} catch {}
function save(value) {
  checkpoint=value
  if(!family.keep('checkpoint:'+level.id,value && JSON.stringify(value))) notify('Storage unavailable')
}
function soundIcon() {
  $('waves').setAttribute('d',sound?'M15 8q4 4 0 8m3-11q7 7 0 14':'m16 9 6 6m0-6-6 6')
}
soundIcon()
$('sound').onclick=()=>{
  sound=!sound
  soundIcon()
  try { localStorage.setItem('cold-signal:audio',sound?'on':'off') } catch {}
  audio(sound)
  play('hit')
}

function resetPointers() {
  fingers.clear()
  stick.x=stick.z=0
  input.fire=input.use=false
  input.triggerAim=null
  $('stick').firstChild.style.transform=''
}
function stop() {
  active=false
  document.exitPointerLock?.()
  keys.clear()
  resetPointers()
  input.scope=false
  $('hud').hidden=true
  audio(sound)
  cancelAnimationFrame(frameId)
}
let preparing // The view of the selected chapter, from the first file to the last shader.
let backdrop,ended // The last picture and the panel of a result.
const wait=ms=>new Promise(done=>setTimeout(done,ms))
// Makes the picture of the selected chapter before the player starts it. The work has short parts, so the menu stays
// responsive. It stops while the page is hidden and ends if the player selects another chapter.
function prepare() {
  return preparing??=(async()=>{
    const chosen=blocks // Each selected chapter has a new list.
    let since=0
    async function rest() {
      // The parts can be longer if the player waits.
      if(!loading || performance.now()-since>50) {
        await (loading?wait(0):new Promise(done=>requestAnimationFrame(()=>setTimeout(done))))
        since=performance.now()
      }
      if(blocks!==chosen) throw new Error('Another chapter was selected')
    }
    try {
      for(let i=0;i<20 && !loading;i++) await rest() // The menu comes first.
      view=await createView(restore(checkpoint),rest)
    } catch(error) {
      if(blocks===chosen) preparing=null
      throw error
    }
  })()
}
async function ahead() {
  // The old address sends the player to the new one.
  if(!blocked && !await ready) prepare().catch(()=>{}) // A start reports the error.
}
function leave(id) {
  view?.dispose()
  view=pace=preparing=null
  selectMission(id)
}
function choose(id) {
  if(loading) return
  backdrop?.remove()
  if(level.id!==id) leave(id)
  key='cold-signal:checkpoint:'+id
  checkpoint=null
  try { checkpoint=JSON.parse(localStorage.getItem(key)) } catch {}
  document.documentElement.style.setProperty('--cover',`url(./assets/cover-${id}.webp)`)
  for(const {key,level} of campaign) $(key).setAttribute('aria-pressed',id===level.id)
  $('location').textContent=level.name
  $('chapters').firstChild.textContent='0'+id+' / '+level.name
  const chart=document.querySelector('#chart canvas')
  const wide=level.east+31>level.south+38
  chart.width=wide?1344:620
  $('chart').classList.toggle('wide',wide)
  chart.setAttribute('aria-label',level.name+' map')
  for(const tag of document.querySelectorAll('.mission')) tag.textContent='Chapter 0'+id+' / '+level.name
  home()
  ahead()
}
function home() {
  if(updatePending) {
    const url=new URL(location.href)
    if(level.id>1) url.searchParams.set('mission',level.id)
    else url.searchParams.delete('mission')
    history.replaceState(null,'',url)
    location.reload()
    return
  }
  // A different device sent newer progress during play. The checkpoint in memory is old.
  if(stale && !loading) return refresh()
  const back=!$('panel').hidden || !$('missions').hidden
  $('menu').inert=false
  $('menu').hidden=$('sound').hidden=false
  $('panel').hidden=true
  $('missions').hidden=true
  $('chapters').hidden=false
  $('chapters').setAttribute('aria-expanded','false')
  $('deploy').firstChild.textContent=blocked?'Install app to play':checkpoint || level.id>1?'Continue story':'Start story'
  $('new').hidden=!checkpoint || blocked
  if(back) $('deploy').focus({preventScroll:true})
}
let closes=false // Escape closes this panel.
function panel(title,details,label,action,guide=false) {
  $('menu').inert=true
  $('panel').classList.remove('intro')
  $('panel').hidden=false
  $('exit').onclick=home
  $('sound').hidden=guide
  $('panel').scrollTop=0
  document.querySelector('#panel h2').textContent=title
  $('details').className=''
  $('details').innerHTML=details
  $('resume').textContent=label
  $('resume').onclick=action
  $('exit').hidden=guide
  document.querySelector('#panel .guide').hidden=guide
  closes=guide
  $('resume').focus({preventScroll:true})
}
function showMap() {
  if(!active || !s.player.hp) return
  const scoped=input.scope
  stop()
  input.scope=scoped
  $('tactical').hidden=false
  drawMap(document.querySelector('#chart canvas'),s,true)
  document.querySelector('#brief ol').replaceChildren(...objectives.map((o,i)=>{
    const item=document.createElement('li')
    item.textContent=o.name
    item.className=i===s.stage?'target':i<s.stage?'done':''
    return item
  }))
  $('closeMap').focus({preventScroll:true})
}
$('map').onclick=showMap
$('closeMap').onclick=()=>{
  $('tactical').hidden=true
  resume()
}
function pause() {
  if(!s.player.hp) return result(false)
  stop()
  panel('Paused','<b>'+objectives[s.stage].name+'</b><p>Progress saves at each completed objective.</p>','Resume',resume)
}
function result(won) {
  stop()
  const next=won && campaign[level.id]?.level
  if(won) {
    save(null)
    remember(next?.id??1)
    family.finish(level.id,s)
  }
  sendReport()
  const time=Math.floor(s.time/60)+':'+String(Math.floor(s.time%60)).padStart(2,'0')
  const rank=s.alarms?'Compromised':s.kills?'Undetected':'Ghost'
  const expired=s.deadline && s.time>=s.deadline
  const title=won?chapter.result:expired?(level.expired??'Lockdown'):'Chapter failed'
  const details=(won?'<p>'+chapter.ending+'</p>':'')+
    '<b>'+(won?rank:expired?'Extraction window closed':'Agent down')+'</b> &nbsp; / &nbsp; '+time+
    '<p>'+s.stage+' of 5 objectives &nbsp; · &nbsp; '+s.alarms+' alarms &nbsp; · &nbsp; '+s.kills+' kills</p>'
  ended={level,show() {
    panel(title,details,next?'Continue to '+next.name:won?'Back to title':checkpoint?'Retry checkpoint':'Retry chapter',
      ()=>{if(won) {choose(next?.id??1);if(next && !updatePending) briefing()} else start(checkpoint)})
    if(next) $('exit').onclick=()=>choose(next.id)
    else if(won) $('exit').hidden=true
  }}
  ended.show()
  if(!won) return
  // The next chapter gets the memory of this one. Only the last picture stays behind the panel.
  backdrop=document.createElement('canvas')
  backdrop.width=view.canvas.width
  backdrop.height=view.canvas.height
  view.render(s,input,0)
  backdrop.getContext('2d').drawImage(view.canvas,0,0)
  document.body.prepend(backdrop)
  leave(next?.id??1)
  ahead()
}
// One report for each loaded chapter, after at least 20 seconds of play.
function sendReport(error) {
  if(!stats || stats.sent || stats.time<20000 && !error) return
  stats.sent=true
  const {chapter,load,time,frames,slow,worst,detail}=stats
  family.report({chapter,load:Math.round(load),time:Math.round(time/1000),fps:Math.round(frames*1000/Math.max(1,time)),
    slow:Math.round(slow/Math.max(1,frames)*1000)/1000,worst:Math.round(worst),detail,...error && {error:String(error).slice(0,300)}})
}
addEventListener('error',e=>sendReport(e.message))
addEventListener('unhandledrejection',e=>sendReport(e.reason?.message??e.reason))
$('family').hidden=!family.available
$('family').onclick=()=>family.page(panel,level.id,refresh)
$('login').onclick=()=>family.page(panel,level.id,refresh,'',true)
function guide() {
  const back=$('panel').hidden?home:$('resume').textContent==='Resume'?pause:ended.show
  // The next chapter is already selected behind a result.
  const {briefing,id}=back===ended?.show?ended.level:level
  panel('Field guide',
    '<p>'+briefing+'</p>'+
    '<p><b>Stay low.</b> Crouch or go prone to move silently. Break sight behind solid cover until the search ends. Chain link offers no protection.</p>'+
    '<p><b>Collect gear.</b> Green diamonds mark items and weapons on fallen guards. Move close and '+(touch?'tap Collect':'press E')+'. New guns equip immediately. A second gun of the same type gives you ammo. Green crosses mark supply rooms. Open the door and loot the case inside.</p>'+
    '<p><b>Equipment.</b> The V9 pistol is quiet. The SR4 rifle has a long scope. The K9 fires automatically and the M12 fires seven pellets per shell. '+
    'Only medkits restore health. Each restores 60. '+
    (id>=assistChapter?'A medkit applies itself when health drops to 40. The V9 and K9 reload when empty. Reload the SR4 and M12 yourself.':
      'Use medkits and reload every weapon yourself. From chapter '+assistChapter+', medkits apply themselves at low health and the V9 and K9 reload when empty.')+' Step away from thrown grenades.</p>'+
    '<p><b>Enemies.</b> Patrols carry a K9 or a V9 with a medkit. Scouts with bedrolls carry an SR4. They hear you farther away and aim long shots. Armoured guards carry an M12 and a grenade. They close in and fire pairs. Aim for the head.</p>'+
    (touch?'<p>Tap the map to plan. Use the lying figure to crawl. Move with the left stick. Drag to look. Tap the sight to zoom, hold the bullet to fire and drag it to aim. Tap ammo to reload. Hold the action button to interact. Use the bottom buttons to switch weapons, heal or throw a grenade.</p>':
      '<p><b>WASD</b> move · <b>Mouse</b> look · <b>Left click</b> fire · <b>Right click</b> scope · <b>C</b> crouch · <b>Z</b> prone · <b>M</b> map · <b>F</b> swap · <b>H</b> medkit · <b>G</b> grenade · <b>R</b> reload · Hold <b>E</b> to interact · <b>Esc</b> pause</p>'),
    'Back',back,true)
  $('details').className='manual'
}
document.querySelectorAll('.guide').forEach(b=>b.onclick=guide)
for(const {level,key} of campaign) {
  const button=document.createElement('button')
  button.id=key
  button.innerHTML='<b>0'+level.id+'</b>'+level.name
  button.onclick=()=>choose(level.id)
  $('missions').append(button)
}
const closeList=document.createElement('button')
closeList.textContent='Back'
closeList.onclick=()=>{
  $('missions').hidden=true
  $('chapters').hidden=false
  $('chapters').setAttribute('aria-expanded','false')
  $('chapters').focus({preventScroll:true})
}
$('missions').append(closeList)
$('chapters').onclick=()=>{
  $('chapters').hidden=true
  $('chapters').setAttribute('aria-expanded','true')
  $('missions').hidden=false
  document.querySelector('#missions [aria-pressed=true]').focus({preventScroll:true})
}
$('pause').onclick=()=>{if(active) pause()}
function remember(id) {
  family.keep('chapter',id)
  const url=new URL(location.href)
  if(url.searchParams.has('mission') && Number(url.searchParams.get('mission'))!==id) {
    url.searchParams.delete('mission')
    history.replaceState(null,'',url)
  }
}
function briefing() {
  panel(level.title,'<b>'+level.time+' / '+level.name.toUpperCase()+'</b><p>'+level.story+'</p>',
    checkpoint?'Resume checkpoint':'Begin chapter',()=>start(checkpoint),true)
  $('panel').classList.add('intro')
  $('exit').hidden=false
}
$('deploy').onclick=()=>blocked?install():checkpoint?start(checkpoint):briefing()
$('new').onclick=()=>panel('Restart','Replace the '+level.name+' checkpoint and start the chapter again?','Start over',()=>start(null),true)
$('new').addEventListener('click',()=>{$('exit').hidden=false})
const moved=location.hash.startsWith('#saves=')
const adopted=moved && adopt(location.hash.slice(7))
if(moved) history.replaceState(null,'',location.pathname+location.search)
let selected=new URLSearchParams(location.search).get('mission')
try {
  selected??=localStorage.getItem('cold-signal:chapter') || (!localStorage.getItem('cold-signal:checkpoint:1') && localStorage.getItem('cold-signal:checkpoint:2')?'2':'1')
} catch {}
const pick=id=>choose(campaign.find(({level})=>String(level.id)===id)?.level.id??1)
pick(selected)
// Progress from another device changes the menu, but never a running chapter.
function refresh() {
  if(!stale) return home()
  stale=false
  pick(localStorage.getItem('cold-signal:chapter'))
}
let offer // Chrome and Edge give this event. Other browsers need the steps.
function installSteps(title,intro,last='') {
  const user=read('owner'),list=[...user?[]:['Sign in. Your account then brings your story to the new icon.'],
    ...apple && !safari?['Open this address in Safari: <button id="copy">'+location.host+'</button>']:[],
    apple?'In Safari, tap <b>Share</b>, then <b>Add to Home Screen</b>. If you do not see Share, tap <b>•••</b> first. Keep <b>Open as Web App</b> on.':
      'Open the browser menu. Tap <b>Install</b> or <b>Add to Home screen</b>.',
    'Start the game from the new icon'+(apple?' and sign in there. ':'. ')+last]
  panel(title,'<p>'+intro+'</p>'+list.map((step,i)=>'<p>'+(i+1)+'. '+step+'</p>').join(''),
    ...user?['Back',refresh]:['Sign in with Google',()=>family.page(panel,level.id,refresh,'',true)],true)
  $('exit').hidden=!!user
  if($('copy')) $('copy').onclick=()=>navigator.clipboard.writeText(location.origin).then(()=>$('copy').textContent='Copied',()=>{})
}
async function install() {
  if(!offer) return installSteps('Install app','On a phone or tablet, the game runs only as an app. It is free and needs no app store.')
  const {outcome}=await offer.prompt()
  offer=null
  if(outcome==='accepted') panel('App installed','<p>Start the game from the new icon on your home screen.</p>','Back',refresh,true)
}
addEventListener('beforeinstallprompt',event=>{
  if(!blocked) return
  event.preventDefault()
  offer=event
})
const returning=family.begin(()=>{
  stale=true
  if(!active && !loading && !$('menu').hidden && $('panel').hidden) refresh()
})
if(returning) $('family').click()
else if(moved && (adopted || !read('owner'))) {
  if(blocked) installSteps('New address',adopted?'Your saves are here now.':'The game moved to this address.','Remove the old icon only when you see your story.')
  else if(adopted) panel('New address','<p>The game moved to this address. Your saves are here now.</p>','Continue',refresh,true)
}
ready?.then(yes=>{
  if(!yes || !installed || active || loading) return
  panel('New address','<p>Cold Signal has a new address. Your saves go with you.</p>'+
    '<p>1. Tap the button. The new address opens in a browser window.</p>'+
    '<p>2. Follow the steps there to sign in and to add the new icon.</p>'+
    '<p>3. Use only the new icon. Remove the old icon when you see your story in the new one.</p>','Open the new address',move,true)
})
// The iPhone shows its battery bar above each web app in portrait. The game cannot hide it.
$('turn').hidden=!installed || !/iPhone/.test(userAgent)
document.documentElement.className=''

// A browser can refuse to catch the mouse, for example after a long load.
let refused=false,caught=false
function lock() {
  if(!touch && !document.pointerLockElement) $('hud').requestPointerLock?.()?.catch(()=>{})
}
async function start(saved) {
  if(loading || blocked) return
  loading=true
  $('menu').inert=$('panel').inert=true
  const pressed=performance.now(),deploy=$('deploy')
  let news,percent=0
  try {
    audio(sound,level.id)
    if(view?.lost()) leave(level.id) // The browser took the graphics memory.
    s=restore(saved)
    const fresh=!pace
    if(!view) {
      deploy.firstChild.textContent='Loading'
      $('panel').hidden=true
      $('menu').hidden=false
      news=setInterval(()=>{
        if(performance.now()-pressed<500) return
        percent=Math.max(percent,Math.floor(60*progress.files+40*progress.shaders))
        deploy.classList.add('loading')
        deploy.style.setProperty('--load',percent+'%')
        deploy.firstChild.textContent='Loading '+percent+'%'
      },100)
      await prepare()
    }
    if(fresh) pace=createPace(value=>{
      stats.detail=value
      view.detail(value)
    })
    if(!saved && checkpoint) save(null)
    remember(level.id)
    if(!saved && level.id===1 && sound) play('departure')
    delete s.player.recoil
    delete s.player.lastShot
    hurt=hit=message=steps=0
    if(!saved && level.id===assistChapter) {
      notify('Auto medkit + V9/K9 reload unlocked')
      message=6
    }
    // Play the first frames under the menu until they are smooth. The browser then prepares the controls during loading.
    if(!view.canvas.isConnected) document.body.prepend(view.canvas)
    $('hud').hidden=false
    $('touch').hidden=!touch
    const began=performance.now()
    for(let calm=fresh?0:3,last=began;calm<4 && last-began<1500;) {
      updateHUD(s.player,view.render(s,input,0),0)
      const now=await new Promise(requestAnimationFrame)
      calm=now-last<34?calm+1:0
      last=now
    }
    if(fresh) stats={chapter:level.id,load:performance.now()-pressed,time:0,frames:0,slow:0,worst:0,detail:1}
    resume()
  } catch(error) {
    $('hud').hidden=true
    audio(false)
    console.error(error)
    home()
    $('status').textContent='Load failed. Check WebGL 2 and reconnect to retry.'
  } finally {
    clearInterval(news)
    deploy.classList.remove('loading')
    loading=$('menu').inert=$('panel').inert=false
  }
}
function resume() {
  $('panel').hidden=$('menu').hidden=$('sound').hidden=true
  $('hud').hidden=false
  $('touch').hidden=!touch
  active=true
  nextMap=0
  audio(sound,level.id)
  refused=caught=false
  lock()
  pace.start(performance.now())
  frameId=requestAnimationFrame(frame)
}
function notify(text) {
  $('notice').textContent=text
  message=2.4
}
function signal(kind,data) {
  play(kind)
  if(kind==='impact') view.impact(data)
  if(kind==='heal') notify('Medkit used automatically')
  if(kind==='broadcast') notify('Stay inside the gold ring / '+target(s).duration+' seconds')
  if(kind==='door') notify('Door open / Supplies inside')
  if(kind==='loot') {
    input.scope=false
    notify((data?data+' acquired / ':'')+'Ammo + medkit + grenade')
  }
  if(kind==='blast') view.impact({...data,dx:0,dy:0,dz:0,material:'blast'})
  if(kind==='hit' || kind==='down') {
    hit=.22
    $('hit').style.color=kind==='hit'?'white':'#ff592e'
  }
  if(kind==='damage') {hurt=.75;attacker={x:data.x,z:data.z}}
  if(kind==='checkpoint') {
    save(retry(s))
    if(s.stage===1) {
      notify(level.transmission+'  /  '+chapter.reward+' + medkit')
      message=6
    } else notify(level.messages[s.stage-1]+' / Checkpoint')
  }
  if(kind==='win') result(true)
  if(kind==='dead') input.scope=false
}

function takePickup() {
  const message=collect(s)
  if(!message) return false
  input.scope=false
  play('loot')
  notify(message)
  return true
}

function toggle(name) {
  if(name==='scope') input.scope=!input.scope
  if(name==='crouch'||name==='prone') stance(s.player,name)
  if(name==='swap') {
    swap(s.player)
    input.scope=false
    notify(s.player.weapon+' / '+guns[s.player.weapon].name)
  }
  if(name==='heal') {
    if(heal(s.player)) {play('heal');notify('Medkit used')}
    else notify(s.player.meds?'Health full':'No medkits')
  }
  if(name==='frag') {
    if(!s.player.grenades) notify('No grenades')
    else if(!s.frag) {throwGrenade(s);play('reload')}
  }
  if(name==='ammo') reload(s.player,signal)
}
// Undo the clockwise CSS rotation for both relative aiming and stick travel.
function gameDelta(dx,dy) {
  return rotated.matches?[dy,-dx]:[dx,dy]
}
function aim(dx,dy,mouse=false) {
  const [x,y]=gameDelta(dx,dy)
  const rate=(input.scope?guns[s.player.weapon].zoom:1)*(mouse?.0023:3/Math.max(440,innerWidth,innerHeight))
  s.player.yaw=angle(s.player.yaw+x*rate)
  s.player.pitch=clamp(s.player.pitch-y*rate,-1.25,1.24)
}
document.addEventListener('contextmenu',e=>e.preventDefault())
for(const type of ['gesturestart','gesturechange','dblclick']) {
  document.addEventListener(type,e=>e.preventDefault(),{passive:false})
}
document.addEventListener('touchmove',e=>{
  if(e.touches.length>1) e.preventDefault()
},{passive:false})
document.addEventListener('wheel',e=>{
  if(e.ctrlKey || e.metaKey) e.preventDefault()
},{passive:false})
document.addEventListener('pointerlockchange',()=>{
  refused=caught=false
  if(active && !document.pointerLockElement && !touch) pause()
})
document.addEventListener('pointerlockerror',()=>{refused=true})
document.addEventListener('keydown',e=>{
  if((e.ctrlKey || e.metaKey) && ['+','=','-'].includes(e.key)) {
    e.preventDefault()
    return
  }
  // A movement key that the player still holds after the map must work again.
  if(e.repeat && !['KeyW','KeyA','KeyS','KeyD'].includes(e.code)) return
  if(!$('tactical').hidden && (e.code==='KeyM'||e.code==='Escape')) return $('closeMap').click()
  if(!active && e.code==='Escape') {
    if(!$('missions').hidden) return closeList.click()
    const button=$('exit').hidden?$('resume'):$('exit')
    // Escape never signs in and never leaves a running chapter.
    if(!$('panel').hidden && closes && (button===$('exit') || button.textContent==='Back')) button.click()
    return
  }
  if(!active || !s.player.hp) return
  if(e.code==='KeyM') return showMap()
  if(e.code==='KeyE' && takePickup()) return
  keys.add(e.code)
  if(e.code==='Escape'||e.code==='KeyP') pause()
  else toggle({KeyC:'crouch',KeyZ:'prone',KeyR:'ammo',KeyQ:'scope',KeyF:'swap',KeyH:'heal',KeyG:'frag'}[e.code])
})
document.addEventListener('keyup',e=>keys.delete(e.code))
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden) return
  if(active) pause()
  audio(false)
})
window.addEventListener('blur',()=>{if(active) pause()})
function joystick(x,y) {
  const rect=$('stick').getBoundingClientRect()
  const [dx,dy]=gameDelta(x-rect.x-rect.width/2,y-rect.y-rect.height/2)
  const r=rect.width*.31
  const length=Math.max(r,Math.hypot(dx,dy))
  stick.x=dx/length
  stick.z=-dy/length
  $('stick').firstChild.style.transform='translate('+stick.x*r+'px,'+(-stick.z*r)+'px)'
}
// Releasing a held action must not tap a result button that replaced it. After a finger stays on a button
// for 0.12 s, an iPhone can also send a false mouse press. That would hide the controls and close the scope.
for(const type of ['touchstart','touchend']) $('hud').addEventListener(type,e=>{
  if(e.cancelable) e.preventDefault()
},{passive:false})
const mice=matchMedia('(any-pointer: fine)') // False on a phone, so a false mouse press has no effect there.
// Each finger and each mouse button holds one action.
function press(e,id) {
  const mouse=e.pointerType===undefined
  touch=!mouse
  $('touch').hidden=!touch
  e.preventDefault()
  const button=e.target.closest('button')?.id
  if(button==='pause'||button==='map') {
    // The browser makes no click for a second finger.
    if(touch) button==='map'?showMap():pause()
    return
  }
  let action=button || (e.target.closest('#stick')?'stick':'look')
  if(action==='use' && takePickup()) return
  if(mouse && action==='look') {
    if(e.button===2) action='scope'
    else {
      const free=!document.pointerLockElement
      lock()
      // The first click only catches the mouse. If the browser refuses again, the player can still shoot and drag.
      if(free && !caught) {caught=true;return}
      action='fire'
    }
  }
  toggle(action)
  if(action==='stick') joystick(e.clientX,e.clientY)
  // Keep the trigger direction even if the thumb moves before the next frame.
  if(action==='fire') input.triggerAim=sight(s.player)
  fingers.set(id,{action,x:e.clientX,y:e.clientY})
  if(touch) $('hud').setPointerCapture(e.pointerId)
}
$('hud').addEventListener('pointerdown',e=>{
  if(active && s.player.hp && e.pointerType!=='mouse') press(e,e.pointerId)
})
// The browser sends one pointerdown for all mouse buttons, but one mousedown for each.
$('hud').addEventListener('mousedown',e=>{
  if(active && s.player.hp && mice.matches) press(e,'mouse'+e.button)
})
document.addEventListener('mouseup',e=>fingers.delete('mouse'+e.button))
document.addEventListener('pointermove',e=>{
  if(!active || !s.player.hp) return
  if(document.pointerLockElement && e.pointerType==='mouse') return aim(e.movementX,e.movementY,true)
  const finger=fingers.get(e.pointerType==='mouse'?'mouse0':e.pointerId)
  if(!finger) return
  if(finger.action==='stick') joystick(e.clientX,e.clientY)
  if(finger.action==='look'||finger.action==='fire') {
    let dx=e.clientX-finger.x,dy=e.clientY-finger.y
    if(finger.action==='fire' && e.pointerType==='touch' && !finger.dragging) {
      // Ignore small slips on Fire. Start a deliberate drag without a jump.
      const length=Math.hypot(dx,dy)
      if(length<=6) return
      finger.dragging=true
      dx*=1-6/length
      dy*=1-6/length
    }
    aim(dx,dy)
  }
  finger.x=e.clientX
  finger.y=e.clientY
})
function release(e) {
  const finger=fingers.get(e.pointerId)
  if(finger?.action==='stick') {
    stick.x=stick.z=0
    $('stick').firstChild.style.transform=''
  }
  fingers.delete(e.pointerId)
}
document.addEventListener('pointerup',release)
document.addEventListener('pointercancel',release)

// A write makes the browser calculate the layout again, so write only changes.
function text(node,value) {
  if(node.textContent!==String(value)) node.textContent=value
}
function updateHUD(p,marker,dt) {
  const o=target(s),dir=angle(bearing(p,o)-p.yaw),d=distance(p,o)
  const side=marker.z>1 || Math.abs(marker.x)>.86
  const x=side?(dir<0?.08:.92):.5+marker.x*.5,y=side?(touch?.35:.5):clamp(.5-marker.y*.5,.23,.73)
  const {clientWidth,clientHeight}=$('hud')
  $('marker').className=side?(dir<0?'side left':'side'):''
  // The marker has its own layer. In a shared layer, Safari does not clear the old place of a part with a drop shadow.
  $('marker').style.transform='translate('+x*clientWidth+'px,'+y*clientHeight+'px) translate(-50%,-50%)'
  text($('marker').lastChild,Math.ceil(d)+' m')
  const use=interaction(s)
  const pickup=nearbyPickup(s,use)
  $('marker').hidden=!!use && use.id===undefined
  $('use').hidden=!use && !pickup
  $('use').classList.toggle('pickup',!!pickup)
  if(use) {
    text($('use'),(touch?'Hold':'Hold E')+' / '+use.action)
    $('use').style.setProperty('--held',s.hold/use.seconds*100+'%')
  } else if(pickup) {
    text($('use'),(touch?'':'E / ')+'Collect '+pickupName(p,pickup))
  }
  if(s.time>=nextMap) {
    drawMap($('mini'),s)
    nextMap=s.time+.12
  }
  text($('stage'),'0'+(s.stage+1)+' / 05')
  text($('task'),s.broadcast!=null?
    (d>o.radius?'Return to mast':'On air')+'  '+Math.floor(100*s.broadcast/o.duration)+'%':
    o.name+(s.deadline?'  '+Math.max(0,Math.ceil(s.deadline-s.time))+'s':''))
  const heading=(Math.round(p.yaw*180/Math.PI)+360)%360
  text($('compass'),['N','NE','E','SE','S','SW','W','NW','N'][Math.round(heading/45)]+'  '+String(heading).padStart(3,'0')+'°')
  $('optic').hidden=!input.scope
  $('optic').classList.toggle('reflex',p.weapon!=='SR4')
  $('scope').classList.toggle('active',input.scope)
  $('crouch').classList.toggle('active',p.crouch)
  $('prone').classList.toggle('active',p.prone)
  const mag=p.guns[p.weapon]
  const next=nextGun(p)
  $('swap').disabled=next===p.weapon
  text($('swap').lastChild,next===p.weapon?'':next)
  text($('heal').lastChild,p.meds)
  text($('frag').lastChild,p.grenades)
  $('heal').disabled=!p.meds
  $('frag').disabled=!p.grenades || !!s.frag
  text($('health').children[1],Math.ceil(p.hp))
  text($('health').lastChild,p.prone?'Prone':p.crouch?'Low':'')
  $('health').style.setProperty('--hp',p.hp+'%')
  text($('ammo').firstChild,touch?p.weapon:p.weapon+' / '+guns[p.weapon].name)
  // The browser stops for about 0.1 s when it first draws the ring. Do that in the first frames, not at the first reload.
  const left=p.reload/guns[p.weapon].reload || (warm && warm--?.5:0)
  $('ammo').classList.toggle('reloading',left>0)
  $('ammo').style.setProperty('--load',100*(1-left))
  text($('ammo').children[1].firstChild,left?'':String(mag.ammo).padStart(2,'0'))
  text($('ammo').lastChild,'/ '+mag.reserve)
  const threats=s.guards.filter(g=>g.hp).concat(s.stage>=2?[]:s.cameras.filter(c=>!c.broken))
  const suspicion=Math.max(0,...threats.map(g=>g.suspicion))
  $('warning').classList.toggle('danger',s.alarm>0)
  text($('warning'),s.alarm>7?'Alarm':s.alarm?'Searching  '+Math.ceil(s.alarm)+'s':
    suspicion>.05?'Detection '+Math.floor(suspicion*100)+'%':threats.some(g=>g.search)?'Investigating':'')
  hit-=dt
  hurt-=dt
  message-=dt
  $('hit').style.opacity=hit>0?1:0
  $('shade').style.setProperty('--blood','rgba(210,30,0,'+Math.max(hurt,p.hp<30?.29:0)+')')
  $('bearing').style.display=hurt>0?'block':'none'
  if(hurt>0) $('bearing').style.transform='translate(-50%,-50%) rotate('+(bearing(p,attacker)-p.yaw)+'rad)'
  if(message<=0) text($('notice'),refused && !caught && !touch?'Click to look':p.reload?'Reloading':mag.ammo?'':!mag.reserve?'Out of ammo':
    autoReloads(p.weapon)?'':touch?'Empty / Tap ammo to reload':'Empty / Press R to reload')
}
function frame(now) {
  if(!active) return
  const elapsed=pace.next(now)
  if(!elapsed) {
    frameId=requestAnimationFrame(frame)
    return
  }
  stats.frames++
  stats.time+=elapsed
  stats.worst=Math.max(stats.worst,elapsed)
  if(elapsed>25) stats.slow++
  const dt=clamp(elapsed/1000,0,.12)
  input.x=stick.x+keys.has('KeyD')-keys.has('KeyA')
  input.z=stick.z+keys.has('KeyW')-keys.has('KeyS')
  const length=Math.max(1,Math.hypot(input.x,input.z))
  input.x/=length
  input.z/=length
  input.fire=false
  input.use=keys.has('KeyE')
  for(const f of fingers.values()) {
    if(f.action==='fire') input.fire=true
    if(f.action==='use') input.use=true
  }
  steps-=dt
  if((input.x||input.z) && steps<0){play('step',s.player.prone?.3:s.player.crouch?.5:1);steps=s.player.prone?.94:s.player.crouch?.63:.36}
  for(let remaining=dt;remaining>0 && active;remaining-=.033) {
    tick(s,input,Math.min(remaining,.033),signal)
    input.triggerAim=null
  }
  if(!active) return
  if(!s.player.hp) {
    s.fall=(s.fall||0)+dt
    if(s.fall>=.7) return result(false)
  }
  const marker=view.render(s,input,dt)
  updateHUD(s.player,marker,dt)
  frameId=requestAnimationFrame(frame)
}

if ('serviceWorker' in navigator) {
  const workers=navigator.serviceWorker,button=$('update'),status=$('status')
  let controlled=!!workers.controller
  workers.addEventListener('controllerchange',()=>{
    // The first install claims the current page too. Only reload a replaced build.
    if(controlled) {
      updatePending=true
      if(!loading && !$('menu').hidden && $('panel').hidden) home()
    }
    controlled=true
  })
  // On the first visit, the chapter loads first. The offline copy then takes the same files from the browser cache.
  wait(0).then(()=>!controlled && Promise.race([preparing,wait(20000)])).catch(()=>{})
    .then(()=>workers.register('./sw.js',{updateViaCache:'none'})).then(()=>workers.ready).then(reg=>{
    const offline='Offline. Reconnect to check.'
    status.textContent='Offline ready'
    button.hidden=false
    function installing() {
      const worker=reg.installing
      if(!worker) return
      status.textContent='Updating…'
      button.disabled=true
      worker.addEventListener('statechange',()=>{
        if(worker.state==='redundant' && !updatePending) {
          status.textContent='Update failed. Try again.'
          button.disabled=false
        }
      })
    }
    async function check(manual=false) {
      if(button.disabled || document.hidden || updatePending) return
      if(!navigator.onLine) {
        if(manual) status.textContent=offline
        return
      }
      button.disabled=true
      if(manual) status.textContent='Checking…'
      try {
        await reg.update()
        if(manual && !reg.installing && !reg.waiting && !updatePending) status.textContent='Up to date'
      } catch {
        if(manual) status.textContent='Check failed. Try again.'
      } finally {
        button.disabled=!!reg.installing || !!reg.waiting || updatePending
      }
    }
    reg.addEventListener('updatefound',installing)
    button.onclick=()=>check(true)
    const refresh=()=>check(status.textContent===offline)
    document.addEventListener('visibilitychange',refresh)
    window.addEventListener('online',refresh)
    window.addEventListener('pageshow',e=>{if(e.persisted) refresh()})
    setInterval(refresh,60000)
    if(reg.installing) installing()
    else if(controlled) refresh()
  }).catch(()=>{$('status').textContent='Offline play unavailable'})
}
