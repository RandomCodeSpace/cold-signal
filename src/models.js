import * as T from 'three'
import { blocks, covers, level } from './mission.js'
import { coverTree } from './rocks.js'

// All loaders share one manager and one store, so each file loads once for a chapter.
T.Cache.enabled=true
let arrival=Promise.resolve(),before=0
export const progress={files:0,shaders:0} // From 0 to 1.
const manager=T.DefaultLoadingManager
manager.onStart=(url,done)=>{
  before=done
  progress.files=progress.shaders=0
  arrival=new Promise(done=>{manager.onLoad=done})
}
manager.onProgress=(url,done,total)=>{progress.files=(done-before)/(total-before)}
// Ends when no file is on its way.
export const arrived=()=>arrival
// The scenery and the guards draw these images on canvases.
const drawn=['snow','granite','concrete','siding','bark','ripstop']

// Blender exports one indexed mesh per file. Project the chipped paint in
// local space so rotated trucks share the same geometry and vertex shading.
function weather(geometry,scale) {
  const {position:p,normal:n}=geometry.attributes
  const uv=new T.BufferAttribute(new Float32Array(p.count*2),2)
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const top=Math.abs(n.getY(i))>.65
    const side=!top && Math.abs(n.getX(i))>Math.abs(n.getZ(i))
    uv.setXY(i,(side?z:x)*scale,(top?-z:y)*scale)
  }
  geometry.setAttribute('uv',uv)
  return geometry
}

// The exports carry snow. Show dust or a wet cover instead where the chapter has none.
export function thaw(geometry) {
  if(level.id<3 || level.id===8) return geometry
  const cover=new T.Color(level.id===5?0xa98a63:0x4b5559),{color}=geometry.attributes
  for(let i=0;i<color.count;i++) {
    const light=color.getY(i)
    if(Math.min(color.getX(i),light,color.getZ(i))>.5) color.setXYZ(i,cover.r*light,cover.g*light,cover.b*light)
  }
  return geometry
}

export async function installModels(scene,load) {
  const chosen=blocks // Each selected chapter has a new list.
  const names=['hauler','watchtower']
  if(level.hangars.length) names.push('hangar','interceptor')
  const models={}
  await Promise.all(names.map(async name=>{
    const file=await load('./assets/'+name+'.glb')
    models[name]=thaw(weather(file.scene.children[0].geometry,name==='interceptor'?1.5:.72)) // An aircraft has small paint chips.
  }))
  const paint=new T.MeshStandardMaterial({vertexColors:true,metalness:.19,roughness:.7})
  if(typeof document!=='undefined') {
    // Wait for the image. A material with a missing map renders black.
    const grit=await new T.TextureLoader().loadAsync('./assets/grit.png')
    grit.colorSpace=T.SRGBColorSpace
    grit.wrapS=grit.wrapT=T.RepeatWrapping
    grit.anisotropy=4
    paint.map=grit
    paint.color.setScalar(1.45)
    // The scenery is built in one step after this function. Then the images are ready and the chapter cannot change.
    await arrived()
    // The browser decodes here outside the main thread. A drawing of an image without this stops the page.
    await Promise.all(drawn.map(name=>T.Cache.get('image:./assets/'+name+'.webp')?.decode().catch(()=>{})))
  }
  if(blocks!==chosen) throw new Error('Another chapter was selected')
  function place(name,x,z,yaw=0) {
    const mesh=new T.Mesh(models[name],paint)
    mesh.position.set(x,0,z)
    mesh.rotation.y=yaw
    mesh.castShadow=mesh.receiveShadow=true
    scene.add(mesh)
    mesh.updateMatrixWorld()
    mesh.userData.metal=true
    covers.push(coverTree(mesh))
  }
  for(const {x,z,w,d,kind} of blocks) {
    if(kind==='hauler'||kind==='watchtower') place(kind,x,z,w>d?Math.PI/2:0)
  }
  for(const [x,z] of level.hangars) {
    place('hangar',x,z)
    place('interceptor',x,z)
  }
}
