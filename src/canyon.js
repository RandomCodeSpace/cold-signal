import { weld } from './rocks.js'
import { finishes } from './surfaces.js'

// Chapter 5. Iron Valley is cut from tapered corridors [x,z,radius,height].
// The corridors give the terrain height, the cliff collision and the cliff dressing.
const east=38,south=152
const clamp=(n,a,b)=>Math.max(a,Math.min(n,b)),mix=(a,b,t)=>a+(b-a)*t
const road=[[17,132],[16,121],[6,110],[1,99],[2,84],[10,71],[10,50],[8,36],[7,10],[3,-8],[2,-31]]
const corridors=[
  // Main floor from the crash basin to the mine yard.
  [[10,137,13,0],[16,121,6.5,0],[-6,101,12,0],[1,83,8,0],[10,66,12.5,0],[11,48,13,0],[8,28,17,0],[4,8,13,0],[2,-14,17.5,0]],
  // Vent pocket.
  [[-11,-19,6,0],[-23,-29,5.5,0]],
  // Slot canyon west of the checkpoint.
  [[-15,97,4,0],[-23,85,3,0],[-24,68,3.2,0],[-19,52,3,0],[-13,43,3.2,0],[-5,37,4,0]],
  // Ledge trail above the checkpoint.
  [[8,84,3.5,0],[18,85,3,2.4],[25,79,3,6],[27.5,63,3,6.5],[28.5,50,3,6],[29,41,3,3.2],[22,32,3.5,0]]
]
const rim=(x,z)=>13+3*Math.sin(x*.09+1.3)*Math.cos(z*.06)+1.5*Math.sin(x*.23+z*.17)
// The parts of each corridor as plain numbers. The table below needs them 43000 times when the game opens.
const legs=corridors.map(path=>path.slice(1).map(([bx,bz,br,bh],i)=>{
  const [ax,az,ar,ah]=path[i],ux=bx-ax,uz=bz-az
  return {ax,az,ar,ah,br,bh,ux,uz,square:ux*ux+uz*uz}
}))
// Loose sand collects beside the packed road. Measure across each bend, including the two ends.
function compaction(x,z) {
  let square=25
  for(let i=1;i<road.length;i++) {
    const [a,c]=road[i-1],[b,d]=road[i]
    if(z>c+5 || z<d-5) continue
    const u=b-a,v=d-c,t=clamp(((x-a)*u+(z-c)*v)/(u*u+v*v),0,1)
    square=Math.min(square,(x-a-t*u)**2+(z-c-t*v)**2)
  }
  return 1-clamp((Math.sqrt(square)-1.54)/3.2,0,1)
}

// Signed distance to the walkable ground and the height of the cliff that rises from it.
function shape(x,z) {
  let d=1e9,h=1e9
  for(const path of legs) {
    // The nearest point on the centre line sets the height, so ramps stay smooth at bends.
    let axis=1e18,near,at=0
    for(const leg of path) {
      const t=Math.max(0,Math.min(1,((x-leg.ax)*leg.ux+(z-leg.az)*leg.uz)/leg.square))
      const dx=x-leg.ax-leg.ux*t,dz=z-leg.az-leg.uz*t,away=dx*dx+dz*dz
      if(away>=axis) continue
      axis=away
      near=leg
      at=t
    }
    const gap=Math.sqrt(axis)-mix(near.ar,near.br,at)
    d=Math.min(d,gap)
    h=Math.min(h,mix(near.ah,near.bh,at)+5*Math.max(0,gap-.25))
  }
  // The helicopter ploughed a furrow into the basin before it stopped.
  const along=clamp(((x-17)*-9+(z-149)*-16)/337,0,1),off=Math.hypot(x-17+9*along,z-149+16*along)
  const furrow=h>0?0:.5*Math.sin(along*Math.PI)*(Math.exp(-off*off/8)*1.6-Math.exp(-off*off/1.6)*2.3)
  return [d,Math.min(h,rim(x,z))+furrow]
}
const left=-72,top=-79,wide=east+121,deep=south+120
const heights=new Float32Array(wide*deep)
for(let j=0;j<deep;j++) for(let i=0;i<wide;i++) heights[j*wide+i]=shape(left+i,top+j)[1]
const at=(x,z)=>heights[(clamp(z,top,top+deep-1)-top)*wide+clamp(x,left,left+wide-1)-left]
function ground(x,z) {
  const i=Math.floor(x),j=Math.floor(z),u=x-i,v=z-j
  return mix(mix(at(i,j),at(i+1,j),u),mix(at(i,j+1),at(i+1,j+1),u),v)
}
// A cell is open when it lies inside a corridor and no neighbour is a step away.
const columns=east+32,rows=south+39,cells=new Float32Array(columns*rows)
const open=(x,z)=>x>=-31 && x<=east && z>=-38 && z<=south && !cells[(z+38)*columns+x+31]
for(let z=-38;z<=south;z++) for(let x=-31;x<=east;x++) {
  const h=at(x,z)
  let peak=0,step=0
  for(let a=-3;a<=3;a++) for(let c=-3;c<=3;c++) {
    peak=Math.max(peak,at(x+a,z+c))
    if(Math.abs(a)+Math.abs(c)===1) step=Math.max(step,Math.abs(at(x+a,z+c)-h))
  }
  // Low cells keep their height so the ledge can see over them.
  if(shape(x,z)[0]> -.5 || step>1.1) cells[(z+38)*columns+x+31]=peak>9?40:Math.ceil(peak)
}
const cliffs=[],edges=[]
for(let z=-38;z<=south;z++) for(let x=-31;x<=east;x++) {
  if(!open(x,z) && (open(x-1,z) || open(x+1,z) || open(x,z-1) || open(x,z+1))) edges.push([x,z])
}
// Merge blocked cells into boxes along the canyon.
{
  const rest=cells.slice()
  for(let i=0;i<columns;i++) for(let j=0;j<rows;j++) {
    const peak=rest[j*columns+i]
    if(!peak) continue
    let w=1,d=1
    while(j+d<rows && rest[(j+d)*columns+i]===peak) d++
    grow: for(;i+w<columns;w++) for(let k=0;k<d;k++) if(rest[(j+k)*columns+i+w]!==peak) break grow
    for(let k=0;k<d;k++) rest.fill(0,(j+k)*columns+i,(j+k)*columns+i+w)
    const x=i-31+(w-1)/2,z=j-38+(d-1)/2
    cliffs.push(['cliff',x,z,w,d,Math.max(.4,peak-ground(x,z))])
  }
}

// The lowest beds follow the exposed cell faces. Higher beds recede into
// the terrain. Neighbouring faces share a profile at each half-metre corner.
function sandstone(T,rock,rng) {
  const positions=[],colors=[],corners=[new Map(),new Map()],tips=[]
  function triangle(a,b,c) {
    for(const [x,y,z,light] of [a,b,c]) {
      positions.push(x,y,z)
      colors.push(light,light*(.97+.09*Math.sin(y*1.3)),light*.96)
    }
  }
  function join(a,b) {
    for(let i=1;i<a.length;i++) {
      if(a[i-1]!==a[i]) triangle(a[i-1],b[i-1],a[i])
      if(b[i-1]!==b[i]) triangle(b[i-1],b[i],a[i])
    }
  }
  // `cliff` is true for a face of a tall cliff. A low wall at the same corner has its own profile.
  function profile(x,z,cliff) {
    const key=x+z*columns,known=corners[+cliff]
    if(known.has(key)) return known.get(key)
    let dx=0,dz=0,floor=Infinity,limit=40,tall=0
    // Estimate the slope across several cells so the upper beds do not
    // copy every right angle in the movement grid.
    for(let i=-2.5;i<=2.5;i++) for(let j=-2.5;j<=2.5;j++) {
      const near=Math.abs(i)+Math.abs(j)===1
      if(open(x+i,z+j)) {
        dx-=i
        dz-=j
        if(near) floor=Math.min(floor,at(x+i,z+j))
      } else {
        const peak=cells[(z+j+38)*columns+x+i+31]||40
        if(near && !cliff) limit=Math.min(limit,peak)
        if(peak===40) tall=Math.max(tall,near?.85:Math.abs(i)<2 && Math.abs(j)<2?.3:0)
      }
    }
    // Behind a low wall there is no open cell, so the face starts at the lowest cell beside the corner.
    if(floor===Infinity) floor=Math.min(...[-.5,.5].flatMap(i=>[at(x+i,z-.5),at(x+i,z+.5)]))
    const length=Math.hypot(dx,dz)||1
    dx/=length
    dz/=length
    // Finish just below the trail on the yard side. Where the terrain
    // falls away from the player, collapse the profile under the sand.
    const low=limit<=9
    const wave=Math.sin(x*.35+z*.21)+.6*Math.cos(z*.47-x*.28)
    // A low wall that starts beside a tall cliff tapers off below its cover height.
    const crown=low?Math.max(ground(x+dx*1.45,z+dz*1.45)-.55,ground(x+dx*2.1,z+dz*2.1)-.75,tall?limit*tall:-9):rim(x,z)+1.15+wave+rng()*.58
    const height=Math.max(0,crown-floor)
    // A low wall also needs some thickness.
    const step=Math.max(clamp((height-2)/9,0,1),low?Math.min(.2,height*.12):0)
    const joint=rng()<.16,crack=joint?.25+rng()*.32:0
    const shade=(.93+rng()*.18+.13*wave)*(joint?.69:1)
    const ledge=.32+.055*Math.sin(x*.23-z*.16)+rng()*.012
    const cap=.7+.043*Math.sin(x*.16+z*.22)+rng()*.012
    const lip=clamp(.6+wave*.62,0,1),shelf=clamp(.6-wave*.65,0,1)
    const row=[],base=[x,floor-.4,z,shade]
    function point(y,r,light) {
      const depth=step*(r+crack*clamp(y*.24,0,1))
      row.push(height?[x+dx*depth,floor+y,z+dz*depth,light*shade]:base)
    }
    point(-.9,.02,.46)
    const toe=.12+.022*Math.sin(x*1.5-z*.9)
    point(.04*height,.035,.7)
    point(toe*height,.09,.94)
    point((toe+.025)*height,.21,.63)
    point((toe+.05)*height,.13,.87)
    point((ledge-.06)*height,.12+rng()*.14,.86-.27*lip)
    point((ledge-.035)*height,.2-.22*lip,.98)
    point(ledge*height,.24-.2*lip,1+.32*lip)
    point((ledge+.025)*height,.27+.56*lip+rng()*.18,.88-.32*lip)
    point((cap-.08)*height,.56+rng()*.27+.26*shelf,.92-.24*shelf)
    point((cap-.035)*height,.73-.34*shelf,1.06)
    point(cap*height,.79-.34*shelf,1.08+.23*shelf)
    point((cap+.04)*height,.9+.45*shelf+rng()*.21,.81-.19*shelf)
    point(height*.95,1.32+.33*wave+rng()*.32,1.01)
    point(height,1.93+.35*wave+rng()*.36,1.29)
    // Close the back of a low wall down to the sand. The player can see it from both sides.
    point(low?-.9:height*.76,3.75,.88)
    if(low && height>0 && height<2.4) tips.push([x+dx*.3,floor,z+dz*.3,height])
    known.set(key,row)
    return row
  }
  // A tall cliff also has a face behind a low wall.
  const wall=(x,z)=>x>=-31 && x<=east && z>=-38 && z<=south?cells[(z+38)*columns+x+31]:40
  for(let z=-38;z<=south;z++) for(let x=-31;x<=east;x++) {
    const own=wall(x,z)
    if(!own) continue
    for(const [dx,dz] of [[1,0],[0,1],[-1,0],[0,-1]]) {
      const next=wall(x+dx,z+dz)
      if(next && (own<40 || next===40)) continue
      const u=x+dx*.5,v=z+dz*.5
      join(profile(u-dz*.5,v+dx*.5,own===40),profile(u+dz*.5,v-dx*.5,own===40))
    }
  }
  // Close the space between a cliff and a low wall at the same corner. The player can see it from both sides.
  for(const [key,row] of corners[0]) {
    const cliff=corners[1].get(key)
    if(!cliff) continue
    join(row,cliff)
    join(cliff,row)
  }

  // Wind-cut mesas with detached pinnacles, a scree skirt and a hard cap.
  function mesa(x,z,r,h,n) {
    const base=ground(x,z)-6,rings=[],summit=[x,base+h,z,1.1]
    for(let i=0;i<n;i++) {
      const a=(i+rng()*.5)*Math.PI*2/n,lip=.8+rng()*.32
      const dx=Math.cos(a)*r*lip,dz=Math.sin(a)*r*lip*.8
      const top=h*(.95+rng()*.08),shade=.84+rng()*.36
      rings.push([[0,1.38,.68],[.38,.83,.9],[.45,.63,.66],[.81,.52,.98],
        [.86,.57,1.15],[.98,.49,1],[1,.4,1.24]].map(([y,s,c])=>
        [x+dx*s,base+top*y,z+dz*s,shade*c]))
    }
    for(let i=0;i<n;i++) {
      const a=rings[(i+1)%n],b=rings[i]
      join(a,b)
      triangle(a.at(-1),b.at(-1),summit)
    }
  }
  for(const [x,z,r,h] of [[-54,122,14,30],[62,96,16,36],[-58,34,18,34],[68,12,15,30],[-46,-60,16,38],[6,-62,27,42],
    [64,-50,18,34],[70,150,14,28],[-34,186,16,30],[28,188,18,26]]) {
    mesa(x,z,r,h,19)
    mesa(x+r*.72,z+r*.3,r*.42,h*.84,9)
  }
  // A continuous rock bridge over the road. The underside clears the roof box.
  let last
  for(let i=0;i<=25;i++) {
    const x=i+1,lip=2.35+rng()*.5,y=8.6+rng()*.42,top=13.6+rng()*.6
    const row=[[y,.8,.44],[y+.35,1,.73],[y+1.9,.88,.94],[y+2.2,1,.72],
      [top-.5,1.09,1.2],[top,.8,1.25],[top,-.85,1.2],[y+2.3,-1,1],[y,-.86,.63],[y,.8,.44]]
      .map(([v,s,c])=>[x,v,121+s*lip,c])
    if(last) join(last,row)
    last=row
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  rock.shape(weld(geo),null,0,0,0,1,1,1)
  // Boulders cover the thin ends of the low walls. On a steep slope they would hang in the air.
  const boulder=weld(new T.IcosahedronGeometry(1,1)),tone=new T.Color(.86,.84,.82)
  tips.forEach(([x,y,z,h],i)=>{
    const around=[[-.7,-.7],[-.7,.7],[.7,-.7],[.7,.7]].map(([u,v])=>[x+u,z+v]).filter(([u,v])=>open(Math.round(u),Math.round(v))).map(([u,v])=>ground(u,v))
    if(Math.max(...around)-Math.min(...around)>.5) return
    // Narrower than the blocked cells, so a stone never touches the camera.
    rock.shape(boulder,tone,x,y+h*.3,z,.42,.3+h*.36,.4,new T.Quaternion().setFromAxisAngle(new T.Vector3(.2,1,.1).normalize(),i*2.3))
  })
}

// Rebuild a model as loose triangles [x,y,z, normal, colour]. A hole is [curl,[z,y] corners] and goes
// through the right side of the skin. Its edge curls out. `pick` can move or drop a triangle.
function rework(T,source,holes,pick,tint) {
  const {position:p,normal:n,color:c}=source.toNonIndexed().attributes,out=[]
  const middle=(a,b,f)=>a.map((v,i)=>v+(b[i]-v)*f)
  function keep(a,b,c,depth=0) {
    // Small faces near the engine carry the soot.
    const long=[[a,b,c],[b,c,a],[c,a,b]].sort(([a,b],[c,d])=>Math.hypot(c[0]-d[0],c[1]-d[1],c[2]-d[2])-Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]))[0]
    const [u,v,w]=long,m=middle(u,v,.5)
    if(depth<5 && m[1]>-.4 && m[2]>.2 && m[2]<4.4 && Math.hypot(u[0]-v[0],u[1]-v[1],u[2]-v[2])>.45) {
      keep(u,m,w,depth+1)
      keep(m,v,w,depth+1)
    } else out.push(a,b,c)
  }
  function cut(poly,left) {
    if(!left.length) {
      for(let i=2;i<poly.length;i++) keep(poly[0],poly[i-1],poly[i])
      return
    }
    const [[curl,line],...rest]=left
    const side=(v,i)=>{
      const [az,ay]=line[i],[bz,by]=line[(i+1)%line.length]
      return ((bz-az)*(v[1]-ay)-(by-ay)*(v[2]-az))/Math.hypot(bz-az,by-ay)
    }
    if(poly.reduce((a,v)=>a+v[0],0)<poly.length*.12 || line.some((_,i)=>poly.every(v=>side(v,i)<=0))) return cut(poly,rest)
    for(let i=0;i<line.length;i++) {
      const inner=[],outer=[]
      poly.forEach((v,k)=>{
        const w=poly[(k+1)%poly.length],a=side(v,i),b=side(w,i)
        ;(a>0?inner:outer).push(v)
        if(a>0===b>0) return
        const m=middle(v,w,a/(a-b)),edge=line.every((_,j)=>side(m,j)>-.01)
        if(edge) m[0]+=curl*(1+Math.sin(m[2]*31+m[1]*23))
        inner.push(m)
        outer.push(m)
      })
      if(outer.length>2) cut(outer,rest)
      if(inner.length<3) return
      poly=inner
    }
  }
  for(let i=0;i<p.count;i+=3) {
    const face=[i,i+1,i+2].map(j=>[p.getX(j),p.getY(j),p.getZ(j),n.getX(j),n.getY(j),n.getZ(j),c.getX(j),c.getY(j),c.getZ(j)])
    const kept=pick(face,i/3)
    if(kept===face) cut(face,holes)
    else if(kept) out.push(...kept)
  }
  const model=new T.BufferGeometry()
  for(const [name,from] of [['position',0],['normal',3],['color',6]]) {
    model.setAttribute(name,new T.Float32BufferAttribute(out.flatMap(v=>from===6?tint(v):v.slice(from,from+3)),3))
  }
  return model
}

// The wreck stays one mesh: torn skin, frames, cabin, loose cables and the parts on the sand.
function crash(T,{Kite,Rotor},wreck,batch,granite,turn) {
  const body=batch(wreck),drab=0x3b4437,alloy=0x8b9391,tan=0xb89b5e,soot=0x15120f
  wreck.updateMatrixWorld()
  const inverse=wreck.matrixWorld.clone().invert(),level=wreck.quaternion.clone().invert()
  const place=(x,h,z)=>new T.Vector3(x,ground(x,z)+h,z).applyMatrix4(inverse)
  // Put a part on the sand in scene coordinates.
  function lay(geometry,color,x,h,z,w,t,d,rotation) {
    const at=place(x,h,z)
    body.shape(geometry,color,at.x,at.y,at.z,w,t,d,level.clone().multiply(rotation))
  }
  // The middle door hangs open on its front hinge. The rear door lies on the sand.
  const swing=new T.Matrix4().makeTranslation(1.16,0,-.39).multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(.1,1.75,-.05)))
    .multiply(new T.Matrix4().makeTranslation(-1.16,0,.39))
  const flat=inverse.clone().multiply(new T.Matrix4().compose(new T.Vector3(13.1,ground(13.1,131.4)+.1,131.4),turn(.7,.07,1.5),new T.Vector3(1,1,1)))
    .multiply(new T.Matrix4().makeTranslation(-1.19,-.08,-.9))
  const v=new T.Vector3()
  const shift=(face,matrix)=>face.map(a=>[...v.fromArray(a).applyMatrix4(matrix).toArray(),...v.fromArray(a,3).transformDirection(matrix).toArray(),...a.slice(6)])
  function pick(face,index) {
    const z=(face[0][2]+face[1][2]+face[2][2])/3
    // The first 392 faces are the hull. Leave the skids and the step on it too.
    if(index<392 || face.some(a=>a[0]<1.085 || a[1]<-.745) || z<-.42 || z>1.32) return face
    return shift(face,z<.46?swing:flat)
  }
  function tint([x,y,z,,,,r,g,b]) {
    const heat=clamp(1.5-Math.hypot((z-2)*.62,y-1.1)/1.15,0,1),flake=Math.sin(z*8+3*Math.sin(y*6+x*4))
    const burnt=clamp(heat*1.25+.3*flake*Math.min(1,heat*4),0,1)
    const bare=flake>.75 && burnt>.25 && burnt<.8?.1:0
    return [r*(1-.88*burnt)+bare,g*(1-.92*burnt)+bare*.9,b*(1-.94*burnt)+bare*.8]
  }
  body.shape(rework(T,Kite.geometry,[
    [0,[[-.34,-.66],[1.27,-.66],[1.27,.84],[-.34,.84]]],
    [.05,[[1.95,-.12],[2.3,-.3],[2.95,-.02],[3.2,.3],[2.75,.62],[2.15,.5]]],
    [.045,[[.62,.82],[1.05,.7],[1.55,.8],[1.72,1.02],[1.3,1.26],[.7,1.16]]],
    [.02,[[-3.02,-.1],[-2.35,-.3],[-1.72,-.12],[-1.6,.36],[-2,.74],[-2.65,.56]]]
  ],pick,tint),null,0,0,0,1,1,1)

  // Inner side of the open door: window, pocket and handle.
  const hinge=new T.Quaternion().setFromRotationMatrix(swing)
  for(const [color,y,z,h,d] of [[0x1b2529,.42,.02,.5,.48],[0x2b302c,-.42,.02,.36,.56],[0xc9a23a,-.06,.27,.05,.18]]) {
    v.set(1.08,y,z).applyMatrix4(swing)
    body.box(color,v.x,v.y,v.z,.03,h,d,hinge)
  }

  // Frames and stringers behind the skin. Cabin frames stay open at the door.
  const ring=new T.TorusGeometry(1,.026,4,16),arc=new T.TorusGeometry(1,.026,4,14,Math.PI*2-2).rotateZ(1)
  for(const [z,w,h,y,open] of [[-1.3,1.11,1.09,0,0],[-.32,1.1,1.08,0,1],[.46,1.1,1.07,0,1],[1.31,.98,.95,.01,0],
    [2.18,.62,.52,.17,0],[2.6,.51,.45,.25,0],[3.02,.42,.39,.34,0]]) body.shape(open?arc:ring,alloy,0,y,z,w,h,1.6)
  for(const a of [2.2,2.7,3.5,4]) body.box(alloy,Math.cos(a)*1.09,Math.sin(a)*1.07,0,.035,.035,2.6)
  for(const [y,x] of [[.5,.46],[.2,.55],[-.08,.42]]) body.beam(alloy,x,y,1.9,x*.68,y*.75+.18,3.3,.016)
  body.beam(0xb9bfbc,.05,.62,1.7,.05,.72,5,.035)

  // Cabin: floor, rear bulkhead and two crew seats that face the open door.
  body.box(0x2b302c,0,-.74,0,1.66,.04,2.66)
  for(let i=-3;i<4;i++) body.box(0x4b524c,.1,-.715,i*.36,1.3,.012,.05)
  body.shape(new T.CircleGeometry(.96,18),drab,0,0,1.33,1,1,1,turn(Math.PI))
  function seat(x,z,tilt,yaw) {
    const q=turn(yaw,0,tilt),v=new T.Vector3()
    const part=(color,a,b,c,w,h,d,lean=0)=>{
      v.set(a,b,c).applyQuaternion(q)
      body.box(color,x+v.x,-.72+v.y,z+v.z,w,h,d,q.clone().multiply(turn(0,0,lean)))
    }
    for(const c of [-.22,.22]) {
      part(alloy,-.02,.16,c,.46,.03,.03,.5)
      part(alloy,-.02,.16,c,.46,.03,.03,-.5)
      part(alloy,-.26,.72,c,.03,.86,.03,.12)
    }
    part(0x5f6442,0,.34,0,.46,.09,.46)
    part(0x5f6442,-.27,.74,0,.08,.66,.44,.12)
    part(0x4a4f35,-.29,1.14,0,.09,.16,.26,.12)
    // Harness: two shoulder straps meet at the buckle. The lap strap hangs over the edge.
    for(const c of [-1,1]) {
      part(tan,-.215,.79,c*.1,.012,.52,.045,.12)
      part(tan,-.07,.45,c*.07,.3,.012,.045,-.32)
    }
    part(0xc9cec9,.07,.41,0,.07,.03,.09)
    part(tan,.245,.24,.1,.012,.32,.045,.08)
    part(0xc9cec9,.26,.07,.1,.02,.06,.06)
  }
  seat(-.36,.9,0,0)
  seat(-.3,.12,-.34,.35)
  // Cockpit behind the broken windscreen.
  body.box(0x171b1c,.05,-.12,-2.62,1.05,.44,.2,turn(0,-.35))
  for(let i=0;i<4;i++) body.box(i%2?0xd8cfa8:0x9fc4b4,.02+i*.13,-.02,-2.5,.085,.085,.02,turn(0,-.35))
  body.box(0x5f6442,.42,-.36,-1.85,.44,.1,.44)
  body.box(0x5f6442,.42,.06,-1.6,.42,.76,.09,turn(0,.14))
  for(const x of [.32,.52]) body.box(tan,x,.12,-1.665,.045,.56,.014,turn(0,.14))
  body.beam(0x202425,.42,-.7,-2.3,.46,-.22,-2.22,.018)
  // Engine core in the torn cowling.
  body.shape(new T.CylinderGeometry(.24,.29,1.5,12),0x4d443c,.53,.95,.95,1,1,1,turn(0,Math.PI/2))
  for(const z of [.72,1.02,1.32]) body.shape(ring,0x857a6c,.53,.95,z,.3,.3,1)
  body.beam(0xa07a4a,.72,1.13,.62,.76,1.1,1.6,.022)
  body.beam(0x8d9693,.78,.86,.62,.74,.82,1.6,.028)

  // Cables fall from the roof, the tail and the nose.
  function cable(color,r,...points) {
    for(let i=1;i<points.length;i++) body.beam(color,...points[i-1],...points[i],r)
  }
  cable(soot,.014,[.1,1.05,.2],[.55,.72,.24],[.72,.3,.3],[.7,-.05,.26])
  cable(0xa3311f,.011,[.1,1.05,.25],[.62,.8,.44],[.86,.42,.52],[.84,.16,.6])
  cable(0xc79a33,.011,[0,1.06,.6],[.6,.78,.72],[.66,.36,.66])
  cable(soot,.02,[.4,.22,2.3],[.72,.02,2.44],[.8,-.42,2.5],[.9,-.72,2.66])
  cable(0xa3311f,.013,[.4,.3,2.7],[.7,.16,2.78],[.76,-.28,2.72],[.7,-.6,2.86])
  cable(0xc79a33,.013,[.5,-.2,-2.5],[.94,-.32,-2.62],[1.04,-.7,-2.7],[1.3,-1.02,-2.6])

  // The blades hit the wall: one broke off, one has a kink and two are bent.
  const mast=batch(wreck),hub=rework(T,Rotor.geometry,[],face=>face.some(a=>Math.hypot(a[0],a[2])>.86)?null:face,a=>a.slice(6))
  mast.shape(hub,null,0,0,0,1,1,1)
  function blade(from,to,color,bend) {
    const g=new T.BoxGeometry(to-from,.036,.36,Math.ceil(to-from),1,1).translate((from+to)/2,0,0),p=g.attributes.position
    for(let i=0;i<p.count;i++) {
      const [y,z]=bend(p.getX(i),p.getZ(i))
      p.setXYZ(i,p.getX(i),p.getY(i)+y,p.getZ(i)+z)
    }
    g.computeVertexNormals()
    return [g,color]
  }
  const bends=[x=>[.045*Math.max(0,x-2)**2*.55,.03*Math.max(0,x-2)**2],(x,z)=>[Math.max(0,x-3.1)*(.5+z),0],
    x=>[-.018*Math.max(0,x-1.5)**2,-.02*Math.max(0,x-2)**2],x=>[Math.max(0,x-4.4)*.42,Math.max(0,x-4.4)*-.3]]
  bends.forEach((bend,i)=>{
    const end=i===1?3.6:6.96
    for(const [g,color] of [blade(.8,end,0x272a29,bend),...i===1?[]:[blade(end,7.18,0xd99a31,bend)]]) {
      mast.shape(g,color,0,0,0,1,1,1,turn(i*Math.PI/2))
    }
  })
  const blades=mast.finish(granite,1)
  wreck.remove(blades)
  Rotor.geometry=blades.geometry

  // Parts on the sand: the lost blade, curved skin panels with ribs and pieces of the windscreen.
  const [lost]=blade(0,3.4,0,x=>[.05*Math.max(0,x-1)**2*.6,0]),plate=new T.CylinderGeometry(1,1,1,5,1,true,-.5,1),stick=new T.CylinderGeometry(1,1,1,5)
  lay(lost,0x272a29,15.4,.06,133.8,1,1,1,turn(.45,.05))
  for(const [x,z,w,d,yaw,color] of [[11,138,1.5,1,.5,0x49565c],[13.4,142.5,1.1,1.2,-.3,drab],[9.2,136.4,.7,.7,.2,soot],
    [14.6,145,2,.7,.9,0x5b6a70],[5.4,134.6,1.3,.9,-.7,drab],[12.1,140,.6,.6,.1,soot],[3.6,130.2,1.7,.6,1.1,0x5b6a70]]) {
    // The panel is an arc with a radius of one panel depth. Its ribs follow the inner face.
    const q=turn(yaw*3,-Math.PI/2+.1,.08)
    lay(plate,color,x,.25-d,z,d,w,d,q)
    for(const a of [-.4,0,.4]) {
      const side=v.set(Math.sin(a)*d*1.02,0,Math.cos(a)*d*1.02).applyQuaternion(q)
      lay(stick,alloy,x+side.x,.25-d+side.y+ground(x,z)-ground(x+side.x,z+side.z),z+side.z,.022,w*1.04,.022,q)
    }
  }
  const shard=new T.CylinderGeometry(1,1,1,3),nose=wreck.localToWorld(new T.Vector3(1.6,0,-2.6))
  for(let i=0;i<30;i++) {
    const a=i*2.4,r=.25+(i%7)*.24,size=.04+(i*7%5)*.022
    lay(shard,i%3?0x7f9ca3:0xb9d0d2,nose.x+Math.cos(a)*r,.02,nose.z+Math.sin(a)*r,size,.012,size*1.7,turn(i,i%4*.09))
  }
  return body.finish(granite,1)
}

// Cross sections from the shaft to the tip. The centre of the sheet bows
// out of the plane between the leading and trailing edges.
function vane(T,rows) {
  const sheet=new T.BoxGeometry(2,2,.016,2,2),p=sheet.attributes.position
  for(let i=0;i<p.count;i++) {
    const u=p.getX(i),[r,x,w,pitch]=rows[p.getY(i)+1]
    p.setXYZ(i,x+u*w,r,p.getZ(i)+pitch*(u+.45*(1-u*u)))
  }
  sheet.computeVertexNormals()
  return sheet
}

function lathe(T,rows,n) {
  return new T.LatheGeometry(rows.map(([r,y])=>new T.Vector2(r,y)),n)
}

function tank(T,paint,oxide,glass) {
  // The top band rolls over the lip and down inside the tank to the water.
  const shell=lathe(T,[[1.2,0],[1.2,.5],[1.2,1.054],[1.22,1.082],[1.18,1.104],[1.166,.96]],32)
  const p=shell.attributes.position,colors=[],zinc=new T.Color(0x9cb0bb)
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),wave=Math.cos(x*8+z*5)*Math.sin(z*9-x)
    if(y===.5) {
      const bend=.995+.011*wave
      p.setXYZ(i,x*bend,y+.06*Math.sin(3*x+z),z*bend)
    }
    const shade=[.31,1.06,.78,.9,1.22,.24][i%6]+wave*(y===.5?.24:.085)
    zinc.clone().multiplyScalar(shade).toArray(colors,i*3)
  }
  shell.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  shell.computeVertexNormals()
  // Join the normals at the two ends of the rolled sheet.
  const n=shell.attributes.normal
  for(let i=0;i<6;i++) {
    const j=p.count-6+i
    n.setXYZ(i,n.getX(i)+n.getX(j),n.getY(i)+n.getY(j),n.getZ(i)+n.getZ(j))
    n.copyAt(j,n,i)
  }
  shell.normalizeNormals()
  paint.shape(shell,null,-6.5,0,94.5,1,1,1)
  const hoop=lathe(T,[[1.19,-.03],[1.223,0],[1.19,.03]],32)
  for(const y of [.12,.84]) oxide.shape(hoop,0xa49c92,-6.5,y,94.5,1,1,1)

  // The rim cuts off the reflected sky at the edge of the water.
  const water=new T.PlaneGeometry(2,2,8,10).rotateX(-Math.PI/2),v=water.attributes.position
  const deep=new T.Color(0x244451),sky=new T.Color(0xf2a36d),surface=[]
  for(let i=0;i<v.count;i++) {
    const a=v.getX(i),b=v.getZ(i)
    const x=a*Math.sqrt(1-b*b/2),z=b*Math.sqrt(1-a*a/2),rim=x*x+z*z
    v.setXYZ(i,1.185*x,0,1.185*z)
    const ripple=Math.sin(14*z-6*x+2*Math.sin(5*x+3*z))*.5+.5*Math.cos(9*x+11*z)
    const light=.17-.11*z+.045*x+.12*ripple+.22*Math.max(0,ripple)**3
    deep.clone().lerp(sky,Math.max(0,light)).multiplyScalar(1-.51*rim*rim).toArray(surface,i*3)
  }
  water.setAttribute('color',new T.Float32BufferAttribute(surface,3))
  glass.shape(water,null,-6.5,1.013,94.5,1,1,1)
}

function build({scene,T,shaft,splitWindow,panelGlow,b,stone:rock,metal,glass,cement,field,glow,group,mesh,sign,batch,tower,texture,rng,lights,granite,sun,ambient}) {
  const {box,beam}=b
  const steel=0x39424a,black=0x15191c,rust=0x8f4d2c,olive=0x55603d,ochre=0xc49a4a,ore=0x5b4436
  const turn=(y,x=0,z=0)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'YXZ'))
  const drum=new T.CylinderGeometry(1,1,1,12),round=new T.CylinderGeometry(1,1,1,24)
  // Low sun through dust.
  scene.fog?.color.set(0xd7967f)
  if(scene.fog) scene.fog.density=.0088
  scene.background=new T.Color(0xd7967f)
  sun?.color.set(0xffd3a2)
  ambient?.color?.set(0xe7e3ed)
  ambient?.groundColor?.set(0xb58b7a)

  // Use the existing lit material until both images are ready. Batch.finish
  // projects UVs in metres and supplies a loaded texture for the first frame.
  const loader=new T.TextureLoader()
  function finish(name,objects,metres,brightness=1,look=finishes[name]) {
    const model=objects.finish(granite,metres,look)
    dress(name,[model.material],brightness)
  }
  function dress(name,materials,brightness,repeatX=1,repeatY=1) {
    const images=[name,name+'-n'].map(file=>loader.loadAsync('./assets/tex/'+file+'.webp'))
    Promise.all(images).then(([map,normalMap])=>{
      map.colorSpace=T.SRGBColorSpace
      map.anisotropy=4
      for(const image of [map,normalMap]) {
        image.wrapS=image.wrapT=T.RepeatWrapping
        image.repeat.set(repeatX,repeatY)
      }
      for(const material of materials) {
        material.map=map
        material.normalMap=normalMap
        material.color.setScalar(brightness)
        material.needsUpdate=true
      }
    }).catch(error=>console.warn('Iron Valley texture',name,error))
  }
  const land=scene.children.find(o=>o.geometry?.type==='PlaneGeometry' && o.material.aoMap)
  if(land) {
    const {width,height}=land.geometry.parameters
    const {position,normal,color}=land.geometry.attributes
    // The one-metre grid starts to climb in front of the rock face. Keep it at floor level until it is behind the face.
    for(let i=0;i<position.count;i++) {
      const x=Math.round(position.getX(i)),z=Math.round(position.getZ(i))
      if(open(x,z)) continue
      let floor=position.getY(i)
      for(let a=-1;a<=1;a++) for(let c=-1;c<=1;c++) if(open(x+a,z+c)) floor=Math.min(floor,at(x+a,z+c))
      position.setY(i,floor)
    }
    land.geometry.computeVertexNormals()
    for(let i=0;i<position.count;i++) {
      const x=position.getX(i),z=position.getZ(i)
      const slope=clamp((1-normal.getY(i))*1.6,0,1)
      // The three channels store the sand tone, steepness and road pressure.
      color.setXYZ(i,.91+rng()*.09,slope,compaction(x,z))
    }
    // The terrain had more points before. Skip their random values, so that the stones keep their places.
    for(let i=position.count;i<(width+1)*(height+1);i++) rng()
    land.material.defines.SAND=''
    land.material.aoMapIntensity=.78
    land.material.emissive.set(0x20181a)
    dress('sand',[land.material],1.13,width/2,height/2)
  }
  const wood=batch(scene),paint=batch(scene),oxide=batch(scene),canvas=batch(scene)
  const paintMaterials=[]
  sandstone(T,rock,rng)
  // Loose fragments gather at the foot of the wall and thin out towards the road.
  const chip=weld(new T.IcosahedronGeometry(1)),pebble=new T.Color(.52,.6,.66)
  for(const [x,z] of edges) {
    const dx=Number(open(x+1,z))-Number(open(x-1,z)),dz=Number(open(x,z+1))-Number(open(x,z-1))
    if(rng()>.35 || (!dx && !dz)) continue
    const size=.12+rng()**2*.65
    const u=x+dx*(.57+rng()*.3),v=z+dz*(.57+rng()*.3),y=ground(u,v)
    // A low sight line can skim the crest of the trail.
    const r=y>0?size*.13:size
    rock.shape(chip,pebble,u,Math.min(y,at(x+dx,z+dz)),v,r,r*.69,r*.94,turn(rng()*6,.23))
  }
  for(let i=0;i<230;i++) {
    const [x,z]=road[i%road.length],u=x+rng()*16-8,v=z+rng()*14-7,r=.04+rng()**2*.14
    if(open(Math.round(u),Math.round(v))) rock.shape(chip,pebble,u,ground(u,v),v,r,r*.48,r*.8,turn(i))
  }
  const rubble=new T.Color(.2,.24,.27),grit=new T.Color(.3,.3,.3)
  // Iron ore spilled around the bin and along the rails.
  for(let i=0;i<34;i++) {
    const a=rng()*6.28,r=rng()*3.4,size=.25+rng()*.5
    // A heap of small lumps reads better than a few large flat faces.
    for(let k=0;k<3;k++) {
      const u=14+Math.cos(a+k*2.1)*r*(1-k*.22),v=-20.5+Math.sin(a+k*2.1)*r*(1-k*.22),w=size*(.62-k*.09)
      rock.shape(chip,k?rubble:grit,u,w*.3+Math.max(0,1.1-r*.42)*(.25+k*.3),v,w,w*.72,w*.9,turn(a+k,k))
    }
  }
  // The boulders and their gravel are already in this batch. Sand rests on the ledges.
  finish('canyon',rock,3,1.54,{rock:true,beds:[.006,.21],stain:[.34,.24,.4,0],polish:[.012,.3,0],cover:[0xc98f62,.8]})

  // Keep the same 128 random samples so that the rest of the valley stays in place.
  const pressure=Array.from({length:128},rng)
  const ruts=texture(256,ctx=>{
    // One tile is one turn of the truck tyre. Each of its 14 chevrons
    // presses a dark edge into the sand and leaves a low ridge behind it.
    const tread=ctx.createLinearGradient(0,0,0,11)
    tread.addColorStop(0,'#3c2012be')
    tread.addColorStop(.28,'#4e2a177a')
    tread.addColorStop(.74,'#6b422638')
    tread.addColorStop(.9,'#f3c79185')
    tread.addColorStop(1,'#f3c79100')
    for(const wheel of [0,1]) {
      const x=48+wheel*160,dust=ctx.createLinearGradient(x-25,0,x+25,0)
      dust.addColorStop(0,'#60381e00')
      dust.addColorStop(.24,'#58321c7e')
      dust.addColorStop(.5,'#60381e64')
      dust.addColorStop(.76,'#5d361e67')
      dust.addColorStop(1,'#60381e00')
      ctx.fillStyle=dust
      ctx.fillRect(x-25,0,50,256)
      ctx.save()
      ctx.fillStyle=tread
      for(let i=-1;i<14;i++) for(const side of [-1,1]) {
        const k=wheel*28+(i+14)%14*2+Number(side>0)
        ctx.globalAlpha=.28+.72*pressure[k]
        ctx.setTransform(side,.5,0,1,x,(i+wheel*.38)*256/14)
        ctx.beginPath()
        ctx.roundRect(.1,0,13+pressure[k+56]*2.6,11,1.5)
        ctx.fill()
      }
      ctx.restore()
    }
  })
  ruts.wrapT=T.RepeatWrapping
  ruts.anisotropy=4
  const path=[]
  for(let i=1;i<road.length;i++) {
    const [ax,az]=road[i-1],[bx,bz]=road[i],n=Math.ceil(Math.hypot(bx-ax,bz-az)/1.34)
    for(let j=0;j<n;j++) path.push([mix(ax,bx,j/n),mix(az,bz,j/n)])
  }
  path.push(road.at(-1))
  const tracks=new T.PlaneGeometry(1,1,1,path.length-1),shades=[]
  let distance=0
  path.forEach(([x,z],i)=>{
    const [ax,az]=path[Math.max(0,i-1)],[bx,bz]=path[Math.min(path.length-1,i+1)],len=Math.hypot(bx-ax,bz-az)
    distance+=Math.hypot(x-ax,z-az)
    for(const side of [0,1]) {
      const u=x+(side-.5)*3.4*(bz-az)/len,v=z-(side-.5)*3.4*(bx-ax)/len
      tracks.attributes.position.setXYZ(i*2+side,u,ground(u,v)+.018,v)
      tracks.attributes.uv.setXY(i*2+side,side,distance/3.41)
      const fade=Math.min(1,i/(2+side),(path.length-1-i)/(3-side))
      // A tyre retains its pitch. Loose sand obscures short stretches of the tread.
      const imprint=pressure[(i+side*47)%128]
      shades.push(1,1,1,fade*(.053+.75*clamp((imprint-.12)*1.55,0,1)))
    }
  })
  tracks.setAttribute('color',new T.Float32BufferAttribute(shades,4))
  const decal={transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}
  mesh(scene,tracks,new T.MeshBasicMaterial({map:ruts,vertexColors:true,...decal}))

  // Crash site. The rotor is still turning when the player stands up.
  const puff=texture(64,ctx=>{
    const fade=ctx.createRadialGradient(32,32,2,32,32,32)
    fade.addColorStop(0,'#ffff')
    fade.addColorStop(.55,'#fff8')
    fade.addColorStop(1,'#fff0')
    ctx.fillStyle=fade
    ctx.fillRect(0,0,64,64)
  })
  const cloud=(color,opacity)=>{
    const sprite=new T.Sprite(new T.SpriteMaterial({map:puff,color,opacity,transparent:true,depthWrite:false}))
    scene.add(sprite)
    return sprite
  }
  const scorch=new T.PlaneGeometry(15,15,15,15).rotateX(-Math.PI/2).translate(8.5,0,133)
  for(let i=0;i<scorch.attributes.position.count;i++) {
    scorch.attributes.position.setY(i,ground(scorch.attributes.position.getX(i),scorch.attributes.position.getZ(i))+.07)
  }
  // Burnt fuel: a dark core, and streaks away from the engine.
  const burn=texture(256,ctx=>{
    ctx.drawImage(puff.image,44,44,168,168)
    ctx.lineCap='round'
    for(let i=0;i<130;i++) {
      const a=i*2.4,r=26+i*7%44,len=14+i*13%50,x=128+Math.cos(a)*r,y=128+Math.sin(a)*r
      ctx.strokeStyle='rgba(255,255,255,'+(.06+i%5*.035)+')'
      ctx.lineWidth=1+i%4
      ctx.beginPath()
      ctx.moveTo(x,y)
      ctx.lineTo(x+Math.cos(a+.2)*len,y+Math.sin(a+.2)*len)
      ctx.stroke()
    }
  })
  mesh(scene,scorch,new T.MeshBasicMaterial({map:burn,color:0x120c08,opacity:.86,...decal}))
  const wreck=group(scene,8,ground(8,132)+1.02,132)
  wreck.rotation.set(-.1,.9,.3,'YXZ')
  const {Kite,Rotor,Fan,Hauler}=field
  if(Kite) {
    wreck.add(Rotor,Fan)
    // The field models share paint. Keep the burnt finish local to the wreck.
    const charred=Kite.material.clone()
    paintMaterials.push(charred)
    for(const part of [crash(T,field,wreck,batch,granite,turn),Rotor,Fan]) part.material=charred
    Rotor.position.set(0,1.67,0)
    Fan.position.set(.21,1.42,7)
  }
  const flames=[[0,1.9,2.1,3.2],[.5,1.3,3.2,2.2],[-.6,.9,1.2,1.7]].map(([x,y,z,size])=>glow(wreck,x,y,z,0xff7a22,size))
  wreck.updateMatrixWorld()
  const engine=wreck.localToWorld(new T.Vector3(0,2,2.2))
  const fire=new T.PointLight(0xff802a,23,7)
  fire.position.copy(engine)
  scene.add(fire)
  fire.name='Wreck fire'
  beam(steel,10.5,ground(10.5,139)+.1,139,12.6,ground(12.6,141)+.5,141,.05)
  const birds=new T.BufferGeometry()
  birds.setAttribute('position',new T.Float32BufferAttribute([-1.4,.14,.1,0,0,-.4,0,0,.32,1.4,.14,.1,0,0,.32,0,0,-.4,0,0,.32,.16,0,.7,-.16,0,.7],3))
  const feather=new T.MeshBasicMaterial({color:0x17120f,side:T.DoubleSide})
  const vultures=[0,1,2].map(()=>mesh(scene,birds,feather))
  // Tumbleweed: curled twigs on four crossed planes.
  const twigs=texture(128,ctx=>{
    ctx.lineCap='round'
    for(let i=0;i<64;i++) {
      const a=i*2.4,b=a+1.1+i%3*.5,r=34+i*11%26
      ctx.strokeStyle=['#6f522f','#a17c48','#c9a468'][i%3]
      ctx.lineWidth=1.5+i%2
      ctx.beginPath()
      ctx.moveTo(64+Math.cos(a)*8,64+Math.sin(a)*8)
      ctx.quadraticCurveTo(64+Math.cos(a)*r*1.35,64+Math.sin(a)*r*1.35,64+Math.cos(b)*r,64+Math.sin(b)*r)
      ctx.stroke()
    }
  })
  const bush=new T.BufferGeometry(),sheets=[[0,0],[Math.PI/3,0],[-Math.PI/3,0],[0,Math.PI/2]].map(([y,x])=>new T.PlaneGeometry(1.1,1.1).applyQuaternion(turn(y,x)).toNonIndexed())
  for(const [name,size] of [['position',3],['normal',3],['uv',2]]) {
    bush.setAttribute(name,new T.Float32BufferAttribute(sheets.flatMap(sheet=>[...sheet.attributes[name].array]),size))
  }
  const weeds=[0,1].map(()=>mesh(scene,bush,new T.MeshLambertMaterial({map:twigs,alphaTest:.3,side:T.DoubleSide})))

  // The last two trucks of the convoy leave under the arch.
  const lane=[...road.slice(1,6),[9,60],[8.3,47.4]],spans=lane.slice(1).map(([x,z],i)=>Math.hypot(x-lane[i][0],z-lane[i][1]))
  const total=spans.reduce((a,c)=>a+c,0)
  function along(run) {
    let i=0
    while(i<spans.length-1 && run>spans[i]) run-=spans[i++]
    const f=run/spans[i]
    return [mix(lane[i][0],lane[i+1][0],f),mix(lane[i][1],lane[i+1][1],f)]
  }
  const convoy=Hauler?[[13,0],[0,9.2]].map(([lead,gap])=>{
    const truck=Hauler.clone()
    scene.add(truck)
    return {truck,lead,stop:total-gap,dust:[0,1,2].map(()=>cloud(0xcfa77c,.3))}
  }):[]

  // Survey post: a roofless hut, a relay mast and a wind pump that still turns.
  cement.box(0xc19a74,-11,1.3,101.5,6.4,2.6,.4)
  cement.box(0xc19a74,-13.2,2.9,101.5,2,.6,.4)
  cement.box(0xb58f6b,-14,1.1,103,.4,2.2,3)
  oxide.box(0xeee0d0,-11,2.86,103.3,6.8,.08,3.9,turn(0,.09))
  for(const x of [-13.6,-8.4]) beam(steel,x,1.5,101.8,x,2.7,104.6,.05)
  wood.box(0xffe0b6,-9,.45,102.3,1.6,.9,.6)
  sign(scene,'SURVEY  POST  K-2',-12.2,2.05,101.72,2.9,.5,'#5a3a22','#f0d6a8')
  tower(b,-12.5,0,99.8,9,1.3,1.215)
  lights.push(glow(scene,-12.5,10.6,99.8,0xff3617,3))
  for(const [a,c] of [[-1,-1],[1,-1],[-1,1],[1,1]]) {
    beam(steel,-3+a*1.1,0,95+c*1.1,-3+a*.21,9.22,95+c*.21,.07)
    for(let y=0;y<9;y+=3) beam(steel,-3+a*(1.1-y*.091),y,95+c*(1.1-y*.091),-3-a*(.83-y*.091),y+3,95+c*(.83-y*.091),.035)
  }
  box(steel,-3,8.3,95,1.9,.08,1.35)
  b.shape(new T.CylinderGeometry(.235,.27,1.8,12),steel,-3,9.3,95,1,1,1,turn(0,Math.PI/2))
  box(rust,-3,9.9,93.7,.06,1.3,1.5)
  const pump=group(scene,-3,9.3,95.85),vanes=batch(pump)
  const sail=vane(T,[[.19,0,.022,.008],[.64,-.032,.066,.058],[2.14,0,.26,.083]])
  for(let i=0;i<16;i++) vanes.shape(sail,i%4?0xabb1ae:rust,0,0,0,1,1,1,turn(0,0,-i*Math.PI/8))
  vanes.shape(new T.TorusGeometry(2.15,.035,5,32),steel,0,0,0,1,1,1)
  vanes.finish().castShadow=false
  beam(steel,-3,9.2,95,-3,.5,95,.03)
  tank(T,paint,oxide,glass)
  beam(steel,-3,.5,95,-5.4,.9,94.7,.05)

  // Checkpoint: gatehouse, raised boom, the camera generator and a searchlight.
  wood.box(0xffe0bd,15,1.35,65,3,2.7,3)
  for(const x of [13.5,16.5]) for(const z of [63.5,66.5]) box(steel,x,1.35,z,.13,2.7,.13)
  for(const y of [1.3,2.1]) box(steel,13.42,y,65,.17,.08,1.8)
  for(const z of [64.22,65,65.78]) box(steel,13.42,1.7,z,.08,.75,.07)
  box(black,15,2.79,65,3.5,.16,3.5)
  glass.shape(splitWindow(0xf5b676),null,13.47,1.7,65,1.5,.7,.05,turn(-Math.PI/2))
  panelGlow(scene,13.3,1.7,65,2.2,1.3,0xffa450,.21).rotation.y=-Math.PI/2
  box(steel,12.9,.6,62.7,.3,1.2,.3)
  for(let i=0;i<7;i++) box(i%2?0xd9d4c4:0xb5321c,12.9-i*.34-.17,1.3+i*.72,62.7,.76,.12,.1,turn(0,0,-1.13))
  box(black,13.3,.95,62.7,.5,.5,.3)
  sign(scene,'HALT  /  POST 3',17,1.65,62.16,2.8,.7,'#8f2f1a')
  beam(steel,16.4,0,66.9,16.4,5.2,66.9,.04)
  const cloth=new T.PlaneGeometry(1.7,1,8,1).translate(.87,0,0)
  mesh(scene,cloth,new T.MeshBasicMaterial({color:0x7a2618,side:T.DoubleSide}),16.4,4.6,66.9)
  paint.box(ochre,.5,1,56.5,2.2,1.6,3.4)
  paint.box(steel,.5,1.81,56.5,2.26,.07,3.46)
  for(const z of [55.32,57.68]) {
    box(steel,1.61,1,z,.04,1.28,.75)
    for(let i=0;i<8;i++) box(black,1.64,.52+i*.12,z,.08,.05,.6,turn(0,0,-.25))
  }
  for(const z of [56.2,56.5,56.8]) paint.box(0xbdbab0,1.68,.99,z,.06,.15,.1)
  box(steel,.5,.14,56.5,2.4,.28,3.6)
  box(black,1.63,1.15,56.5,.06,.7,1.1)
  for(let i=-1;i<=1;i++) glass.box(i?0x62ffb0:0xffa238,1.67,1.3,56.5+i*.3,.03,.08,.14)
  sign(scene,'CCTV  POWER',1.69,1.62,56.5,1.48,.32,'#16424b','#70ffdd').rotation.y=Math.PI/2
  beam(steel,-.25,1.8,55.08,-.25,2.9,55.08,.07)
  paint.shape(drum,black,-.25,2.4,55.08,.13,.55,.13)
  for(const [x,z] of [[4,63.2],[2,48.2]]) beam(black,.9,.04,x>3?58.2:54.8,x,.04,z,.04)
  beam(black,1.2,.04,58.2,20,.04,63.1,.04)
  const fumes=cloud(0x2a2622,.35)
  const lamp=group(scene,19.5,8.6,58.6)
  lamp.rotation.order='YXZ'
  const cone=new T.ConeGeometry(3.4,30,32,1,true).translate(0,-15,0).rotateX(Math.PI/2)
  mesh(lamp,cone,shaft(0xffe6ac,.25))
  glow(lamp,0,0,-.2,0xfff0c4,3.4)

  // Truck yard: tents, the open cargo and a fuel bowser.
  const prism=new T.CylinderGeometry(1,1,1,3)
  for(const z of [36,43]) {
    canvas.shape(prism,0xb1a076,19,2.3/3,z,4/1.732,4.6,2.3/1.5,turn(0,-Math.PI/2))
    box(0x2b261d,19,.78,z+2.31,1,1.56,.04)
    for(const side of [-1,1]) {
      canvas.box(0x776548,19+side*.53,.77,z+2.34,.1,1.54,.09)
      for(const seam of [-2.27,0,2.27]) {
        box(0x5c5038,19+side,1.16,z+seam,.055,3.06,.08,turn(0,0,side*.716))
      }
    }
    // The ropes follow the slopes, so the door and the path between the tents stay free.
    for(const side of [-1,1]) for(const out of [-1,1]) {
      beam(0x5c5038,19,2.3,z+side*2.3,19+out*2.2,.04,z+side*2.75,.014)
      beam(steel,19+out*2.17,.16,z+side*2.73,19+out*2.24,-.05,z+side*2.78,.022)
    }
    glow(scene,19,.9,z+2.5,0xffa14a,1.8).material.opacity=.45
  }
  // The open crate has walls, a foam bed and three missiles on wooden cradles.
  for(const side of [-1,1]) {
    paint.box(olive,8+side*.97,.35,25,.06,.7,1.4)
    paint.box(olive,8,.35,25+side*.67,1.88,.7,.06)
    paint.box(0x48512f,8,.66,25+side*.72,2.04,.08,.05)
    for(const x of [-.62,.62]) box(steel,8+x,.36,25+side*.71,.07,.7,.04)
    for(const x of [-.32,.32]) box(0xb7bdb8,8+x,.56,25+side*.725,.13,.17,.05)
    wood.box(0xd9b98c,8+side*.48,.34,25,.09,.12,1.26)
  }
  box(0x1d201d,8,.15,25,1.88,.28,1.28)
  for(let i=-1;i<=1;i++) {
    const z=25+i*.41
    b.shape(round,0x7c8a78,7.86,.5,z,.115,1.2,.115,turn(0,0,Math.PI/2))
    b.shape(round,0xc9a23a,8.36,.5,z,.118,.05,.118,turn(0,0,Math.PI/2))
    b.shape(new T.ConeGeometry(1,1,14),0xb5321c,8.64,.5,z,.115,.36,.115,turn(0,0,-Math.PI/2))
    for(const a of [.25,.75]) box(0x566052,7.38,.5,z,.2,.014,.37,turn(0,a*Math.PI))
  }
  // The lid leans back on its hinge. Two stays hold it.
  paint.box(0x48512f,8,1.05,24.2,2,.74,.05,turn(0,-.22))
  for(const x of [-.72,0,.72]) box(steel,8+x,1.05,24.235,.07,.7,.03,turn(0,-.22))
  for(const x of [-.94,.94]) beam(steel,8+x,.72,24.8,8+x,1.3,24.18,.014)
  // Lab 9 sends its tape reels in a padded alloy case.
  for(const side of [-1,1]) {
    paint.box(0xaab3b5,9.6+side*.435,.3,25.3,.03,.6,.7)
    paint.box(0xaab3b5,9.6,.3,25.3+side*.335,.84,.6,.03)
    for(const end of [-1,1]) box(steel,9.6+side*.43,.3,25.3+end*.33,.06,.62,.06)
    b.shape(round,0x3a2a20,9.6+side*.205,.53,25.3,.165,.05,.165)
    b.shape(round,0xc3c9c6,9.6+side*.205,.56,25.3,.19,.014,.19)
    for(let i=0;i<4;i++) {
      const a=i*2.094,r=i<3?.105:0
      b.shape(drum,0x1a1d1e,9.6+side*.205+Math.cos(a)*r,.569,25.3+Math.sin(a)*r,i<3?.042:.03,.012,i<3?.042:.03)
    }
  }
  box(0x1d201d,9.6,.26,25.3,.84,.5,.64)
  paint.box(0xaab3b5,9.6,.86,24.86,.9,.6,.04,turn(0,-.24))
  box(0x1d201d,9.6,.86,24.885,.8,.5,.02,turn(0,-.24))
  sign(scene,'LAB 9  /  FRAGILE',9.6,.3,25.66,.84,.3,'#d9d2bd','#3a2a1e')
  // Inset the tank and axle ends on the rock side of the chassis.
  paint.shape(round,0xa6aca4,19.57,1.64,21,.86,4.4,.86,turn(0,Math.PI/2))
  for(const z of [19,20.3,21.7,23]) paint.shape(round,steel,19.57,1.64,z,.89,.085,.89,turn(0,Math.PI/2))
  for(const z of [18.8,23.2]) paint.shape(round,0x939a92,19.57,1.64,z,.81,.12,.81,turn(0,Math.PI/2))
  paint.shape(drum,steel,19.57,2.5,21,.27,.12,.27)
  box(steel,19.57,.57,21,1.28,.22,4.8)
  for(const z of [19.4,22.6]) box(steel,19.57,.76,z,1.18,.26,.32)
  for(const z of [19.4,22.6]) for(const side of [-1,1]) {
    b.shape(round,0x17191a,19.57+side*.64,.42,z,.42,.22,.42,turn(0,0,Math.PI/2))
    b.shape(round,0x7d868a,19.57+side*.75,.42,z,.23,.02,.23,turn(0,0,Math.PI/2))
    b.shape(drum,steel,19.57+side*.765,.42,z,.08,.05,.08,turn(0,0,Math.PI/2))
    box(steel,19.57+side*.7,.9,z,.3,.04,1.06)
  }
  // Drain valve, hose box and a ladder to the filler cap.
  paint.box(0x8f3a22,18.86,.44,21.9,.3,.3,.7)
  beam(0xb7bdb8,18.9,.84,20.3,18.9,.5,20.3,.04)
  b.shape(drum,0xb5321c,18.86,.6,20.3,.09,.03,.09,turn(0,0,Math.PI/2))
  // The rails follow the side of the tank to the top.
  const rail=[[18.62,.62],...[0,.35,.7,1.05,1.4].map(a=>[19.57-.94*Math.cos(a),1.64+.94*Math.sin(a)])]
  for(const z of [22.25,22.55]) for(let i=1;i<rail.length;i++) beam(steel,...rail[i-1],z,...rail[i],z,.018)
  for(const [x,y] of [[18.62,.72],[18.62,1.02],[18.62,1.32],...rail.slice(1)]) beam(steel,x,y,22.25,x,y,22.55,.014)
  paint.box(steel,18.67,1.64,21,.08,.66,1.58)
  sign(scene,'FUEL',18.62,1.64,21,1.5,.6,'#b5321c').rotation.y=-Math.PI/2
  for(const [x,z,c,r] of [[21.6,24.78,rust,.3],[22.4,24.98,0x4f6a78,.3],[21.9,25.5,rust,.3],[-3,28,0x3b3f41,.36]]) {
    paint.shape(drum,c,x,.45,z,r,.9,r)
    for(const y of [.04,.31,.61,.9]) paint.shape(drum,steel,x,y,z,r+.016,.03,r+.016)
    paint.shape(drum,black,x+.14,.92,z,.047,.03,.047)
  }
  const embers=glow(scene,-3,1.1,28,0xff8a2e,2.4)
  for(const [x,z] of [[-4.2,28.5],[-2.2,29.1],[-2.6,26.9]]) wood.box(0xffdcac,x,.2,z,.45,.4,.45,turn(x))

  // Compound gate.
  for(const x of [-.2,8.2]) box(steel,x,3.1,4,.4,6.2,.4)
  box(steel,4,6.1,4,8.8,.5,.3)
  for(let x=0;x<8;x+=1.6) beam(steel,x,5.3,4,x+.8,5.9,4,.04)
  box(steel,4,5.3,4,8.4,.1,.1)
  sign(scene,'IRON VALLEY MINE   No. 3',4,6.1,4.17,7.6,.46,'#3a2418','#e9c38f')

  // Hoist house, headframe and the ore belt.
  wood.box(0xffdbb5,-8,1.9,-3,6,3.8,5)
  for(const x of [-11,-5]) for(const z of [-5.5,-.5]) box(steel,x,1.9,z,.2,3.8,.2)
  for(const y of [.21,3.65]) box(steel,-8,y,-3,6.09,.15,5.09)
  for(const y of [1.85,2.75]) box(black,-8,y,-.42,1.85,.1,.16)
  for(const x of [-8.84,-8,-7.16]) box(steel,x,2.3,-.43,.08,.85,.1)
  box(black,-8,3.88,-3,6.6,.16,5.6)
  glass.shape(splitWindow(0xffc888),null,-8,2.3,-.47,1.6,.8,.05)
  paint.box(0x454e50,-4.55,.65,-3,.7,1.3,1.6)
  paint.box(black,-4.19,1.16,-3,.12,.51,1.24,turn(0,0,.3))
  for(let i=0;i<6;i++) {
    box(black,-4.185,.24+i*.085,-3,.055,.035,1.13)
    glass.box(i===5?0xff6633:0xffbf55,-4.11,.9,-3.45+i*.18,.07,.065,.08)
  }
  // Two states share one image: the lower half is the released hatch.
  const status=texture(512,ctx=>{
    ctx.textBaseline='middle'
    for(const [y,lamp,word] of [[0,'#ffb04a','LOCKED'],[176,'#5dffc4','OPEN']]) {
      ctx.fillStyle='#06201d'
      ctx.fillRect(0,y,512,176)
      ctx.strokeStyle='#1d5a50'
      for(let x=16;x<512;x+=32) ctx.strokeRect(x,y+8,.5,160)
      ctx.fillStyle=ctx.strokeStyle='#5dffc4'
      ctx.font='bold 38px sans-serif'
      ctx.fillText('VENT 3',26,y+36)
      ctx.font='22px sans-serif'
      ctx.fillText('SHAFT  -212 m',26,y+78)
      ctx.fillText('FAN  84 %',26,y+110)
      ctx.lineWidth=3
      ctx.strokeRect(26,y+132,200,20)
      ctx.fillRect(30,y+136,y?192:58,12)
      ctx.fillStyle=ctx.strokeStyle=lamp
      ctx.strokeRect(262,y+22,226,130)
      ctx.font='22px sans-serif'
      ctx.fillText('HATCH',284,y+52)
      ctx.font='bold 48px sans-serif'
      ctx.fillText(word,284,y+104,184)
    }
    ctx.fillStyle='#0004'
    for(let y=0;y<352;y+=4) ctx.fillRect(0,y,512,1.5)
  },352)
  status.repeat.y=.5
  mesh(scene,new T.PlaneGeometry(1.04,.37).rotateY(Math.PI/2).rotateZ(.3),new T.MeshBasicMaterial({map:status}),-4.122,1.182,-3)
  const ready=glow(scene,-3.8,1.3,-3,0x3dffc0,1.1)
  ready.material.opacity=.45
  sign(scene,'HOIST  /  VENT 3',-4.97,2.5,-3,2.2,.42,'#16424b','#70ffdd').rotation.y=Math.PI/2
  const winch=group(scene,-6,1,-6.6),spool=batch(winch)
  spool.shape(drum,0x51585c,0,0,0,.72,2,.72,turn(0,0,Math.PI/2))
  for(const x of [-1,1]) {
    spool.shape(drum,rust,x,0,0,.95,.08,.95,turn(0,0,Math.PI/2))
    for(let i=0;i<4;i++) spool.box(black,x*1.06,Math.sin(i*1.57)*.6,Math.cos(i*1.57)*.6,.04,.18,.18)
  }
  spool.finish()
  for(const x of [-7.1,-4.9]) box(steel,x,.6,-6.6,.14,1.2,1.5)
  for(const [x,z] of [[-8,-18],[-4,-18],[-8,-14],[-4,-14]]) {
    box(steel,x,8.5,z,.36,17,.36)
    const u=x===-8?-4:-8,v=z===-18?-14:-18
    for(let y=0;y<16;y+=4) {
      beam(0x5c4a3c,x,y,z,u,y+4,z,.06)
      beam(0x5c4a3c,x,y,z,x,y+4,v,.06)
      box(steel,(x+u)/2,y+4,z,4,.14,.14)
      box(steel,x,y+4,(z+v)/2,.14,.14,4)
    }
  }
  for(const x of [-7.6,-4.4]) {
    beam(steel,x,17,-14,x,0,-8.8,.2)
    beam(steel,x,8.5,-11.4,x,8.5,-14,.08)
    box(steel,x+Math.sign(x+6)*-.35,18.2,-16,.16,2,1.2)
  }
  // Hoist ropes climb from the drum, pass over the sheaves and drop down the shaft.
  for(const x of [-6.7,-5.3]) {
    beam(black,x,1.7,-6.6,x,20.2,-15.3,.03)
    beam(black,x,18.9,-17.5,x,1.1,-17.5,.03)
  }
  beam(steel,-7.6,5,-10.4,-4.4,5,-10.4,.08)
  for(const z of [-16.75,-15.25]) box(steel,-6,17.25,z,4.3,.3,.25)
  cement.box(0x8d8478,-6,.55,-16,3.4,1.1,3.4)
  box(black,-6,1.11,-16,2.7,.03,2.7)
  lights.push(glow(scene,-6,20.4,-16,0xff3617,3.4))
  const sheaves=group(scene,-6,18.9,-16),wheel=batch(sheaves)
  for(const x of [-.7,.7]) {
    wheel.shape(new T.TorusGeometry(1.5,.09,6,22),0x2a2f33,x,0,0,1,1,1,turn(Math.PI/2))
    for(let i=0;i<3;i++) wheel.box(rust,x,0,0,.07,2.9,.11,turn(0,i*Math.PI/3))
  }
  wheel.beam(steel,-1.2,0,0,1.2,0,0,.1)
  wheel.finish()
  const slope=Math.atan2(5.6,13.9)
  box(0x1b1d1f,4.35,4.8,-16,15,.12,1.2,turn(0,0,slope))
  for(const side of [-1,1]) {
    box(ochre,4.35,5.05,-16+side*.66,15,.3,.06,turn(0,0,slope))
    for(const x of [1,5,9]) beam(steel,x,0,-16+side*.8,x,2.85+x*.403,-16+side*.55,.07)
  }
  for(const x of [1,5,9]) box(steel,x,2.8+x*.403,-16,.12,.12,1.5)
  oxide.box(0xe7d2b7,-2.4,1.4,-16,2.4,2.8,1.8)
  oxide.box(0xe7d2b7,11.6,7.9,-16,1.6,1.4,1.6)
  oxide.box(0xe7d2b7,13.5,5.2,-16,4,2.8,4)
  b.shape(new T.CylinderGeometry(2.8,.7,1.8,4),0x5a3b2a,13.5,2.9,-16,1,1,1,turn(Math.PI/4))
  for(const y of [3.86,6.52]) box(steel,13.5,y,-16,4.16,.14,4.16)
  for(const x of [11.52,12.84,14.16,15.48]) for(const z of [-14,-18]) box(steel,x,5.2,z,.1,2.68,.1)
  for(const a of [-1,1]) for(const c of [-1,1]) beam(steel,13.5+a*1.85,0,-16+c*1.85,13.5+a*1.85,3.9,-16+c*1.85,.09)
  const lumps=group(scene,-2.6,2.05,-16),chunk=batch(lumps)
  lumps.rotation.z=slope
  for(let i=0;i<10;i++) chunk.stone(i%3?ore:0x74503d,i*1.5+.3,.17,Math.sin(i*5)*.25,.3+i%2*.08,.17,.26,turn(i))
  chunk.finish().castShadow=false
  // Narrow rails run from the sealed portal to the loaded tubs.
  for(const side of [-1,1]) box(0x4a4e50,2+side*.45,.09,-21.6,.07,.1,19.4)
  for(let z=-31;z<-12;z+=.8) wood.box(0xbc9c7a,2,.04,z,1.5,.07,.2)
  for(const z of [-21,-18.6]) {
    oxide.box(0xceb198,2,.85,z,1.3,.8,2)
    box(steel,2,.4,z,1.04,.14,1.7)
    for(const side of [-1,1]) for(const end of [-1,1]) b.shape(drum,black,2+side*.5,.22,z+end*.6,.22,.1,.22,turn(0,0,Math.PI/2))
    for(let i=0;i<4;i++) b.stone(ore,2+Math.sin(i*4+z)*.3,1.28,z-.6+i*.4,.4,.24,.36,turn(i))
  }
  for(const x of [-2,6]) cement.box(0x9a8f80,x,2.7,-31.2,1.3,5.4,1.6)
  cement.box(0x9a8f80,2,5.6,-31.2,9.6,1.5,1.9)
  for(const side of [-1,1]) {
    // The gates close the frame in front of the rock face.
    paint.box(0x8f9798,2+side*1.69,2.42,-30.47,3.34,4.84,.12)
    for(const y of [1.02,2.42,3.82]) box(steel,2+side*1.69,y,-30.4,3.3,.16,.08)
    for(const x of [.12,3.26]) box(steel,2+side*x,2.42,-30.39,.14,4.8,.08)
    beam(steel,2+side*.12,1.1,-30.41,2+side*3.26,2.34,-30.41,.045)
    beam(steel,2+side*.12,2.5,-30.41,2+side*3.26,3.74,-30.41,.045)
    for(let i=0;i<5;i++) box(i%2?black:0xd9a520,2+side*(.35+i*.67),.35,-30.35,.67,.6,.05)
    lights.push(glow(scene,2+side*4.3,4.5,-29.9,0xff3617,2.6))
  }
  glass.box(0xffb45c,2,2.4,-30.4,.05,4.7,.04)
  sign(scene,'SHAFT 3   /   NO ENTRY',2,5.6,-30.24,6.6,.8,'#3a2418','#e9c38f')

  // Vent stack: the way in.
  cement.shape(round,0xb7afa2,-25,.6,-31,1.5,1.2,1.5)
  // Cut the throat out of the casing so the vanes can turn behind the guard.
  const casing=new T.Shape()
  casing.moveTo(-1.3,-.8).lineTo(1.3,-.8).lineTo(1.3,1.6).lineTo(-1.3,1.6)
  casing.holes.push(new T.Path().absarc(0,0,.72,0,Math.PI*2))
  paint.box(0x59626a,-25,2.4,-31.12,2.6,2.4,2.36)
  paint.shape(new T.ExtrudeGeometry(casing,{depth:.24,curveSegments:16,bevelEnabled:false}),0x59626a,-25,2,-29.94,1,1,1)
  box(black,-25,3.65,-31,2.9,.1,2.9)
  const throat=lathe(T,[[.738,-.26],[.127,-.26],[.104,-.07],[0,-.048]],16)
  b.shape(throat,black,-25,2,-29.66,1,1,1,turn(0,Math.PI/2))
  const grille=new T.BoxGeometry(2,.049,.038,3),bars=grille.attributes.position
  for(let i=0;i<bars.count;i++) {
    const x=bars.getX(i),end=Math.abs(x)===1
    bars.setXYZ(i,Math.sign(x)*(end?.8:.74),bars.getY(i),bars.getZ(i)-(end?.106:0))
  }
  grille.computeVertexNormals()
  for(let i=0;i<5;i++) paint.shape(grille,0x85919a,-25,1.4+i*.3,-29.62,1,1,1)
  sign(scene,'VENT 3',-25,3.18,-29.68,1.4,.44,'#2c3438','#e9c38f')
  // The hatch slides along its rails when the hoist house releases it.
  box(0x050708,-23.5,.62,-31,.1,.92,.84)
  for(const y of [.12,1.13]) paint.box(0x525b65,-23.49,y,-30.62,.23,.08,1.75)
  for(const z of [-31.46,-30.54]) paint.box(0x47515a,-23.52,.62,z,.18,.94,.08)
  for(const y of [.32,.56,.8]) box(0x59626a,-23.438,y,-31,.024,.03,.86)
  const hatch=group(scene,-23.4,.62,-31),leaf=batch(hatch)
  leaf.box(0x326c58,0,0,0,.048,.93,.88)
  const lip=new T.Shape()
  lip.moveTo(-.4,-.4).lineTo(.4,-.4).lineTo(.4,.4).lineTo(-.4,.4)
  lip.holes.push(new T.Path().moveTo(-.32,-.32).lineTo(-.32,.32).lineTo(.32,.32).lineTo(.32,-.32))
  leaf.shape(new T.ExtrudeGeometry(lip,{depth:.013,bevelThickness:.009,bevelSize:.012,bevelSegments:1}),0x2b5145,.031,0,0,1,1,1,turn(Math.PI/2))
  leaf.shape(new T.TorusGeometry(.15,.018,6,28),0xc49a4a,.065,0,0,1,1,1,turn(Math.PI/2))
  const handle=lathe(T,[[.014,-.15],[.014,-.05],[.043,-.025],[.043,.025],[.014,.05],[.014,.15]],8)
  leaf.shape(handle,0xbd9042,.064,0,0,1,1,1,turn(0,Math.PI/2))
  leaf.finish()
  const fan=group(scene,-25,2,-29.66),blades=batch(fan)
  const blade=vane(T,[[.091,0,.019,.008],[.36,.028,.078,.035],[.64,.105,.102,.032]])
  for(let i=0;i<8;i++) blades.shape(blade,0x6c797d,0,0,-.145,1,1,1,turn(0,0,i*Math.PI/4))
  blades.finish().castShadow=false
  const draft=[0,1].map(()=>cloud(0xd8c2a2,.25))

  finish('planks',wood,1.2,2.15)
  finish('rust',oxide,4,1.8)
  finish('fabric',canvas,.25,1.9)
  paintMaterials.push(paint.finish(granite,1,finishes.steel).material)
  dress('steel',paintMaterials,2.1)

  return (s,t,dt)=>{
    // Rotor and tail rotor wind down over the first half minute.
    const spin=84*(1-Math.exp(-t/6))
    if(Rotor) Rotor.rotation.y=spin
    if(Fan) Fan.rotation.x=spin*1.7
    fire.intensity=22+4*Math.sin(t*11)+2*Math.sin(t*17)
    flames.forEach((f,i)=>f.material.opacity=.55+.3*Math.sin(t*(9+i*3.1)+i)+.12*Math.sin(t*23+i*2))
    vultures.forEach((bird,i)=>{
      const a=t*(.19+i*.03)+i*2.2,r=10+i*4
      bird.position.set(9+Math.cos(a)*r,24+i*3+Math.sin(t*.3+i)*1.2,133+Math.sin(a)*r)
      bird.rotation.set(0,Math.PI-a,.3+.08*Math.sin(t*1.3+i),'YXZ')
    })
    weeds.forEach((weed,i)=>{
      const u=(t*(.045+i*.012)+i*.37)%1,x=i?mix(-11,6,u):mix(1,20,u),z=i?90:128,grow=Math.min(1,u*8,(1-u)*8)
      weed.position.set(x,ground(x,z)+.45+.3*Math.abs(Math.sin(u*40)),z+Math.sin(u*9)*1.5)
      weed.rotation.z=-u*46
      weed.scale.setScalar(grow)
    })
    for(const {truck,lead,stop,dust} of convoy) {
      // Both trucks stop at the tail of the parked column, where their collision boxes wait.
      const run=Math.min(stop,lead+t*6),[x,z]=along(run-2),[u,v]=along(run),[nose,tip]=along(run+4)
      truck.position.set(u,ground(u,v),v)
      truck.rotation.y=Math.atan2(z-tip,nose-x)
      dust.forEach((d,i)=>{
        const back=4+i*2.6+(t*3+i)%1.4,size=3+i*1.5
        d.visible=run<stop
        d.position.set(u-(u-x)/2*back,.9+i*.5,v-(v-z)/2*back)
        d.scale.set(size,size,1)
      })
    }
    pump.rotation.z=t*1.3
    winch.rotation.x=t*.5
    sheaves.rotation.x=t*1.4
    lumps.position.set(-2.6+Math.cos(slope)*(t*.8%1.5),2.05+Math.sin(slope)*(t*.8%1.5),-16)
    fan.rotation.z=t*7
    draft.forEach((d,i)=>{
      const age=(t*.3+i/2)%1,size=1+age*2.4
      d.position.set(-25+age*1.5,3.9+age*5,-31)
      d.scale.set(size,size,1)
      d.material.opacity=.25*(1-age)
    })
    const size=.8+((t*.5)%1)*1.4
    fumes.position.set(-.25+((t*.5)%1)*.8,3+((t*.5)%1)*2.2,55.08)
    fumes.scale.set(size,size,1)
    fumes.visible=lamp.visible=s.stage<2
    lamp.rotation.set(-.3,Math.PI+.75*Math.sin(t*.33),0)
    embers.material.opacity=.6+.25*Math.sin(t*11)+.1*Math.sin(t*27)
    ready.visible=s.stage>3 || t%1<.6
    status.offset.y=s.stage>3?0:.5
    hatch.position.z+=((s.stage>3?-30.1:-31)-hatch.position.z)*Math.min(1,dt*2)
    const pos=cloth.attributes.position
    for(let i=0;i<pos.count;i++) pos.setZ(i,Math.sin(pos.getX(i)*3.4-t*5)*.13*pos.getX(i))
    pos.needsUpdate=true
  }
}

function drawMap(c) {
  c.lineJoin=c.lineCap='round'
  c.strokeStyle='#c9a06a55'
  c.lineWidth=3.2
  c.beginPath()
  for(const [x,z] of road) c.lineTo(x,z)
  c.stroke()
  c.strokeStyle='#6f7f8a'
  c.lineWidth=.5
  c.beginPath()
  c.moveTo(2,-31)
  c.lineTo(2,-12)
  c.stroke()
  c.fillStyle='#ff8a3a'
  c.beginPath()
  c.arc(8,132,2,0,7)
  c.fill()
}

export const canyon={
  name:'Iron Valley', id:5,
  spawn:{x:17,z:140,yaw:-.3,pitch:.02}, east, south,
  pickups:[[14.7,135.8,'medkit'],[14,122,'ammo'],[2,97,'K9'],[17.5,68,'grenade'],[10,40,'medkit'],[9,-7,'ammo']],
  time:'17:40', title:'Hard landing',
  story:'You followed the convoy south all day. At dusk its escort spotted your helicopter. The pilot put it down in Iron Valley and the rifle burned with the cabin. You have a pistol and a set of tyre tracks. Follow the trucks into the mine.',
  briefing:'The convoy went north under the stone arch. The survey post beyond it has a working radio. Cameras guard the checkpoint and their generator sits north of the fence. Pass the fence through the gate, the slot canyon in the west wall or the ledge above the east wall. Check the cargo in the truck yard. The mine gate stays shut, so release the vent hatch at the hoist house and climb into the vent in the north-west pocket.',
  transmission:'Mara • That mine is on no chart I ever flew. Find out what the trucks carry.',
  radio:'RELAY  /  K-2',
  objectives:[
    {x:-11,z:103.6,name:'Reach the survey radio',action:'Call Mara'},
    {x:2.7,z:56.5,name:'Cut camera power',action:'Stop generator'},
    {x:8,z:26.6,name:'Inspect the cargo',action:'Open crate'},
    {x:-3,z:-3,name:'Release the vent hatch',action:'Release hatch'},
    {x:-20.5,z:-27,name:'Enter the vent shaft',action:'Climb in'}
  ],
  messages:['Mara has your position','Cameras dark','Missiles, and one case of studio tape for Lab 9','Vent hatch released'],
  cameras:[{x:4,z:63.4,yaw:Math.PI},{x:20,z:63.4,yaw:Math.PI},{x:2,z:48.2,yaw:-.35}],
  cabins:[[-3,19,7,5,3.4]],
  fences:[[2.5,62,10,.25],[17.75,62,10.5,.25],[-3.25,4,6.5,.25],[12.5,4,9,.25]],
  barriers:[[5,68,4,1],[15,70,4,1],[13.5,50,5,1],[1,34,1,5],[5,-11,5,1],[-2,-26,1,4],[10,-27,4,1]],
  crates:[[4,97,1.3],[17.5,66.6,1.3],[4,49,2.6],[5.5,49,1.3],[3,40,2.6],[12.5,29,2.6],[12.5,30.5,1.3],[-6,27,1.3],
    [1,9,2.6],[2.5,9,1.3],[11,-7,2.6],[11,-5.5,1.3],[6,-21,1.3],[-21,-23.4,1.3]],
  rocks:[[2,142,4,3,2.2],[20,129,3,4,2.6],[3,126,4,4,3],[6.6,118.2,4,3,2.4],[14,110,3,3,1.8],[8.1,104.6,4,5,2.6],[-2,110,4,3,2],
    [8,100,3,3,2],[5,93,3,4,2.2],[-4,86,3,3,2],[.7,77.4,4,3,2.4],[12,76,3,4,2.2],[0,73,3,3,1.8],[-24,76,2,2,1.6],
    [-19.5,49.5,2,2,1.5],[-7,40,3,3,2],[22,22,3,4,2.4],[-6.5,8.5,2.5,2.5,2],[15,-22,4,4,2.6],[12,-25,3,3,2],[-9,-24,3,3,2.2]],
  towers:[[19.5,57.5],[13,-3]],
  trucks:[[8,20,0],[8,32,0],[18,27,0]],
  hangars:[],
  lamps:[[-6,105.5],[6.3,64],[14,46],[-1.5,24.5],[14.5,34],[14,13.5],[-1.5,-1],[9.5,-11.5],[-11,-22.5],[8,-26]],
  routes:[
    [[-7,107],[1,107],[1,102],[-6,101]], [[2,91],[3,80],[0,80],[-1,91]],
    [[9,66],[11,66],[11,70],[9,70]], [[-12,108],[-16,104],[-16,99],[-16,104]],
    [[-23,82],[-24,70],[-22,60],[-24,70]], [[3,59],[5.8,59],[5.8,52],[3,52]],
    [[27.5,66],[28,54],[27.5,60]], [[11.5,60.5],[11.5,53],[13,53],[13,60.5]],
    [[16,60],[16,54],[22,54],[22,60]], [[3,45],[3,37.5],[13,37.5],[13,45],[13,37.5],[3,37.5]],
    [[-4,26],[-4,31],[2,31],[2,26]], [[16,24],[16,16],[13,16],[13,24]],
    [[4.5,27],[11.5,27],[11.5,21],[11.5,27]], [[13,41],[15.5,39.5],[22,39.5],[15.5,39.5]],
    [[-2,23.5],[-7.5,23.5],[-7.5,14],[2,14],[2,23.5]], [[6,12],[12,12],[12,7],[6,7]],
    [[9.5,1],[16.5,1],[16.5,-7],[16.5,1]], [[2,6],[6,6],[6,2],[2,2]],
    [[-3,1],[-3,-8],[0,-8],[0,1]], [[-10,-11],[-10,-21],[-2,-22],[-10,-21]],
    [[4,-13],[10,-13],[10,-19.5],[4,-19.5]], [[0,-27],[5,-27],[5,-24],[0,-24]],
    [[2,-9.5],[8,-9.5],[8,-4],[2,-4]], [[-13,-21],[-19,-25],[-17,-29],[-13,-25]]
  ],
  extra:[...cliffs,
    ['wreck',7,131.2,4,4,2.6],['wreck',11.5,135,3.5,3,1.6],
    ['ruin',-11,101.5,6.4,.4,2.6],['ruin',-14,103,.4,3,2.2],['ruin',-9,102.3,1.6,.6,.9],['mast',-12.5,99.8,2.8,2.6,9],['pump',-3,95,2.4,2.4,9],['tank',-6.5,94.5,2.4,2.4,1.1],
    ['hut',15,65,3,3,2.7],['boom',13,62.7,.6,.4,1.2],['genset',.5,56.5,2.2,3.4,1.8],
    ['tent',19,36,4,4.6,2.2],['tent',19,43,4,4.6,2.2],['cargo',8,25,2,1.4,.7],['cargo',9.6,25.3,.9,.7,.6],
    ['lorry',8.3,46,3.4,8,3.7],['lorry',8.6,55.2,3.4,8,3.7],['bowser',20,21,2.4,5,2.6],['drums',22,25,1.5,1.5,.9],['drum',-3,28,.8,.8,.9],
    ['post',-.2,4,.5,.5,6.2],['post',8.2,4,.5,.5,6.2],
    ['shed',-8,-3,6,5,3.8],['console',-4.55,-3,.7,1.6,1.3],['winch',-6,-6.6,2.4,1.9,1.9],
    ['leg',-8,-18,.5,.5,17],['leg',-4,-18,.5,.5,17],['leg',-8,-14,.5,.5,17],['leg',-4,-14,.5,.5,17],
    ['leg',-7.6,-8.9,.5,.6,2],['leg',-4.4,-8.9,.5,.6,2],['collar',-6,-16,3.4,3.4,1.1],
    ['belt',-2.4,-16,2.4,1.8,2.8],['leg',1,-16,.4,1.8,3.5],['leg',5,-16,.4,1.8,5],['leg',9,-16,.4,1.8,6.7],['bin',13.5,-16,4,4,6.6],
    ['tub',2,-19.8,1.4,4.5,1.4],['vent',-25,-31,3,3,3.6]],
  roofs:[[13.5,121,17,5,8.6,14.2],[-11,103.3,6.8,3.9,2.7,3]],
  ground, drawMap, build
}
