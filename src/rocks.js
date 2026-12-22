import * as T from 'three'
import { MeshBVH, acceleratedRaycast } from 'three-mesh-bvh'

// Share the exact deformed rock and snow triangles between rendering and sight lines.
export function outcrop({x,y,z,w,h,d}) {
  const geo=new T.IcosahedronGeometry(1,3)
  const pos=geo.attributes.position
  for(let i=0;i<pos.count;i++) {
    const a=pos.getX(i),b=pos.getY(i),c=pos.getZ(i)
    const r=.97+.09*Math.sin(a*8+b*6+x)*Math.cos(c*6+z)+.065*Math.sin(c*13+b*7)
    pos.setXYZ(i,a*r,Math.sign(b)*Math.pow(Math.abs(b),.76)*r,c*r)
  }
  geo.computeVertexNormals()
  const base=new T.Mesh(geo.clone().scale(w*.59,h,d*.6).translate(x,y,z))
  const cap=new T.Mesh(geo.scale(w*.52,h*.66,d*.53).translate(x,y+h*.38,z))
  return [coverTree(base),coverTree(cap)]
}

// Every guard traces sight lines in each step. A tree over the triangles keeps that cheap on a phone.
export function coverTree(mesh) {
  mesh.geometry.boundsTree??=new MeshBVH(mesh.geometry)
  mesh.raycast=acceleratedRaycast
  return mesh
}

const ray=new T.Raycaster(),hits=[]
ray.firstHitOnly=true
export function traceCover(meshes,x,y,z,dx,dy,dz,limit,impact) {
  ray.ray.origin.set(x,y,z)
  const length=ray.ray.direction.set(dx,dy,dz).length()
  if(!length) return limit
  ray.ray.direction.normalize()
  ray.far=length*limit
  hits.length=0
  ray.intersectObjects(meshes,false,hits)
  if(!hits.length) return limit
  if(impact) {
    impact.material=hits[0].object.userData.metal?'metal':meshes.indexOf(hits[0].object)%2?'snow':'stone'
    impact.vertical=Math.abs(hits[0].face.normal.y)>.65
    const normal=hits[0].face.normal.clone().transformDirection(hits[0].object.matrixWorld)
    // Panels are visible from both sides. Face the shooter.
    if(normal.dot(ray.ray.direction)>0) normal.negate()
    impact.normal=normal.toArray()
  }
  return hits[0].distance/length
}
