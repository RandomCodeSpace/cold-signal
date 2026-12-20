import * as T from 'three'
import { batch, group, glow } from './scenery.js'
import { ground, trace } from './mission.js'

const fabric=0x586775, folds=0x404e5a, armor=0x222c33, belt=0x13191e
const trim=0x353e41, visor=0xe59237, patch=0xe54621
const ball=new T.SphereGeometry(1,14,10)
const yAxis=new T.Vector3(0,1,0)

// Rounded cross sections follow the local height and taper of each layer.
function tailor(parent) {
  const b=batch(parent)
  function profile(color,x,z,depth,...rings) {
    const geo=new T.LatheGeometry(rings.map(([y,r])=>new T.Vector2(r,y)),14)
    b.shape(geo,color,x,0,z,1,1,depth)
  }
  function pad(color,x,y,z,w,h,d) {
    b.shape(ball,color,x,y,z,w,h,d)
  }
  function sleeve(color,a,c,width) {
    const start=new T.Vector3(...a),end=new T.Vector3(...c)
    const axis=end.sub(start),mid=start.addScaledVector(axis,.5)
    b.shape(ball,color,mid.x,mid.y,mid.z,width,axis.length()*.64,width,
      new T.Quaternion().setFromUnitVectors(yAxis,axis.normalize()))
  }
  return {...b,pad,profile,sleeve}
}
function upperBody(parent) {
  const torso=group(parent,0,.91,0)
  const {box,beam,pad,profile,sleeve,finish}=tailor(torso)
  profile(fabric,0,0,.75,[-.12,.13],[-.04,.205],[.07,.18],[.11,.196],[.14,.17],[.38,.216],[.5,.248],[.57,.21],[.63,.085])
  profile(armor,0,-.015,.82,[.12,.185],[.15,.212],[.44,.234],[.53,.19])
  profile(belt,0,0,.84,[-.01,.21],[.06,.206])
  box(trim,0,.025,-.18,.099,.06,.029)
  for(let i=-2;i<=2;i++) {
    const z=-.19+i*i*.012
    box(trim,i*.079,.244,z,.069,.146,.066)
    box(armor,i*.079,.28,z-.012,.072,.05,.068)
    box(belt,i*.079,.259,z-.049,.024,.063,.013)
  }
  for(let j=0;j<3;j++) box(belt,0,.363+j*.045,-.201,.25,.021,.024)
  for(const side of [-1,1]) {
    sleeve(armor,[.16*side,.41,-.144],[.145*side,.582,-.009],.048)
    pad(trim,.163*side,.019,.05,.071,.101,.083)
  }
  // Pack, rolled hood, radio and shoulder microphone.
  pad(armor,0,.344,.202,.202,.243,.115)
  pad(folds,0,.33,.262,.166,.164,.064)
  for(const x of [-.099,.099]) box(belt,x,.348,.313,.025,.253,.022)
  pad(folds,0,.565,.116,.201,.085,.132)
  box(belt,-.17,.419,.181,.081,.212,.081)
  beam(armor,-.193,.48,.185,-.24,.81,.219,.007)
  pad(belt,.111,.474,-.18,.048,.061,.024)
  profile(folds,0,-.044,.97,[.534,.134],[.59,.15],[.617,.127],[.657,.146],[.688,.128])
  // Balaclava, amber ballistic lenses and helmet with ear protection.
  pad(belt,0,.72,-.061,.124,.164,.139)
  pad(armor,0,.66,-.131,.092,.076,.085)
  pad(0x101820,0,.749,-.171,.137,.067,.065)
  for(const side of [-1,1]) {
    pad(visor,side*.055,.751,-.206,.061,.038,.033)
    pad(0xffd397,side*.05,.766,-.231,.036,.007,.007)
    pad(armor,side*.131,.722,-.035,.037,.074,.066)
    pad(folds,side*.149,.732,-.04,.028,.054,.05)
  }
  profile(fabric,0,-.043,1.17,[.768,.152],[.822,.15],[.874,.127],[.904,.086],[.915,.001])
  profile(armor,0,-.043,1.2,[.772,.156],[.791,.156])
  box(armor,0,.835,-.216,.074,.065,.026)
  box(trim,0,.842,-.235,.046,.042,.021)
  finish().castShadow=false
  // Bent elbows and gloved hands grip the rifle in a shouldered stance.
  for(const side of [-1,1]) {
    const shoulder=[side*.221,.489,-.02]
    const elbow=side===1?[.306,.277,-.265]:[-.198,.299,-.304]
    const grip=side===1?[.08,.4,-.326]:[.074,.464,-.614]
    sleeve(fabric,shoulder,elbow,.093)
    pad(folds,...elbow,.086,.076,.073)
    sleeve(fabric,elbow,grip,.073)
    const stripe=f=>shoulder.map((v,i)=>v+(elbow[i]-v)*f)
    beam(patch,...stripe(.27),...stripe(.5),.105)
    pad(belt,...grip,.063,.063,.074)
  }
  box(belt,.077,.514,-.371,.078,.106,.58)
  box(trim,.077,.536,-.541,.091,.062,.33)
  for(let i=0;i<8;i++) box(belt,.077,.558,-.46-i*.03,.096,.032,.012)
  box(belt,.077,.407,-.444,.062,.178,.097)
  beam(belt,.077,.52,-.67,.077,.52,-.944,.021)
  beam(armor,.077,.52,-.902,.077,.52,-.998,.032)
  beam(belt,.077,.608,-.226,.077,.608,-.478,.042)
  beam(trim,.077,.608,-.441,.077,.608,-.502,.053)
  const arms=finish()
  arms.castShadow=false
  arms.geometry.translate(0,-.489,.02)
  arms.position.set(0,.489,-.02)
  torso.name='torso'
  arms.name='arms'
}

function leg(parent,side) {
  const thigh=group(parent,.119*side,.906,0),shin=group(thigh,0,-.408,0)
  const t=tailor(thigh)
  t.profile(fabric,0,0,1.12,[-.44,.073],[-.38,.088],[-.33,.099],[-.318,.09],[-.181,.111],[-.06,.124],[.02,.098])
  t.pad(folds,.089*side,-.196,.025,.054,.13,.092)
  t.box(trim,.134*side,-.152,.025,.019,.047,.146)
  t.finish().castShadow=false
  const b=tailor(shin)
  b.profile(folds,0,0,1.14,[-.36,.064],[-.27,.086],[-.246,.076],[-.193,.09],[-.088,.085],[0,.078])
  b.pad(armor,0,-.012,-.071,.084,.11,.051)
  b.pad(trim,0,-.01,-.105,.061,.078,.024)
  b.profile(belt,0,0,1.1,[-.451,.072],[-.34,.08],[-.268,.076])
  b.pad(armor,0,-.413,-.062,.085,.073,.157)
  b.pad(belt,0,-.466,-.063,.087,.034,.158)
  b.finish().castShadow=false
  thigh.name='thigh'+side
  shin.name='shin'+side
}
// Test the space for the shoulders and feet. A wall can deflect a fall sideways.
function fallDirection(g) {
  const direction=Math.atan2(g.strike?.dx??0,g.strike?.dz??1)
  let best=direction,space=0
  for(const turn of [0,.55,-.55,1.1,-1.1,Math.PI/2,-Math.PI/2,Math.PI]) {
    const a=direction+turn,x=Math.sin(a),z=Math.cos(a)
    const clearance=trace(g.x,0,g.z,x,0,z,1.34,true)+trace(g.x,0,g.z,-x,0,-z,.64,true)
    if(clearance>space) {space=clearance;best=a}
    if(space>=1.98) break
  }
  return new T.Vector3(Math.sin(best),0,Math.cos(best))
}

// Clones share the mesh data. Each patrol keeps its own pose and animation.
let model
export function soldier(scene) {
  if(!model) {
    model=new T.Group()
    upperBody(model)
    for(const side of [-1,1]) leg(model,side)
  }
  const body=model.clone()
  scene.add(body)
  const torso=body.getObjectByName('torso'),arms=body.getObjectByName('arms')
  const legs=[-1,1].map(side=>({thigh:body.getObjectByName('thigh'+side),shin:body.getObjectByName('shin'+side)}))
  const flash=glow(torso,.077,.52,-1.02,0xffbb55,1.7)
  const shadow=new T.Mesh(new T.CircleGeometry(.4,16),new T.MeshBasicMaterial({color:0x1d3545,opacity:.34,transparent:true}))
  shadow.rotation.x=-Math.PI/2
  scene.add(shadow)
  let gait=0,fallen,dir
  const axis=new T.Vector3(),hip=new T.Vector3(),tilt=new T.Quaternion()
  return (g,y,t,i)=>{
    const d=Math.hypot(body.position.x-g.x,body.position.z-g.z)
    const moving=d>.0001 && d<1 && g.hp
    if(moving) gait+=d*5.8
    const age=t-(g.strike?.time??-1)
    const fired=t-(g.lastShot??-1)
    const stride=moving?Math.sin(gait):.26
    const ready=g.suspicion>.15 || g.search
    const low=g.strike?.height<.85
    const flinch=age<.42?Math.sin(age*9)*Math.exp(-age*6):0
    const recoil=fired<.3?Math.sin(fired*13)*Math.exp(-fired*10):0
    const bend=g.hp?(low?.65:.15)*flinch:Math.min(1,age*4)
    torso.rotation.set((ready?g.aim||0:-.19)+Math.sin(t*2.6+i)*.014+recoil*.23,0,0)
    arms.rotation.x=-flinch*.26
    body.rotation.set(0,-g.yaw,0)
    hip.set(g.x,y+.9+(moving?.024*Math.cos(gait*2):0),g.z)
    if(g.hp) {
      hip.y-=bend*.18
      if(g.strike) {
        axis.set(g.strike.dz,0,-g.strike.dx).normalize().applyAxisAngle(yAxis,g.yaw)
        tilt.setFromAxisAngle(axis,flinch*(low?.17:.44))
        torso.quaternion.premultiply(tilt)
      }
    } else {
      if(fallen!==g) {fallen=g;dir=fallDirection(g)}
      const duration=low?.62:.51
      const time=Math.min(1,age/duration)
      const settle=Math.max(0,age-duration)
      const bounce=.067*Math.sin(settle*22)*Math.exp(-settle*10)
      const lean=time*time*(2-time)
      hip.addScaledVector(dir,lean*.39)
      const floor=ground(hip.x,hip.z)
      const slope=Math.atan(ground(hip.x+dir.x,hip.z+dir.z)-floor)
      hip.y=floor+.225+.675*(1-lean)+bounce
      axis.set(dir.z,0,-dir.x)
      body.quaternion.premultiply(tilt.setFromAxisAngle(axis,lean*(Math.PI/2-slope)-bounce))
      torso.rotation.x=-.09-.32*Math.sin(time*Math.PI)
      arms.rotation.x=-.93*lean+bounce
    }
    body.position.copy(hip).addScaledVector(axis.copy(yAxis).applyQuaternion(body.quaternion),-.906)
    legs.forEach(({thigh,shin},j)=>{
      const direction=j?1:-1
      thigh.rotation.z=(.077+bend*.14)*direction
      thigh.rotation.x=.211+stride*.417*direction+bend*.37
      shin.rotation.x=-.35-bend*.61-(moving?Math.max(0,Math.cos(gait)*direction)*.62:0)
    })
    shadow.position.set(hip.x,ground(hip.x,hip.z)+.05,hip.z)
    shadow.scale.x=g.hp?1:1.85
    shadow.rotation.z=g.hp?0:-Math.atan2(dir.z,dir.x)
    flash.visible=!!g.hp && fired<.08
  }
}
