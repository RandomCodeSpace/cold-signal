import { mission, tick, reload, objectives, angle, bearing, distance, canUse, clamp } from './mission.js'
import { createView } from './view.js'
import { audio, play } from './audio.js'

const $=id=>document.getElementById(id)
const key='cold-signal:checkpoint:1'
let s,view,active=false,loading=false,checkpoint,sound=true,touch=navigator.maxTouchPoints>0
let frameId,last=0,message=0,hurt=0,attacker,hit=0,steps=0
const input={x:0,z:0,scope:false,fire:false,use:false},keys=new Set()
const fingers=new Map(), stick={x:0,z:0}
const rotated=matchMedia('(orientation: portrait)')
if(touch) screen.orientation?.lock?.('landscape').catch(()=>{}) // CSS rotates the game if refused.
rotated.addEventListener('change',resetPointers)
try {
  checkpoint=JSON.parse(localStorage.getItem(key))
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
function home() {
  $('menu').hidden=$('sound').hidden=false
  $('panel').hidden=true
  $('deploy').firstChild.textContent=checkpoint?'Continue':'Deploy'
  $('new').hidden=!checkpoint
}
function panel(title,details,label,action,guide=false) {
  $('panel').hidden=false
  $('sound').hidden=guide
  $('panel').scrollTop=0
  document.querySelector('h2').textContent=title
  $('details').innerHTML=details
  $('resume').textContent=label
  $('resume').onclick=action
  $('exit').hidden=guide
  document.querySelector('#panel .guide').hidden=guide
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
  panel(won?'Extracted':'Mission failed',
    '<b>'+(won?rank:'Agent down')+'</b> &nbsp; / &nbsp; '+time+
    '<p>'+s.stage+' of 4 objectives &nbsp; · &nbsp; '+s.alarms+' alarms &nbsp; · &nbsp; '+s.kills+' kills</p>',
    won?'Play again':checkpoint?'Retry checkpoint':'Retry mission',()=>start(checkpoint))
}
function guide() {
  const back=$('panel').hidden?home:$('resume').textContent==='Resume'?pause:()=>result(s.stage===4)
  panel('Field guide',
    '<p>Cut camera power at Security. Enter Operations through the south door for the intel. Overload the radar and reach the green flares.</p>'+
    '<p><b>Stay low.</b> Use the west fence gap. Crouch to move silently. Break sight behind solid cover until the search ends. Chain link offers no protection.</p>'+
    (touch?'<p>Move with the left stick. Drag to look. Tap the sight to zoom, hold the bullet to fire and drag it to aim. Tap ammo to reload. Hold the action at each marker.</p>':
      '<p><b>WASD</b> move · <b>Mouse</b> look · <b>Left click</b> fire · <b>Right click</b> scope · <b>C</b> crouch · <b>R</b> reload · Hold <b>E</b> to interact · <b>Esc</b> pause</p>'),
    'Back',back,true)
}
document.querySelectorAll('.guide').forEach(b=>b.onclick=guide)
$('exit').onclick=home
$('pause').onclick=pause
$('deploy').onclick=()=>start(checkpoint)
$('new').onclick=()=>panel('New mission','Replace the saved checkpoint and start at the ridge?','Start over',()=>start(null),true)
$('new').addEventListener('click',()=>{$('exit').hidden=false})
home()

function lock() {
  if(!touch && !document.pointerLockElement) $('hud').requestPointerLock?.()?.catch(()=>{})
}
async function start(saved) {
  if(loading) return
  loading=true
  $('deploy').firstChild.textContent='Loading'
  try {
    audio(sound)
    view??=await createView(saved||mission())
    if(!saved && checkpoint) save(null)
    s=saved?structuredClone(saved):mission()
    s.player.hp=100
    delete s.player.recoil
    delete s.player.lastShot
    hurt=hit=message=steps=0
    resume()
  } catch(error) {
    console.error(error)
    home()
    $('status').textContent='Load failed. Check WebGL 2 and reconnect to retry.'
  } finally { loading=false }
}
function resume() {
  $('panel').hidden=$('menu').hidden=$('sound').hidden=true
  $('hud').hidden=false
  $('touch').hidden=!touch
  active=true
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
  if(kind==='hit' || kind==='down') {
    hit=.22
    $('hit').style.color=kind==='hit'?'white':'#ff592e'
  }
  if(kind==='damage') {hurt=.75;attacker={x:data.x,z:data.z}}
  if(kind==='checkpoint') {
    // Restore the patrols away from the player so a retry never starts under fire.
    const snapshot=structuredClone(s)
    snapshot.alarm=0
    const fresh=mission()
    snapshot.guards.forEach((g,i)=>{if(g.hp) snapshot.guards[i]=fresh.guards[i]})
    save(snapshot)
    notify(['Security offline','Intel copied','Radar disabled'][s.stage-1]+' / Checkpoint')
  }
  if(kind==='win') result(true)
  if(kind==='dead') input.scope=false
}

function toggle(name) {
  if(name==='scope') input.scope=!input.scope
  if(name==='crouch') s.player.crouch=!s.player.crouch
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
  if(!active || !s.player.hp || e.repeat) return
  keys.add(e.code)
  if(e.code==='Escape'||e.code==='KeyP') pause()
  else toggle({KeyC:'crouch',KeyR:'ammo',KeyQ:'scope'}[e.code])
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
$('hud').addEventListener('pointerdown',e=>{
  if(!active || !s.player.hp) return
  touch=e.pointerType!=='mouse'
  $('touch').hidden=!touch
  const button=e.target.closest('button')?.id
  if(button==='pause') return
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
  const o=objectives[s.stage],dir=angle(bearing(p,o)-p.yaw),d=distance(p,o)
  const side=marker.z>1 || Math.abs(marker.x)>.86
  const x=side?(dir<0?8:92):50+marker.x*50
  $('marker').className=side?(dir<0?'side left':'side'):''
  $('marker').style.left=x+'%'
  $('marker').style.top=(side?50:clamp(50-marker.y*50,23,73))+'%'
  $('marker').lastChild.textContent=Math.ceil(d)+' m'
  const near=canUse(s)
  $('marker').hidden=near
  $('use').hidden=!near
  $('use').textContent=(touch?'Hold':'Hold E')+' / '+o.action
  $('use').style.setProperty('--held',s.hold/1.15*100+'%')
  $('stage').textContent='0'+(s.stage+1)+' / 04'
  $('task').textContent=o.name
  const heading=(Math.round(p.yaw*180/Math.PI)+360)%360
  $('compass').textContent=['N','NE','E','SE','S','SW','W','NW','N'][Math.round(heading/45)]+'  '+String(heading).padStart(3,'0')+'°'
  $('optic').hidden=!input.scope
  $('scope').classList.toggle('active',input.scope)
  $('crouch').classList.toggle('active',p.crouch)
  $('health').children[1].textContent=Math.ceil(p.hp)
  $('health').lastChild.textContent=p.crouch?'Low':''
  $('health').style.setProperty('--hp',p.hp+'%')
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
  if((input.x||input.z) && steps<0){play('step');steps=s.player.crouch?.63:.36}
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
  navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(()=>{
    $('status').textContent='Offline ready'
  }).catch(()=>{$('status').textContent='Offline play unavailable'})
}
