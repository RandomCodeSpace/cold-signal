import { finishes } from './surfaces.js'

// The train is the frame of reference for movement, gunfire and checkpoints.
const cars=[112,92,72,52,32,12,-8,-28]
const freightBoxes=[
  [0,104,4.8,5,3.2],[-1.5,93,4.8,8,3.4],[1.2,83,4.6,4.8,3.4],
  [-1.6,60,4.9,6,3.2],[1.6,46,4.8,8,3.4],[0,23,4.7,5,3.5],
  [-1.5,-5,5,5,2.9],[1.4,-16,5,6,3.5]
]
const rails=[-1,1].map(side=>['sill',side*4.55,42,.17,160,.16])

// Project the merged batch once. Keep the shared wear map until both images arrive.
export function finishSurface(T,parts,wear,name,metres,gain=1) {
  const {material}=parts.finish(wear,metres,finishes[name])
  const loader=new T.TextureLoader()
  Promise.all(['','-n'].map(s=>loader.loadAsync('./assets/tex/'+name+s+'.webp'))).then(([map,normalMap])=>{
    for(const t of [map,normalMap]) t.wrapS=t.wrapT=T.RepeatWrapping
    map.anisotropy=4
    map.colorSpace=T.SRGBColorSpace
    material.color.setScalar(gain)
    material.map=map
    material.normalMap=normalMap
    material.needsUpdate=true
  }).catch(error=>console.warn('Using fallback for '+name,error))
}

// Cut all wagon markings from a single sheet, including the route numbers.
function markings(T,scene,mesh,texture) {
  const map=texture(1024,ctx=>{
    ctx.fillStyle='#f6f2d7'
    ctx.textBaseline='middle'
    // A trace of paint keeps the letter edges light in the small mipmaps.
    ctx.globalAlpha=.008
    ctx.fillRect(0,0,1024,1024)
    ctx.globalAlpha=1
    for(let i=0;i<8;i++) {
      const y=i*128
      ctx.font='bold 116px monospace'
      ctx.fillText('0'+(8-i),10,y+66)
      ctx.font='bold 54px monospace'
      ctx.fillText('DF  '+(48510+17*i)+' - '+(i+1),226,y+35)
      ctx.font='bold 36px monospace'
      ctx.fillText('TARE  26 400 KG',230,y+96)
      for(let x=24;x<650;x+=36) ctx.clearRect(x,y,3,128)
    }
  })
  map.anisotropy=4
  const positions=[],uv=[]
  function stamp(i,x,y,z,side,serial=false) {
    const w=serial?1.25:.56,h=serial?.36:.45
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]) {
      const d=(u-.5)*w
      positions.push(x+(side?0:d),y+(v-.5)*h,z-side*d)
      uv.push((serial?220+u*450:u*160)/1024,1-(i+1-v)/8)
    }
  }
  function finish() {
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.computeVertexNormals()
    mesh(scene,g,new T.MeshLambertMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}))
  }
  return {stamp,finish}
}

// Window glass with a reflection of the evening sky.
function glazing(T) {
  const pane=new T.PlaneGeometry(1,1,3,2).toNonIndexed(),{position}=pane.attributes,shades=[]
  const low=new T.Color(0x18222c),high=new T.Color(0xc08a80)
  for(let i=0;i<position.count;i++) {
    const t=.5+.7*position.getY(i)-.45*position.getX(i)
    low.clone().lerp(high,Math.min(1,Math.max(0,t))**2.2).toArray(shades,i*3)
  }
  pane.setAttribute('color',new T.Float32BufferAttribute(shades,3))
  return pane
}

// One rock bank beside the line. The rows repeat after 96 m, so the passing sections join.
const profile=[[0,-.25],[.5,.36],[1.3,.72],[2.7,.97],[5,1.07],[9,.95],[15,.82],[24,.68],[36,.5],[50,-.3]]
function bank(T,side,rng) {
  const rows=32,turn=2*Math.PI/rows,phase=side*1.7
  const grid=Array.from({length:rows},(_,j)=>{
    const a=j*turn
    const foot=17.2+1.4*Math.sin(2*a+phase)+.9*Math.sin(5*a-phase)
    const crest=Math.max(.8,4+2.5*Math.sin(a+phase)+1.7*Math.sin(3*a+2*phase)+1.3*Math.sin(7*a))
    return profile.map(([out,up],i)=>{
      const rough=i?Math.min(1.5,.5+out*.12):0
      return new T.Vector3(side*(foot+out+rough*(rng()-.5)),-1.83+crest*up+rough*(rng()-.5),j*3+(i?1.6*(rng()-.5):0))
    })
  })
  const at=(j,i)=>{
    const turns=Math.floor(j/rows)
    return grid[j-turns*rows][i].clone().add(new T.Vector3(0,0,turns*96))
  }
  const vertex=(j,i)=>{
    const point=at(j,i),last=profile.length-1
    const normal=at(j+1,i).sub(at(j-1,i)).cross(at(j,Math.min(last,i+1)).sub(at(j,Math.max(0,i-1)))).multiplyScalar(side).normalize()
    return {point,normal}
  }
  const positions=[],normals=[],colors=[]
  // Snow lies on the flat parts. The left bank faces away from the sun and needs more light.
  const stone=new T.Color(side<0?0xd8c2ac:0xc9b19b).multiplyScalar(side<0?1.7:1.15),snow=new T.Color(0xf0e2e6).multiplyScalar(side<0?6:5.2)
  const cover=Array.from({length:rows*profile.length},rng)
  for(let j=0;j<rows;j++) for(let i=0;i<profile.length-1;i++) {
    const corners=[[j,i],[j+1,i],[j,i+1],[j,i+1],[j+1,i],[j+1,i+1]]
    if(side<0) corners.reverse()
    const points=corners.map(([u,v])=>vertex(u,v))
    for(const [k,{point,normal}] of points.entries()) {
      const [u,v]=corners[k],first=k<3?0:3,face=points[first+1].point.clone().sub(points[first].point).cross(points[first+2].point.clone().sub(points[first].point)).normalize()
      // The snow follows the smooth normal. For the light, half of the face normal keeps the edges of the rock.
      const amount=Math.min(1,Math.max(0,(normal.y-.62)*4+.8*(cover[u%rows*profile.length+v]-.5)))
      normal.add(face).normalize()
      point.toArray(positions,positions.length)
      normal.toArray(normals,normals.length)
      stone.clone().lerp(snow,amount).toArray(colors,colors.length)
    }
  }
  const geometry=new T.BufferGeometry()
  for(const [name,values] of Object.entries({position:positions,normal:normals,color:colors})) geometry.setAttribute(name,new T.Float32BufferAttribute(values,3))
  // Find the surface at a row and a column of the grid. Both can have fractions.
  function surface(row,column) {
    const j=Math.floor(row),i=Math.floor(column),t=column-i
    return at(j,i).lerp(at(j,i+1),t).lerp(at(j+1,i).lerp(at(j+1,i+1),t),row-j)
  }
  return {geometry,surface}
}

export const freight={
  name:'Dead Freight',id:7,west:-4.5,east:5,south:122,skipTerrain:true,
  spawn:{x:0,z:121,yaw:0,pitch:.09},time:'20:12',title:'No scheduled stops',
  pickups:[[-1,116,'medkit'],[-2.7,110,'SR4'],[2.6,87,'ammo'],[-1.5,53,'grenade'],[.5,39,'medkit'],[2,3,'ammo']],
  story:'You catch the last ladder as the train clears the mine. The master tape is in the yellow courier coach. Once you take it, get to the locomotive before the train reaches the fortress scanner.',
  briefing:'Climb the rear ramp. Follow the white numbers down the train. The outside walkways bypass the sealed cargo. Cut the camera feed in car 06. Enter the yellow coach through the south door. Once you have the tape, you have 75 seconds to uncouple the escort and reach the engine.',
  radio:'CAR 08',transmission:'Mara • You have one tunnel left. Look for the yellow doors.',
  objectives:[
    {x:2.25,z:110,name:'Find courier car',action:'Scan manifest'},
    {x:-3.1,z:68,name:'Blind the cameras',action:'Pull fuse'},
    {x:0,z:9,name:'Take master tape',action:'Eject reel',escape:75},
    {x:2.7,z:-9,name:'Cut off escort',action:'Trip points',divert:true},
    {x:0,z:-31.5,name:'Reach the engine',action:'Take controls'}
  ],
  expired:'Scan detected',
  messages:['Courier located','Cameras offline','Tape secured. Scanner in 75s','Escort diverted'],
  cameras:[{x:3.97,z:89,yaw:-2.8},{x:-4,z:55,yaw:2.65},{x:3.97,z:27,yaw:-2.65}],
  hangars:[],rocks:[],towers:[],trucks:[],fences:[],lamps:[],
  cabins:[[0,73,5.4,6,3.4]],
  crates:[[-2.7,112,1.3],[2.5,98.5,2.6],[-2.65,86,1.3],[1.7,64,1.3],[-2.7,51,2.6],
    [-1,39,1.3],[2,31,2.6],[2,16,1.3],[2,1,1.3],[-1,-11,1.3],[-2.7,-25,2.6]],
  barriers:[],
  extra:[...rails,...freightBoxes.map(box=>['van',...box]),
    ['sill',0,122,9,.2,.12],['engine',0,-36,8.7,4,4.1],
    ['desk',-3.1,66.9,1.5,.8,1],['desk',0,7.8,2.8,.8,1],['desk',2.7,-10.2,1.1,.8,1],
    ...[-1,1].flatMap(d=>[['coach',3.03*d,12,.17,14,3.5],['coach',2*d,19,2,.22,3.5],['coach',2*d,5,2,.22,3.5]])],
  roofs:[[0,12,6.3,14.3,3.46,3.72]],
  routes:[
    [[-3.6,99],[1,99.8],[1,101]],[[3,91],[3,96]],[[0,87],[-1,87],[-1,80]],
    [[3.55,78],[3.55,67]], [[-3.7,65],[-3.7,72]], [[3,60],[3,56],[0,55]],
    [[-2.9,47],[-2.9,41]], [[2,40],[2,34]], [[-2.5,33],[-2.5,28]], [[3.5,22],[3.5,30]],
    [[-3.7,15],[-3.7,24]], [[-.8,10],[-.8,15]], [[3.6,5],[3.6,18]],
    [[-2,1],[0,1],[0,-1]],[[3,-3],[3,-8]], [[-3,-14],[-3,-21]],
    [[1,-23],[3,-23],[3,-27]], [[-2,-32],[2,-32]]
  ],
  ground(x,z) {return -Math.max(0,z-116)*.23},
  drawMap(c) {
    c.fillStyle='#385463'
    for(const z of cars) c.fillRect(-4.4,z-9.6,8.8,19.2)
  },
  build({scene,T,b,glass,ice,glow,group,batch,sign,blocks,sky,sun,rng,mesh,texture,trees,granite,wear}) {
    const dark=0x20272c,steel=0x87969c,yellow=0xffb543,red=0xda5535
    const sides=[-1,1],plate=batch(scene),frame=batch(scene),rust=batch(scene)
    const wood=batch(scene),cloth=batch(scene),labels=markings(T,scene,mesh,texture)
    const bolt=new T.CircleGeometry(.034,6)
    const drum=new T.CylinderGeometry(1,1,1,24),pane=glazing(T)
    const turned=(x,y,z)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z))
    for(const [i,z] of cars.entries()) {
      const end=i===0?116:z+9.7,mid=(z-9.7+end)/2,length=end-z+9.7
      rust.box(0x987f75,0,-.46,mid,8.89,.78,length)
      plate.box(0xe6e7e9,0,-.045,mid,8.89,.08,length)
      if(i) {
        frame.box(dark,0,-.32,z,5.4,.45,20)
        for(const s of sides) {
          const x=s*3.67
          rust.beam(0xffc7a0,x,-.28,end-.14,x,-.28,end+.73,.16)
          frame.box(steel,x,-.28,end+.3,.46,.41,.15)
        }
      }
      plate.box(0xffefd8,0,-.025,z-9.93,8.8,.05,.73)
      for(const s of sides) {
        frame.box(yellow,s*4.22,.008,mid,.14,.024,length)
        frame.box(steel,s*4.4,-.095,mid,.13,.22,length)
        for(const h of [.56,1.1]) {
          frame.beam(steel,s*4.4,h,end-.1,s*4.4,h,z-9.6,.047)
          if(!i) frame.beam(steel,s*4.4,h,end-.1,s*4.4,h-1.3,z+9.6,.047)
        }
        for(let j=-9;j<=9;j+=3) {
          const y=freight.ground(0,z+j)
          frame.beam(yellow,s*4.4,y,z+j,s*4.4,y+1.06,z+j,.063)
          rust.box(0xe9ab7a,s*4.4,y+.1,z+j,.18,.21,.18)
          frame.box(steel,s*4.4,y+.98,z+j,.14,.09,.14)
        }
        for(const side of sides) {
          const x=s*4.27,u=z+side*9.4,y=freight.ground(x,u)
          frame.box(dark,x,y+.42,u,.18,.84,.2)
          glass.box(0xf95729,x,y+.8,u,.2,.1,.22)
        }
        for(let j=-2;j<=2;j++) b.box(dark,s*4.27,-.32,z+j*3.8,.45,.51,1.6)
      }
      const y=.73+freight.ground(0,z+9.28)
      frame.box(0x304052,-3.95,y,z+9.28,.64,.54,.05)
      labels.stamp(i,-3.95,y,z+9.31,0)
    }
    // The front of the locomotive. The wall is at z=-34 and the parts stay close to it.
    function cab() {
      const wall=-34,slash=new T.BufferGeometry()
      slash.setAttribute('position',new T.Float32BufferAttribute([-.5,-.5,0,0,-.5,0,.5,.5,0,-.5,-.5,0,.5,.5,0,0,.5,0],3))
      slash.computeVertexNormals()
      for(const s of sides) {
        const x=s*2.55
        frame.box(dark,x,2.38,wall+.03,2.5,1.32,.08)
        glass.shape(pane,null,x,2.38,wall+.08,2.3,1.12,1)
        for(const side of sides) {
          frame.box(steel,x,2.38+side*.62,wall+.07,2.54,.12,.14)
          frame.box(steel,x+side*1.21,2.38,wall+.07,.12,1.12,.14)
        }
        frame.box(dark,x,2.38,wall+.09,.07,1.12,.06)
        frame.box(dark,x,3.09,wall+.17,2.64,.06,.34)
        frame.shape(ramp,dark,x-.36,2.13,wall+.12,.035,.72,.03,turned(0,0,-.55))
        // Headlight housings, buffer beam and buffers.
        frame.box(dark,s*3.72,3.6,wall+.04,.64,.48,.14)
        frame.box(dark,s*2.51,.42,wall+.03,3.64,.5,.1)
        for(let j=0;j<7;j++) frame.shape(slash,yellow,s*2.51-1.5+j*.5,.42,wall+.085,.46,.5,1)
        frame.beam(steel,s*3.1,.42,wall+.08,s*3.1,.42,wall+.28,.11)
        frame.shape(drum,steel,s*3.1,.42,wall+.31,.23,.07,.23,turned(Math.PI/2,0,0))
        frame.box(dark,s*4.08,1.02,wall+.05,.26,.34,.12)
        glass.box(0xff3b1f,s*4.08,1.02,wall+.11,.17,.23,.04)
        // Handrails beside the door.
        frame.beam(yellow,s*.72,.62,wall+.24,s*.72,2.4,wall+.24,.026)
        for(const y of [.68,2.34]) frame.box(yellow,s*.72,y,wall+.12,.05,.05,.24)
        // Horns on the roof.
        frame.beam(steel,s*.24,4.28,wall-.5,s*.24,4.28,wall+.12,.07)
      }
      frame.box(dark,0,4.16,wall-.3,.7,.12,.3)
      frame.box(yellow,0,3.24,wall,8.73,.09,.05)
      frame.box(steel,0,3.93,wall+.06,8.76,.1,.2)
      // The door has a window, hinges, a handle and a step. A lamp marks it.
      frame.box(steel,0,1.42,wall+.03,1.26,2.5,.1)
      frame.box(0xc04a2f,0,1.37,wall+.05,1,2.3,.12)
      frame.box(dark,0,1.98,wall+.1,.62,.66,.06)
      glass.shape(pane,null,0,1.98,wall+.14,.5,.54,1)
      frame.box(steel,0,.46,wall+.11,.86,.36,.03)
      frame.box(steel,.37,1.24,wall+.15,.06,.34,.1)
      for(const y of [.6,1.4,2.2]) frame.box(dark,-.53,y,wall+.1,.12,.2,.08)
      plate.box(0xe6e7e9,0,.1,wall+.16,1.36,.12,.36)
      frame.box(dark,0,2.88,wall+.12,.78,.14,.26)
      glass.box(0xffe2a8,0,2.79,wall+.12,.66,.05,.18)
      // The controls are on the left. The ladder to the roof is on the right.
      frame.box(steel,-1.02,1.36,wall+.07,.4,.72,.16)
      frame.box(dark,-1.02,1.36,wall+.15,.33,.64,.02)
      for(const [j,color] of [0x5dffa8,0xffc04d,0xff5030].entries()) glass.box(color,-1.12+j*.1,1.59,wall+.165,.055,.055,.02)
      frame.box(0xe8dfc4,-1.02,1.45,wall+.165,.24,.09,.01)
      frame.beam(red,-1.02,1.2,wall+.16,-1.02,1.33,wall+.27,.024)
      for(const s of sides) frame.box(steel,1.02+s*.18,2.24,wall+.2,.05,4,.05)
      for(let j=0;j<12;j++) frame.box(steel,1.02,.42+j*.32,wall+.2,.36,.035,.04)
      for(const y of [.6,2.2,3.7]) frame.box(steel,1.02,y,wall+.1,.4,.05,.2)
      // Number plate and engine vent below the windows.
      frame.box(steel,-2.55,1.25,wall+.04,2.52,.73,.08)
      frame.box(dark,2.55,1.22,wall+.03,2.2,.78,.1)
      for(let j=0;j<6;j++) frame.box(steel,2.55,.93+j*.116,wall+.09,2.08,.05,.07)
    }
    // The rear ladder opens onto a sloping loading plate.
    const ramp=new T.BoxGeometry(),slope=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.atan(.23))
    const length=6*Math.hypot(1,.23)
    plate.shape(ramp,0xf5f5f5,0,freight.ground(0,119)-.046,119,8.88,.09,length,slope)
    for(const s of sides) frame.shape(ramp,yellow,s*4.22,freight.ground(0,119),119,.14,.025,length,slope)
    for(let z=116.2;z<122;z+=.55) frame.box(steel,0,freight.ground(0,z),z,8.19,.045,.07)
    let serial=0
    for(const {kind,x,z,w,d,h} of blocks) {
      if(kind==='van') {
        const paint=z>90?red:z>30?0x49859c:0x76917a,front=z+d/2
        frame.box(paint,x,h/2,z,w,h,d)
        frame.box(dark,x,h/2,front,.046,h,.06)
        labels.stamp(cars.findIndex(center=>Math.abs(center-z)<=10),x+.44,1.94,front+.014,0)
        for(const s of sides) {
          const post=x+s*(w/2-.09)
          rust.box(0xccac93,post,h/2,front,.2,h,.18)
          for(const y of [.26,.7,h-.68,h-.26]) {
            frame.shape(bolt,0xdedbd6,post,y,front+.093,1,1,1)
            frame.box(steel,post-s*.2,y,front+.04,.32,.098,.075)
          }
          for(const j of sides) {
            const u=x+s*w*.27+j*.29
            frame.beam(steel,u,.16,front+.09,u,h-.16,front+.09,.054)
            for(const y of [.38,1.2,h-.37]) frame.box(dark,u,y,front+.08,.16,.11,.18)
            frame.box(0xc6c3ad,u-s*.16,1.2,front+.19,.35,.065,.06)
          }
          for(const y of [.13,h-.12]) {
            frame.box(dark,x,y,z+s*d/2,w,.18,.19)
            rust.box(0xd5b098,x+s*w/2,y,z,.12,.18,d) // Wider than the ribs.
          }
          const wall=x+s*w/2
          for(let j=.2;j<d;j+=.62) frame.box(paint,wall,h/2,z-d/2+j,.1,h-.32,.12)
          frame.box(dark,wall,1.53,z,.15,2.7,2.56)
          frame.box(paint,wall,1.53,z,.17,2.59,2.42)
          for(const y of [.27,2.79]) frame.box(steel,wall,y,z,.23,.09,2.91)
          frame.box(steel,wall,1.24,z+.94,.21,.43,.08)
          labels.stamp(serial,wall+s*.1,2.19,z-.33,s,true)
        }
        serial++
      } else if(kind==='coach') {
        frame.box(yellow,x,h/2,z,w,h,d)
        frame.box(0x40525b,x,.4,z,w+.035,.8,d+.035)
        frame.box(0xffeaca,x,2.79,z,w+.04,.13,d+.04)
        if(w>d) {
          const jamb=Math.sign(x)*1.055
          frame.box(dark,jamb,1.73,z,.13,3.46,.34)
          frame.box(steel,x,1.72,z,1.34,1.27,.26)
          frame.box(dark,x,1.72,z,1.21,1.15,.27)
          for(let j=-3;j<=3;j++) frame.box(0x6d7c80,x,1.72+j*.14,z,1.12,.089,.29)
          frame.box(0xd1be92,x,.79,z,1.82,.076,.29)
        }
      } else if(kind==='desk') {
        sign(scene,z<0?'RELEASE':z<20?'MASTER':'OPTICS',x,1.31,z+.065,.95,.42,'#181923','#f9c565')
      }
    }
    labels.finish()
    frame.box(steel,0,3.59,12,6.28,.26,14.36)
    // Darken the floor at the wall and beneath the seats.
    const floor=new T.PlaneGeometry(5.94,14,12,1).rotateX(-Math.PI/2)
    const shades=[]
    for(let i=0;i<floor.attributes.position.count;i++) {
      const x=Math.abs(floor.attributes.position.getX(i))
      new T.Color(0xffeada).multiplyScalar(Math.min(1,3.16-x)).toArray(shades,i*3)
    }
    floor.setAttribute('color',new T.Float32BufferAttribute(shades,3))
    wood.shape(floor,null,0,.012,12,1,1,1)
    for(const s of sides) {
      wood.box(0xffdfb3,s*2.92,.62,12,.08,1.22,13.8)
      for(const y of [.15,1.23,2.54,3.27]) frame.box(0xe0c894,s*2.9,y,12,.13,.075,13.8)
      frame.box(0xf0ebd9,s*2.932,2.97,12,.07,.78,13.8)
      // A shallow parcel rack and closed blinds keep the solid sides opaque.
      for(const x of [2.62,2.72,2.82]) frame.beam(steel,s*x,2.62,5.2,s*x,2.62,18.8,.026)
      frame.beam(steel,s*2.62,2.74,5.2,s*2.62,2.74,18.8,.029)
      for(let i=0;i<6;i++) {
        const z=6.25+2.3*i
        frame.box(dark,s*3.03,1.88,z,.24,1.2,1.92)
        // Evening light between the slats. The backing stays solid.
        frame.box(0x526374,s*3.03,1.88,z,.26,1.04,1.77)
        glass.shape(pane,null,s*2.892,1.88,z,1.76,1.03,1,turned(0,-s*Math.PI/2,0))
        for(let j=-3;j<=3;j++) frame.box(j===-3?0xb2bdc0:0x687e8b,s*3.03,1.88+j*.14,z,.34,.105,1.78)
        for(const dz of [-.58,.58]) frame.box(0x383d41,s*2.85,1.88,z+dz,.027,1.05,.036)
        // Fold-down seats. Leave the crate bay clear.
        if(s>0 && i===4) continue
        frame.box(dark,s*2.77,.39,z,.34,.13,1.84)
        cloth.box(0x529099,s*2.77,.5,z,.35,.13,1.8)
        for(const dz of [-.45,.45]) {
          cloth.box(0x497a81,s*2.84,.87,z+dz,.14,.57,.87)
          cloth.box(0x77a2a6,s*2.77,1.08,z+dz,.06,.12,.8)
          frame.box(dark,s*2.8,.23,z+dz,.17,.24,.072)
        }
        for(const dz of [-.91,.91]) {
          frame.box(steel,s*2.77,.59,z+dz,.31,.37,.05)
          wood.box(0xf3c196,s*2.77,.79,z+dz,.34,.06,.09)
        }
      }
    }
    for(let i=0;i<=6;i++) {
      const z=5.1+i*2.3
      frame.box(0xbec4bf,0,3.41,z,5.88,.11,.12)
      for(const s of sides) {
        frame.box(steel,s*2.88,1.75,z,.15,3.5,.12)
        frame.beam(steel,s*2.9,3.04,z,s*2.62,2.6,z,.034)
      }
    }
    for(const z of [7.4,12,16.6]) {
      frame.box(dark,0,3.34,z,2,.12,.4)
      for(const dz of [-.08,.08]) glass.box(0xffe7b1,0,3.26,z+dz,1.78,.05,.11)
      const light=new T.PointLight(0xffd49c,42,4.65)
      light.position.set(0,3.09,z)
      scene.add(light)
    }
    frame.box(yellow,0,3,19,2.2,.95,.24)
    sign(scene,'COURIER   /   03',0,3,19.15,2.7,.59)
    const reel=group(scene,0,1.21,8.28),spool=batch(reel)
    for(const s of sides) {
      const x=.86*s
      frame.beam(steel,.27*s,1.21,8.28,x,1.21,8.28,.035)
      frame.box(dark,x,1.13,8.12,.38,.28,.32)
      const disc=(color,u,v,near,far,r)=>spool.shape(drum,color,u,v,(near+far)/2,r,far-near,r,turned(Math.PI/2,0,0))
      disc(0xa48e71,x,0,0,.09,.17)
      disc(0xd3d7cb,x,0,.09,.11,.19)
      disc(dark,x,0,.11,.14,.054)
      for(let i=0;i<3;i++) {
        const u=x+.11*Math.sin(i*2.094),v=.11*Math.cos(i*2.094)
        disc(dark,u,v,.11,.114,.043)
      }
    }
    spool.finish()
    frame.box(red,0,2,-36,8.7,4,4)
    cab()
    finishSurface(T,frame,wear,'steel',1,2.35)
    finishSurface(T,rust,wear,'rust',2.5,1.3)
    finishSurface(T,plate,wear,'treadplate',.8,1.8)
    finishSurface(T,wood,wear,'planks',1.2,2.4)
    finishSurface(T,cloth,wear,'fabric',.25,2.7)
    ice.box(0xc9ced2,0,4,-36,8.8,.15,4.1)
    for(const s of sides) {
      glass.box(0xffebad,s*3.72,3.6,-33.91,.44,.3,.12)
      glow(scene,s*3.72,3.62,-33.74,0xffa240,5)
    }
    sign(scene,'M  /  91',-2.55,1.25,-33.91,2.4,.61)
    sign(scene,'DANGER    25 kV',0,2.53,106.68,2.1,.57,'#d9a12c','#201a13')
    // Rails, sleepers, catenary and rock cuts pass the cars at 65 km/h.
    const scenery=group(scene),track=batch(scenery),cliffs=batch(scenery)
    const banks={[-1]:bank(T,-1,rng),1:bank(T,1,rng)}
    // The gravel hides all but the top of a sleeper and its two long sides. Under the train the top is enough.
    const sleeper=new T.BufferGeometry(),plank=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2)
    sleeper.setAttribute('position',new T.Float32BufferAttribute([[-.5,.5,.5,.4],[.5,.4,.5,-.4],[.5,-.4,-.5,-.5]].flatMap(
      ([y,z,h,d])=>[-.5,y,z,.5,y,z,.5,h,d,-.5,y,z,.5,h,d,-.5,h,d]),3))
    sleeper.computeVertexNormals()
    for(let z=0;z<96;z+=1.5) {
      for(const s of sides) track.shape(sleeper,0x75604f,s*10.5,-1.62,z,4.1,.09,.5)
      track.shape(plank,0x75604f,0,-1.575,z,5.6,1,.44)
    }
    for(const s of sides) {
      for(const x of [2.2,9,12]) track.box(steel,s*x,-1.55,48,.17,.23,96)
      cliffs.shape(banks[s].geometry,null,0,0,0,1,1,1)
      for(const z of [0,32,64]) {
        track.box(steel,7.7*s,3.8,z,.34,11.3,.36)
        track.beam(dark,7.7*s,6.3,z,s*4.7,9.2,z,.14)
        for(let j=0;j<4;j++) track.box(yellow,7.7*s,j*.48,z,.38,.18,.41)
        track.beam(0x242528,s*2,8.13,z,s*2,8.13,z+32,.045)
        track.box(steel,2*s,8.65,z,.23,1.13,.2)
        if(s===1) track.box(dark,0,9.1,z,15.7,.33,.32)
      }
    }
    // Grey grit takes its colour from the vertices: brown soil, gravel beds and patches of snow.
    const grit=texture(512,(ctx,n)=>{
      ctx.fillStyle='#999'
      ctx.fillRect(0,0,n,n)
    })
    grit.wrapS=grit.wrapT=T.RepeatWrapping
    grit.anisotropy=4
    new T.ImageLoader().loadAsync('./assets/tex/sand.webp').then(image=>{
      const ctx=grit.image.getContext('2d')
      ctx.drawImage(image,0,0,512,512)
      ctx.globalCompositeOperation='overlay'
      ctx.drawImage(image,0,0,512,512)
      ctx.globalCompositeOperation='saturation'
      ctx.fillStyle='#888'
      ctx.fillRect(0,0,512,512)
      grit.needsUpdate=true
    }).catch(error=>console.warn('Using fallback for sand',error))
    const soil=new T.Color(0x947a69),gravel=new T.Color(0xb9aea6),slush=new T.Color(0xf4e6ea).multiplyScalar(1.7)
    const land={position:[],normal:[],color:[],uv:[]}
    function strip(metres,[x,y,z,first],[u,v,w,last]) {
      // A level or sloping rectangle from the left edge to the right edge.
      const up=new T.Vector3(y-v,u-x,0).normalize()
      for(const [a,b,c,shade] of [[x,y,w,first[1]],[u,v,w,last[1]],[u,v,z,last[0]],[x,y,w,first[1]],[u,v,z,last[0]],[x,y,z,first[0]]]) {
        land.position.push(a,b,c)
        land.normal.push(...up)
        land.color.push(shade.r,shade.g,shade.b)
        land.uv.push(a/metres,c*Math.round(96/metres)/96)
      }
    }
    const plain=[soil,soil],stony=[gravel,gravel]
    strip(2.5,[-13.6,-1.84,0,plain],[13.6,-1.84,96,plain])
    for(const [x,top,foot] of [[-10.5,2.3,3.2],[0,3.1,4],[10.5,2.3,3.2]]) {
      strip(1.6,[x-foot,-1.88,0,plain],[x-top,-1.61,96,stony])
      strip(1.6,[x-top,-1.61,0,stony],[x+top,-1.61,96,stony])
      strip(1.6,[x+top,-1.61,0,stony],[x+foot,-1.88,96,plain])
    }
    // Snow stays in patches between the line and the rock.
    for(const s of sides) {
      const verge=[13.5,15.2,17,21],drift=Array.from({length:16},()=>verge.map((_,i)=>soil.clone().lerp(slush,i?Math.max(0,Math.min(1,rng()*1.5-.75+i*.22)):0)))
      const edge=(j,i)=>[drift[j][i],drift[(j+1)%16][i]]
      for(let j=0;j<16;j++) for(let i=0;i<3;i++) {
        const ends=[[s*verge[i],i],[s*verge[i+1],i+1]].sort((a,b)=>a[0]-b[0])
        strip(2.5,[ends[0][0],-1.83,j*6,edge(j,ends[0][1])],[ends[1][0],-1.83,j*6+6,edge(j,ends[1][1])])
      }
      const pale=slush.clone().multiplyScalar(.62),far=[pale,pale]
      strip(2.5,[s>0?21:-100,-1.83,0,far],[s>0?100:-21,-1.83,96,far])
    }
    const earth=new T.BufferGeometry()
    for(const [name,values] of Object.entries(land)) earth.setAttribute(name,new T.Float32BufferAttribute(values,name==='uv'?2:3))
    mesh(scenery,earth,new T.MeshLambertMaterial({map:grit,vertexColors:true}))
    track.finish()
    // The pattern repeats after one section of 96 metres, so the passing sections join without a line.
    const rock=cliffs.finish(granite,4,{rock:true,stain:[.36,.34,.4,0],relief:1.6,polish:[.01,.3,0]})
    // The shadow map is drawn once. The rock moves, so it must not show old shadows.
    rock.receiveShadow=false
    // Two crossed planes for each tree. All three trees of the image are used.
    const woods={position:[],uv:[]}
    for(let i=0;i<64;i++) {
      // Small trees stand in front of the rock and tall trees stand on it.
      const side=i%2?1:-1,low=i%5===0,h=low?4+2*rng():7+10*rng(),kind=i%3,turn=rng()*Math.PI
      const {x:middle,y,z}=banks[side].surface(rng()*32,low?0:2.8+5.6*rng()),x=low?middle-side*.6:middle
      for(let j=0;j<2;j++) {
        const half=h*(.2+.07*rng()),dx=half*Math.cos(turn+j*Math.PI/2),dz=half*Math.sin(turn+j*Math.PI/2)
        for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]) {
          woods.position.push(x+dx*(2*u-1),(low?-2:y-.5)+v*h,z+dz*(2*u-1))
          woods.uv.push((kind+.025+u*.95)/3,v)
        }
      }
    }
    const forest=new T.BufferGeometry()
    forest.setAttribute('position',new T.Float32BufferAttribute(woods.position,3))
    forest.setAttribute('uv',new T.Float32BufferAttribute(woods.uv,2))
    mesh(scenery,forest,new T.MeshBasicMaterial({map:trees,color:0xe0bfae,alphaTest:.34,side:T.DoubleSide}))
    const passing=[scenery]
    for(let k=-3;k<=2;k++) if(k) {
      const section=scenery.clone()
      scene.add(section)
      section.position.z=k*96
      passing.push(section)
    }
    const offsets=passing.map(m=>m.position.z)
    // The escort runs on the right-hand track until the switch is thrown.
    const escort=group(scene,10.5,0,0),engine=batch(escort)
    engine.box(dark,0,-.32,0,4.6,.64,21)
    engine.box(dark,0,-.92,0,3.4,.62,5.6)
    engine.box(red,0,1.61,0,4.22,3.3,20.8)
    engine.box(steel,0,3.26,0,4.26,.4,20.5)
    engine.box(yellow,0,.6,0,4.25,.37,20.87)
    for(const z of [-8.4,8.4]) {
      engine.box(dark,0,2.39,z,4.28,1.27,3.7)
      for(const x of [-1.65,-.73,.73,1.65]) {
        engine.box(steel,x,2.38,z, .12,1.4,3.74)
      }
      // Two axles on each bogie. The wheels stand on the rails at x=9 and x=12.
      for(const s of sides) {
        for(const dz of [-1.15,1.15]) {
          engine.shape(drum,0x59636a,s*1.5,-.935,z+dz,.5,.16,.5,turned(0,0,Math.PI/2))
          engine.shape(drum,dark,s*1.6,-.935,z+dz,.17,.1,.17,turned(0,0,Math.PI/2))
        }
        engine.box(0x343e45,s*1.74,-.74,z,.1,.24,3.5)
      }
      engine.box(steel,0,3.55,z,4.41,.22,3.86)
    }
    for(let i=-5;i<=5;i++) {
      engine.box(dark,-2.13,1.77,i,.11,1.32,.72)
      for(let k=-3;k<=3;k++) engine.box(steel,-2.2,1.77+.16*k,i,.05,.05,.72)
    }
    // Windscreens and buffers at both ends.
    for(const s of sides) {
      engine.box(steel,0,2.4,s*10.4,3.8,1.24,.12)
      for(const x of [-.93,.93]) {
        engine.shape(pane,null,x,2.4,s*10.47,1.7,1.02,1,turned(0,s>0?0:Math.PI,0))
        engine.shape(ramp,dark,x-.2,2.16,s*10.49,.04,.62,.03,turned(0,0,-.5))
        engine.shape(drum,steel,x*1.5,-.3,s*10.68,.25,.36,.25,turned(Math.PI/2,0,0))
      }
      engine.box(dark,0,-.86,s*10.2,3.7,.5,.3)
    }
    for(const x of [-1.52,1.52]) {
      engine.shape(drum,0xf8d279,x,1.21,10.46,.21,.12,.21,turned(Math.PI/2,0,0))
      glow(escort,x,1.21,10.9,0xffba65,5)
    }
    engine.finish(wear,2.1)
    sign(escort,'E  /  42',-2.15,1.24,8.35,2.57,.67,'#712018').rotation.y=-Math.PI/2
    sign(escort,'E  /  42',0,1.26,10.44,1.72,.58)
    sun.position.set(-70,33,46)
    // The whole halo must stay inside the sky cylinder.
    glow(sky,-44.1,12.6,-90.3,0xff9141,80.5).material.opacity=.62
    return (s,t)=>{
      reel.visible=s.stage<3
      const braking=t-(s.diverted??t)
      escort.position.z=-11+Math.sin(t*.4)*2+braking*Math.min(braking,16)
      escort.visible=braking<11
      passing.forEach((m,i)=>m.position.z=offsets[i]+(18*t)%96)
    }
  }
}
