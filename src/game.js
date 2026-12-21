import { target, level, selectMission, mission, tick, reload, objectives, angle, bearing, distance, interaction, clamp, restore, stance, swap, heal, throwGrenade } from './mission.js'
import { drawMap } from './map.js'
import { createView } from './view.js'
import { audio, play } from './audio.js'

const $=id=>document.getElementById(id)
let key
let s,view,active=false,loading=false,updatePending=false,checkpoint,sound=true,touch=navigator.maxTouchPoints>0
let frameId,nextMap=0,last=0,message=0,hurt=0,attacker,hit=0,steps=0
const input={x:0,z:0,scope:false,fire:false,use:false},keys=new Set()
const fingers=new Map(), stick={x:0,z:0}
const rotated=matchMedia('(orientation: portrait)')
if(touch) screen.orientation?.lock?.('landscape').catch(()=>{}) // CSS rotates the game if refused.
rotated.addEventListener('change',resetPointers)
try {
  sound=localStorage.getItem('cold-signal:audio')!=='off'
} catch {}
function save(value) {
  checkpoint=value
  try {
    if (value) localStorage.setItem(key,JSON.stringify(value))
    else localStorage.removeItem(key)
  } catch { notify('Storage unavailable') }
}
function soundIcon() {
  $('waves').setAttribute('d',sound?'M15 8q4 4 0 8m3-11q7 7 0 14':'m16 9 6 6m0-6-6 6')
}
soundIcon()
$('sound').onclick=()=>{
  sound=!sound
  soundIcon()
  try { localStorage.setItem('cold-signal:audio',sound?'on':'off') } catch {}
  if(sound) {audio(true);play('hit')} else audio(false)
}

function resetPointers() {
  fingers.clear()
  stick.x=stick.z=0
  input.fire=input.use=input.tap=false
  $('stick').firstChild.style.transform=''
}
function stop() {
  active=false
  document.exitPointerLock?.()
  keys.clear()
  resetPointers()
  input.scope=false
  $('hud').hidden=true
  audio(false)
  cancelAnimationFrame(frameId)
}
function choose(id) {
  if(loading) return
  if(level.id!==id) {
    view?.dispose()
    view=null
    selectMission(id)
  }
  key='cold-signal:checkpoint:'+id
  checkpoint=null
  try { checkpoint=JSON.parse(localStorage.getItem(key)) } catch {}
  $('menu').classList.toggle('airbase',id===2)
  $('kestrel').setAttribute('aria-pressed',id===1)
  $('blackwing').setAttribute('aria-pressed',id===2)
  $('location').textContent=level.name
  document.querySelector('#chart canvas').setAttribute('aria-label',level.name+' map')
  for(const tag of document.querySelectorAll('.mission')) tag.textContent='Mission 0'+id+' / '+level.name
  home()
}
function home() {
  if(updatePending) {
    const url=new URL(location.href)
    if(level.id===2) url.searchParams.set('mission','2')
    else url.searchParams.delete('mission')
    history.replaceState(null,'',url)
    location.reload()
    return
  }
  $('menu').hidden=$('sound').hidden=false
  $('panel').hidden=true
  $('deploy').firstChild.textContent=checkpoint?'Continue':'Deploy'
  $('new').hidden=!checkpoint
}
function panel(title,details,label,action,guide=false) {
  $('panel').hidden=false
  $('sound').hidden=guide
  $('panel').scrollTop=0
  document.querySelector('#panel h2').textContent=title
  $('details').innerHTML=details
  $('resume').textContent=label
  $('resume').onclick=action
  $('exit').hidden=guide
  document.querySelector('#panel .guide').hidden=guide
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
  if(won) save(null)
  const time=Math.floor(s.time/60)+':'+String(Math.floor(s.time%60)).padStart(2,'0')
  const rank=s.alarms?'Compromised':s.kills?'Undetected':'Ghost'
  const next=won && level.id===1
  const expired=s.deadline && s.time>=s.deadline
  panel(won?'Extracted':expired?'Lockdown':'Mission failed',
    '<b>'+(won?rank:expired?'Extraction window closed':'Agent down')+'</b> &nbsp; / &nbsp; '+time+
    '<p>'+s.stage+' of 4 objectives &nbsp; · &nbsp; '+s.alarms+' alarms &nbsp; · &nbsp; '+s.kills+' kills</p>',
    next?'Mission 02 / Blackwing':won?'Play again':checkpoint?'Retry checkpoint':'Retry mission',
    ()=>next?choose(2):start(checkpoint))
}
function guide() {
  const back=$('panel').hidden?home:$('resume').textContent==='Resume'?pause:()=>result(s.stage===4)
  panel('Field guide',
    '<p>'+level.briefing+'</p>'+
    '<p><b>Stay low.</b> Use the west fence gap. Crouch or go prone to move silently. Break sight behind solid cover until the search ends. Chain link offers no protection.</p>'+
    '<p><b>Supplies.</b> Open a marked door and loot the case inside. The K9 fires faster and alerts more guards. Medkits restore 60 health. Step away from thrown grenades.</p>'+
    (touch?'<p>Tap the map to plan. Use the lying figure to crawl. Move with the left stick. Drag to look. Tap the sight to zoom, hold the bullet to fire and drag it to aim. Tap ammo to reload. Hold the action button to interact. Use the bottom buttons to switch weapons, heal or throw a grenade.</p>':
      '<p><b>WASD</b> move · <b>Mouse</b> look · <b>Left click</b> fire · <b>Right click</b> scope · <b>C</b> crouch · <b>Z</b> prone · <b>M</b> map · <b>F</b> swap · <b>H</b> medkit · <b>G</b> grenade · <b>R</b> reload · Hold <b>E</b> to interact · <b>Esc</b> pause</p>'),
    'Back',back,true)
}
document.querySelectorAll('.guide').forEach(b=>b.onclick=guide)
$('kestrel').onclick=()=>choose(1)
$('blackwing').onclick=()=>choose(2)
$('exit').onclick=home
$('pause').onclick=pause
$('deploy').onclick=()=>start(checkpoint)
$('new').onclick=()=>panel('Restart','Replace the '+level.name+' checkpoint and start at the ridge?','Start over',()=>start(null),true)
$('new').addEventListener('click',()=>{$('exit').hidden=false})
choose(new URLSearchParams(location.search).get('mission')==='2'?2:1)

function lock() {
  if(!touch && !document.pointerLockElement) $('hud').requestPointerLock?.()?.catch(()=>{})
}
async function start(saved) {
  if(loading) return
  loading=true
  $('deploy').firstChild.textContent='Loading'
  $('missions').inert=true
  try {
    audio(sound)
    s=restore(saved)
    view??=await createView(s)
    if(!saved && checkpoint) save(null)
    delete s.player.recoil
    delete s.player.lastShot
    hurt=hit=message=steps=0
    resume()
  } catch(error) {
    console.error(error)
    home()
    $('status').textContent='Load failed. Check WebGL 2 and reconnect to retry.'
  } finally { loading=false; $('missions').inert=false }
}
function resume() {
  $('panel').hidden=$('menu').hidden=$('sound').hidden=true
  $('hud').hidden=false
  $('touch').hidden=!touch
  active=true
  nextMap=0
  audio(sound)
  lock()
  last=performance.now()
  frameId=requestAnimationFrame(frame)
}
function notify(text) {
  $('notice').textContent=text
  message=2.4
}
function signal(kind,data) {
  play(kind)
  if(kind==='impact') view.impact(data)
  if(kind==='door') notify('Door open / Supplies inside')
  if(kind==='loot') {
    input.scope=false
    notify((data?'K9 equipped':'K9 ammo')+' + medkit + grenade')
  }
  if(kind==='blast') view.impact({...data,dx:0,dy:0,dz:0,material:'metal'})
  if(kind==='hit' || kind==='down') {
    hit=.22
    $('hit').style.color=kind==='hit'?'white':'#ff592e'
  }
  if(kind==='damage') {hurt=.75;attacker={x:data.x,z:data.z}}
  if(kind==='checkpoint') {
    // Restore the patrols away from the player so a retry never starts under fire.
    const snapshot=structuredClone(s)
    snapshot.alarm=0
    snapshot.frag=null
    const fresh=mission()
    snapshot.guards.forEach((g,i)=>{if(g.hp) snapshot.guards[i]=fresh.guards[i]})
    save(snapshot)
    notify(level.messages[s.stage-1]+' / Checkpoint')
  }
  if(kind==='win') result(true)
  if(kind==='dead') input.scope=false
}

function toggle(name) {
  if(name==='scope') input.scope=!input.scope
  if(name==='crouch'||name==='prone') stance(s.player,name)
  if(name==='swap' && s.player.other) {
    swap(s.player)
    input.scope=false
    notify(s.player.auto?'K9 / Automatic':'SR4 / Suppressed')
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
  const rate=(input.scope?.28:1)*(mouse?.0023:3/Math.max(440,innerWidth,innerHeight))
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
  if(active && !document.pointerLockElement && !touch) pause()
})
document.addEventListener('keydown',e=>{
  if((e.ctrlKey || e.metaKey) && ['+','=','-'].includes(e.key)) {
    e.preventDefault()
    return
  }
  if(e.repeat) return
  if(!$('tactical').hidden && (e.code==='KeyM'||e.code==='Escape')) return $('closeMap').click()
  if(!active || !s.player.hp) return
  if(e.code==='KeyM') return showMap()
  keys.add(e.code)
  if(e.code==='Escape'||e.code==='KeyP') pause()
  else toggle({KeyC:'crouch',KeyZ:'prone',KeyR:'ammo',KeyQ:'scope',KeyF:'swap',KeyH:'heal',KeyG:'frag'}[e.code])
})
document.addEventListener('keyup',e=>keys.delete(e.code))
document.addEventListener('visibilitychange',()=>{if(document.hidden&&active) pause()})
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
// Releasing a held action must not tap a result button that replaced it.
$('hud').addEventListener('touchend',e=>{
  if(!active && e.cancelable) e.preventDefault()
},{passive:false})
$('hud').addEventListener('pointerdown',e=>{
  if(!active || !s.player.hp) return
  touch=e.pointerType!=='mouse'
  $('touch').hidden=!touch
  const button=e.target.closest('button')?.id
  if(button==='pause'||button==='map') return
  e.preventDefault()
  let action=button || (e.target.closest('#stick')?'stick':'look')
  if(e.pointerType==='mouse' && action==='look') {
    if(e.button===2) action='scope'
    else { lock();action='fire' }
  }
  toggle(action)
  if(action==='stick') joystick(e.clientX,e.clientY)
  fingers.set(e.pointerId,{action,x:e.clientX,y:e.clientY})
  if(e.pointerType!=='mouse') $('hud').setPointerCapture(e.pointerId)
})
document.addEventListener('pointermove',e=>{
  if(!active || !s.player.hp) return
  if(document.pointerLockElement && e.pointerType==='mouse') return aim(e.movementX,e.movementY,true)
  const finger=fingers.get(e.pointerId)
  if(!finger) return
  if(finger.action==='stick') joystick(e.clientX,e.clientY)
  if(finger.action==='look'||finger.action==='fire') aim(e.clientX-finger.x,e.clientY-finger.y)
  finger.x=e.clientX
  finger.y=e.clientY
})
function release(e) {
  const finger=fingers.get(e.pointerId)
  if(finger?.action==='stick') {
    stick.x=stick.z=0
    $('stick').firstChild.style.transform=''
  }
  if(finger?.action==='fire' && !finger.sampled) input.tap=true
  fingers.delete(e.pointerId)
}
document.addEventListener('pointerup',release)
document.addEventListener('pointercancel',release)

function updateHUD(p,marker,dt) {
  const o=target(s),dir=angle(bearing(p,o)-p.yaw),d=distance(p,o)
  const side=marker.z>1 || Math.abs(marker.x)>.86
  const x=side?(dir<0?8:92):50+marker.x*50
  $('marker').className=side?(dir<0?'side left':'side'):''
  $('marker').style.left=x+'%'
  $('marker').style.top=(side?(touch?35:50):clamp(50-marker.y*50,23,73))+'%'
  $('marker').lastChild.textContent=Math.ceil(d)+' m'
  const use=interaction(s)
  $('marker').hidden=!!use && use.id===undefined
  $('use').hidden=!use
  if(use) {
    $('use').textContent=(touch?'Hold':'Hold E')+' / '+use.action
    $('use').style.setProperty('--held',s.hold/use.seconds*100+'%')
  }
  if(s.time>=nextMap) {
    drawMap($('mini'),s)
    nextMap=s.time+.12
  }
  $('stage').textContent='0'+(s.stage+1)+' / 04'
  $('task').textContent=o.name+(s.deadline?'  '+Math.max(0,Math.ceil(s.deadline-s.time))+'s':'')
  const heading=(Math.round(p.yaw*180/Math.PI)+360)%360
  $('compass').textContent=['N','NE','E','SE','S','SW','W','NW','N'][Math.round(heading/45)]+'  '+String(heading).padStart(3,'0')+'°'
  $('optic').hidden=!input.scope
  $('scope').classList.toggle('active',input.scope)
  $('crouch').classList.toggle('active',p.crouch)
  $('prone').classList.toggle('active',p.prone)
  $('belt').hidden=!p.other
  if(p.other) {
    $('swap').lastChild.textContent=p.auto?'SR4':'K9'
    $('heal').lastChild.textContent=p.meds
    $('frag').lastChild.textContent=p.grenades
    $('heal').disabled=!p.meds
    $('frag').disabled=!p.grenades || !!s.frag
  }
  $('health').children[1].textContent=Math.ceil(p.hp)
  $('health').lastChild.textContent=p.prone?'Prone':p.crouch?'Low':''
  $('health').style.setProperty('--hp',p.hp+'%')
  $('ammo').firstChild.textContent=touch?(p.auto?'K9':'SR4'):(p.auto?'K9 / AUTO':'SR4 / SUPPRESSED')
  $('ammo').children[1].textContent=p.reload?'•••':String(p.ammo).padStart(2,'0')
  $('ammo').lastChild.textContent='/ '+p.reserve
  const threats=s.guards.filter(g=>g.hp).concat(s.stage?[]:s.cameras.filter(c=>!c.broken))
  const suspicion=Math.max(0,...threats.map(g=>g.suspicion))
  $('warning').classList.toggle('danger',s.alarm>0)
  $('warning').textContent=s.alarm>7?'Alarm':s.alarm?'Searching  '+Math.ceil(s.alarm)+'s':
    suspicion>.05?'Detection '+Math.floor(suspicion*100)+'%':threats.some(g=>g.search)?'Investigating':''
  hit-=dt
  hurt-=dt
  message-=dt
  $('hit').style.opacity=hit>0?1:0
  $('shade').style.setProperty('--blood','rgba(210,30,0,'+Math.max(hurt,p.hp<30?.29:0)+')')
  $('bearing').style.display=hurt>0?'block':'none'
  if(hurt>0) $('bearing').style.transform='translate(-50%,-50%) rotate('+(bearing(p,attacker)-p.yaw)+'rad)'
  if(message<=0) $('notice').textContent=p.reload?'Reloading':!p.reserve&&!p.ammo?'Out of ammo':''
}
function frame(now) {
  if(!active) return
  const dt=clamp((now-last)/1000,0,.12)
  last=now
  input.x=stick.x+keys.has('KeyD')-keys.has('KeyA')
  input.z=stick.z+keys.has('KeyW')-keys.has('KeyS')
  const length=Math.max(1,Math.hypot(input.x,input.z))
  input.x/=length
  input.z/=length
  input.fire=input.tap
  input.tap=false
  input.use=keys.has('KeyE')
  for(const f of fingers.values()) {
    if(f.action==='fire') {input.fire=true;f.sampled=true}
    if(f.action==='use') input.use=true
  }
  steps-=dt
  if((input.x||input.z) && steps<0){play('step');steps=s.player.prone?.94:s.player.crouch?.63:.36}
  for(let remaining=dt;remaining>0 && active;remaining-=.033) tick(s,input,Math.min(remaining,.033),signal)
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
  workers.register('./sw.js',{updateViaCache:'none'}).then(()=>workers.ready).then(reg=>{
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
