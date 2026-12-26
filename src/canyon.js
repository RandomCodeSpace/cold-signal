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

// The bands are paint on one arm. Separate boxes leave slits of sky as the player moves.
function boom(T,bevel) {
  const step=Math.hypot(.34,.72),g=bevel(7*step+.02,.12,.1,.01,7).toNonIndexed()
  const p=g.attributes.position,colors=[]
  for(let i=0;i<p.count;i+=3) {
    const x=(p.getX(i)+p.getX(i+1)+p.getX(i+2))/3
    const paint=new T.Color(Math.min(3,Math.round(Math.abs(x)/step))%2?0xb5321c:0xd9d4c4)
    for(let j=0;j<3;j++) paint.toArray(colors,3*(i+j))
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  return g
}

// Keep the cloth length fixed along each row, from the pole to the free edge.
function waveFlag(cloth,t) {
  const {position:p,uv,color}=cloth.attributes
  for(let i=0;i<p.count;i++) {
    const u=uv.getX(i),v=uv.getY(i)-.5,arc=u*(1.54-.54*u),phase=5.8*arc-5*t
    const y=v+u*(.048*Math.sin(phase)-.12)
    const z=arc*(.17*Math.sin(phase+.7*v)+.036*Math.sin(12*arc-3.1*t-1.7*v))
    const step=u?Math.sqrt(Math.max(0,(1.7/14)**2-(z-p.getZ(i-1))**2-(y-p.getY(i-1))**2)):0
    p.setXYZ(i,u?p.getX(i-1)+step:.02,y,z)
    // Transmitted light is weaker where the cloth turns edge-on.
    const thru=u?step*14/1.7:.74
    const red=(.2+.88*thru*thru)*(.89+.16*Math.sin(phase+v))
    color.setXYZ(i,red,red,red)
  }
  p.needsUpdate=color.needsUpdate=true
  cloth.computeVertexNormals()
}

// The seams and guy ropes hold the sailcloth taut. It dips between the poles.
function flysheet(T) {
  const roof=new T.PlaneGeometry(4,4.6,12,8),p=roof.attributes.position,colors=[]
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),z=-p.getY(i),u=Math.abs(x)/2,v=z/2.3
    const sag=(1-v*v)*.04,fold=Math.sin(Math.PI*u)*Math.sin(Math.PI*v)
    const y=2.22-(2.244*u+sag*(1-u))-.094*fold*fold
    p.setXYZ(i,x,y,z)
    new T.Color(0xb1a076).multiplyScalar(1-.4*u**6-.14*fold).toArray(colors,3*i)
  }
  roof.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  roof.computeVertexNormals()
  return roof
}

// The gable is pulled tight at the corners. Each fold runs from the skirt to the ridge.
function gable(T) {
  const cloth=new T.PlaneGeometry(4,1,16,3),p=cloth.attributes.position,colors=[]
  for(let i=0;i<p.count;i++) {
    const u=p.getX(i)/2,v=p.getY(i)+.5,fall=(1-v)*(1-u*u)
    const crease=Math.sin(22*u+v)*.6+Math.cos(8*u)*.4
    p.setXYZ(i,2*u*(1-.995*v),2.244*v-.024,-fall*(.042+.039*crease))
    new T.Color(0xaa976d).multiplyScalar((.69+.6*v)*(1+.22*crease*fall)).toArray(colors,3*i)
  }
  cloth.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  cloth.computeVertexNormals()
  return cloth
}

function doorFlap(T) {
  const cloth=new T.PlaneGeometry(.995,1.58,12,4),p=cloth.attributes.position,colors=[]
  for(let i=0;i<p.count;i++) {
    const u=p.getX(i),v=.5+p.getY(i)/1.58
    const fold=Math.sin(24*u+v)*(.95-.6*v)
    p.setZ(i,.013*fold-.012*Math.exp(-u*u*70))
    new T.Color(0x54432c).multiplyScalar(.54+.31*v+.16*fold+.16*Math.abs(u)).toArray(colors,3*i)
  }
  cloth.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  cloth.computeVertexNormals()
  return cloth
}

// Each roof slope takes three metres of cloth over a two-metre span.
// Use one weave across the ridge, even where a fold changes the steepest axis.
function weave({position:p,normal,uv}) {
  for(let i=0;i<p.count;i++) {
    if(Math.abs(normal.getZ(i))<.5) uv.setXY(i,p.getX(i)*1.5/.4,-p.getZ(i)/.4)
  }
}

// The three openings show the wound tape under the thin metal flange.
function reel(T) {
  const plate=new T.Shape(),centre=new T.Path()
  plate.absarc(0,0,.19,0,2*Math.PI)
  centre.absarc(0,0,.021,0,2*Math.PI)
  plate.holes.push(centre)
  for(let i=0;i<3;i++) {
    const a=i*2*Math.PI/3,hole=[]
    for(const [r,b] of [[.062,-.26],[.146,-.36],[.156,-.31],[.163,0],[.156,.31],[.146,.36],[.062,.26],[.056,0]]) {
      hole.push(new T.Vector2(r*Math.cos(a+b),r*Math.sin(a+b)))
    }
    plate.holes.push(new T.Path(hole))
  }
  return new T.ExtrudeGeometry(plate,{depth:.006,bevelEnabled:false,curveSegments:16}).rotateX(-Math.PI/2)
}

// Turn the tank heads, wheel hubs and drum hoops from their cross sections.
// A narrow dark line at the shoulder separates the rolled edge from the plate.
function rolled(T,rows,steps) {
  const geo=lathe(T,rows,steps),p=geo.attributes.position,colors=[]
  // A ring of radius zero at the axle needs one triangle per step, not two.
  const idx=geo.index.array,indices=[]
  for(let i=0;i<idx.length;i+=6) {
    if(rows[idx[i]%rows.length][0]) indices.push(idx[i],idx[i+1],idx[i+2])
    if(rows[idx[i+3]%rows.length][0]) indices.push(idx[i+3],idx[i+4],idx[i+5])
  }
  geo.setIndex(indices)
  const shades=rows.map(([,,tint,light=1])=>new T.Color(tint).multiplyScalar(light))
  for(let i=0;i<p.count;i++) shades[i%rows.length].toArray(colors,i*3)
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  return geo
}

// Horizontal sections let a casing turn in at the rim or step back below the top.
function folded(T,rows) {
  const n=rows.length-1,skin=new T.BoxGeometry(2,n,2,1,n).toNonIndexed()
  const p=skin.attributes.position,colors=[],pigment=new T.Color()
  for(let i=0;i<p.count;i++) {
    const [y,w,d,tint]=rows[p.getY(i)+n/2]
    p.setXYZ(i,p.getX(i)*w/2,y,p.getZ(i)*d/2)
    pigment.set(tint).toArray(colors,3*i)
  }
  skin.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  skin.computeVertexNormals()
  return skin
}

function fuelTank(T) {
  const zinc=0xadb4b0,edge=0x414952
  const end=[[0,2.47,zinc,.81],[.63,2.37,zinc],[.8,2.26,zinc,.76],[.86,2.09,zinc,.69]]
  const rows=end.slice()
  for(const z of [2,.7]) rows.push([.86,z+.06,zinc,.93],[.888,z+.04,edge,1.66],[.888,z-.04,edge],[.86,z-.06,zinc,.67])
  rows.push([.86,0,zinc,1.15])
  const body=rolled(T,[...rows.slice(0,-1).map(([r,z,c,k])=>[r,-z,c,k]),...rows.reverse()],24)
  const {position:p,normal:n,color}=body.attributes
  for(let i=0;i<p.count;i++) {
    // Keep room between the rock and the handrail on the other side.
    const x=p.getX(i),u=p.getZ(i),v=p.getY(i)
    const shade=(.96-.39*u)*(.94+.13*Math.sin(4*x+v*5))
    color.setXYZ(i,color.getX(i)*shade,color.getY(i)*shade,color.getZ(i)*shade)
    if(x<0) {
      p.setX(i,x*.814)
      n.setX(i,n.getX(i)/.814)
    }
  }
  body.normalizeNormals()
  return body
}

function drumShell(T,c,hot) {
  const iron=0x5b5f61
  return rolled(T,[
    [1.01,0,iron,.33],[1.04,.028,iron,1.55],[1,.054,c,.64],
    [1,.283,c,.84],[1.054,.31,iron,1.65],[1,.335,c,.81],
    [1,.58,c,1.29],[1.054,.61,iron,1.77],[1,.635,c,.96],
    [1,.858,c,1.36],[1.04,.88,iron,.85],[1.032,.902,iron,2.45],
    [.98,.908,hot?0xb86338:iron,1.6],[.946,.879,iron,.36],
    [.866,hot?.72:.872,hot?0x581e09:iron,.97],[0,hot?.72:.872,hot?0xff861e:c,hot?2:.86]
  ],hot?20:18)
}

function build({scene,T,bevel,faceLamp,mounted,shaded,shaft,splitWindow,panelGlow,b,stone:rock,metal,glass,cement,field,glow,group,mesh,sign,batch,tower,texture,rng,lights,granite,sun,ambient}) {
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
    return model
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
  // The canvas still has the terrain transform, in metres. Shade the small feet in the same map.
  const shadeMap=land?.material.aoMap.image.getContext('2d')
  function contact(x,z,w,d) {
    if(!shadeMap) return
    shadeMap.fillStyle='#f006'
    for(let i=0;i<4;i++) {
      shadeMap.beginPath()
      shadeMap.ellipse(x,z,w+i*.062,d+i*.062,0,0,Math.PI*2)
      shadeMap.fill()
    }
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
  const decal={transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}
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

  // The broken wall and both steel braces bear on the underside of the lean-to.
  const wall=(w,h,d)=>shaded(bevel(w,h,d,.019),0xc19a74,(x,y,z)=>.85+y*.15+z*.26-.105*Math.cos(3*x+z))
  cement.shape(wall(6.4,2.6,.4),null,-11,1.3,101.5,1,1,1)
  const crown=wall(2,.352,.4),crownEdge=crown.attributes.position
  for(let i=0;i<crownEdge.count;i++) if(crownEdge.getY(i)>0) crownEdge.setY(i,crownEdge.getY(i)-.07*crownEdge.getZ(i))
  crown.computeVertexNormals()
  cement.shape(crown,null,-13.2,2.776,101.5,1,1,1)
  cement.shape(wall(.4,2.2,3),null,-14,1.1,103,1,1,1)
  const canopy=new T.BoxGeometry(6.8,.014,3.9,136),sheet=canopy.attributes.position
  for(let i=0;i<sheet.count;i++) {
    const x=sheet.getX(i),z=sheet.getZ(i)
    sheet.setY(i,sheet.getY(i)-.07*z+.018*Math.cos(10*Math.PI*x))
  }
  canopy.computeVertexNormals()
  // The cut edge corrodes first. The zinc inside the folds stays pale.
  const patina=[],zinc=new T.Color(0xb8bebe),oxideEdge=new T.Color(0x9c5736)
  for(let i=0;i<sheet.count;i++) {
    const x=sheet.getX(i),z=sheet.getZ(i),edge=.56+.31*Math.sin(5*x)+.1*Math.cos(17*x)
    const stain=clamp((z-1)*edge,0,1)
    zinc.clone().lerp(oxideEdge,stain).multiplyScalar(.85+.15*z-.23*Math.cos(10*Math.PI*x)).toArray(patina,3*i)
  }
  canopy.setAttribute('color',new T.Float32BufferAttribute(patina,3))
  paint.shape(canopy,null,-11,2.85,103.3,1,1,1)
  const prop=shaded(bevel(.085,3.185,.085,.009),steel,(x,y,z)=>.87-y*.12-x*2-z*5)
  // Mitre the two braces against the folds. The sheet has a vertex every 50 mm.
  const propAngle=Math.atan2(2.92,1.274),propTip=prop.attributes.position
  for(let i=0;i<propTip.count;i++) {
    const x=propTip.getX(i),y=propTip.getY(i),z=propTip.getZ(i)
    if(y<0) {
      propTip.setX(i,x*1.35)
      continue
    }
    const top=2.843+.07*.16+.018*(1-20*Math.abs(x))
    const reach=(top-2.137+z*(Math.sin(propAngle)-.07*Math.cos(propAngle)))/(Math.cos(propAngle)+.07*Math.sin(propAngle))
    propTip.setY(i,reach+(y-3.185/2))
  }
  prop.computeVertexNormals()
  for(const x of [-13.6,-8.4]) b.shape(prop,null,x,2.137,103.14,1,1,1,turn(0,propAngle))
  const table=folded(T,[
    [0,1.548,.55,0x997554],[.064,1.548,.55,0xb39a72],[.073,1.576,.58,0xffd39e],
    [.813,1.576,.58,0xe0b790],[.83,1.555,.56,0x8c6a54],[.845,1.606,.61,0xaf8868],
    [.893,1.606,.61,0xffdea8],[.9,1.586,.59,0xffe9c4]
  ])
  wood.shape(table,null,-9,0,102.3,1,1,1)
  mounted(sign(scene,'SURVEY  POST  K-2',-12.2,2.05,101.72,2.9,.5,'#5a3a22','#f0d6a8'),.022)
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
  const hut=shaded(bevel(3,2.7,3,.023,4),0xffe0bd,(x,y)=>.84+.11*y-.091*Math.cos(4*x))
  wood.shape(hut,null,15,1.35,65,1,1,1)
  for(const x of [13.515,16.485]) for(const z of [63.515,66.485]) box(steel,x,1.35,z,.088,2.7,.088)
  for(const y of [1.3,2.1]) box(steel,13.495,y,65,.05,.08,1.8)
  for(const z of [64.22,65,65.78]) box(steel,13.495,1.7,z,.046,.75,.07)
  b.shape(bevel(3.5,.16,3.5,.024),black,15,2.778,65,1,1,1)
  glass.shape(splitWindow(0xf5b676),null,13.486,1.7,65,1.5,.74,.02,turn(-Math.PI/2))
  panelGlow(scene,13.462,1.7,65,2.2,1.3,0xffa450,.21).rotation.y=-Math.PI/2
  b.shape(bevel(.36,1.2,.36,.022),steel,12.9,.6,62.7,1,1,1)
  paint.shape(boom(T,bevel),null,11.71,3.46,62.7,1,1,1,turn(0,0,-Math.atan2(.72,.34)))
  b.shape(bevel(.27,.5,.32,.028),black,13.17,.95,62.7,1,1,1)
  mounted(sign(scene,'HALT  /  POST 3',17,1.65,62.16,2.8,.7,'#8f2f1a'),.11)
  b.shape(new T.CylinderGeometry(.03,.045,5.21,10),steel,16.4,2.595,66.9,1,1,1)
  const cloth=new T.PlaneGeometry(1.7,1,14,4)
  cloth.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(cloth.attributes.position.count*3),3))
  waveFlag(cloth,0)
  mesh(scene,cloth,new T.MeshLambertMaterial({color:0xc3472a,side:T.DoubleSide,vertexColors:true}),16.4,4.6,66.9)
  // The controls and vent blades fit under the projecting rim of the generator.
  paint.shape(bevel(2.088,1.6,3.4,.026),ochre,.444,1,56.5,1,1,1)
  paint.shape(bevel(2.254,.058,3.454,.012),steel,.5,1.8,56.5,1,1,1)
  const slat=new T.BoxGeometry(.112,.027,.66,2),edge=slat.attributes.position
  for(let i=0;i<edge.count;i++) edge.setY(i,edge.getY(i)-.53*edge.getX(i)-Math.max(0,.5*edge.getX(i)))
  slat.computeVertexNormals()
  for(const z of [55.32,57.68]) {
    box(0x191f22,1.498,1,z,.04,1.28,.75)
    for(let i=0;i<8;i++) {
      const shade=.77+.045*i+.06*Math.sin(i*5+z)
      shaded(slat,0x556470,(x,y)=>shade*(.87+x*3+y*2))
      paint.shape(slat,null,1.538,.56+i*.12,z,1,1,1)
    }
  }
  const toggle=bevel(.06,.15,.1,.013),indicator=bevel(.033,.08,.14,.009)
  for(const z of [56.2,56.5,56.8]) paint.shape(toggle,0xbdbab0,1.574,.99,z,1,1,1,turn(0,0,-.21))
  b.shape(bevel(2.25,.28,3.45,.022),steel,.5,.14,56.5,1,1,1)
  b.shape(bevel(.084,.98,1.5,.016),black,1.53,1.29,56.5,1,1,1)
  for(let i=-1;i<=1;i++) {
    shaded(indicator,i?0x62ffb0:0xffa238,(x,y)=>x<.012?.24:y<0?.8:1.34)
    glass.shape(indicator,null,1.576,1.3,56.5+i*.3,1,1,1)
  }
  const label=sign(scene,'CCTV  POWER',1.578,1.62,56.5,1.48,.32,'#16424b','#70ffdd',2)
  mounted(label,.012)
  label.rotation.y=Math.PI/2
  const exhaust=lathe(T,[[.065,1.796],[.065,2.89],[.061,2.9],[.049,2.9],[.049,2.65]],12)
  paint.shape(shaded(exhaust,steel,(x,y,z)=>x*x+z*z<.003?.12:y>2.7?.67:1),null,-.25,0,55.08,1,1,1)
  paint.shape(drum,black,-.25,2.4,55.08,.13,.55,.13)
  for(const [x,z,a,c] of [[.9,58.2,4,63.2],[.9,54.8,2,48.2],[1.2,58.2,20,63.1]]) {
    const points=[]
    for(let i=0;i<=6;i++) {
      const u=i/6,s=.14*Math.sin(Math.PI*u)*Math.sin(7*u+z)
      const px=mix(x,a,u)+s,pz=mix(z,c,u)-s
      points.push(new T.Vector3(px,ground(px,pz)+.034,pz))
    }
    b.shape(new T.TubeGeometry(new T.CatmullRomCurve3(points),12,.039,7),black,0,0,0,1,1,1)
  }
  const fumes=cloud(0x2a2622,.35)
  const lamp=group(scene,19.5,8.6,58.6)
  lamp.rotation.order='YXZ'
  const cone=new T.ConeGeometry(3.4,30,32,1,true).translate(0,-15,0).rotateX(Math.PI/2)
  mesh(lamp,cone,shaft(0xffe6ac,.25))
  glow(lamp,0,0,-.2,0xfff0c4,3.4)

  // Truck yard: tents, the open cargo and a fuel bowser.
  const roof=flysheet(T),door=doorFlap(T),end=gable(T)
  const hem=bevel(.064,1.58,.041,.009),seam=bevel(.043,1,.058,.008)
  for(const z of [36,43]) {
    canvas.shape(roof,null,19,0,z,1,1,1)
    canvas.shape(door,null,19,.77,z+2.311,1,1,1)
    for(const side of [-1,1]) {
      canvas.shape(end,null,19,0,z+side*2.29,1,1,1,side>0?null:turn(Math.PI))
      canvas.shape(hem,0x776548,19+side*.517,.77,z+2.309,1,1,1)
      for(const at of [-2.27,0,2.27]) {
        const rise=at===0?2.204:2.244
        canvas.shape(seam,0x7e704e,19+side,rise/2-.024,z+at,1,Math.hypot(2,rise),1,turn(0,0,side*Math.atan2(2,rise)))
      }
      for(const out of [-1,1]) {
        beam(0x5c5038,19,2.216,z+side*2.298,19+out*2.195,.085,z+side*2.748,.014)
        beam(steel,19+out*2.17,.16,z+side*2.73,19+out*2.24,-.05,z+side*2.78,.022)
        contact(19+out*2.22,z+side*2.76,.038,.046)
      }
    }
    panelGlow(scene,19,.9,z+2.38,1.43,2.1,0xffa14a,.24)
  }
  // The lid pivots along the back edge. The band ends fold over the lip.
  const band=bevel(.069,.679,.037,.005),clip=bevel(.13,.169,.047,.009,2)
  const caseRim=bevel(2.025,.062,.072,.008)
  const endWall=shaded(bevel(.06,.7,1.4,.006),olive,(_,y,z)=>.85+.84*y-.32*z*z)
  const front=shaded(bevel(1.88,.7,.06,.004),olive,(x,y)=>.92+.72*y-.13*x*x)
  for(const side of [-1,1]) {
    paint.shape(endWall,null,8+side*.97,.35,25,1,1,1)
    paint.shape(front,null,8,.35,25+side*.67,1,1,1)
    paint.shape(caseRim,0x59643b,8,.669,25+side*.69,1,1,1)
    for(const x of [-.62,.62]) paint.shape(band,steel,8+x,.345,25+side*.709,1,1,1)
    for(const x of [-.32,.32]) paint.shape(clip,0xb7bdb8,8+x,.56,25+side*.706,1,1,1)
    wood.shape(bevel(.09,.115,1.26,.006),0xd9b98c,8+side*.48,.334,25,1,1,1)
  }
  box(0x1d201d,8,.145,25,1.88,.29,1.28)
  const nose=lathe(T,[[.114,0],[.107,.075],[.083,.181],[.041,.303],[.007,.355],[0,.36]],16)
  const trim=lathe(T,[[.114,-.029],[.118,-.023],[.118,.023],[.114,.029]],20)
  const fin=new T.BoxGeometry(.183,.012,.37),tip=fin.attributes.position
  for(let i=0;i<tip.count;i++) if(tip.getX(i)>0) tip.setX(i,.035)
  for(let i=-1;i<=1;i++) {
    const z=25+i*.41,flat=turn(0,0,-Math.PI/2)
    b.shape(round,0x7c8a78,7.86,.5,z,.115,1.2,.115,flat)
    b.shape(trim,0xc9a23a,8.36,.5,z,1,1,1,flat)
    b.shape(nose,0xb5321c,8.46,.5,z,1,1,1,flat)
    for(const a of [.25,.75]) paint.shape(fin,0x566052,7.38,.5,z,1,1,1,turn(0,a*Math.PI))
  }
  const lidAngle=turn(0,-.057)
  paint.shape(bevel(2,.74,.05,.007),0x48512f,8,1.055,24.319,1,1,1,lidAngle)
  for(const x of [-.72,0,.72]) paint.shape(bevel(.07,.701,.03,.004),steel,8+x,1.057,24.355,1,1,1,lidAngle)
  for(const x of [-.94,.94]) beam(steel,8+x,.686,24.8,8+x,1.3,24.317,.014)
  // Lab 9 sends its tape reels in a padded alloy case.
  const flange=reel(T),corner=bevel(.054,.598,.054,.009)
  for(const side of [-1,1]) {
    paint.box(0xb5bdbf,9.6+side*.435,.3,25.3,.03,.6,.7)
    paint.box(0xb5bdbf,9.6,.3,25.3+side*.335,.84,.6,.03)
    for(const end of [-1,1]) paint.shape(corner,0x56636c,9.6+side*.43,.298,25.3+end*.33,1,1,1)
    b.shape(round,0x342723,9.6+side*.205,.534,25.3,.17,.05,.17)
    paint.shape(flange,0xd6dcd7,9.6+side*.205,.558,25.3,1,1,1,turn(side*.47))
  }
  b.shape(bevel(.842,.512,.642,.012),0x363532,9.6,.255,25.3,1,1,1)
  paint.shape(bevel(.9,.6,.04,.006),0xbac3c5,9.6,.888,24.959,1,1,1,lidAngle)
  b.shape(bevel(.8,.5,.025,.008),0x363532,9.6,.89,24.99,1,1,1,lidAngle)
  sign(scene,'LAB 9  /  FRAGILE',9.6,.3,25.66,.84,.3,'#d9d2bd','#3a2a1e')
  // The rounded heads project past the bands. Leave the rock side inset.
  paint.shape(fuelTank(T),null,19.57,1.64,21,1,1,1,turn(0,Math.PI/2))
  const filler=lathe(T,[[.215,2.455],[.215,2.541],[.268,2.548],[.268,2.571],[.252,2.589],[0,2.589]],16)
  paint.shape(filler,steel,19.57,0,21,1,1,1)
  b.shape(bevel(4.96,.22,1.034,.022),steel,19.57,.57,21,1,1,1,turn(Math.PI/2))
  for(const z of [19.4,22.6]) box(steel,19.57,.76,z,1.034,.26,.32)
  const tyre=0x252626,rim=0x939a9c
  const section=[
    [0,-.115,steel],[.375,-.115,tyre,.45],[.42,-.082,tyre,1.2],[.42,.082,tyre,1.2],
    [.382,.114,tyre,.87],[.259,.127,tyre,1.55],[.237,.112,tyre,.4],
    [.224,.124,rim,1.42],[.196,.117,rim],[.158,.072,steel,.74],[.085,.084,rim,.8],
    [.083,.129,steel],[.07,.139,rim],[0,.139,steel]
  ]
  const leftWheel=rolled(T,section,20),rightWheel=rolled(T,section,12)
  for(const z of [19.4,22.6]) for(const side of [-1,1]) {
    contact(19.57+side*.64,z,.19,.28)
    b.shape(side<0?leftWheel:rightWheel,null,19.57+side*.64,.42,z,1,1,1,turn(0,0,-side*Math.PI/2))
    b.shape(bevel(1.06,.044,.27,.009),steel,19.57+side*.64,.881,z,1,1,1,turn(Math.PI/2))
  }
  // Drain valve, hose box and a ladder to the filler cap.
  paint.shape(bevel(.7,.3,.285,.016),0x8f3a22,18.92,.44,21.9,1,1,1,turn(Math.PI/2))
  const drain=new T.QuadraticBezierCurve3(new T.Vector3(18.9,.5,20.3),
    new T.Vector3(18.86,.92,20.3),new T.Vector3(19.4,.92,20.3))
  b.shape(new T.TubeGeometry(drain,6,.04,8),0xb7bdb8,0,0,0,1,1,1)
  const valve=lathe(T,[[0,-.035],[.08,-.035],[.09,-.026],[.09,.005],[.074,.014],[0,.014]],12)
  b.shape(valve,0xb5321c,18.868,.6,20.3,1,1,1,turn(0,0,Math.PI/2))
  const rail=[[18.91,.893],[18.8,.964],[18.8,1.19],[18.8,1.414],
    ...[0,.35,.7,1.05,1.4].map(a=>[19.57-.775*Math.cos(a),1.64+.94*Math.sin(a)]),[19.57,2.48]]
  const pathUp=new T.CatmullRomCurve3(rail.map(([x,y])=>new T.Vector3(x,y,0)))
  const railTube=new T.TubeGeometry(pathUp,12,.018,6)
  for(const z of [22.25,22.55]) b.shape(railTube,steel,0,0,z,1,1,1)
  const rung=new T.CylinderGeometry(.014,.014,.3,6,1,true).rotateX(Math.PI/2)
  for(const [x,y] of rail.slice(1,-1)) b.shape(rung,steel,x,y,22.4,1,1,1)
  paint.shape(bevel(1.58,.66,.085,.011),steel,18.825,1.64,21,1,1,1,turn(Math.PI/2))
  sign(scene,'FUEL',18.78,1.64,21,1.5,.6,'#b5321c').rotation.y=-Math.PI/2
  const plug=lathe(T,[[.047,.87],[.047,.895],[.036,.902],[.029,.894],[0,.894]],10)
  for(const [x,z,c,r] of [[21.6,24.78,rust,.317],[22.4,24.98,0x4f6a78,.317],[21.9,25.5,rust,.264],[-3,28,0x3b3f41,.373]]) {
    const hot=x<0
    contact(x,z,r,r)
    paint.shape(drumShell(T,c,hot),null,x,0,z,r,1,r)
    paint.shape(plug,black,x+.14,hot?-.152:0,z,1,1,1)
  }
  const embers=glow(scene,-3,.93,28,0xff8a2e,1.94)
  embers.onBeforeRender=faceLamp
  for(const [x,z] of [[-4.2,28.5],[-2.2,29.1],[-2.6,26.9]]) {
    const block=bevel(.45,.404,.45,.022,2).rotateY(x)
    const timber=shaded(block,0xffb982,(u,y,v)=>.79+1.81*y-1.14*(u*(x+3)+v*(z-28)))
    wood.shape(timber,null,x,.2,z,1,1,1)
    contact(x,z,.28,.28)
  }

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
  const stand=rolled(T,[
    [1.5,0,0x63594e,.6],[1.5,.09,0x948372,.66],[1.487,1.161,0x9f9585],[1.451,1.2,0xb6a994],[0,1.2,0x877d70]
  ],20)
  b.shape(stand,null,-25,0,-31,1,1,1)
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
  // Each tip follows the circular throat, including the trailing corner.
  const points=blade.attributes.position
  for(let i=0;i<points.count;i++) if(points.getY(i)>.6) points.setY(i,Math.sqrt(.63**2-points.getX(i)**2))
  blade.computeVertexNormals()
  for(let i=0;i<8;i++) blades.shape(blade,0x6c797d,0,0,-.145,1,1,1,turn(0,0,i*Math.PI/4))
  const rotor=blades.finish()
  rotor.castShadow=false
  // The swept radius includes the recess behind the guard and the pitch of the blade.
  rotor.geometry.boundingSphere=new T.Sphere(new T.Vector3(),Math.hypot(.63,.145+.04))
  const draft=[0,1].map(()=>cloud(0xd8c2a2,.25))

  finish('planks',wood,1.2,2.15)
  finish('rust',oxide,4,1.8)
  const tents=finish('fabric',canvas,.4,1.9,{...finishes.fabric,projected:false,stain:[.036,.06,.04,0]})
  weave(tents.geometry.attributes)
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
    waveFlag(cloth,t)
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
