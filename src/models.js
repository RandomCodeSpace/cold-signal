import * as T from 'three'
import { blocks, covers, level } from './mission.js'

// Blender exports one indexed mesh per file. Project the chipped paint in
// local space so rotated trucks share the same geometry and vertex shading.
function weather(geometry) {
  const {position:p,normal:n}=geometry.attributes
  const uv=new T.BufferAttribute(new Float32Array(p.count*2),2)
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const top=Math.abs(n.getY(i))>.65
    const side=!top && Math.abs(n.getX(i))>Math.abs(n.getZ(i))
    uv.setXY(i,(side?z:x)*.72,(top?-z:y)*.72)
  }
  geometry.setAttribute('uv',uv)
  return geometry
}

export async function installModels(scene,load) {
  const names=['hauler','watchtower']
  if(level.hangars.length) names.push('hangar','interceptor')
  const models={}
  await Promise.all(names.map(async name=>{
    const file=await load('./assets/'+name+'.glb')
    models[name]=weather(file.scene.children[0].geometry)
  }))
  const paint=new T.MeshStandardMaterial({vertexColors:true,metalness:.19,roughness:.7})
  if(typeof document!=='undefined') {
    const grit=new T.TextureLoader().load('./assets/grit.png')
    grit.colorSpace=T.SRGBColorSpace
    grit.wrapS=grit.wrapT=T.RepeatWrapping
    grit.anisotropy=4
    paint.map=grit
    paint.color.setScalar(1.45)
  }
  function place(name,x,z,yaw=0) {
    const mesh=new T.Mesh(models[name],paint)
    mesh.position.set(x,0,z)
    mesh.rotation.y=yaw
    mesh.castShadow=mesh.receiveShadow=true
    scene.add(mesh)
    mesh.updateMatrixWorld()
    mesh.userData.metal=true
    covers.push(mesh)
  }
  for(const {x,z,w,d,kind} of blocks) {
    if(kind==='hauler'||kind==='watchtower') place(kind,x,z,w>d?Math.PI/2:0)
  }
  for(const [x,z] of level.hangars) {
    place('hangar',x,z)
    place('interceptor',x,z)
  }
}
