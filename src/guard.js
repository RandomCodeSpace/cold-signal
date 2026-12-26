import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { ground, trace, clamp, roleIndex, level, eye, sight } from './mission.js'

const xAxis=new T.Vector3(1,0,0),yAxis=new T.Vector3(0,1,0)
const sole=new T.Quaternion(),lifted=new T.Quaternion()
const joints=['hip','chest','head','arms','thigh','shin','foot']
// Lower edge of each part in the bind pose. Each piece of fabric has its own grain.
const hem=[.74,.9,1.42,1.06,.42,.16,0]
const kits=['patrol','scout','heavy']
// Blender exports bind-pose parts tagged by joint, role, detail and finish.
// The three kits share one set of vertex buffers and independent index ranges.
export function guardGeometry(root,dye=new T.Color(1,1,1)) {
  root.updateMatrixWorld(true)
  const parts=[]
  const indices=kits.map(()=>({near:[],far:[]}))
  let first=0
  root.traverse(part=>{
    if(!part.isMesh) return
    const [body,role,lod,surface]=part.name.split('_')
    const joint=joints.indexOf(body)
    const geo=part.geometry.clone().applyMatrix4(part.matrixWorld)
    const pos=geo.attributes.position,n=pos.count
    const skin=new Uint8Array(n*4),weight=new Uint8Array(n*4)
    const colors=geo.attributes.color,uv=new Float32Array(n*2)
    const cloth=surface.startsWith('fabric')
    const glass=surface.startsWith('lens')
    // Dye the uniform only. Faces, armbands and weapons keep their colours.
    if(cloth) for(let i=0;i<n;i++) colors.setXYZ(i,colors.getX(i)*dye.r,colors.getY(i)*dye.g,colors.getZ(i)*dye.b)
    for(let i=0;i<n;i++) {
      const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
      skin[4*i]=joint+(joint>=4 && x>0?3:0)
      // The jacket and trousers flex into adjacent bones. Keep the weapon rigid.
      let parent=0,blend=0
      if(cloth && body==='arms') {
        parent=1
        blend=.75*(1-T.MathUtils.smoothstep(-z,.02,.18))
      } else if(cloth && body==='thigh') blend=T.MathUtils.smoothstep(y,.78,.935)
      else if(cloth && body==='shin') {
        parent=skin[4*i]-1
        blend=.65*T.MathUtils.smoothstep(y,.4,.51)
      }
      skin[4*i+1]=parent
      weight[4*i+1]=Math.round(blend*255)
      weight[4*i]=255-weight[4*i+1]
      // Keep the weave close to square. The top half of the atlas is 512 pixels tall.
      const height=clamp((y-hem[joint])*(joint>=4?.86:.69),0,.46)
      uv[2*i]=.5+x*1.3+.82*z
      uv[2*i+1]=cloth?.52+height:.25
      if(cloth && body==='arms') {
        // Both sleeves run forwards and turn in at the elbow.
        uv[2*i]=.3-1.72*z-.72*Math.abs(x)+.36*x
        uv[2*i+1]=.53+.94*(y-1.1)+.24*(x+.1)
      } else if(cloth) {
        // Follow the sides of the legs, jacket and hood without a seam down the back.
        const centre=joint>=4?Math.sign(x)*.108:0
        const across=x-centre,depth=z+(body==='head'?.04:0)
        const arc=Math.hypot(across,depth)*Math.atan2(across,Math.abs(depth))
        uv[2*i]=.5+centre*1.4+arc*(joint>=4?1.82:1.3)+depth*.28
      }
      if(!cloth && !glass && body!=='head') uv[2*i+1]=.451+height*.094
      const goggles=body==='head'
      if(glass && (goggles?colors.getX(i)>.55:colors.getZ(i)>.25)) {
        const center=goggles?(role==='scout'?1.726:1.653)+Math.abs(x)*.085:1.563
        // The reflected horizon bends across the curved visor.
        const v=goggles?(y-center)/.062-x*(14*x+.45):(y-center)/.092
        uv[2*i+1]=(goggles?.11:.36)+clamp(v,-.44,.44)*.19
        const light=goggles?1-32*x*x:1
        colors.setXYZ(i,light,light,light)
      }
    }
    // Steel has no atlas. Negative coordinates distinguish it from plain paint at zero.
    const detail=geo.attributes.uv??new T.BufferAttribute(new Float32Array(n*2),2)
    if(surface==='steel') detail.array.fill(-1)
    geo.setAttribute('uv1',detail)
    geo.setAttribute('uv',new T.BufferAttribute(uv,2))
    geo.setAttribute('skinIndex',new T.BufferAttribute(skin,4))
    geo.setAttribute('skinWeight',new T.BufferAttribute(weight,4,true))
    parts.push(geo)
    for(const [i,kit] of kits.entries()) {
      if(role!=='all' && role!==kit) continue
      const list=lod==='base'?indices[i].far:indices[i].near
      for(const index of geo.index.array) list.push(first+index)
    }
    first+=n
  })
  const shared=mergeGeometries(parts)
  function geometry(order,count) {
    const geo=new T.BufferGeometry()
    Object.assign(geo.attributes,shared.attributes)
    geo.setIndex(order)
    geo.setDrawRange(0,count)
    return geo
  }
  return indices.map(({near,far})=>{
    const order=new T.Uint16BufferAttribute([...far,...near],1)
    return {near:geometry(order,order.count),far:geometry(order,far.length)}
  })
}

// Each face uses one finish. Skip unused maps and fade to the original cloth by 15 m.
function shadeUniform(shader,sky) {
  shader.uniforms.horizon={value:sky}
  shader.uniforms.turn={value:new T.Vector2(level.id===6?0:sky.repeat.x,sky.offset.x)}
  const varying='flat varying float vDetail, vVisor, vSteel;\n'
  shader.vertexShader=varying+shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
    float closeRange=1.-smoothstep(9.,14.8,length(modelMatrix[3].xz-cameraPosition.xz));
    vDetail=step(.0001,uv1.x+uv1.y)*closeRange;
    vSteel=(1.-step(0.,uv1.x))*closeRange;
    // Only goggles sample the amber strip at the bottom of the original texture.
    vVisor=(1.-step(.21,uv.y))*closeRange;
  `)
  shader.fragmentShader=varying+'uniform sampler2D horizon; uniform vec2 turn;\n'+shader.fragmentShader
    .replace('#include <map_fragment>',`
      vec3 printColor=vec3(0.);
      if(vDetail<1.) printColor=texture2D(bumpMap,vBumpMapUv).rgb;
      if(vVisor>0. && turn.x!=0.){
        vec3 eye=normalize(vViewPosition),lens=normalize(vNormal);
        vec3 ray=inverseTransformDirection(reflect(-eye,lens),viewMatrix);
        float rise=.47+.93*ray.y/max(.05,length(ray.xz));
        vec2 uv=vec2(atan(ray.x,ray.z)*.15915*turn.x+turn.y,clamp(rise,.31,.98));
        float light=dot(textureLod(horizon,uv,3.5).rgb,vec3(.25,.6,.15));
        float rim=1.-saturate(dot(lens,eye));
        float sky=smoothstep(.35,.61,rise);
        vec3 gold=vec3(.11,.024,.005)+vec3(.76,.41,.16)*sky;
        gold+=vec3(1.3,.71,.28)*light*smoothstep(.25,.48,rise);
        gold+=rim*rim*vec3(.68,.34,.08);
        float glint=smoothstep(.148,.19,vBumpMapUv.y);
        gold+=vec3(.82,.67,.58)*glint;
        printColor=mix(printColor,gold,.52*vVisor);
      }
      if(vDetail>0.) printColor=mix(printColor,texture2D(map,vMapUv,-.38).rgb*1.35,vDetail);
      if(vSteel>0.){
        vec3 eye=normalize(vViewPosition),metal=normalize(vNormal);
        vec3 ray=reflect(-eye,metal)*mat3(viewMatrix);
        float edge=1.-saturate(dot(eye,metal));
        float sky=smoothstep(-.04,.32,ray.y);
        printColor*=1.+vSteel*(.72*sky+.89*edge*edge-.26);
      }
      diffuseColor.rgb*=printColor;
    `)
    .replace('#include <normal_fragment_maps>',`
      if(vDetail<1.) normal=perturbNormalArb(-vViewPosition,normal,dHdxy_fwd(),faceDirection);
      float gloss=0.;
      if(vDetail>0.){
        vec3 surface=texture2D(normalMap,vNormalMapUv,-.24).rgb;
        vec2 slope=surface.rg*2.-1.;
        vec3 relief=vec3(slope*1.38,sqrt(max(.001,1.-dot(slope,slope))));
        normal=normalize(mix(normal,normalize(tbn*relief),vDetail));
        gloss=1.-surface.b;
        // A soft grazing highlight picks out the nap of thick cloth.
        float rim=1.-saturate(dot(normal,normalize(vViewPosition)));
        float sky=dot(normal,viewMatrix[1].xyz);
        float cloth=smoothstep(.53,.83,surface.b);
        diffuseColor.rgb*=1.+(.31*sky+.19*rim*rim)*cloth*vDetail;
      }
    `)
    .replace('#include <lights_phong_fragment>',`#include <lights_phong_fragment>
      material.specularShininess=mix(shininess,4.+150.*gloss*gloss,vDetail);
      material.specularColor=mix(specular,vec3(.004+.147*gloss*gloss),vDetail);
      material.specularShininess=mix(material.specularShininess,49.,vSteel);
      material.specularColor=mix(material.specularColor,vec3(.067,.072,.08),vSteel);
      material.specularShininess=mix(material.specularShininess,74.,vVisor);
      material.specularColor=mix(material.specularColor,vec3(.068),vVisor);
    `)
}

export async function guardKit(root,cloth,sky) {
  const loader=new T.TextureLoader()
  const [albedo,normalMap]=await Promise.all(['guard','guard-n'].map(name=>loader.loadAsync('./assets/tex/'+name+'.webp')))
  albedo.colorSpace=T.SRGBColorSpace
  albedo.channel=normalMap.channel=1
  const canvas=document.createElement('canvas')
  canvas.width=512
  canvas.height=1024
  const context=canvas.getContext('2d')
  context.fillStyle='#fff'
  context.fillRect(0,0,512,1024)
  // Lower the print contrast so the folds still read in shadow.
  context.fillStyle='#77797d'
  context.fillRect(0,0,512,512)
  context.globalAlpha=.93
  context.drawImage(cloth.image,0,0,512,512)
  // A second band of faded weave softens the flat webbing and armour plates.
  context.globalAlpha=.36
  context.drawImage(cloth.image,0,511,512,56)
  context.globalAlpha=1
  for(const [v,sky,edge,shade,rim,base] of [[.11,'#fffae6','#f1ab50','#773714',.34,.62],[.36,'#bde9ff','#367282','#081219',.43,.53]]) {
    const y=(1-v)*1024
    const lens=context.createLinearGradient(0,y-100,0,y+100)
    lens.addColorStop(0,sky)
    lens.addColorStop(rim,edge)
    lens.addColorStop(base,shade)
    lens.addColorStop(1,edge)
    context.fillStyle=lens
    context.fillRect(0,y-88,512,176)
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.wrapS=T.MirroredRepeatWrapping
  // Uniforms suit the location, but stay darker than snow and lighter than night walls.
  const dye={1:0x9fadc0,2:0xc4d0de,3:0x86a0ba,4:0xa3a574,5:0xb39d6a,6:0xd8dfe3,7:0xb7a287,8:0x98a7bc}[level.id]
  const set=guardGeometry(root,new T.Color(dye)).map((geometry,i)=>({
    ...geometry,
    material:new T.MeshPhongMaterial({
      map:albedo,normalMap,bumpMap:map,bumpScale:1,vertexColors:true,
      color:new T.Color([0xeff6ff,0xe8f7ff,0xe8dac3][i]).multiplyScalar(1.3),
      specular:0x161818,shininess:16,onBeforeCompile(shader){shadeUniform(shader,sky)}
    }),
    muzzle:i===1?-1.19:-1.05
  }))
  // A soft contact shadow is darkest between the boots.
  const spot=document.createElement('canvas')
  spot.width=spot.height=64
  const brush=spot.getContext('2d'),fade=brush.createRadialGradient(32,32,0,32,32,32)
  for(const [at,alpha] of [[0,.78],[.3,.6],[.62,.2],[1,0]]) fade.addColorStop(at,'rgba(0,0,0,'+alpha+')')
  brush.fillStyle=fade
  brush.fillRect(0,0,64,64)
  // Black: the blue-grey of the picture is lighter than the night floors.
  set.shade=new T.MeshBasicMaterial({color:0,map:new T.CanvasTexture(spot),transparent:true,depthWrite:false})
  return set
}

function rig(body) {
  const bones=[]
  function bone(parent,x,y,z) {
    const b=new T.Bone()
    b.position.set(x,y,z)
    parent.add(b)
    bones.push(b)
    return b
  }
  const hip=bone(body,0,.905,0)
  const chest=bone(hip,0,.055,0)
  const head=bone(chest,0,.558,-.04)
  const arms=bone(chest,0,.464,-.011)
  const legs=[-1,1].map(side=>{
    const thigh=bone(hip,.108*side,0,0)
    const shin=bone(thigh,0,-.412,0)
    const foot=bone(shin,0,-.401,0)
    return {thigh,shin,foot,side}
  })
  body.bind(new T.Skeleton(bones))
  // Include the rifle, stride and lean without reskinning every vertex to cull.
  body.boundingSphere=new T.Sphere(new T.Vector3(0,.94,0),1.55)
  return {chest,head,arms,legs}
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

// Solve knee flexion from the current ankle target. Keep the sole level in stance.
function stride(leg,vertical,forward,across,lift,pitch=0) {
  const {thigh,shin,foot}=leg
  const a=.412,b=.401
  const drop=vertical-lift
  const knee=Math.acos(clamp((drop*drop+forward*forward+across*across-a*a-b*b)/(2*a*b),-1,1))
  const flex=Math.atan2(b*Math.sin(knee),a+b*Math.cos(knee))
  thigh.rotation.set(flex+Math.atan2(forward,Math.hypot(drop,across)),0,Math.atan2(across,drop),'ZXY')
  shin.rotation.x=-knee
  // Each change of a bone also converts its angles, so set the bone once.
  sole.multiplyQuaternions(thigh.quaternion,shin.quaternion).invert()
  foot.quaternion.copy(sole.multiply(lifted.setFromAxisAngle(xAxis,pitch)))
}

// A guard and its shadow fit in 2.5 m. The plane through the camera is correct for each screen shape and zoom.
function behind(g,y,player) {
  const {pitch,yaw}=sight(player),flat=Math.cos(pitch)
  return (g.x-player.x)*Math.sin(yaw)*flat-(g.z-player.z)*Math.cos(yaw)*flat+(y+.94-eye(player))*Math.sin(pitch)<-2.5
}

export function soldier(scene,kits,i,glow) {
  const kit=kits[roleIndex(i)]
  const body=new T.SkinnedMesh(kit.near,kit.material)
  const {chest,head,arms,legs}=rig(body)
  const flash=glow(arms,.092,.036,kit.muzzle+.011,0xffbb55,1.7)
  flash.name='Guard flash'
  const shadow=new T.Mesh(new T.PlaneGeometry(1.3,1.3),kits.shade)
  // Skip the transparent corners but leave room for filtering on distant shadows.
  shadow.geometry.boundingSphere=new T.Sphere(new T.Vector3(),.88)
  shadow.rotation.x=-Math.PI/2
  scene.add(body,shadow)
  const axis=new T.Vector3(),hip=new T.Vector3(),tilt=new T.Quaternion()
  let gait=i,fallen,dir,last,lastGuard,lastX=0,lastZ=0,pace=0,forward=0,across=0,aim=0,raised=0,still

  // The renderer asks for the bones of each guard in the picture. Do not calculate the others.
  const {skeleton}=body,[root]=skeleton.bones
  let posed=true
  root.updateMatrixWorld=force=>{
    if(body.visible && flash.visible) T.Bone.prototype.updateMatrixWorld.call(root,force)
  }
  skeleton.update=()=>{
    if(!posed) return
    posed=false
    T.Bone.prototype.updateMatrixWorld.call(root,true)
    T.Skeleton.prototype.update.call(skeleton)
  }
  function show(visible,moves=visible) {
    body.visible=shadow.visible=visible
    body.matrixAutoUpdate=shadow.matrixAutoUpdate=moves
  }

  let back,right,drop,roll,clearance
  function settleFoot(leg,front,offset,lift,bend,age) {
    const {side}=leg
    // The toe reaches further than the heel. On a side fall the upper leg rests on the lower one.
    const edge=.09*Math.abs(back)+.069*Math.abs(right)+.134*Math.max(0,-back)-.046*Math.abs(back*right)
    const upper=Math.max(0,-side*right)
    const stack=.137*upper*upper
    const flex=Math.max(0,back)*(side>0?.129:.027)+.207*upper
    const fold=clamp((age-.095*(1-side))*2.27,0,1)
    const length=.798+.01*bend-flex*fold
    const depth=front*(1-bend)+right*(.023-.108*side)*fold
    const spread=offset+side*((.15+.057*side)*Math.max(0,-back)-.06)*fold
    const lateral=side*.108+spread
    const travel=right*lateral-back*depth
    const room=clearance-(length+.092)*drop-(travel+edge+stack)*roll
    stride(leg,length+room*drop,depth-room*roll*back,spread+room*roll*right,lift*(1-bend))
  }

  return (g,y,t,player,scoped)=>{
    if(g.reserve) return show(false)
    const dx=g.x-lastX,dz=g.z-lastZ,d=Math.hypot(dx,dz)
    const dt=last===undefined?0:t-last
    last=t
    lastX=g.x
    lastZ=g.z
    const fresh=lastGuard!==g || dt<=0 || d>1
    lastGuard=g
    const moving=!fresh && d>.0001 && g.hp
    const blend=fresh?1:1-Math.exp(-dt*14)
    const ready=g.suspicion>.15 || g.search
    const sin=Math.sin(g.yaw),cos=Math.cos(g.yaw)
    const reach=g.search?.34:.273
    if(moving) {
      gait+=d*Math.PI/(2*reach)
      forward=(dx*sin-dz*cos)/d
      across=(dx*cos+dz*sin)/d
    }
    pace+=((moving?1:0)-pace)*blend
    raised+=((ready?1:0)-raised)*blend
    aim+=((ready?(g.aim||0):-.37)-aim)*blend
    if(behind(g,y,player)) return show(false)
    body.geometry=scoped || (g.x-player.x)**2+(g.z-player.z)**2<24**2?kit.near:kit.far
    // A body at rest keeps its last pose.
    if(still===g && !g.hp) return show(true,false)
    show(true)
    posed=true
    const age=t-(g.strike?.time??-1)
    still=!g.hp && age>3?g:null
    const fired=t-(g.lastShot??-1)
    const low=g.strike?.height<.85
    const flinch=age<.42?Math.sin(age*9)*Math.exp(-age*6)*(1-T.MathUtils.smoothstep(age,.28,.42)):0
    // The stock comes back before the shoulders follow it.
    const kick=fired<.3?Math.sin(fired*22)*Math.exp(-fired*16):0
    const recoil=fired<.3?Math.sin(fired*13)*Math.exp(-fired*10)*(1-T.MathUtils.smoothstep(fired,.2,.3)):0
    const bend=g.hp?(low?.65:.15)*flinch:Math.min(1,age*4)
    const swingPhase=Math.sin(gait),supportPhase=Math.cos(gait)
    const phase=Math.asin(swingPhase)*2/Math.PI
    const sway=pace*swingPhase
    const breathe=Math.sin(t*2.6+i)*.012
    const scan=ready?0:Math.sin(t*1.65+i*2.2)*.32
    const height=.89-sway*sway*(g.search?.071:.045)-.17*bend
    body.rotation.set(0,-g.yaw,0)
    hip.set(g.x,y+height,g.z)
    chest.rotation.set(-.062+breathe-.046*pace-.07*raised,sway*(ready?.026:.087),-.032*sway+.019*pace*supportPhase*(1-raised))
    head.position.set(.027*raised,.558-.026*raised,-.04-.017*raised+.009*recoil)
    head.rotation.set(aim*.55+.15-.173*raised,scan,-.102*raised+.025*Math.sin(i+t))
    arms.position.set(0,.464+.025*raised,-.011+.048*kick)
    arms.rotation.set(aim-chest.rotation.x+recoil*.21-flinch*.38+.027*sway,scan*.24,.031*sway)
    if(g.hp) {
      if(g.strike) {
        axis.set(g.strike.dz,0,-g.strike.dx).normalize().applyAxisAngle(yAxis,g.yaw)
        tilt.setFromAxisAngle(axis,flinch*(low?.17:.44))
        chest.quaternion.premultiply(tilt)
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
      const angle=lean*Math.PI/2-bounce
      back=cos*dir.z-sin*dir.x
      right=cos*dir.x+sin*dir.z
      roll=Math.sin(angle)
      drop=Math.cos(angle)
      // The pack supports the shoulders on a backward fall.
      const support=.258+.072*Math.max(0,back)
      clearance=height*(1-lean)+support*lean+bounce
      axis.set(dir.z,0,-dir.x)
      body.quaternion.premultiply(tilt.setFromAxisAngle(axis,angle))
      // Rest the whole body and its shadow on the same plane, even across a hillside.
      const {x,z}=hip
      const dx=clamp(ground(x-.5,z)-ground(x+.5,z),-.6,.6)
      const dz=clamp(ground(x,z-.5)-ground(x,z+.5),-.6,.6)
      axis.set(dx*bend,1,dz*bend).normalize()
      hip.y=floor+clearance/axis.y
      body.quaternion.premultiply(tilt.setFromUnitVectors(yAxis,axis))
      // The snow surface can rise 65 mm above the ground used by movement.
      shadow.position.set(x,floor+.075,z)
      shadow.rotation.set(-Math.PI/2,0,-Math.atan2(dir.z,dir.x))
      shadow.quaternion.premultiply(tilt)
      const hold=1-bend
      const rest=lean-2*bounce
      arms.position.x=-.03*right*lean
      chest.rotation.set(chest.rotation.x*hold-.09*bend-.25*Math.sin(time*Math.PI)+.07*rest,
        chest.rotation.y*hold,chest.rotation.z*hold+.012*right*lean)
      head.rotation.set(head.rotation.x*hold+.19*(1+back)*rest,
        head.rotation.y*hold+.46*rest,head.rotation.z*hold-.17*right*rest)
      arms.rotation.set(arms.rotation.x*hold+(-1.42+.1*back)*lean+bounce,
        arms.rotation.y*hold+(.095+.22*(right+back))*rest,arms.rotation.z*hold+.12*right*rest)
    }
    body.position.copy(hip).addScaledVector(axis.copy(yAxis).applyQuaternion(body.quaternion),-.905)
    for(const leg of legs) {
      const side=leg.side
      // Ease into the swing. The planted ankle still travels back by the exact hip advance.
      const step=side*phase
      const rising=Math.max(0,side*supportPhase)
      const swing=reach*pace*step*(rising?1.75-.75*step*step:1)
      const front=swing*forward+side*(1-pace)*.09
      const offset=swing*across*.36+side*(.049+.065*bend)
      const lift=pace*rising*.091*(1-.21*step)
      if(g.hp) {
        const x=front*sin+(.108*side+offset)*cos
        const z=-front*cos+(.108*side+offset)*sin
        const slope=clamp(ground(g.x+x,g.z+z)-y,-.12,.12)
        stride(leg,height-.092-slope,front,offset,lift,lift*(2.68*step-1.72))
      } else {
        settleFoot(leg,front,offset,lift,bend,age)
      }
    }
    if(g.hp) {
      const load=-.098*pace*supportPhase
      const x=hip.x+load*cos,z=hip.z+load*sin
      shadow.position.set(x,ground(x,z)+.07,z)
      shadow.rotation.set(-Math.PI/2,0,0)
    }
    shadow.scale.x=g.hp?1:1.85
    flash.visible=!!g.hp && fired<.08
    if(flash.visible) {
      // Near the muzzle the hot centre fades before the glare can cover the whole face.
      const near=1-T.MathUtils.smoothstep(Math.hypot(g.x-player.x,g.z-player.z),2.5,10)
      const cool=T.MathUtils.smoothstep(fired,0,.08)
      flash.scale.setScalar(1.7-near*(.43+.62*cool))
      flash.material.opacity=1-.86*near*cool
    }
  }
}
