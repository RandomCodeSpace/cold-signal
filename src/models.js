import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { blocks, covers, level } from './mission.js'

// Bake each Sculta assembly once. Repeated aircraft and towers share one geometry.
function assemble(root) {
  const parts=[]
  root.updateMatrixWorld(true)
  root.traverse(part=>{
    if(!part.isMesh) return
    const geo=part.geometry.index?part.geometry.toNonIndexed():part.geometry.clone()
    geo.applyMatrix4(part.matrixWorld)
    const rgb=part.material.color, colors=new Float32Array(geo.attributes.position.count*3)
    for(let i=0;i<colors.length;i+=3) rgb.toArray(colors,i)
    geo.setAttribute('color',new T.BufferAttribute(colors,3))
    parts.push(geo)
  })
  return mergeGeometries(parts)
}

export async function installModels(scene,load) {
  const names=['hauler','watchtower']
  if(level.hangars.length) names.push('hangar','interceptor')
  const models={}
  await Promise.all(names.map(async name=>{
    const file=await load('./assets/'+name+'.glb')
    models[name]=assemble(file.scene)
  }))
  const paint=new T.MeshStandardMaterial({vertexColors:true,metalness:.19,roughness:.7})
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
