// Chapter 6. The lab is carved as rooms [x0,z0,x1,z1,style,ceiling,floor] on a one metre grid.
import { surfaces } from './surfaces.js'
import { weld } from './rocks.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Rock fills every other cell. Collision, walls, floors and ceilings follow from this list.
const east=52,south=62
const clamp=(n,a,b)=>Math.max(a,Math.min(n,b))
const rooms=[
  [-30,54,-12,57,'duct',6.6,4],[-11,50,-6,59,'cave',12,4],[-5,57,6,59,'cave',12],
  [-5,30,24,56,'cave',12],[7,57,24,59,'cave',12],[-1,26,14,29,'cave',9],
  [18,20,20,29,'tunnel',4.4],[-27,16,44,19,'lab',4.4],
  [1,-1,25,14,'lab',5],[5,15,7,15,'lab',3],[19,15,21,15,'lab',3],[9,15,17,15,'lab',3],
  [29,-1,41,14,'lab',5],[34,15,36,15,'lab',3],[26,5,28,7,'lab',3],
  [-20,6,-8,14,'lab',4.4],[-15,15,-13,15,'lab',3],[-24,9,-21,11,'lab',3],
  [-29,28,-15,42,'tunnel',5.2],[-14,34,-6,36,'cave',3.6],
  [-27,20,-25,27,'tunnel',3.6],[-27,-13,-25,15,'tunnel',3.6],
  [-29,-35,50,-14,'hall',9],[34,-13,37,-2,'tunnel',4.4],
  [-31,-34,-30,-30,'tunnel',5.5],[51,-34,52,-30,'tunnel',5.5]
]
const columns=east+32,rows=south+39,plan=new Int8Array(columns*rows).fill(-1)
rooms.forEach(([x0,z0,x1,z1],i)=>{
  for(let z=z0;z<=z1;z++) plan.fill(i,(z+38)*columns+x0+31,(z+38)*columns+x1+32)
})
const room=(x,z)=>x<-31 || x>east || z<-38 || z>south?-2:plan[(z+38)*columns+x+31]

// A wall stone can reach 2.2 m along the wall and 1.65 m behind it.
// Keep the whole stone if either row of cells behind it meets an opening.
function buried(x,z,dx,dz) {
  const along=dx?z:x
  for(let i=Math.round(along-2.2);i<=Math.round(along+2.2);i++) {
    const a=dx?Math.round(x):i,c=dz?Math.round(z):i
    if(room(a,c)>=0 || room(a+dx,c+dz)>=0) return false
  }
  return true
}

// Keep the normals of the complete stone where the wall or floor cuts it.
function exposed(g,visible) {
  const p=g.attributes.position,index=[],order=g.index.array
  for(let i=0;i<order.length;i+=3) {
    const a=order[i],b=order[i+1],c=order[i+2]
    if(visible(p,a) || visible(p,b) || visible(p,c)) index.push(a,b,c)
  }
  return g.clone().setIndex(index)
}

// Soften the light where two panels meet.
function lining(T,color,wall) {
  const g=new T.BoxGeometry(1,1,1,1,wall?3:1,wall?1:3)
  const p=g.attributes.position,base=new T.Color(color),colors=[]
  for(let i=0;i<p.count;i++) {
    const t=wall?p.getY(i):p.getZ(i)
    if(Math.abs(t)<.5) {
      if(wall) p.setY(i,t*2.3)
      else p.setZ(i,t*2.3)
    }
    base.clone().multiplyScalar(Math.abs(t)===.5?.61:1).toArray(colors,3*i)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  return g
}

// Keep the exposed sides of a box, including the short returns into doorways.
function shell(g,keep) {
  const n=g.attributes.normal
  g.setIndex(Array.from(g.index.array).filter(i=>keep(n.getY(i),n.getZ(i))))
  g.clearGroups()
  return g
}

function parapet(T,w,h,d) {
  const g=new T.BoxGeometry(w,h,d,1,2),p=g.attributes.position
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    if(!y) p.setY(i,h/2-.018)
    if(y>0) p.setXYZ(i,x-.018*Math.sign(x),y,z-.018*Math.sign(z))
  }
  g.computeVertexNormals()
  return g
}

// Vary the dip and thickness of the exposed rock above head height.
// Preserve the original profile near the floor and both sides of each opening.
function bedding(T,rock,index,shade,dx,dz,lean,height) {
  const g=rock.clone(),p=g.attributes.position,colors=[],tone=new T.Color(shade)
  const high=clamp(height-1.85,0,1),dip=high*(.11+.57*lean)
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),depth=-dx*x-dz*z
    const along=dx?z:x
    const cut=high*(.025+.25*lean)*(.8+.32*y+.41*along)
    const width=1+high*(.1-.24*lean+.28*y)
    p.setXYZ(i,x*(dx?1-cut:width),y*(1-dip)+high*(.27-lean*.4)*along,z*(dz?1-cut:width))
    const rim=clamp((depth-.56)*2.4,0,1)
    tone.clone().multiplyScalar((.48+.86*rim)*(1+.35*y)).toArray(colors,i*3)
  }
  g.computeVertexNormals()
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  return g.setIndex(index)
}

// Keep the walking plane flat. The stone is darker where the pump bases and formations meet it.
function caveFloor(T,spires) {
  const east=[-5.5,-4.5,-2,.2,3,5,7.2,9.6,11,12.5,14.5,16.5,18.5,22.5,24.5]
  const south=[29.5,30.7,34,36.2,38,40,44,46.3,48,50,51.6,53.5,55.3,56.5]
  const g=new T.PlaneGeometry(1,1,east.length-1,south.length-1).rotateX(-Math.PI/2)
  const p=g.attributes.position,colors=[]
  for(let i=0;i<p.count;i++) {
    const x=east[i%east.length],z=south[Math.floor(i/east.length)]
    p.setXYZ(i,x-9.5,.2,z-43)
    let gap=Math.min(Math.hypot(x-11,z-48),Math.hypot(x-11,z-53.5))
    for(const [a,c] of spires) gap=Math.min(gap,Math.hypot(x-a,z-c))
    const yard=.91+.09*Math.sin(x*.83+z*.52)+.09*Math.cos(x*.67-z*.74)
    const wall=x===24.5 || x===-5.5 && room(-6,Math.round(z))<0 || z===29.5 && room(Math.round(x),29)<0
    const color=new T.Color(0x655d51).multiplyScalar(yard*(wall?.49:1)*(.23+.77*Math.min(1,gap/2.2)))
    if(z===56.5 || z===29.5 && !wall || x===-5.5 && !wall) color.setHex(0x4b433d)
    color.toArray(colors,3*i)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  return g
}

// Mineral deposits flare at the rock and taper towards the drip.
function formation(T,floor=false) {
  const cone=new T.ConeGeometry(1,1,floor?12:7,floor?4:2,true),p=cone.attributes.position
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.atan2(x,z)
    const waist=Math.cos(y*Math.PI)
    // Preserve the six original flats where the player takes cover.
    const width=floor?1-.115*Math.sin(3*a)**2-.028*waist:1-.027*Math.cos(3*a)-waist*(.14+.09*Math.sin(3*a+2*y))
    const lean=waist*(floor?.011:.048)
    p.setXYZ(i,x*width+lean,y,z*width-.5*lean)
  }
  return weld(cone.toNonIndexed())
}

// The duct and its balcony sit four metres above the cavern. A ramp joins them.
const ramp=x=>clamp((6.5-x)/3,0,4)
function ground(x,z) {
  if(z>49.5 && x<-5.5) return 4
  if(z>56.5 && x<6.5) return ramp(x)
  return 0
}
const rock=[]
{
  const rest=Uint8Array.from(plan,v=>v<0)
  for(let j=0;j<rows;j++) for(let i=0;i<columns;i++) {
    if(!rest[j*columns+i]) continue
    let w=1,d=1
    while(i+w<columns && rest[j*columns+i+w]) w++
    grow: for(;j+d<rows;d++) for(let k=0;k<w;k++) if(!rest[(j+d)*columns+i+k]) break grow
    for(let k=0;k<d;k++) rest.fill(0,(j+k)*columns+i,(j+k)*columns+i+w)
    const x=i-31+(w-1)/2,z=j-38+(d-1)/2
    rock.push(['strata',x,z,w,d,40-ground(x,z)])
  }
}
// Visit every wall run: a solid face, or the strip above a lower doorway.
function runs(visit) {
  for(const [x0,z0,x1,z1,style,ceil,floor=0] of rooms) {
    for(const [dx,dz] of [[0,-1],[0,1],[-1,0],[1,0]]) {
      const n=dx?z1-z0:x1-x0
      let from=null,first=0
      for(let k=0;k<=n+1;k++) {
        const x=dx?(dx<0?x0:x1):x0+k,z=dz?(dz<0?z0:z1):z0+k,other=k>n?-3:room(x+dx,z+dz)
        const base=other===-1?floor:other>=0 && rooms[other][5]<ceil?rooms[other][5]:null
        if(base===from) continue
        if(from!==null) {
          // At a doorway each solid face stops just behind the face around the corner. The strip above reaches it.
          const solid=from===floor,trim=j=>{
            const passage=room((dx?(dx<0?x0:x1):x0+j)+dx,(dz?(dz<0?z0:z1):z0+j)+dz)>=0
            return solid?passage?.02:0:passage?0:-.02
          }
          const start=first-.5+trim(first-1),end=k-.5-trim(k),mid=(start+end)/2,long=end-start,low=solid?from:from+.01
          if(dx) visit(style,dx<0?x0-.65:x1+.65,z0+mid,.3,long,low,ceil,dx,0,solid)
          else visit(style,x0+mid,dz<0?z0-.65:z1+.65,long,.3,low,ceil,0,dz,solid)
        }
        from=base
        first=k
      }
    }
  }
}
const steps=[-5,-3,-1,1,3,5].map(x=>['step',x+.5,56,2,1,ramp(x)+1.1])

// Each pressed sheet spans two opposite blades. The first sheet carries the round centre joint.
function impeller(T,centre) {
  const sections=[[0,0,.196,0],[.075,0,.181,0],[.139,0,.139,0],[.184,0,.068,0],
    [.226,-.01,.068,.042],[.54,-.045,.172,.076],[.74,-.037,.206,.079],[.89,.017,.198,.067],[.977,.098,.14,.042]]
  const sheet=new T.BoxGeometry(.024,16,2,1,16,4),p=sheet.attributes.position
  for(let i=0;i<p.count;i++) {
    const row=Math.abs(p.getY(i)),side=p.getY(i)<0?-1:1,u=p.getZ(i)*side
    const [radius,offset,width,pitch]=sections[row]
    let x=p.getX(i),z=offset+width*u
    if(row<4) {
      if(centre) x=x<0?-.25:.155-1.5*(radius*radius+z*z)
      else z*=.5
    } else x+=.035+pitch*(u+.55*(1-u*u))
    // Round the tips to leave the same gap to the rim at every angle.
    const y=row===8?Math.sqrt(radius*radius-z*z)-.02*u*u:radius
    p.setXYZ(i,x,side*y,side*z)
  }
  sheet.computeVertexNormals()
  return sheet
}

// Pack two slopes of the moving water in the same tile.
function ripples(ctx,rng) {
  const slope=new Float32Array(256*256),wave=new Float32Array(256),step=Math.PI/128
  for(let i=0;i<46;i++) {
    const a=rng()*Math.PI,f=3+17*rng()**2,dx=Math.round(f*Math.cos(a)),dy=Math.round(f*Math.sin(a))
    const phase=rng()*256|0,amp=(.15+.16*rng())/(1+.08*f),fine=.1+.18*rng(),shift=rng()*Math.PI*2
    for(let j=0;j<256;j++) wave[j]=amp*(Math.sin(j*step)+fine*Math.sin(2*j*step+shift))
    for(let y=0,k=0;y<256;y++) for(let x=0;x<256;x++,k++) slope[k]+=wave[(x*dx+y*dy+phase)&255]
  }
  const image=ctx.createImageData(256,256),data=image.data
  for(let i=0;i<slope.length;i++) {
    data[4*i]=128+61*slope[i]
    data[4*i+1]=128+61*slope[(i+32768)&65535]
    data[4*i+3]=255
  }
  ctx.putImageData(image,0,0)
}

// The green lamp hangs 2.35 m above the water. Its reflection follows the eye.
function sump(T,ripple) {
  return new T.ShaderMaterial({
    fog:true,
    uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),ripple:{value:ripple},drift:{value:ripple.offset}},
    vertexShader:`varying vec3 eye;
      varying vec2 point;
      #include <fog_pars_vertex>
      void main() {
        point=position.xz;
        eye=cameraPosition-(modelMatrix*vec4(position,1.)).xyz;
        vec4 mvPosition=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader:`uniform sampler2D ripple;
      uniform vec2 drift;
      varying vec3 eye;
      varying vec2 point;
      #include <fog_pars_fragment>
      void main() {
        vec2 uv=point*vec2(.189,.213);
        vec2 tilt=texture2D(ripple,uv+drift).rg-.5;
        tilt+=.37*(texture2D(ripple,mat2(1.71,1.62,-1.62,1.71)*uv-drift.yx).gr-.5);
        vec3 view=normalize(eye),lamp=normalize(vec3(-point.x,2.35,-point.y));
        vec2 error=normalize(view+lamp).xz-tilt*.34;
        float shine=1./(1.+47.*dot(error,error));
        float edge=smoothstep(.0,1.24,min(5.-abs(point.x),6.-abs(point.y)));
        // A tilted face catches either the lit roof or the dark edge of the cavern.
        float roof=smoothstep(-.49,.66,dot(tilt,view.xz)+.18*view.y);
        vec3 water=vec3(.0009,.005,.007)+vec3(.001,.026,.024)*roof*(.38+.78*lamp.y);
        water*=.23+.77*edge;
        water+=vec3(.018,.139,.115)*shine*(.2+.8*shine)*(.31+.69*edge);
        gl_FragColor=vec4(water,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  })
}

// The centre of one spoke extends through the wheel into the pump.
function spoke(T,shaft) {
  const n=shaft?5:2,g=shell(new T.BoxGeometry(1,n,1,1,n),y=>!y),p=g.attributes.position
  for(let i=0;i<p.count;i++) {
    const y=p.getY(i),end=Math.abs(y)===n/2,hub=shaft && Math.abs(y)<1
    const x=hub?(p.getX(i)<0?-.044:.11):p.getX(i)*(shaft?.054:.044)
    p.setXYZ(i,x,Math.sign(y)*(end?.616:hub?.075:.103),p.getZ(i)*(end?.057:hub?.18:.09))
  }
  g.computeVertexNormals()
  return g
}

// Cut the tube ends on the bisector of each turn. The last end has a cap.
function returnPipe(T,length,top,base,r=.12) {
  const g=new T.CylinderGeometry(r,r,length,8,1,!!top),p=g.attributes.position
  if(!top) shell(g,y=>y>=0)
  for(let i=0;i<p.count;i++) {
    const y=p.getY(i),cut=y>0?top:base
    if(cut) p.setY(i,y+cut[0]*p.getX(i)+cut[1]*p.getZ(i))
  }
  return g
}

// A shallow pressed face with a turned edge. The back meets the wall or ceiling.
function pressed(T,w,h,d,r) {
  const g=shell(new T.BoxGeometry(w,h,d),(y,z)=>z>=0),{position:p,uv}=g.attributes
  for(let i=0;i<p.count;i++) {
    const inset=p.getZ(i)>0?r:0
    const x=Math.sign(p.getX(i))*(w/2-inset),y=Math.sign(p.getY(i))*(h/2-inset)
    p.setXY(i,x,y)
    uv.setXY(i,x/w+.5,y/h+.5)
  }
  g.computeVertexNormals()
  return g
}

// The worktop projects 22 mm beyond the cabinet. Both use one continuous shell.
function bench(T,w,h,d) {
  const g=shell(new T.BoxGeometry(1,5,1,1,5),y=>y>=0),p=g.attributes.position,colors=[]
  const rows=[[h,.012,0xc9af88],[h-.012,0,0xbea27a],[h-.045,0,0x9a805f],
    [h-.055,.022,0x504940],[.08,.022,0x817667],[0,.027,0x433f38]]
  for(let i=0;i<p.count;i++) {
    const [y,cut,color]=rows[2.5-p.getY(i)]
    p.setXYZ(i,p.getX(i)*(w-2*cut),y-h/2,p.getZ(i)*(d-2*cut))
    new T.Color(color).toArray(colors,3*i)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.computeVertexNormals()
  return g
}

function build({scene,T,b,granite,metal,glass,cement,glow,group,mesh,sign,batch,texture,rng,lights,sky,sun,ambient,bevel,mounted,panelGlow}) {
  const {box,beam}=b
  const steel=0x39424a,black=0x121518,dark=0x2b3336,hazard=0xd9a520,teal=0x4bc4c9
  const turn=(y,x=0,z=0)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'YXZ'))
  const tyre=new T.CylinderGeometry(1,1,1,8),spike=formation(T)
  const lightFace=(tint,w,h,d)=>{
    const g=pressed(T,w,h,d,Math.min(w,h)*.12),p=g.attributes.position,colors=[]
    for(let i=0;i<p.count;i++) new T.Color(p.getZ(i)>0?tint:0x354047).toArray(colors,3*i)
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    return g
  }
  const mount=board=>{
    const {width,height}=board.geometry.parameters
    board.geometry=pressed(T,width,height,.033,.014).translate(0,0,-.0165)
    return board
  }
  // No sky reaches this far down. The sun stays as a shadowless fill from above.
  scene.background=new T.Color(0x05080b)
  scene.fog?.color.set(0x0a1015)
  if(scene.fog) scene.fog.density=.012
  if(sky) sky.visible=false
  if(sun) {
    sun.castShadow=false
    sun.intensity=.5
    sun.color.set(0xc6d8f2)
  }
  if(ambient) {
    ambient.intensity=1.5
    ambient.color?.set(0x9db0c4)
    ambient.groundColor?.set(0x8a8f94)
  }
  for(const [color,power,reach,x,y,z] of [[0xbfe4ff,14,15,-28.6,5.4,55.5],[0x38e0c8,46,28,17.5,2.4,51.5],
    [0xffd9a0,46,22,13,4,6],[0xffb060,110,38,36,6.5,-24]]) {
    const light=new T.PointLight(color,power,reach)
    light.position.set(x,y,z)
    scene.add(light)
  }
  // An earlier texture used these random values. Skip them, so that all objects keep their places.
  for(let i=0;i<31478;i++) rng()
  const stone=batch(scene),pane=batch(scene),gear=batch(scene)
  const {skin:finishWith,paint,atlas,decals}=surfaces(texture,6061)
  const boxes={colours:['#c9bfa5','#ab915e','#4d635c','#824734','#596771','#d8d2c0'],back:'#101316',lean:false,min:.03,max:.05}
  const closeup=(draw,scale=1.5)=>(ctx,w,h)=>{
    ctx.scale(scale,scale)
    draw(ctx,w/scale,h/scale)
  }
  // The top of each recessed panel is sheltered from the ceiling lamps.
  const recessed=draw=>(ctx,w,h)=>{
    draw(ctx,w,h)
    const shade=ctx.createLinearGradient(0,0,0,h)
    shade.addColorStop(0,'#070b0ebb')
    shade.addColorStop(.23,'#070b0e2e')
    shade.addColorStop(.74,'#070b0e00')
    shade.addColorStop(1,'#070b0e66')
    ctx.fillStyle=shade
    ctx.fillRect(0,0,w,h)
  }
  // Instrument faces, tape boxes, papers and light pools share one texture.
  const sheet=atlas(1024,[
    ['breaker',192,256,paint.fuses({label:'CCTV  POWER',cols:5,rows:3})],
    ['locker',144,252,closeup(paint.locker({base:[84,96,100]}),1.125)],
    // Tape machine: two wells for the reels above a head block and a meter bridge.
    ['deck',256,192,(ctx,w,h)=>{
      ctx.save()
      ctx.translate(0,h*.6)
      paint.panel({dials:3,face:[58,64,68]})(ctx,w,h*.4)
      ctx.restore()
      const enamel=ctx.createLinearGradient(0,0,w,h*.44)
      enamel.addColorStop(0,'#3a4246')
      enamel.addColorStop(.34,'#687177')
      enamel.addColorStop(.62,'#4e585e')
      enamel.addColorStop(1,'#343c41')
      ctx.fillStyle=enamel
      ctx.fillRect(0,0,w,h*.6)
      ctx.fillStyle='#ffffff2e'
      ctx.fillRect(0,0,w,3)
      for(const x of [w/2-67,w/2+67]) {
        const well=ctx.createRadialGradient(x,69,35,x,69,46)
        well.addColorStop(0,'#0e1317')
        well.addColorStop(.84,'#171c20')
        well.addColorStop(1,'#070a0d')
        ctx.fillStyle=well
        ctx.beginPath()
        ctx.arc(x,69,46,0,7)
        ctx.fill()
        ctx.strokeStyle='#ffffff40'
        ctx.lineWidth=2
        ctx.beginPath()
        ctx.arc(x,69,47,.6,2.6)
        ctx.stroke()
      }
      const cover=ctx.createLinearGradient(w/2-17,0,w/2+17,0)
      cover.addColorStop(0,'#0b0d10')
      cover.addColorStop(.08,'#4a5358')
      cover.addColorStop(.16,'#252b30')
      cover.addColorStop(.91,'#171b1e')
      cover.addColorStop(1,'#070a0b')
      ctx.fillStyle=cover
      ctx.fillRect(w/2-17,54,34,58)
      ctx.fillStyle='#b9c0c4'
      ctx.fillRect(w/2-11,90,22,14)
      ctx.fillStyle='#d9d3bd'
      ctx.fillRect(w/2-15,8,30,12)
    }],
    ['board',288,180,closeup(paint.board({head:'TAKES',cork:[122,112,98],frame:[60,66,70]}),1.125)],
    ['reel',128,128,paint.reel()],
    ['rim',16,16,(ctx,w,h)=>{
      const edge=ctx.createLinearGradient(0,1,0,h-1)
      edge.addColorStop(0,'#c2c8c6')
      edge.addColorStop(.13,'#929897')
      edge.addColorStop(.17,'#241810')
      edge.addColorStop(.58,'#594232')
      edge.addColorStop(.82,'#251914')
      edge.addColorStop(.89,'#747a79')
      edge.addColorStop(1,'#b0b5b4')
      ctx.fillStyle=edge
      ctx.fillRect(0,0,w,h)
    }],
    ['vu',256,128,paint.panel({dials:4,face:[40,46,50]})],
    ['lines',384,192,closeup(paint.panel({dials:3,face:[46,52,50],lamps:['#3ad6a0','#ffa238','#3ad6a0']}))],
    ['screen',192,154,closeup(paint.screen({head:'FORTRESS 20:10'}),1.2)],
    ['foam',128,128,recessed(paint.grille({base:[82,65,79],holes:true}))],
    ['wash',64,128,(ctx,w,h)=>{
      paint.soft({colour:[255,190,120],alpha:.48,shape:'band'})(ctx,w,h)
      ctx.globalCompositeOperation='destination-in'
      for(const fade of [ctx.createLinearGradient(0,0,w,0),ctx.createLinearGradient(0,0,0,h)]) {
        fade.addColorStop(0,'#0000')
        fade.addColorStop(.14,'#000')
        fade.addColorStop(.86,'#000')
        fade.addColorStop(1,'#0000')
        ctx.fillStyle=fade
        ctx.fillRect(0,0,w,h)
      }
    }],
    ['pool',128,128,paint.soft({colour:[255,196,128],alpha:.5})],
    ['order',144,192,closeup(paint.sheet({head:'ORDER 0412',stamp:'TAKE 7'}))],
    ['script',144,192,closeup(paint.sheet({rows:14,page:'#e9e2cf'}))],
    ['stencil',192,128,paint.stencil({base:[85,96,61],lines:['LAB 9','FORTRESS'],boards:5,mark:'09'})],
    ['gauges',384,192,closeup(paint.panel({dials:3}))],
    ['hazard',288,144,closeup(paint.stencil({base:[217,165,32],ink:'#1c1c1c',lines:['DANGER','440 V'],hazard:true}))],
    ['grille',384,288,(ctx,w,h)=>{
      paint.grille({base:[61,69,74]})(ctx,w,h)
      const m=h*.1,shade=ctx.createLinearGradient(m,0,w-m,0)
      shade.addColorStop(0,'#05090db0')
      shade.addColorStop(.08,'#05090d08')
      shade.addColorStop(.89,'#05090d10')
      shade.addColorStop(1,'#05090d95')
      ctx.fillStyle=shade
      ctx.fillRect(m,m,w-2*m,h-2*m)
    }],
    ['speaker',144,144,closeup(paint.grille({base:[57,64,67],holes:true}))],
    ['plate',192,144,closeup(paint.plate({text:'LAB 9',small:'POWER'}))],
    ['cradle',128,96,paint.plate({text:'MASTER',small:'REEL 0412',base:[143,47,26]})],
    ['tapes',320,80,closeup(recessed(paint.spines(boxes)),1.25)],
    ['tapes2',320,80,closeup(recessed(paint.spines(boxes)),1.25)],
    ['shadow',64,64,paint.soft({alpha:.55})],
    ['keys',192,96,closeup((ctx,w,h)=>{
      ctx.fillStyle='#181e21'
      ctx.fillRect(0,0,w,h)
      for(let row=0;row<4;row++) {
        const y=5+row*15,face=ctx.createLinearGradient(0,y,0,y+10)
        face.addColorStop(0,'#fff9e4')
        face.addColorStop(.28,'#d8d2c0')
        face.addColorStop(.77,'#ccc6b4')
        face.addColorStop(.86,'#958d79')
        face.addColorStop(1,'#48463d')
        ctx.fillStyle=face
        for(let i=0;i<(row===3?1:10);i++) {
          ctx.beginPath()
          ctx.roundRect(row===3?30:7+i*11.6+row*2.5,y,row===3?68:8.6,10,3)
          ctx.fill()
        }
      }
    })]
  ])
  const art=decals(scene,sheet)
  const skin={lab:cement,tunnel:cement,hall:cement,duct:gear,cave:stone}
  const tone={lab:[0xd4dadd,0x8d979c,0xc3c9cc],tunnel:[0x7d8387,0x5b6063,0x6f7477],hall:[0x8c9193,0x666b6d,0x777c7e],
    duct:[0x59646b,0x414b52,0x525d64],cave:[0x5d534b,0x4b433d,0x514942]}
  const spires=[[5,50,3.4],[16.5,38,3.8],[-2,47.5,2.6]]
  const rockFace=weld(new T.DodecahedronGeometry(1))
  const sides={duct:lining(T,tone.duct[0],true),cave:lining(T,tone.cave[0],true)}
  const ceiling=shell(new T.BoxGeometry(),y=>y<=0)
  const wall=shell(new T.BoxGeometry(),(y,z)=>!y && z>=0),lintel=shell(new T.BoxGeometry(),(y,z)=>y<=0 && z>=0)
  const concrete={}
  for(const style of ['lab','tunnel']) {
    const p=wall.attributes.position,colors=[]
    for(let i=0;i<p.count;i++) new T.Color(tone[style][0]).multiplyScalar(p.getY(i)<0?.57:1.05).toArray(colors,i*3)
    concrete[style]=wall.clone().setAttribute('color',new T.Float32BufferAttribute(colors,3))
  }
  const plane=new T.PlaneGeometry(),stripe=plane.clone().rotateX(-Math.PI/2)
  rooms.forEach(([x0,z0,x1,z1,style,ceil,floor=0],i)=>{
    const x=(x0+x1)/2,z=(z0+z1)/2,w=x1-x0+1,d=z1-z0+1
    // A low ceiling stops just inside the taller room beside it.
    const inset=(dx,dz)=>{
      for(let k=dx?z1-z0:x1-x0;k>=0;k--) {
        const other=room(dx?(dx<0?x0:x1)+dx:x0+k,dz?(dz<0?z0:z1)+dz:z0+k)
        if(other<0 || rooms[other][5]<=ceil) return 0
      }
      return .02
    }
    const west=inset(-1,0),right=inset(1,0),north=inset(0,-1),back=inset(0,1)
    if(style==='duct') {
      gear.shape(lining(T,tone.duct[2],false),null,x+(west-right)/2,ceil+.2,z,w-west-right,.4,d)
      gear.shape(lining(T,tone.duct[1],false),null,x,floor-.2,z,w,.4,d)
      return
    }
    skin[style].shape(ceiling,tone[style][2],x+(west-right)/2,ceil+.2,z+(north-back)/2,w-west-right,.4,d-north-back)
    // The ramp, the dock and its tunnel mouths get their own floors below.
    if(style==='cave') {
      if(i===3) stone.shape(caveFloor(T,spires),null,x,floor-.2,z,1,1,1)
      else if(i!==2) stone.box(tone.cave[1],x,floor-.2,z,w,.4,d)
    } else if(style!=='hall' && i<24) {
      // Shade the edges along each long passage. Keep the ends clear through the doorways.
      if(Math.max(w,d)<6 || Math.min(w,d)<2) cement.shape(stripe,tone[style][1],x,floor,z,w,1,d)
      else {
        const slab=new T.PlaneGeometry(1,1,3).rotateX(-Math.PI/2),p=slab.attributes.position,colors=[]
        for(let j=0;j<p.count;j++) {
          const u=p.getX(j)
          if(Math.abs(u)<.5) p.setX(j,Math.sign(u)*(.5-.69/Math.min(w,d)))
          new T.Color(tone[style][1]).multiplyScalar(Math.abs(u)===.5?.56:1.05).toArray(colors,3*j)
        }
        slab.setAttribute('color',new T.Float32BufferAttribute(colors,3))
        cement.shape(slab,null,x,floor,z,Math.min(w,d),1,Math.max(w,d),w>d?turn(Math.PI/2):null)
      }
    }
  })
  runs((style,x,z,w,d,from,ceil,dx,dz,solid)=>{
    const inward=turn(Math.atan2(-dx,-dz)),span=dx?d:w
    if(sides[style] && solid) skin[style].shape(sides[style],null,x,(from+ceil)/2,z,w,ceil-from,d)
    else if(solid && concrete[style]) cement.shape(concrete[style],null,x,(from+ceil)/2,z,span,ceil-from,.3,inward)
    else skin[style].shape(solid?wall:lintel,tone[style][0],x,(from+ceil)/2,z,span,ceil-from,.3,inward)
    if(style==='lab' && solid) cement.shape(plane,teal,x-dx*.156,from+1.05,z-dz*.156,span,.12,1,inward)
    if(style!=='cave') return
    // The centre sits .65 m behind the face. Rotation about its normal preserves depth.
    const face=solid && exposed(rockFace,(p,i)=>dx*p.getX(i)+dz*p.getZ(i)<-.65)
    // Boulders break up the flat cave faces. They stay within the wall thickness of the player.
    for(let u=1.1-Math.max(w,d)/2;u<Math.max(w,d)/2;u+=2.3) for(let y=1.2;y<ceil-from+.5;y+=3.1) {
      const lump=1.5+rng()*.6,shade=rng()<.5?0x62574e:0x54493f,rise=from+y+rng(),tall=1.7+rng()*.5,lean=rng()
      const a=x+dx*.5+(dx?0:u),c=z+dz*.5+(dz?0:u)
      // Keep the wall clear behind the intercom panel, the wing sign and the balcony lamp.
      if([[6,2.3,25.7,3],[19,5.3,29.5,2.9],[-8.5,6.6,49.6,1.6]].some(([u,v,w,r])=>Math.abs(a-u)<r && Math.abs(rise-v)<2.1 && Math.abs(c-w)<1)) continue
      const cut=solid && buried(a,c,dx,dz),height=rise-tall-from
      const surface=cut?bedding(T,rockFace,face.index,shade,dx,dz,lean,height):rockFace
      const angle=cut && height>2.85?(lean-.5)*1.02:lean
      stone.shape(surface,cut?null:shade,a,rise,c,dx?1:lump,tall,dz?1:lump,dx?turn(0,angle):turn(0,0,angle))
    }
  })

  // The rim turns about the shaft. Its bounds must stay centred as the hub rotates.
  function finishRotor(parts) {
    const model=parts.finish(),g=model.geometry,p=g.attributes.position
    model.castShadow=false
    const point=new T.Vector3()
    let radius=0
    for(let i=0;i<p.count;i++) radius=Math.max(radius,point.fromBufferAttribute(p,i).lengthSq())
    g.boundingSphere=new T.Sphere(new T.Vector3(),Math.sqrt(radius))
  }

  function fan(x,y,r,pairs,tint) {
    const side=x<0?1:-1,rotor=group(scene,x,y,55.5),blades=batch(rotor)
    const sheet=impeller(T,false)
    for(let i=0;i<pairs;i++) blades.shape(i?sheet:impeller(T,true),0x384650,0,0,0,1,r,r,turn(side<0?Math.PI:0,i*Math.PI/pairs))
    finishRotor(blades)

    // The flange reaches the wall at the back and turns in around the blade tips.
    const section=[[1.09,-.25],[1.083,.14],[1.067,.19],[1.018,.19],[1,.14],[1,-.23]]
    const lip=new T.LatheGeometry(section.map(([width,h])=>new T.Vector2(width*r,h)),48)
    gear.shape(lip,0x596972,x,y,55.5,1,1,1,turn(0,0,-side*Math.PI/2))
    const opening=new T.CircleGeometry(1.014*r,48),colors=[],light=new T.Color(tint)
    for(let i=0;i<opening.attributes.position.count;i++) {
      const shade=i?.57+.12*opening.attributes.position.getY(i)/r:1
      light.clone().multiplyScalar(shade).toArray(colors,3*i)
    }
    opening.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    glass.shape(opening,null,x-side*.215,y,55.5,1,1,1,turn(side*Math.PI/2))
    // The intake guard is in front of the blades. The exhaust bars are behind them.
    for(const offset of side>0?[-.8,0,.8]:[-1.6,1.6]) {
      const span=2*Math.sqrt((1.05*r)**2-offset*offset)
      gear.shape(bevel(.05,side>0?.05:.08,span,.011),0x50616b,x+(side>0?.2:.1),y+offset,55.5,1,1,1)
    }
    return rotor
  }

  // Vent duct. The intake fan turns behind the spawn.
  // Only the open profile is visible. Both ends meet the ceiling frame or the floor.
  const rib=new T.PlaneGeometry(.12,1,5),{position:ribs,normal:normals}=rib.attributes
  for(let i=0;i<ribs.count;i++) {
    const j=i%6,s=j<3?-1:1,k=Math.min(j,5-j)
    ribs.setXYZ(i,s*(k===2?.046:.06),ribs.getY(i),[-.06,.046,.06][k])
    normals.setXYZ(i,k===2?0:s,0,k===2?1:0)
  }
  for(let x=-29;x<-11;x+=2) {
    for(const z of [53.56,57.44]) gear.shape(rib,0x66747c,x,5.25,z,1,2.5,1,z>55.5?turn(Math.PI):null)
    gear.shape(rib,0x66747c,x,6.54,55.5,1,4,1,turn(0,Math.PI/2))
  }
  // Long folds stiffen the sheet metal between the frames.
  const fold=bevel(19,.07,.06,.014)
  for(const z of [53.53,57.47]) for(const y of [4.75,5.75]) gear.shape(fold,0x4e5b63,-21,y,z,1,1,1)
  gear.shape(bevel(19,.018,1.4,.006),0x303b42,-21,4.009,55.5,1,1,1)
  const tread=new T.BoxGeometry(.055,.014,1.4),edge=tread.attributes.position
  for(let i=0;i<edge.count;i++) if(edge.getY(i)>0) edge.setX(i,.56*edge.getX(i))
  tread.computeVertexNormals()
  shell(tread,y=>y>-.99)
  for(let x=-29.5;x<-12;x+=.5) gear.shape(tread,0x414c53,x,4.022,55.5,1,1,1)
  const intake=fan(-30.25,5.3,1.185,3,0xcfe8ff)
  panelGlow(scene,-30,5.3,55.5,5,5,0xbfe4ff,.22).rotation.y=Math.PI/2
  // The sign stands on a plate in front of the duct ribs.
  gear.shape(bevel(2.76,.56,.06,.014),dark,-24,5.75,53.64,1,1,1)
  sign(scene,'VENT 3  /  INTAKE',-24,5.75,53.675,2.6,.42,'#2c3438','#e9c38f')
  for(const [z,lean] of [[53.9,.5],[54.6,.8],[57.1,-.6]]) beam(steel,-11.6,4,z,-11.2+Math.abs(lean),6.3,z+lean,.035)
  for(let i=0;i<4;i++) gear.box(i%2?black:hazard,-12,4.015,54+i,.9,.03,1)
  const lens=bevel(.5,.13,.2,.018),colours=[]
  for(let i=0;i<lens.attributes.position.count;i++) {
    new T.Color(lens.attributes.normal.getY(i)<0?0xffe2b0:0x374249).toArray(colours,3*i)
  }
  lens.setAttribute('color',new T.Float32BufferAttribute(colours,3))
  for(const x of [-18,-13]) {
    glass.shape(lens,null,x,6.535,55.5,1,1,1)
    panelGlow(scene,x,6.45,55.5,1.6,1.3,0xffc27a,.43).rotation.x=Math.PI/2
  }

  // Balcony, parapet and the ramp down to the cavern floor.
  stone.box(tone.cave[0],-5.65,1.995,53,.344,4.01,7)
  cement.shape(parapet(T,1,1.124,7),0x7d8387,-6,4.562,53,1,1,1)
  beam(0x68767f,-6,5.17,49.6,-6,5.17,56.4,.049)
  // Vertical ends meet both landings. The top follows the same plane as ground().
  const slope=lining(T,tone.cave[1],false).scale(12,.4,3),points=slope.attributes.position
  for(let i=0;i<points.count;i++) {
    points.setY(i,points.getY(i)-points.getX(i)/3)
    if(points.getX(i)>0) new T.Color(tone.cave[1]).toArray(slope.attributes.color.array,3*i)
  }
  slope.computeVertexNormals()
  stone.shape(slope,null,.5,1.8,58,1,1,1)
  for(const [,x,z,w,d,h] of steps) {
    cement.shape(parapet(T,w,h,d),0x7d8387,x,h/2,z,1,1,1)
    const cap=shell(parapet(T,w-.036,.03,.2),y=>y>=0)
    gear.shape(cap,0xffc533,x,h+.014,z,1,1,1)
  }
  sign(scene,'LABORATORY  9',-5.475,2.3,53,5.2,1.1,'#1a2228','#cfd8dc').rotation.y=Math.PI/2
  glass.box(0xffcd8f,-8.5,6.6,49.56,.9,.25,.124)
  panelGlow(scene,-8.5,6.6,49.64,2.6,1.9,0xffa850,.55)

  // Cavern: sump lake, pumps, stalactites and the intercom bay.
  const ripple=texture(256,ctx=>ripples(ctx,rng))
  ripple.wrapS=ripple.wrapT=T.RepeatWrapping
  ripple.colorSpace=T.NoColorSpace
  mesh(scene,new T.PlaneGeometry(10,12).rotateX(-Math.PI/2),sump(T,ripple),17.5,.05,51.5)
  const bank=exposed(rockFace,(p,i)=>.12+.3*p.getY(i)>0)
  const stones=bank.attributes.position,damp=[]
  for(let i=0;i<stones.count;i++) {
    const y=stones.getY(i),wet=clamp(.83-y*1.45,0,1)
    new T.Color(0x3f3833).lerp(new T.Color(0x172429),wet).toArray(damp,i*3)
  }
  bank.setAttribute('color',new T.Float32BufferAttribute(damp,3))
  for(let i=0;i<40;i++) {
    const side=i%4,u=rng()*(side<2?10:12)-(side<2?5:6),r=.5+rng()*.45
    stone.shape(bank,null,17.5+(side<2?u:side===2?-5:5),.12,51.5+(side<2?(side?6:-6):u),r,.3,r*.8,turn(i))
  }
  const foam=new T.RingGeometry(.927,1,18).rotateX(-Math.PI/2),lip=foam.attributes.position,foamTint=[]
  for(let i=0;i<lip.count;i++) {
    const a=Math.atan2(lip.getZ(i),lip.getX(i)),f=.4+.34*Math.sin(4*a)+.22*Math.cos(7*a)
    lip.setXYZ(i,lip.getX(i)*(1+.038*f),0,lip.getZ(i)*(1+.038*f))
    foamTint.push(.009+.046*f,.061+.175*f,.062+.148*f)
  }
  foam.setAttribute('color',new T.Float32BufferAttribute(foamTint,3))
  // Three tangent sections share the same bore. The straight ends enter the pump and the water.
  const inlet=new T.Vector3(11.5,1.5,0),bend=new T.Vector3(13,1.2,0),outlet=new T.Vector3(13.3,-.1,0)
  const top=bend.clone().lerp(inlet,.12),bottom=bend.clone().lerp(outlet,.14)
  const pipes=[new T.LineCurve3(inlet,top),new T.QuadraticBezierCurve3(top,bend,bottom),new T.LineCurve3(bottom,outlet)]
    .map((path,i)=>new T.TubeGeometry(path,i===1?4:1,.13,12))
  const body=bevel(1.6,1.8,3,.023),cover=parapet(T,1.7,.08,3.1),foot=shell(parapet(T,1.8,.1,3.2),y=>y>=0)
  const flange=new T.CylinderGeometry(1,1,1,10),indicator=shell(parapet(T,.1,.044,.3),y=>y>=0)
  const enamel=[],signal=[]
  for(let i=0;i<body.attributes.position.count;i++) {
    new T.Color(0x4a7564).multiplyScalar(.81+.31*body.attributes.position.getY(i)).toArray(enamel,3*i)
  }
  for(let i=0;i<indicator.attributes.position.count;i++) {
    const y=indicator.attributes.position.getY(i)
    new T.Color(0x6affb8).multiplyScalar(y>.018?1:y>0?.54:.16).toArray(signal,3*i)
  }
  body.setAttribute('color',new T.Float32BufferAttribute(enamel,3))
  indicator.setAttribute('color',new T.Float32BufferAttribute(signal,3))
  for(const z of [48,53.5]) {
    gear.shape(body,null,11,.9,z,1,1,1)
    art.quad('gauges',10.194,1.25,z+.75,1.1,.55,-Math.PI/2)
    art.quad('hazard',11.806,1.25,z,.9,.45,Math.PI/2)
    b.shape(foot,steel,11,.05,z,1,1,1)
    b.shape(cover,0x222b2e,11,1.84,z,1,1,1)
    for(const pipe of pipes) gear.shape(pipe,0x65787a,0,0,z,1,1,1)
    for(const [u,v,tilt] of [[11.9,1.42,Math.atan(5)],[13.14,.6,Math.atan(.3/1.3)]]) b.shape(flange,steel,u,v,z,.21,.07,.21,turn(0,0,tilt))
    for(const r of [.24,.44]) glass.shape(foam,null,13.3,.056,z,r,1,r,turn(r*9))
    b.shape(returnPipe(T,9.8,z===48?[0,0]:[0,1]),0x536769,11,6.7,z-.8,1,1,1)
    glass.shape(indicator,null,10.18,1.68,z+1,1,1,1,turn(0,0,Math.PI/2))
  }
  const angle=Math.atan(1.2/8),cut=Math.tan((Math.PI/2-angle)/2)
  b.shape(returnPipe(T,21.7,[0,-1],[cut,0]),0x536769,11,11.6,41.85,1,1,1,turn(0,Math.PI/2))
  b.shape(returnPipe(T,Math.hypot(8,1.2),null,[0,cut]),0x536769,15,11.6,30.4,1,1,1,turn(angle,0,-Math.PI/2))
  const grip=new T.TorusGeometry(1,.078,5,26),shaft=spoke(T,true),bar=spoke(T,false)
  const wheels=[48,53.5].map(z=>{
    const wheel=group(scene,10.1,1,z-.6),rim=batch(wheel)
    rim.shape(grip,0x2c3234,0,0,0,.62,.62,.62,turn(Math.PI/2))
    for(let i=0;i<3;i++) rim.shape(i?bar:shaft,0x97462c,0,0,0,1,1,1,turn(0,i*Math.PI/3))
    finishRotor(rim)
    return wheel
  })
  const spire=formation(T,true),base=rockFace.clone(),skirt=base.attributes.position,shade=[]
  for(let i=0;i<skirt.count;i++) {
    const y=skirt.getY(i)
    if(y<0) skirt.setY(i,y*1.5)
    new T.Color(0x4b433d).multiplyScalar(.53+.53*y).toArray(shade,3*i)
  }
  base.setAttribute('color',new T.Float32BufferAttribute(shade,3))
  base.computeVertexNormals()
  const flutes=spire.attributes.position,calcite=[]
  for(let i=0;i<flutes.count;i++) {
    const y=flutes.getY(i)+.5,a=Math.atan2(flutes.getX(i),flutes.getZ(i))
    const stain=.47+.91*y+.18*Math.sin(a*3+1.7*y)
    new T.Color(0x837663).multiplyScalar(stain).toArray(calcite,3*i)
  }
  spire.setAttribute('color',new T.Float32BufferAttribute(calcite,3))
  for(const [x,z,h] of spires) {
    stone.shape(spire,null,x,h/2,z,.85,h,.85)
    stone.shape(base,null,x,.2,z,1,.4,1)
  }
  const overhang=exposed(rockFace,(p,i)=>p.getY(i)<0)
  for(let i=0;i<34;i++) {
    const x=-3+rng()*26,z=31+rng()*27,h=1.2+rng()*3.2
    stone.shape(spike,i%3?0x5d534b:0x6a5d52,x,12-h/2,z,.3+h*.13,h,.3+h*.13,turn(i,Math.PI))
    if(i<22) stone.shape(overhang,0x514942,-3+rng()*26,12,31+rng()*27,2+rng()*2,.7+rng()*.6,2+rng()*2,turn(i))
  }
  gear.shape(bevel(3.2,1.5,.19,.02).translate(0,0,-.025),0x282f32,6,2.3,25.62,1,1,1)
  art.quad('speaker',4.95,2.45,25.694,.8,.8)
  art.quad('lines',6.45,2.5,25.694,1.9,.95)
  const green=lightFace(0x3ad6a0,.12,.06,.03),amber=lightFace(0xffa238,.12,.06,.03)
  for(let i=0;i<6;i++) glass.shape(i%3?green:amber,null,5.6+i*.34,1.8,25.7,1,1,1)
  const runAngle=-Math.atan(4/11.6)
  b.shape(returnPipe(T,5.9,[-1,0],null,.04),black,7.4,5.95,25.6,1,1,1,turn(runAngle))
  b.shape(returnPipe(T,Math.hypot(11.6,4),null,[1,0],.04),black,13.2,8.9,27.6,1,1,1,turn(runAngle,0,-Math.PI/2))
  mount(sign(scene,'LAB  WING',19,5.3,29.53,3,.7,'#d4dadd','#1a2228'))
  glass.shape(lightFace(0xf2fbff,2.6,.12,.12),null,19,4.55,29.56,1,1,1)
  panelGlow(scene,19,4.55,29.63,3,.9,0xdff4ff,.5)
  // The exhaust fan closes the view down the duct and lights the lake below it.
  cement.shape(bevel(.55,7,7,.045),0x5b6063,24.225,7.5,55.5,1,1,1)
  const exhaust=fan(23.7,7.5,2.9,2,0xbff7ee)
  panelGlow(scene,23.44,7.5,55.5,11,11,0x8ffff0,.18).rotation.y=-Math.PI/2
  const bat=new T.BufferGeometry()
  const wings=[]
  for(const s of [-1,1]) {
    const edge=[[0,0,-.1],[s*.16,.03,-.075],[s*.34,.03,.04],[s*.2,.018,.02],[s*.14,.01,.07],[s*.08,.01,.048],[0,0,.1]]
    if(s<0) edge.reverse()
    for(let i=0;i<edge.length;i++) wings.push(s*.095,.02,-.027,...edge[i],...edge[(i+1)%edge.length])
  }
  bat.setAttribute('position',new T.Float32BufferAttribute(wings,3))
  const bats=[0,1,2].map(()=>mesh(scene,bat,new T.MeshBasicMaterial({color:0x08090a,side:T.DoubleSide})))
  const drop=texture(32,ctx=>{
    const fade=ctx.createRadialGradient(16,16,1,16,16,16)
    fade.addColorStop(0,'#ffff')
    fade.addColorStop(1,'#fff0')
    ctx.fillStyle=fade
    ctx.fillRect(0,0,32,32)
  })
  const cloud=(color,opacity)=>{
    const sprite=new T.Sprite(new T.SpriteMaterial({map:drop,color,opacity,transparent:true,depthWrite:false}))
    scene.add(sprite)
    return sprite
  }
  // A flat haze lies on the lake. It ends at the surface, so the water does not cut it.
  const haze=cloud(0x1f9a88,.13)
  haze.position.set(17.5,2.5,51.5)
  haze.scale.set(15,4.9,1)
  // Sample the same soft spot across the ring width to feather both edges.
  const wavelet=new T.RingGeometry(.91,1,28).rotateX(-Math.PI/2),uv=wavelet.attributes.uv
  for(let i=0;i<uv.count;i++) uv.setXY(i,i<uv.count/2?0:1,.5)
  const drips=[[15,48],[20,54]].map(([x,z])=>{
    stone.shape(spike,0x6a5d52,x,10.6,z,.5,2.8,.5,turn(0,Math.PI))
    return {x,z,bead:cloud(0x9ffff0,.8),ring:mesh(scene,wavelet,
      new T.MeshBasicMaterial({map:drop,color:0xbffff4,transparent:true,depthWrite:false}),x,.07,z)}
  })
  const square=lightFace(0xffc27a,.3,.3,.2),conduit=new T.CylinderGeometry(1,1,1,8,1,true)
  for(const x of [-12,-8]) {
    glass.shape(square,null,x,3.5,35,1,1,1,turn(0,Math.PI/2))
    b.shape(x===-12?conduit:tyre,black,x+2,3.6,35,.02,4,.02,turn(0,0,Math.PI/2))
  }
  glow(scene,-10,3.3,35,0xffa850,2.4).material.opacity=.45

  // Power hall: two generators and the breaker wall that feeds the cameras.
  const casing=bevel(2.4,3,5,.026,3).rotateZ(Math.PI/2),paintwork=[],casePoints=casing.attributes.position
  for(let i=0;i<casePoints.count;i++) {
    const y=casePoints.getY(i)
    if(Math.abs(y)<1) casePoints.setY(i,y*2.3)
    new T.Color(0xa47e37).multiplyScalar(y<-1?.43:y>1?.66:1).toArray(paintwork,3*i)
  }
  casing.setAttribute('color',new T.Float32BufferAttribute(paintwork,3))
  const skid=shell(parapet(T,3.06,.12,5.06),y=>y>=0),cap=parapet(T,3.06,.08,5.06)
  const flyrim=new T.TorusGeometry(.9,.095,4,32,Math.PI*2,Math.PI/4)
  // The broad end of the axle covers the spoke roots. The narrow end enters the housing.
  const axle=shell(new T.CylinderGeometry(.098,.145,.222,16),y=>y<=0)
  const flywheels=[-25,-19.5].map(x=>{
    gear.shape(casing,null,x,1.2,38.5,1,1,1)
    b.shape(cap,0x242b30,x,2.44,38.5,1,1,1)
    b.shape(skid,steel,x,.06,38.5,1,1,1)
    art.quad('grille',x-.55,1.2,35.994,1.5,1.2,Math.PI)
    art.quad('hazard',x+.85,1.72,35.994,.9,.45,Math.PI)
    art.quad('gauges',x+.85,1.05,35.994,.9,.45,Math.PI)
    for(const side of [-1,1]) {
      art.quad('grille',x+side*1.506,1.3,38.1,2.4,1.3,side*Math.PI/2)
      art.quad('plate',x+side*1.506,1.6,40.2,.7,.52,side*Math.PI/2)
    }
    b.shape(conduit,steel,x+.9,3.8,37,.11,2.8,.11)
    const wheel=group(scene,x,1.3,41.14),rim=batch(wheel)
    rim.shape(flyrim,0x343c40,0,0,0,1,1,1)
    rim.shape(axle,0xb67b23,0,0,-.052,1,1,1,turn(0,-Math.PI/2))
    for(let i=0;i<3;i++) rim.shape(bar,0xca962c,0,0,0,1.4,1.45,1.38,turn(Math.PI/2,i*Math.PI/3))
    finishRotor(rim)
    return wheel
  })
  box(dark,-22,1.1,28.2,3,2.2,.6)
  for(const x of [-22.85,-21.6]) art.quad('breaker',x,1.15,28.506,1.2,1.7)
  const ready=lightFace(0x62ffb0,.1,.05,.02),busy=lightFace(0xffa238,.1,.05,.02)
  for(let i=0;i<6;i++) glass.shape(i%4?ready:busy,null,-23.3+i*.4,2.1,28.51,1,1,1)
  b.shape(shell(parapet(T,.12,.12,.6),y=>y>=0),0xb5321c,-20.8,1.25,28.56,1,1,1,turn(0,Math.PI/2))
  // The same flare covers the raised lens and the soft reflection on the steel.
  const breaker=panelGlow(scene,-20.8,1.7,28.511,.5,.5,0x52ffb0,1)
  const pilot=shell(new T.CylinderGeometry(.052,.25,.018,16,2),y=>y>=0)
  const {position:bulbFace,uv:flare}=pilot.attributes
  for(let i=0;i<bulbFace.count;i++) {
    const x=bulbFace.getX(i),y=bulbFace.getY(i),z=bulbFace.getZ(i)
    if(!y) bulbFace.setXYZ(i,x*.46,-.009,z*.46)
    const k=y>0?.7:y<0?2:1.45
    flare.setXY(i,.5+x*k,.5+z*k)
  }
  breaker.geometry=pilot.rotateX(Math.PI/2)
  mount(sign(scene,'POWER  /  CCTV',-22,2.75,27.53,2.6,.5,'#16424b','#70ffdd'))
  // Run the feed up the side of the plate and into the ceiling.
  b.shape(conduit,black,-23.44,3.68,28.1,.036,3,.036)
  b.shape(conduit,black,-19.21,5.17,28.1,.036,8.5,.036,turn(0,0,Math.PI/2))
  const powerLight=lightFace(0xfff2d0,.4,3,.08)
  for(const [x,z] of [[-22,31.5],[-22,39],[-17,34]]) {
    glass.shape(powerLight,null,x,5.16,z,1,1,1,turn(0,Math.PI/2))
    if(z<39) panelGlow(scene,x,5.11,z,1.8,3.4,0xffe2a8,.42).rotation.x=Math.PI/2
  }
  for(let i=0;i<14;i++) cement.shape(stripe,i%2?black:hazard,-28.75+i,.005,35.75,1,1,.3)

  // White corridor with doors north to the lab wing.
  const strip=lightFace(0xf2fbff,3,.5,.062)
  for(let x=-24;x<=42;x+=6) {
    glass.shape(strip,null,x,4.37,17.5,1,1,1,turn(0,Math.PI/2))
    if((x+24)%12===0) panelGlow(scene,x,4.33,17.5,3,1.42,0xdff4ff,.36).rotation.x=Math.PI/2
  }
  cement.shape(stripe,teal,8.5,.005,17.5,72,1,.25)
  const jamb=shell(new T.BoxGeometry(.12,3,.18,1,1,2),y=>y>=0),trim=jamb.attributes.position
  for(let i=0;i<trim.count;i++) {
    if(trim.getZ(i)===0) trim.setZ(i,.076)
    else if(trim.getZ(i)>0) trim.setX(i,.78*trim.getX(i))
  }
  jamb.computeVertexNormals()
  const headRail=parapet(T,3.24,.12,.14).rotateX(Math.PI)
  for(const [x,text] of [[6,'VOICE LAB'],[20,'BOOTHS 3-4'],[35,'ARCHIVE'],[-14,'SCRIPTS']]) {
    for(const side of [-1.54,1.54]) gear.shape(jamb,steel,x+side,1.5,15.48,1,1,1)
    gear.shape(headRail,steel,x,3.04,15.48,1,1,1)
    mount(sign(scene,text,x,3.62,15.53,2.4,.46,'#1a2228','#cfd8dc'))
  }
  mount(sign(scene,'RAIL DOCK  >',-22,3.5,19.47,2.6,.5,'#8f2f1a')).rotation.y=Math.PI
  cement.shape(shell(parapet(T,9,1.05,1),y=>y>=0),0xc3c9cc,13,.525,15,1,1,1)
  // The two bevels end inside the wall, beyond the upper corners of the glass.
  gear.shape(shell(parapet(T,9.04,.24,.3),y=>y>=0),steel,13,2.88,15,1,1,1,turn(0,Math.PI))
  pane.shape(shell(new T.BoxGeometry(),(y,z)=>!!z),0xffffff,13,1.9,15,9.04,1.74,.05)
  const sconce=lightFace(0xffc27a,.5,.25,.12),entry=lightFace(0xf2fbff,.5,2,.062)
  for(const z of [21,26]) glass.shape(entry,null,19,4.37,z-.5,1,1,1,turn(0,Math.PI/2))
  for(const z of [-10,-2,6,13,21,26]) glass.shape(sconce,null,-27.44,3,z,1,1,1,turn(Math.PI/2))
  for(const z of [-6,10]) panelGlow(scene,-27.37,3,z,2.2,1.6,0xffa850,.24).rotation.y=Math.PI/2
  const cable=new T.CylinderGeometry(.03,.03,40.8,8),lead=cable.attributes.position
  for(let i=0;i<lead.count;i++) if(lead.getX(i)<0) lead.setX(i,lead.getX(i)*2.7)
  cable.computeVertexNormals()
  b.shape(cable,black,-27.42,3.3,7,1,1,1,turn(0,Math.PI/2))

  // Script room: where the orders are written before a voice is found for them.
  gear.shape(bench(T,9,.95,1),null,-14,.475,6.6,1,1,1)
  gear.shape(bench(T,4,.9,1.4),null,-14,.45,10.2,1,1,1)
  const machine=shell(parapet(T,.5,.2,.3),y=>y>=0),hood=machine.attributes.position
  for(let i=0;i<hood.count;i++) if(hood.getY(i)>0) {
    hood.setX(i,hood.getX(i)*.95)
    if(hood.getZ(i)>0) hood.setY(i,hood.getY(i)-.033)
  }
  machine.computeVertexNormals()
  // The deck inclines through .3 radians. Its lower edge must still lie flat on the bench.
  const keyboard=shell(parapet(T,.46,.1,.24),y=>y>=0),keys=keyboard.attributes.position
  for(let i=0;i<keys.count;i++) {
    const z=keys.getZ(i)
    if(keys.getY(i)<0) keys.setY(i,(Math.sin(.3)*z-.06)/Math.cos(.3))
    if(keys.getY(i)>.045) keys.setZ(i,z+.008*Math.sign(z))
  }
  keyboard.computeVertexNormals()
  const platen=new T.CylinderGeometry(.052,.052,.59,16,1,true)
  const knob=shell(new T.CylinderGeometry(.06,.048,.03,12),y=>y>-.99)
  const stand=shell(new T.CylinderGeometry(.074,.09,.02,12),y=>y>=0)
  const stem=new T.CylinderGeometry(.009,.011,.28,6,1,true)
  const shadeForm=shell(new T.CylinderGeometry(.042,.125,.13,12,2),y=>y>=0),lipRing=shadeForm.attributes.position
  for(let i=0;i<lipRing.count;i++) if(lipRing.getY(i)===0) lipRing.setXYZ(i,1.23*lipRing.getX(i),.017,1.23*lipRing.getZ(i))
  shadeForm.computeVertexNormals()
  const bulb=shell(new T.CylinderGeometry(.123,.123,.012,12),y=>y<=0)
  for(let i=0;i<4;i++) {
    // Typewriter with a sheet in the roller, its keys and the finished pages beside it.
    const x=-17.3+i*2.2
    b.shape(machine,0x374347,x,1.05,6.5,1,1,1)
    b.shape(keyboard,0x404e56,x,1.01,6.74,1,1,1,turn(0,.3))
    art.quad('keys',x,1.062,6.756,.42,.21,0,.3-Math.PI/2)
    b.shape(platen,black,x,1.2,6.45,1,1,1,turn(0,0,Math.PI/2))
    for(const side of [-1,1]) b.shape(knob,0x7b8687,x+side*.29,1.2,6.45,1,1,1,turn(0,0,-side*Math.PI/2))
    box(0x8b9391,x-.33,1.25,6.5,.14,.016,.016,turn(.6,0,-.6))
    art.quad('script',x,1.36,6.462,.26,.36,0,-.16)
    art.quad('script',x+.5,.954,6.72,.24,.34,i*.3-.4,-Math.PI/2)
    art.quad('order',x-.52,.955,6.8,.24,.34,.2-i*.2,-Math.PI/2)
    // Desk lamp on a stand, with its light on the paper.
    const u=-16.6+i*2.2
    b.shape(stand,0x273237,u,.96,6.34,1,1,1)
    b.shape(stem,0x8b9391,u,1.1,6.34,1,1,1)
    gear.shape(shadeForm,0x398b8d,u,1.3,6.34,1,1,1)
    glass.shape(bulb,0xffe2b0,u,1.237,6.34,1,1,1)
    art.light('pool',u,.957,6.5,1.04,.82,0,-Math.PI/2)
  }
  for(let i=0;i<6;i++) art.quad(i%2?'script':'order',-15.4+i*.55,.904+i*.001,10.2+Math.sin(i*2)*.3,.28,.4,i*1.3,-Math.PI/2)
  box(dark,-12.6,.98,10.3,.5,.16,.36)
  art.quad('tapes',-12.6,.98,10.484,.5,.16)
  gear.shape(pressed(T,2.2,1.38,.055,.012).translate(0,0,-.0025),dark,-7.53,1.9,10,1,1,1,turn(-Math.PI/2))
  art.quad('board',-7.559,1.9,10,2.17,1.35,-Math.PI/2)
  const cabinet=shell(parapet(T,.14,1.96,.9),y=>y>=0)
  for(const z of [12.9,7.1]) {
    gear.shape(cabinet,0x54606a,-20.43,.98,z,1,1,1)
    art.quad('locker',-20.356,.98,z,.87,1.87,Math.PI/2)
  }
  mount(sign(scene,'ORDER 0412   /   TAKE 7   /   APPROVED',-14,3.1,5.53,6.4,.6,'#e9e2cf','#3a2a1e'))
  const chart=texture(512,ctx=>{
    ctx.scale(2,2)
    const paper=ctx.createLinearGradient(0,0,48,160)
    paper.addColorStop(0,'#c5bea9')
    paper.addColorStop(.5,'#e3dbc4')
    paper.addColorStop(1,'#d0c5aa')
    ctx.fillStyle=paper
    ctx.fillRect(0,0,256,160)
    ctx.strokeStyle='#6f6a55'
    for(let i=0;i<7;i++) {
      ctx.beginPath()
      ctx.ellipse(120,84,22+i*17,10+i*10,.4,0,6.3)
      ctx.stroke()
    }
    ctx.strokeStyle='#b5321c'
    ctx.lineWidth=5
    ctx.beginPath()
    ctx.arc(150,74,22,0,6.3)
    ctx.moveTo(128,52)
    ctx.lineTo(172,96)
    ctx.moveTo(172,52)
    ctx.lineTo(128,96)
    ctx.stroke()
  },320)
  chart.anisotropy=4
  const print=new T.MeshLambertMaterial({map:chart,emissiveMap:chart,emissive:0x5c5c5c})
  mounted(mesh(scene,new T.PlaneGeometry(3.2,2),print,-14,1.75,5.54),.044)
  glass.shape(lightFace(0xfff2d0,3,.5,.062),null,-14,4.37,10,1,1,1,turn(0,Math.PI/2))

  // Voice lab: booths, tape racks, the master console and its waveform wall.
  const boothPane=shell(new T.BoxGeometry(),(y,z)=>!!z),mullion=shell(new T.BoxGeometry(),y=>!y)
  const knee=shell(parapet(T,3.4,1.05,.2),y=>y>=0),rail=parapet(T,3.5,.12,3.5)
  const mat=shell(new T.BoxGeometry(3,.04,3),y=>y>=0).translate(0,-.01,0)
  const upright=new T.CylinderGeometry(1,1,1,6,1,true)
  const capsule=new T.CylinderGeometry(.066,.066,.22,10,3),skinMic=capsule.attributes.position,finishMic=[]
  for(let i=0;i<skinMic.count;i++) {
    const y=skinMic.getY(i),end=Math.abs(y)>.1
    const scale=end?y>0?.61:.39:1
    skinMic.setXYZ(i,skinMic.getX(i)*scale,end?y:y>0?.073:-.037,skinMic.getZ(i)*scale)
    new T.Color(end?0x283034:y>0?0x909998:0x596366).toArray(finishMic,i*3)
  }
  capsule.setAttribute('color',new T.Float32BufferAttribute(finishMic,3))
  capsule.computeVertexNormals()
  const lectern=parapet(T,.5,.03,.4),recording=lightFace(0xff3b2e,.6,.16,.124).translate(0,0,-.042)
  // The back is visible through the side glass.
  recording.setIndex(new T.BoxGeometry().index)
  recording.computeVertexNormals()
  for(const [x,z] of [[2.2,3.2],[2.2,9.8],[23.8,2.7],[23.8,9.8]]) {
    const out=x<13?1:-1
    for(const [a,c] of [[0,-1.6],[0,1.6],[out*1.6,0]]) {
      const r=a?turn(Math.PI/2):null
      gear.shape(knee,0x889b9e,x+a,.525,z+c,1,1,1,r)
      // The panes end at the corner posts, so they never overlap. Their upper and lower edges are inside the frame.
      pane.shape(boothPane,0xffffff,x+a,1.8,z+c,3.14,1.52,.04,r)
    }
    for(const side of [-1,1]) gear.shape(mullion,steel,x+out*1.6,1.8,z+side*1.6,.07,1.5,.07)
    gear.shape(rail,0x354146,x,2.61,z,1,1,1)
    b.shape(mat,0x493949,x,.03,z,1,1,1)
    box(0x49394a,x-out*1.6,1.3,z,.12,2.6,3.2)
    for(let i=0;i<3;i++) for(let j=0;j<2;j++) art.quad('foam',x-out*1.536,.68+j*1.24,z-1.04+i*1.04,1.04,1.24,out*Math.PI/2)
    b.shape(upright,0x707c7e,x,.725,z,.022,1.45,.022)
    b.shape(capsule,null,x,1.55,z,1,1,1)
    gear.shape(lectern,0x30393b,x+out*.7,1.05,z+.5,1,1,1,turn(.5,-.5))
    b.shape(upright,0x707c7e,x+out*.7,.52,z+.5,.02,1.04,.02)
    glass.shape(recording,null,x+out*1.72,2.36,z,1,1,1,turn(out*Math.PI/2))
  }
  const onAir=[[2.2,3.2],[23.8,9.8]].map(([x,z])=>{
    const out=x<13?1:-1,lamp=panelGlow(scene,x+out*1.745,2.36,z,1.5,.75,0xff3b2e,1)
    lamp.rotation.y=out*Math.PI/2
    return lamp
  })
  const reels=[]
  const rack=shell(parapet(T,1,2.4,6),y=>y>=0)
  const standby=lightFace(0xffa238,.16,.05,.032),live=lightFace(0x62ffb0,.16,.05,.032)
  for(const x of [9,17]) {
    gear.shape(rack,0x424d53,x,1.2,7,1,1,1)
    for(const side of [-1,1]) {
      const face=x+side*.506,yaw=side*Math.PI/2
      if(side*(13-x)>0) {
        // The inner face carries two tape machines with a shelf of takes between them.
        for(const z of [5.5,8.5]) art.quad('deck',face,1.55,z,1.9,1.45,yaw)
        for(let j=0;j<4;j++) art.quad(j%2?'tapes2':'tapes',face,.5+j*.5,7,.96,.4,yaw)
        for(const z of [5,6,8,9]) reels.push([x+side*.54,1.75,z,yaw,z%2?2.6:-1.9])
      } else for(let j=0;j<4;j++) for(let i=0;i<3;i++) art.quad((i+j)%2?'tapes2':'tapes',face,.44+j*.52,5+i*2,1.96,.42,yaw)
      for(let i=0;i<5;i++) glass.shape((i+x)%3?live:standby,null,x+side*.515,2.3,4.6+i*1.2,1,1,1,turn(yaw))
    }
  }
  gear.shape(shell(parapet(T,5,1.095,1.2),y=>y>=0).translate(0,-.0025,0),0x39454b,13,.55,-.8,1,1,1)
  // The top keeps the angle of the meters. Its lower edge seats inside the plinth.
  const consoleTop=shell(new T.BoxGeometry(4.8,.06,1),y=>y>=0),table=consoleTop.attributes.position
  for(let i=0;i<table.count;i++) {
    const z=table.getZ(i)
    table.setXYZ(i,table.getX(i),table.getY(i)<0?-.081:.03*Math.cos(.2)-z*Math.sin(.2),z*Math.cos(.2)+.03*Math.sin(.2))
  }
  consoleTop.computeVertexNormals()
  gear.shape(consoleTop,0x1e2629,13,1.16,-.7,1,1,1)
  // Meter bridge on the sloped top, louvres in the plinth and a tape machine on each side of the wall display.
  for(const side of [-1,1]) art.quad('vu',13+side*1.18,1.16+Math.cos(.2)*.034,-.7+Math.sin(.2)*.034,2.3,.92,0,.2-Math.PI/2)
  for(const x of [11.5,14.5]) art.quad('grille',x,.5,-.194,1.6,.7)
  art.quad('order',13,.62,-.194,.34,.46)
  for(let i=0;i<8;i++) glass.shape(i%4?ready:busy,null,11.25+i*.5,1.07,-.19,.8,.8,2.45)
  const wallDeck=pressed(T,2,1.588,.225,.014).translate(0,.005,-.0125)
  for(const x of [7.2,18.8]) {
    gear.shape(wallDeck,0x455158,x,2.5,-1.38,1,1,1)
    art.quad('deck',x,2.55,-1.274,1.9,1.45)
    reels.push([x-.5,2.75,-1.25,0,2.2],[x+.5,2.75,-1.25,0,2.2])
  }
  const wave=texture(512,ctx=>{
    const tube=ctx.createLinearGradient(0,0,0,128)
    tube.addColorStop(0,'#041012')
    tube.addColorStop(.38,'#0d2021')
    tube.addColorStop(1,'#041113')
    ctx.fillStyle=tube
    ctx.fillRect(0,0,512,128)
    ctx.fillStyle='#143238'
    for(let x=0;x<512;x+=32) ctx.fillRect(x,0,1,128)
    ctx.fillRect(0,64,512,1)
    const trace=ctx.createLinearGradient(0,0,0,128)
    trace.addColorStop(0,'#2bba94')
    trace.addColorStop(.5,'#80ffd7')
    trace.addColorStop(1,'#2bba94')
    ctx.fillStyle=trace
    for(let i=0;i<171;i++) {
      const x=i*512/171
      const u=x*Math.PI/256,h=4+Math.abs(Math.sin(u*5)*Math.sin(u*19+1)+.5*Math.sin(u*43))*46*(.35+.65*Math.abs(Math.sin(u*2)))
      ctx.fillRect(x,64-h,2,h*2)
    }
  },128)
  wave.wrapS=T.RepeatWrapping
  wave.repeat.x=.5
  gear.shape(pressed(T,9.4,2.6,.14,.04).translate(0,0,-.02),0x263033,13,3.3,-1.42,1,1,1)
  mesh(scene,new T.PlaneGeometry(9,2.25),new T.MeshBasicMaterial({map:wave}),13,3.3,-1.36)
  const squareLight=lightFace(0xfff4e0,2,2,.062)
  for(const [x,z] of [[7,4],[19,4],[7,11],[19,11],[13,7.5]]) glass.shape(squareLight,null,x,4.97,z,1,1,1,turn(0,Math.PI/2))
  panelGlow(scene,13,4.93,7.5,5,5,0xffe6bc,.3).rotation.x=Math.PI/2

  // Archive: tape shelves and the empty cradle of the master reel.
  const shelf=shell(parapet(T,1.2,2.6,10),y=>y>=0),shelfLip=parapet(T,1.26,.06,10.02)
  for(const x of [31.5,39]) {
    gear.shape(shelf,0x434f56,x,1.3,6.5,1,1,1)
    for(let j=0;j<3;j++) gear.shape(shelfLip,0x717d80,x,.22+j*.82,6.5,1,1,1)
    for(const side of [-1,1]) for(let i=0;i<5;i++) for(let j=0;j<3;j++) {
      art.quad((i+j+(side>0))%2?'tapes2':'tapes',x+side*.606,.56+j*.82,2.5+i*2,1.9,.62,side*Math.PI/2)
    }
  }
  // An open transport case for the master reel. Only the saddles and the foam are left.
  const caseSide=shell(new T.BoxGeometry(),y=>!y)
  gear.shape(caseSide,0x39464c,39.6,.5,-.5,1.8,1,1.2)
  for(const x of [38.74,40.46]) for(const z of [-1.06,.06]) gear.shape(caseSide,0x8d989d,x,.52,z,.1,1.04,.1)
  gear.shape(parapet(T,1.84,.06,1.24),0x90999d,39.6,1.03,-.5,1,1,1)
  b.shape(pressed(T,1.6,1,.02,.009),0x191d1f,39.6,1.064,-.5,1,1,1,turn(0,-Math.PI/2))
  const latch=pressed(T,.09,.16,.05,.008)
  for(const x of [39.02,40.18]) gear.shape(latch,0x99a2a6,x,.5,.115,1,1,1)
  art.quad('cradle',39.6,.6,.106,.9,.66)
  art.quad('order',40.5,.955,11.6,.26,.36,.4,-Math.PI/2)
  // Bend each strip around the reel. Both ends stay closed and the lining meets the steel.
  function cradle(outer,inner,width,felt) {
    const g=new T.BoxGeometry(Math.PI,1,width,12),p=g.attributes.position
    if(felt) shell(g,y=>y>=0)
    for(let i=0;i<p.count;i++) {
      const a=p.getX(i),r=p.getY(i)<0?outer:inner
      p.setXY(i,r*Math.sin(a),-r*Math.cos(a))
    }
    g.computeVertexNormals()
    return g
  }
  const saddle=cradle(.44,.36,.3,false),felt=cradle(.36,.329,.22,true)
  for(const side of [-.42,.42]) {
    gear.shape(saddle,0xa7b1b4,39.6+side,1.5,-.5,1,1,1,turn(Math.PI/2))
    b.shape(felt,0x873a2f,39.6+side,1.5,-.5,1,1,1,turn(Math.PI/2))
    for(const z of [-.26,.26]) gear.shape(caseSide,0x7d868a,39.6+side,1.12,-.5+z,.09,.16,.1)
  }
  // The lid stands open against the wall. Two straps hang from it.
  gear.shape(bevel(1.8,.9,.08,.016),0x3a444a,39.6,1.5,-1.13,1,1,1,turn(0,-.12))
  b.shape(pressed(T,1.62,.74,.03,.014),0x191d1f,39.6,1.5,-1.08,1,1,1,turn(0,-.12))
  const strap=new T.BoxGeometry(.07,.62,.02,1,2),web=strap.attributes.position
  for(let i=0;i<web.count;i++) if(!web.getY(i)) web.setZ(i,web.getZ(i)+.019)
  strap.computeVertexNormals()
  for(const x of [39,40.2]) b.shape(strap,0xb89b5e,x,1.36,-1.05,1,1,1,turn(0,-.12))
  glass.shape(lightFace(0xff3b2e,.12,.05,.03),null,40.3,1.07,.02,1,1,1,turn(0,-Math.PI/2))
  mount(sign(scene,'MASTER REEL  >  RAIL DOCK  20:10',38.4,2.6,-1.47,4.6,.5,'#8f2f1a'))
  gear.shape(bench(T,1.4,.95,3),null,40.6,.475,12.6,1,1,1)
  reels.push([40.6,1,12,0,1.7,1],[40.6,1,13.2,0,-2.3,1],[32.13,1.9,10.6,Math.PI/2,1.5])
  for(const z of [3,10]) {
    glass.shape(squareLight,null,35.5,4.97,z,1,1,1,turn(0,Math.PI/2))
    panelGlow(scene,35.5,4.93,z,4,4,0xffe6bc,.3).rotation.x=Math.PI/2
  }
  for(const z of [-4,-10]) glass.shape(sconce,null,37.44,3.4,z,1,1,1,turn(-Math.PI/2))
  for(const x of [33.8,37.2]) for(let i=0;i<5;i++) cement.shape(stripe,0xefba39,x,.005,-12.2+i*2.4,.3,1,1.6)
  // Every reel shares one geometry. Each frame only rewrites their matrices.
  // The flanges take the reel face from the atlas. The edge shows the wound tape.
  // The back of every reel meets either its deck, shelf or the worktop.
  const disc=shell(new T.CylinderGeometry(.3,.293,.05,24),y=>y>-.8).translate(0,-.025,0).rotateX(Math.PI/2)
  const hub=shell(new T.CylinderGeometry(.057,.065,.022,12),y=>y>=0).translate(0,.01,0).rotateX(Math.PI/2)
  for(const part of [disc,hub]) {
    const [u0,v0,u1,v1]=sheet.where.reel,[a,c,b,d]=sheet.where.rim,{position:p,uv,normal}=part.attributes
    for(let i=0;i<uv.count;i++) {
      if(part===hub || normal.getZ(i)>.5) uv.setXY(i,u0+(.5-p.getY(i)*1.58)*(u1-u0),v0+(.5+p.getX(i)*1.58)*(v1-v0))
      else uv.setXY(i,(a+b)/2,uv.getY(i)?d:c)
    }
  }
  const spools=new T.InstancedMesh(mergeGeometries([disc,hub]),new T.MeshLambertMaterial({map:sheet.map}),reels.length),pose=new T.Object3D()
  // The reels rotate in place, so one bound covers every frame.
  spools.boundingSphere=new T.Sphere().setFromPoints(reels.map(([x,y,z])=>new T.Vector3(x,y,z)))
  spools.boundingSphere.radius+=Math.hypot(.3,.05)+.001
  scene.add(spools)

  // Rail dock: platform, crane, dispatch office and the fortress freight.
  // The platform edge turns down into the pit. Its other edges meet the rock.
  const slab=shell(new T.BoxGeometry(80,.9,15,1,2,4),(y,z)=>y>0 || z<0)
  const curb=slab.attributes.position,slabColors=[]
  for(let i=0;i<curb.count;i++) {
    const y=curb.getY(i),z=curb.getZ(i)
    if(z===-7.5 && !y) curb.setXYZ(i,curb.getX(i),.428,-7.522)
    if(Math.abs(z)===3.75) curb.setZ(i,z<0?-7.24:6.6)
    const shade=y<0?.29:z===-7.5?1.32:z===7.5?.66:1
    new T.Color(tone.hall[1]).multiplyScalar(shade).toArray(slabColors,3*i)
  }
  slab.setAttribute('color',new T.Float32BufferAttribute(slabColors,3))
  slab.computeVertexNormals()
  cement.shape(slab,null,10.5,-.45,-21,1,1,1)
  cement.shape(stripe,0x383c3d,10.5,-.9,-32,84,1,7)
  cement.shape(stripe,0xf4bd38,10.5,.005,-28.1,80,1,.3)
  // The rail heads and crane flanges share a rolled section. Both ends are buried.
  function rolled(rows) {
    const n=rows.length-1,g=shell(new T.BoxGeometry(1,n,1,1,n),(y,z)=>y || z)
    const p=g.attributes.position,colors=[]
    for(let i=0;i<p.count;i++) {
      const [height,width,color]=rows[p.getY(i)+n/2]
      p.setY(i,height)
      p.setZ(i,width*Math.sign(p.getZ(i)))
      new T.Color(color).toArray(colors,i*3)
    }
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    g.computeVertexNormals()
    return g
  }
  const track=rolled([[-.07,.055,0x443731],[-.056,.055,0x685449],[-.04,.013,0x513f38],
    [.026,.013,0x4b403b],[.037,.037,0x665750],[.062,.037,0x899295],[.07,.031,0xc1c8c7]])
  for(const side of [-1,1]) b.shape(track,null,10.5,-.74,-31.2+side*.72,84,1,1)
  // The platform is the only open side of the track.
  const sleeper=shell(new T.BoxGeometry(),(y,z)=>y>=0 && z>=0)
  for(let x=-31;x<53;x+=1.5) b.shape(sleeper,Math.sin(x*3)<0?0x493931:0x3f332b,x,-.86,-31.2,.26,.1,2.4)
  const girder=shell(new T.BoxGeometry(),(y,z)=>y<=0 && !z),hallLamp=lightFace(0xffcf8a,.5,1.6,.08)
  for(let x=-24;x<=48;x+=8) {
    cement.shape(wall,0x73797c,x,4.5,-13.72,.8,9,.44,turn(Math.PI))
    cement.shape(wall,0x73797c,x,4.5,-35.28,.8,9,.44)
    cement.shape(girder,0x666b6d,x,8.7,-24.5,.8,.6,21.6)
    glass.shape(hallLamp,null,x,8.36,-21,1,1,1,turn(0,Math.PI/2))
    if((x+24)%16===0) panelGlow(scene,x,8.31,-21,3,4.8,0xffb45c,.4).rotation.x=Math.PI/2
    // Each lamp throws a pool on the platform and washes the walls between the ribs.
    art.light('pool',x,.03,-21,10,10,0,-Math.PI/2)
    if(x<48) {
      art.light('wash',x+4,5.2,-35.49,6.6,7)
      art.light('wash',x+4,5.2,-13.51,6.6,7,Math.PI)
    }
  }
  const hall=[-20,2,20].map(x=>{
    const lamp=new T.PointLight(0xffc890,70,30)
    lamp.position.set(x,6.2,-26.5)
    scene.add(lamp)
    return lamp
  })
  art.slab(b,dark,'board',10,2.1,-13.56,2.4,1.5,Math.PI,.06)
  for(const x of [-12,26]) art.quad('hazard',x,2,-13.505,1.2,.6,Math.PI)
  const board=sign(scene,'FORTRESS LINE     20:10',10,6.2,-26,8,.9,'#101418','#ffb45c')
  board.geometry=new T.BoxGeometry(8,.9,.08)
  const panel=board.geometry.attributes
  for(let i=0;i<panel.uv.count;i++) if(panel.normal.getZ(i)<1) panel.uv.setXY(i,.02,.02)
  for(const x of [6.4,13.6]) b.shape(upright,steel,x,7.825,-26,.03,2.35,.03)
  const leg=shell(parapet(T,.56,7.402,.56),y=>y>=0)
  for(const x of [-4,18]) b.shape(leg,hazard,x,3.7,-23,1,1,1)
  const bridge=rolled([[-.25,.2,0x976327],[-.2,.2,0xf1bd43],[-.18,.056,0xb57d22],
    [.18,.056,0xe4a632],[.2,.2,0xf8ca59],[.25,.2,0xd6992b]])
  b.shape(bridge,null,7,7.15,-23,21.5,1,1)
  const trolley=group(scene,7,6.9,-23),hoist=batch(trolley)
  hoist.shape(bevel(1.2,.5,.9,.025),0x41505a,0,0,0,1,1,1)
  hoist.shape(upright,0x626668,0,-1.35,0,.025,2.3,.025)
  hoist.shape(bevel(1.5,1.4,1.5,.028),0x687250,0,-3.2,0,1,1,1)
  hoist.shape(parapet(T,1.6,.06,.2),0x272b2b,0,-2.5,0,1,1,1)
  finishWith(hoist,'steel')
  for(const [x,z,w,d] of [[24,-17,.4,6.6],[27,-20,6.4,.4],[30,-18.6,.4,3.2]]) {
    // The front sill fits between the two side walls.
    const sill=shell(parapet(T,w>d?5.6:w,1.05,d),y=>y>=0)
    cement.shape(sill,0xc3c9cc,x,.525,z,1,1,1)
    // Stop the panes at the posts that carry the roof.
    const near=z===-17?.2:z===-18.6?.1:0
    pane.shape(boothPane,0xffffff,x,1.75,z+near,w>d?5.92:d-.3,1.42,.05,w>d?null:turn(Math.PI/2))
  }
  for(const [x,z] of [[24,-20],[30,-20],[24,-13.8],[30,-17.06]]) b.shape(mullion,0x566168,x,1.94,z,.12,1.78,.12)
  b.shape(parapet(T,6.7,.14,6.8),0x354047,27,2.9,-16.85,1,1,1)
  b.shape(shell(new T.BoxGeometry(),y=>y<=0),0x273137,27,2.63,-20,6.4,.4,.42)
  mount(sign(scene,'DISPATCH',27,2.63,-20.23,2.6,.36,'#101418','#ffb45c')).rotation.y=Math.PI
  // Dispatch desk: the manifest on screen, a keyboard, the paper copy and an in-tray.
  b.shape(shell(parapet(T,3,1,.9),y=>y>=0),0x3a464b,27,.5,-19.1,1,1,1)
  const drawer=pressed(T,.9,.72,.022,.012),pull=pressed(T,.24,.035,.036,.005)
  for(let i=0;i<3;i++) {
    b.shape(drawer,0x56646b,26+i,.52,-18.64,1,1,1)
    b.shape(pull,0x9aa5a7,26+i,.7,-18.62,1,1,1)
  }
  // The tube cabinet narrows towards the back. Keep a narrow edge around the glass.
  const monitor=new T.BoxGeometry(.9,.58,3,1,1,3),housing=monitor.attributes.position
  for(let i=0;i<housing.count;i++) {
    const z=housing.getZ(i),scale=z<-1?.71:z>1?.96:1
    housing.setXYZ(i,housing.getX(i)*scale,housing.getY(i)*scale,z<-1?-.15:z<0?.06:z<1?.13:.15)
  }
  monitor.computeVertexNormals()
  b.shape(monitor,0x33393b,26.4,1.3,-19.41,1,1,1)
  b.shape(shell(parapet(T,.47,.05,.32),y=>y>=0),0x212c33,26.4,1.02,-19.358,1,1,1)
  art.glow('screen',26.4,1.3,-19.256,.82,.54)
  panelGlow(scene,26.4,1.3,-19.25,1.36,.85,0x66ffd0,.25)
  const keypad=shell(parapet(T,.5,.04,.18),y=>y>=0),pad=keypad.attributes.position
  for(let i=0;i<pad.count;i++) if(pad.getY(i)>0) pad.setY(i,pad.getY(i)-.1*pad.getZ(i))
  keypad.computeVertexNormals()
  b.shape(keypad,0x636968,26.4,1.02,-18.95,1,1,1)
  b.shape(pressed(T,.34,.46,.02,.005),0x795338,27.6,1.008,-19,1,1,1,turn(.2,-Math.PI/2))
  art.quad('order',27.6,1.02,-19,.3,.42,.2,-Math.PI/2)
  const tray=shell(new T.BoxGeometry(.34,3,.26,1,3),y=>y>=0),rimEdge=tray.attributes.position
  for(let i=0;i<rimEdge.count;i++) {
    const x=rimEdge.getX(i),y=rimEdge.getY(i),z=rimEdge.getZ(i),trim=y>0?.011:0
    rimEdge.setXYZ(i,x-trim*Math.sign(x),y<-1?-.04:y>1?.038:.051,z-trim*Math.sign(z))
  }
  tray.computeVertexNormals()
  b.shape(tray,0x69777e,28.1,1.04,-19.2,1,1,1)
  art.quad('script',28.1,1.082,-19.2,.3,.22,0,-Math.PI/2)
  const cup=shell(new T.CylinderGeometry(1,1,3,12,3),y=>y>=0),rimCup=cup.attributes.position,cupColors=[]
  for(let i=0;i<rimCup.count;i++) {
    const y=rimCup.getY(i),r=y<-1?.036:y<0?.045:y<1?.041:.032
    const n=cup.attributes.normal,side=y>0?-1:1
    if(!n.getY(i)) {
      const up=Math.abs(y)<1?.8:-.09*side,scale=1/Math.hypot(1,up)
      n.setXYZ(i,side*scale*n.getX(i),up*scale,side*scale*n.getZ(i))
    }
    rimCup.setXYZ(i,r*rimCup.getX(i),y<-1?-.05:y>1?-.04:.05,r*rimCup.getZ(i))
    new T.Color(y>1?0x625e56:y>0?0xcbc8be:0xeeeade).toArray(cupColors,3*i)
  }
  cup.setAttribute('color',new T.Float32BufferAttribute(cupColors,3))
  b.shape(cup,null,25.75,1.05,-19,1,1,1)
  glass.shape(squareLight,null,27,2.8,-17,.8,.8,1,turn(0,Math.PI/2))
  panelGlow(scene,27,2.76,-17,3,3,0xffe6bc,.4).rotation.x=Math.PI/2
  const signals=[50.2,-29.2].map(x=>{
    const casing=bevel(.3,.9,.3,.036),p=casing.attributes.position
    for(let i=0;i<p.count;i++) {
      if(p.getZ(i)<0 && p.getX(i)*x>0) p.setX(i,p.getX(i)+Math.sign(x)*.16)
    }
    casing.computeVertexNormals()
    b.shape(casing,0x252c30,x,4.9,-28.3,1,1,1)
    return panelGlow(scene,x,4.9,-28.14,1.9,1.9,0xff2a1a,1)
  })
  for(const x of [-1,15]) lights.push(glow(scene,x,7.6,-23,0xffa238,2))
  // Wagon slots are twelve metres. A flat car and a box car repeat every two slots,
  // so the rake can slide by one pair and jump back without a seam.
  const z=-31.2
  // The platform faces the same side of every car for the whole departure.
  const nearSide=shell(new T.BoxGeometry(),(y,z)=>z>=0)
  const deck=nearSide.clone().scale(11,.272,2.5).translate(0,.016,0)
  const bogie=shell(new T.BoxGeometry(2.2,2,1.8,1,2),(y,z)=>z>=0 && y<=0),truck=bogie.attributes.position
  for(let i=0;i<truck.count;i++) {
    const y=truck.getY(i)
    truck.setXYZ(i,truck.getX(i)*(y>0?.69:y<0?.86:1),y>0?.285:y<0?-.15:.045,truck.getZ(i)*(y<0?.8:1))
  }
  bogie.computeVertexNormals()
  // Keep the tread on the rail. The deck covers the upper arc.
  function wheelset(segments) {
    const wheel=exposed(shell(new T.CylinderGeometry(1,1,1,segments),y=>y>=0),(p,i)=>p.getZ(i)>-.78)
    const hub=wheel.attributes.position,iron=[]
    for(let i=0;i<hub.count;i++) {
      const rim=Math.hypot(hub.getX(i),hub.getZ(i))>.5
      new T.Color(!rim?0x15191a:wheel.attributes.normal.getY(i)?0x44484a:0x625c54).toArray(iron,i*3)
    }
    return wheel.setAttribute('color',new T.Float32BufferAttribute(iron,3))
  }
  const nearWheel=wheelset(16),farWheel=wheelset(12)
  function wagon(g,x,body) {
    const c=x+6
    g.shape(deck,0x354047,c,.2,z,1,1,1)
    for(const end of [-3.6,3.6]) {
      g.shape(bogie,0x2a3032,c+end,-.2,z,1,1,1)
      for(const a of [-.7,.7]) for(const side of [-1,1]) {
        g.shape(side>0?nearWheel:farWheel,null,c+end+a,-.25,z+side*.72,.42,.14,.42,turn(0,Math.PI/2))
      }
    }
    for(const end of [.25,11.75]) g.shape(nearSide,0x272c2d,x+end,.1,z,.5,.2,.3)
    body(g,c)
  }
  // The card spans the raised ribs. Its ink stays on the outer face.
  const label=(g,x,y,face,w,h,d=.024)=>{
    g.shape(nearSide,0xd8d2c0,x,y,face,w,h,d)
    const print=face+d/2+.003
    for(let i=0;i<3;i++) g.shape(plane,0x23282c,x-w*.12-(i%2)*w*.08,y+h*(.26-i*.24),print,w*.6-(i%2)*w*.16,h*.1,1)
    g.shape(plane,0xb5321c,x+w*.36,y+h*.2,print,h*.3,h*.3,1)
  }
  const cargo=[[4.6,1.55,2.3,1.1],[3.4,1.25,2.2,.95]].map(([w,h,d,y])=>{
    const height=y+h/2+.011-.31,band=shell(parapet(T,.08,height,d+.024),y=>y>=0),p=band.attributes.position
    for(let i=0;i<p.count;i++) p.setX(i,.04*Math.sign(p.getX(i)))
    band.computeVertexNormals()
    band.translate(0,.31+height/2-1.14,0)
    return {load:shell(parapet(T,w,h,d),y=>y>=0),band}
  })
  const flat=(g,c)=>{
    g.shape(cargo[0].load,0x647450,c-2.3,1.1,z,1,1,1)
    g.shape(cargo[1].load,0x827b61,c+2.6,.95,z,1,1,1)
    label(g,c-2.3,1.3,z+1.16,1.1,.44)
    label(g,c+2.6,1.1,z+1.11,.8,.34)
    for(const x of [-3.6,-1,1.6,3.6]) g.shape(cargo[x<0?0:1].band,0x282927,c+x,1.14,z,1,1,1)
    for(const x of [-5.2,5.2]) for(const side of [-1,1]) g.shape(nearSide,0x40474a,c+x,.9,z+side*1.2,.1,1.2,.1)
  }
  // Return each end of a grab iron into the body of the car.
  function grab(length,r,depth) {
    const g=new T.CylinderGeometry(1,1,1,6,3,true),p=g.attributes.position
    for(let i=0;i<p.count;i++) {
      const y=p.getY(i),z=p.getZ(i)*r,end=Math.abs(y)>.4
      p.setXYZ(i,p.getX(i)*r,Math.sign(y)*(length/2+(end?z-r:-2.5*r)),end?-depth:z)
    }
    g.computeVertexNormals()
    return g
  }
  // Fold the edges back around the recessed field of a sliding door.
  function sliding(w,h,d,paint) {
    const g=shell(new T.BoxGeometry(w,h,3,1,1,3),(y,z)=>z>=0),p=g.attributes.position,colors=[]
    const rows=[[0,-.035,.38],[.015,d,1.32],[.069,d,.96],[.09,d-.022,.7]]
    for(let i=0;i<p.count;i++) {
      const x=p.getX(i),y=p.getY(i),[r,z,shade]=rows[p.getZ(i)+1.5]
      p.setXYZ(i,x-r*Math.sign(x),y-r*Math.sign(y),z)
      new T.Color(paint).multiplyScalar(shade*(y<0?.76:1)).toArray(colors,3*i)
    }
    g.computeVertexNormals()
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    return g
  }
  // The roof shades the upper panels. Dirt gathers beside the bottom rail.
  function carriage(tint) {
    const g=shell(new T.BoxGeometry(10.6,3,2.8,1,3),(y,z)=>!y && z>=0),p=g.attributes.position,colors=[]
    for(let i=0;i<p.count;i++) {
      const y=p.getY(i)
      if(Math.abs(y)<1) p.setY(i,y*2.35)
      new T.Color(tint).multiplyScalar(y>1?.51:y<-1?.47:y<0?.89:1).toArray(colors,3*i)
    }
    return g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  }
  const freightBody=carriage(0x984e36),coachBody=carriage(0xf7b64a)
  const vanDoor=sliding(2.6,2.6,.054,0x974932),vanPull=grab(1.1,.024,.048).translate(0,0,.027)
  const rung=grab(.5,.022,.064),roof=parapet(T,10.8,.14,3)
  const coverRail=shell(new T.BoxGeometry(),(y,z)=>!y && z>=0)
  const boxcar=(g,c)=>{
    g.shape(freightBody,null,c,1.85,z,1,1,1)
    g.shape(roof,0x555d60,c,3.42,z,1,1,1)
    g.shape(vanDoor,null,c,1.75,z+1.42,1,1,1)
    label(g,c-3.6,1.3,z+1.425,1,.5,.054)
    label(g,c+3.4,2.4,z+1.425,.7,.3,.054)
    for(const x of [-5.24,5.24]) g.shape(coverRail,0x6b3729,c+x,1.85,z+1.41,.14,3,.06)
    for(const y of [.46,3.24]) g.shape(nearSide,0x603328,c,y,z+1.41,10.5,.12,.06)
    g.shape(vanPull,0x89908f,c+1.1,1.7,z+1.46,1,1,1)
    for(let i=0;i<9;i++) if(i<3 || i>5) g.shape(coverRail,0x6e3b2f,c-4.8+i*1.2,1.85,z+1.42,.08,3,.05)
    for(let i=0;i<5;i++) g.shape(rung,0x363d3f,c+4.9,.7+i*.5,z+1.46,1,1,1,turn(0,0,Math.PI/2))
  }
  const train=group(scene),rake=batch(train)
  for(let k=-6;k<2;k++) wagon(rake,2+12*k,k&1?boxcar:flat)
  const cars=finishWith(rake,'steel'),tail=mesh(train,cars.geometry,cars.material,96)
  const head=group(scene),engine=batch(head),lit=batch(head)
  // The blind slats and the engine shutters lean out at the bottom.
  function slat(top,edge) {
    const g=nearSide.clone(),p=g.attributes.position,colors=[]
    for(let i=0;i<p.count;i++) {
      const upper=p.getY(i)>0
      if(p.getZ(i)>0) p.setZ(i,upper?.15:.65)
      new T.Color(upper?top:edge).toArray(colors,i*3)
    }
    g.computeVertexNormals()
    return g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  }
  const blind=slat(0xb5bdba,0x485358),sillBlind=slat(0xd3d8d5,0x627178)
  const shutter=slat(0xc46042,0x1c1514),clip=grab(.2,.017,.039).translate(0,0,.029)
  // The courier coach and the locomotive have the colours of the next chapter.
  wagon(engine,26,(g,c)=>{
    g.shape(coachBody,null,c,1.85,z,1,1,1)
    g.shape(nearSide,0x40525b,c,.72,z,10.64,.74,2.83)
    g.shape(nearSide,0xffeaca,c,3.02,z,10.64,.1,2.84)
    g.shape(roof,0x222b2f,c,3.42,z,1,1,1)
    for(let i=0;i<12;i++) g.shape(plane,i%2?black:hazard,c-4.85+i*.88,.6,z+1.42,.88,.4,1)
    for(const x of [-5.2,-1.05,1.05,5.2]) g.shape(nearSide,0xc98a2c,c+x,2.12,z+1.41,.1,2,.05)
    // Closed blinds, as inside the coach.
    const surround=pressed(T,1.6,.94,.05,.022)
    for(const x of [-3.95,-2.1,2.1,3.95]) {
      g.shape(surround,0x20272c,c+x,1.62,z+1.41,1,1,1)
      for(let i=0;i<5;i++) g.shape(i?blind:sillBlind,null,c+x,1.27+i*.175,z+1.435,1.46,.12,.047)
    }
    // Door with a window, a step and two grab rails.
    g.shape(sliding(1.34,2.36,.048,0x333c40),null,c,1.55,z+1.42,1,1,1)
    g.shape(pressed(T,1.12,2.16,.06,.018),0x61757d,c,1.52,z+1.445,1,1,1)
    g.shape(pressed(T,.66,.74,.03,.012),0x20272c,c,2.02,z+1.47,1,1,1)
    g.shape(nearSide,0x3c4d56,c,.78,z+1.475,.98,.46,.024)
    g.shape(grab(.26,.022,.034),0xc9ced0,c+.42,1.42,z+1.5,1,1,1)
    for(const side of [-1,1]) {
      g.shape(upright,0xf3bd46,c+side*.78,1.51,z+1.54,.023,1.56,.023)
      for(const y of [.74,2.28]) g.shape(nearSide,hazard,c+side*.78,y,z+1.47,.05,.05,.194)
      g.box(black,c+side*.5,.26,z+1.56,.04,.04,.42,turn(0,.65))
    }
    g.shape(parapet(T,1.24,.05,.38),0x737f83,c,.14,z+1.62,1,1,1)
    g.shape(nearSide,hazard,c,.145,z+1.8,1.24,.06,.03)
  })
  wagon(engine,38,(g,c)=>{
    g.shape(parapet(T,7.6,2.3,2.2),0xd45133,c+1.6,1.5,z,1,1,1)
    g.shape(nearSide,0xffb543,c+1.6,.62,z,7.62,.2,2.23)
    g.shape(nearSide,0xd45133,c-3.6,1.95,z,2.8,3.2,2.8)
    g.shape(nearSide,0xffb543,c-3.6,.62,z,2.82,.2,2.83)
    g.shape(parapet(T,3.1,.12,3),0x222b2f,c-3.6,3.6,z,1,1,1)
    for(let i=0;i<5;i++) g.shape(nearSide,i%2?black:hazard,c+5.44,.55+i*.36,z,2.2,.36,.09,turn(Math.PI/2))
    g.shape(new T.CylinderGeometry(.18,.21,.9,14,1,true),0x24282a,c+3.2,3.05,z,1,1,1)
    const runningRail=grab(7.4,.027,.208)
    for(const side of [-1,1]) g.shape(runningRail,0x373e40,c+1.6,2.75,z+side*1.2,1,1,1,turn(side<0?Math.PI:0,-.75,Math.PI/2))
    // Cab window frames, grab rails and louvred engine doors on the platform side.
    const trim=pressed(T,1.14,.94,.012,.008),cabRail=grab(2.7,.03,.07),hatch=pressed(T,1.2,1.62,.03,.016)
    for(const side of [-1,1]) g.shape(trim,0x1b2325,c-3.6+side*.7,2.7,z+1.4,1,1,1)
    for(const x of [c-4.95,c-2.25]) g.shape(cabRail,hazard,x,1.95,z+1.46,1,1,1)
    for(let i=0;i<5;i++) {
      g.shape(hatch,0xb8452b,c-.9+i*1.4,1.55,z+1.11,1,1,1)
      for(let k=0;k<5;k++) g.shape(shutter,null,c-.9+i*1.4,1+k*.28,z+1.125,1,.07,.052)
      g.shape(clip,0xc9ced0,c-.42+i*1.4,1.6,z+1.13,1,1,1)
    }
    label(g,c+5,2.2,z+1.14,.6,.3,.084)
    // Sun visors, window bars and a ladder to the cab.
    const visor=parapet(T,1.16,.05,.24)
    for(const side of [-1,1]) {
      g.shape(visor,0x30383c,c-3.6+side*.7,3.2,z+1.5,1,1,1,turn(0,.1))
      g.shape(nearSide,0x20272c,c-3.6+side*.7,2.7,z+1.44,.05,.82,.04)
    }
    for(let i=0;i<4;i++) g.shape(upright,0x858c8d,c-2.62,.04+i*.28,z+1.47,.026,.5,.026,turn(0,0,Math.PI/2))
    for(const x of [-2.87,-2.37]) g.shape(nearSide,0x626f76,c+x,.5,z+1.47,.045,1.1,.15)
  })
  finishWith(engine,'steel')
  // Lit cab windows: a bright ceiling above a darker wall, the driver and the control desk.
  function paneLight(tint,x,y,front,w,h) {
    const g=new T.PlaneGeometry(w,h,3),p=g.attributes.position,colors=[]
    for(let i=0;i<p.count;i++) {
      const edge=Math.abs(p.getX(i))>.49*w
      if(!edge) p.setX(i,p.getX(i)*2.36)
      new T.Color(tint).multiplyScalar((edge?.48:1)*(p.getY(i)>0?1:.69)).toArray(colors,3*i)
    }
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    lit.shape(g,null,x,y,front,1,1,1)
  }
  for(const side of [-1,1]) {
    // Keep the glass behind the cab interior so it cannot cut through the silhouette.
    const x=40.4+side*.7
    paneLight(0xd9a45c,x,2.7,z+1.409,1,.8)
    paneLight(0xffe2a8,x,3.02,z+1.412,1,.16)
    paneLight(0x8a5a30,x,2.4,z+1.412,1,.2)
  }
  lit.stone(0x35241a,41.36,2.47,z+1.41,.27,.17,.03)
  lit.stone(0x35241a,41.38,2.74,z+1.41,.115,.14,.03)
  lit.box(0x20160f,39.62,2.42,z+1.414,.5,.24,.03)
  lit.box(0x6dffc8,39.6,2.47,z+1.416,.12,.05,.03)
  // Lamp behind the coach door window.
  paneLight(0xffd79a,32,2.02,z+1.49,.54,.62)
  paneLight(0x8a5a30,32,1.81,z+1.492,.54,.2)
  lit.shape(lightFace(0xfff4d0,.6,.34,.1).translate(0,0,-.025),null,49.47,2.2,z,1,1,1,turn(Math.PI/2))
  lit.shape(lightFace(0x58c8ff,.44,.1,.1).translate(0,0,-.025),null,32,2.86,z+1.47,1,1,1)
  lit.finish().material=new T.MeshBasicMaterial({vertexColors:true})
  mount(sign(head,'MASTER REEL',29.4,2.5,z+1.47,3,.5,'#101418','#ffb45c')).geometry.scale(1,1,2.25)
  glow(head,49.7,2.2,z,0xfff0c8,5)
  panelGlow(head,32,2.86,z+1.501,1.3,.85,0x58c8ff,1)
  mount(sign(head,'M  /  91',40.4,1.55,z+1.42,1.5,.42))
  const fumes=[0,1].map(()=>cloud(0x34383a,.4))
  let left=null

  // Wet granite. The lamps draw highlights on it.
  stone.finish(granite,4.5,{rock:true,damp:true,beds:[.048,.17],relief:.8,stain:[.4,.18,.27,0],polish:[.032,.49,0]}).material.color.setScalar(2.1)
  finishWith(gear,'steel')
  art.finish()
  pane.finish().material=new T.MeshBasicMaterial({color:0x9fe8ff,opacity:.14,transparent:true,depthWrite:false,side:T.DoubleSide})

  return (s,t,dt)=>{
    // These lamps have no shadow. The first one fades out while the player is in the supply room behind the wall.
    hall[0].intensity=70*(1-.8*Math.max(0,Math.min(1,3.5-Math.abs(s.player.x+16),2.5-Math.abs(s.player.z+19))))
    intake.rotation.x=t*4.6
    exhaust.rotation.x=-t*.9
    wheels.forEach((wheel,i)=>wheel.rotation.x=t*(3.2+i))
    flywheels.forEach((wheel,i)=>wheel.rotation.z=t*(6+i))
    ripple.offset.set(t*.012,t*.02)
    drips.forEach(({x,z,bead,ring},i)=>{
      const fall=(t*.45+i*.53)%1,drop=Math.min(1,fall*2.2),wide=Math.max(0,fall-.45)*1.8
      bead.position.set(x,9.2-9.1*drop*drop,z)
      bead.scale.set(.067,.19,1)
      bead.material.opacity=.78*Math.min(1,60*(1-drop))
      bead.visible=drop<1
      ring.scale.setScalar(.1+wide*1.6)
      ring.material.opacity=.53*Math.min(1,wide*16)*(1-wide)**2
    })
    bats.forEach((bat,i)=>{
      const a=t*(1.1+i*.23)+i*2,r=5+i*2.5
      bat.position.set(8+Math.cos(a)*r,9.4+Math.sin(t*2.3+i)*.6,44+Math.sin(a)*r*1.4)
      bat.rotation.y=Math.PI-a
      bat.scale.x=.45+.55*Math.abs(Math.sin(t*17+i))
    })
    breaker.material.color.set(s.stage>1?0xff3b2e:0x52ffb0)
    wave.offset.x=t*(s.stage>2?.02:.11)
    onAir.forEach((lamp,i)=>lamp.visible=s.stage<3 && (t+i*1.3)%2.6<1.9)
    reels.forEach(([x,y,z,yaw,speed,lying],i)=>{
      pose.position.set(x,y,z)
      pose.rotation.set(lying?-Math.PI/2:0,yaw,t*speed,'YXZ')
      pose.updateMatrix()
      spools.setMatrixAt(i,pose.matrix)
    })
    spools.instanceMatrix.needsUpdate=true
    trolley.position.x=7+8.6*Math.sin(t*.21)
    // The freight leaves once the manifest is read and keeps rolling past the platform.
    if(s.stage<4) left=null
    else left??=t
    const age=left===null?0:t-left,run=1.5*(age-2*(1-Math.exp(-age/2)))
    train.position.x=run%24
    tail.visible=run>=24
    head.visible=run<24
    head.position.x=run
    for(const signal of signals) signal.material.color.set(s.stage>3?0x35ff8a:0xff2a1a)
    fumes.forEach((puff,i)=>{
      const rise=(t*.5+i/2)%1,size=.8+rise*2.2
      puff.visible=head.visible
      puff.position.set(47.2+run-rise*(1+run*.05),3.6+rise*3.4,z)
      puff.scale.set(size,size,1)
      puff.material.opacity=.4*(1-rise)
    })
  }
}

function drawMap(c) {
  c.fillStyle='#2f8f8a'
  c.fillRect(12.5,45.5,10,12)
  c.fillStyle='#16232c'
  c.fillRect(-31,-35.5,84,7)
  c.fillStyle='#8b5a44'
  c.fillRect(-31,-32.7,84,3)
  c.fillStyle='#d9a52088'
  c.fillRect(-29.5,-28.5,80,.4)
}

export const underground={
  surfaces:['steel'],
  name:'Underground', id:6,
  spawn:{x:-27,z:55.5,yaw:Math.PI/2,pitch:0}, east, south,
  pickups:[[-22.5,54.4,'medkit'],[3.5,49,'ammo'],[17,36,'SR4'],[-17,35,'grenade'],[11,11,'medkit'],[3,-23.5,'ammo']],
  time:'19:48', title:'Borrowed voices',
  story:'The vent shaft drops below the reach of any radio, so Mara cannot follow you down. The convoy fed a laboratory that should not exist. It builds orders in voices that belong to other people. Find the session that told Blackwing to bomb her valley and prove that nobody ever spoke it.',
  briefing:'Follow the duct to the cavern and take the ramp down. Tap the intercom in the north bay to hear what the lab plans. The cameras run from the power hall at the end of the west tunnel. Past the white corridor, copy the forged session at the master console of the voice lab. Reach the rail dock through the archive or the west cable gallery. Read the manifest in the dispatch office, then board the freight train before it leaves for the fortress.',
  transmission:'Intercom • Master reel goes on the 20:10 freight. Wipe the booths when it leaves.',
  radio:'LAB 9  /  LINE 2',
  skipTerrain:true,
  objectives:[
    {x:6,z:27.9,name:'Tap the intercom',action:'Splice line'},
    {x:-22,z:29.7,name:'Blind the cameras',action:'Pull breaker'},
    {x:13,z:.9,name:'Find the forged order',action:'Copy session'},
    {x:27,z:-17.6,name:'Trace the master reel',action:'Read manifest'},
    {x:42,z:-25.5,name:'Board the freight train',action:'Climb aboard'}
  ],
  messages:['Line tapped','Cameras blind','Proof copied. The Blackwing order was built here, word by word','Master reel in the courier coach. Train departing'],
  cameras:[{x:13.4,z:30.6,yaw:Math.PI},{x:-4.6,z:31.4,yaw:2.2},{x:-15.6,z:28.6,yaw:-2.35},{x:-22,z:16.4,yaw:Math.PI/2}],
  cabins:[[-1,41,7,5,3.4],[-16,-19,7,5,3.4]],
  fences:[],
  barriers:[[6,38,1,4],[15,34,4,1],[-22,32.5,5,1],[20,-26,3,1],[33,-21,4,1]],
  crates:[[2,47,2.6],[3.5,47,1.3],[-3,54.4,1.3],[-28,29.5,1.3],[43,16.6,2.6],[0,-23.5,2.6],[1.5,-23.5,1.3],
    [8,-22,1.3],[14,-24,2.6],[31.6,-18.5,1.3],[-5.5,-18,1.3]],
  rocks:[[3,53,3,2.5,1.8],[21,37.5,2.5,2.5,2],[23,30.8,2,2,1.6],[12,36,2.5,2.5,1.8]],
  towers:[],
  trucks:[[2,-17.5,1],[12,-17.5,1]],
  hangars:[],
  lamps:[[5,46],[16,31.2],[14,42],[-23,-24],[-12,-24.6],[33,-25.6],[46,-21.5]],
  routes:[
    [[7,34],[7,52],[9,52],[9,34]], [[1,28],[12,28],[12,31],[1,31]],
    [[19,31],[23,33],[23,36],[17,33]], [[12,40],[22,40],[22,44],[12,44]],
    [[-3,32.5],[4,32.5],[4,35],[-3,35]], [[-16,34.5],[-28,34.5],[-28,31],[-16,31]],
    [[-22,35],[-22,41.5],[-16.5,41.5],[-16.5,35]], [[-26,26],[-26,17.5],[-17,17.5],[-26,17.5]],
    [[-10,17],[14,17],[14,18.4],[-10,18.4]], [[24,18.4],[41,18.4],[41,17],[24,17]],
    [[-18,12.5],[-10,12.5],[-10,8.3],[-18,8.3]], [[6,12.5],[20,12.5],[20,11.2],[6,11.2]],
    [[7,1.6],[19,1.6],[19,3],[7,3]], [[12,4.6],[12,9.4],[14,9.4],[14,4.6]],
    [[34.6,1],[36.4,1],[36.4,12],[34.6,12]], [[30,13],[30,.3],[33.2,.3],[33.2,13]],
    [[-10,-16],[-10,-27],[-7,-27],[-7,-16]], [[22,-22],[31,-22],[31,-24.5],[22,-24.5]],
    [[-24,-27],[16,-27],[16,-25.5],[-24,-25.5]], [[36,-16],[47,-16],[47,-20],[36,-20]],
    [[-3,-15],[17,-15],[17,-20.5],[-3,-20.5]], [[48,-23],[39,-23],[39,-27],[48,-27]],
    [[-26,-12],[-26,13]], [[35,-12],[35,-3],[36.4,-3],[36.4,-12]]
  ],
  extra:[...rock,...steps,
    ['parapet',-6,53,1,7,1.1],['water',17.5,51.5,10,12,.05],['pump',11,48,1.6,3,1.8],['pump',11,53.5,1.6,3,1.8],
    ['spike',5,50,1.4,1.4,3.4],['spike',16.5,38,1.4,1.4,3.8],['spike',-2,47.5,1.2,1.2,2.6],
    ['genset',-25,38.5,3,5,2.4],['genset',-19.5,38.5,3,5,2.4],['panel',-22,28.2,3,.6,2.2],
    ['sill',13,15,9,1,1.05],['booth',2.2,3.2,3.4,3.4,1.05],['booth',2.2,9.8,3.4,3.4,1.05],['booth',23.8,2.7,3.4,3.4,1.05],
    ['booth',23.8,9.8,3.4,3.4,1.05],['rack',9,7,1,6,2.4],['rack',17,7,1,6,2.4],['console',13,-.8,5,1.2,1.1],
    ['shelf',31.5,6.5,1.2,10,2.6],['shelf',39,6.5,1.2,10,2.6],['cradle',39.6,-.5,1.8,1.2,1.1],['bench',40.6,12.6,1.4,3,.95],
    ['bench',-14,6.6,9,1,.95],['table',-14,10.2,4,1.4,.9],
    ['pit',10.5,-32,84,7,.1],['train',10.5,-31.2,84,3,3.6],['column',-4,-23,.6,.6,7.4],['column',18,-23,.6,.6,7.4],
    ['sill',24,-17,.4,6.6,1.05],['sill',27,-20,6.4,.4,1.05],['sill',30,-18.6,.4,3.2,1.05],['bench',27,-19.1,3,.9,1]],
  // Ceilings stop rounds. The slabs below the balcony and the ramp stop sight lines from the cavern floor.
  roofs:[...rooms.map(([x0,z0,x1,z1,,ceil])=>[(x0+x1)/2,(z0+z1)/2,x1-x0+1,z1-z0+1,ceil,ceil+1]),
    [-8.5,54.5,6,10,0,3.9],[-21,55.5,19,4,0,3.9],[-4,58,3,3,0,2.9],[-1,58,3,3,0,1.9],[2,58,3,3,0,.9],[27,-16.85,6.7,6.8,2.83,2.97]],
  ground, drawMap, build
}
