import * as T from 'three'
import { MeshBVH, acceleratedRaycast } from 'three-mesh-bvh'

// Share the exact deformed rock and snow triangles between rendering and sight lines.
export function outcrop({x,y,z,w,h,d}) {
  const geo=weld(new T.IcosahedronGeometry(1,3))
  const pos=geo.attributes.position,shade=new Float32Array(pos.count)
  for(let i=0;i<pos.count;i++) {
    const a=pos.getX(i),b=pos.getY(i),c=pos.getZ(i)
    const r=.97+.09*Math.sin(a*8+b*6+x)*Math.cos(c*6+z)+.065*Math.sin(c*13+b*7)
    pos.setXYZ(i,a*r,Math.sign(b)*Math.pow(Math.abs(b),.76)*r,c*r)
    // Depressions receive less sky light, especially near the ground.
    shade[i]=(.54+.52*T.MathUtils.smoothstep(r,.82,1.08))*(.75+.25*T.MathUtils.smoothstep(b,-.1,.38))
  }
  geo.computeVertexNormals()
  // A person can stand 0.36 m from the edge of the block. The waves add up to 12 %, so limit wide rocks.
  const base=geo.clone().scale(Math.min(w*.59,w/2+.12),h,Math.min(d*.6,d/2+.12)).translate(x,y,z)
  const cap=geo.scale(Math.min(w*.52,w/2-.1),h*.66,Math.min(d*.53,d/2-.1)).translate(x,y+h*.38,z)
  return [base,cap].map(geometry=>{
    const rock=coverTree(new T.Mesh(geometry))
    rock.surface=color=>{
      const rgb=new T.Color(color),colors=new T.BufferAttribute(new Float32Array(shade.length*3),3)
      for(let i=0;i<shade.length;i++) colors.setXYZ(i,rgb.r*shade[i],rgb.g*shade[i],rgb.b*shade[i])
      return geometry.setAttribute('color',colors)
    }
    return rock
  })
}

// Join the equal corners of separate triangles. The surface becomes smooth and needs fewer vertices.
export function weld(geo) {
  const {position:p,color:c}=geo.attributes,found=new Map(),index=[],points=[],colors=[]
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    // One number holds the three coordinates in steps of 4 mm, for worlds of up to 512 m. A text key is much slower.
    const key=((Math.round(x*256)+65536)*131072+Math.round(y*256)+65536)*131072+Math.round(z*256)+65536
    let at=found.get(key)
    if(at===undefined) {
      found.set(key,at=points.length/3)
      points.push(x,y,z)
      if(c) colors.push(c.getX(i),c.getY(i),c.getZ(i))
    }
    index.push(at)
  }
  const smooth=new T.BufferGeometry()
  smooth.setAttribute('position',new T.Float32BufferAttribute(points,3))
  if(c) smooth.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  smooth.setIndex(index)
  smooth.computeVertexNormals()
  return smooth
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
