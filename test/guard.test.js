import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { guardGeometry, soldier } from '../src/guard.js'

const file=await readFile(new URL('../assets/guard.glb',import.meta.url))
const gltf=await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength),'')
const kits=guardGeometry(gltf.scene)

test('the three kits share vertex data and keep all joints in the distance mesh',()=>{
  assert.equal(kits.length,3)
  for(const {near,far} of kits) {
    assert.equal(near.attributes.position,kits[0].near.attributes.position)
    assert.equal(far.index,near.index)
    assert.ok(far.drawRange.count<near.drawRange.count/2)
    for(const geometry of [near,far]) {
      const bones=new Set(),blends=new Set()
      const {skinIndex,skinWeight}=geometry.attributes
      for(const index of geometry.index.array.subarray(0,geometry.drawRange.count)) {
        bones.add(skinIndex.getX(index))
        const joint=skinIndex.getX(index),parent=skinIndex.getY(index)
        assert.ok(Math.abs(skinWeight.getX(index)+skinWeight.getY(index)-1)<1e-6)
        if(skinWeight.getY(index)>0) blends.add(joint+'-'+parent)
      }
      assert.deepEqual(bones,new Set([0,1,2,3,4,5,6,7,8,9]))
      assert.deepEqual(blends,new Set(['3-1','4-0','7-0','5-4','8-7']))
    }
  }
})

test('scoping restores detail and guards aim independently',()=>{
  const scene=new T.Scene()
  const flash=()=>new T.Group()
  const patrol=soldier(scene,kits,0,flash)
  const sentry=soldier(scene,kits,3,flash)
  const [a,b]=scene.children.filter(m=>m.isSkinnedMesh)
  const player={x:0,z:45},g={x:0,z:10,hp:2,yaw:0}
  patrol(g,0,0,player,false)
  sentry({...g,x:3,search:1,aim:.2},0,0,player,false)
  assert.equal(a.geometry,kits[0].far)
  assert.equal(a.geometry,b.geometry)
  assert.ok(a.skeleton.bones[3].rotation.x<b.skeleton.bones[3].rotation.x)
  patrol(g,0,.1,player,true)
  assert.equal(a.geometry,kits[0].near)
  assert.equal(b.geometry,kits[0].far)
})

test('walking and running keep the planted ankle still while the other foot lifts',()=>{
  for(const speed of [1.1,3.05]) {
    const scene=new T.Scene()
    const animate=soldier(scene,kits,0,()=>new T.Group())
    const body=scene.children.find(m=>m.isSkinnedMesh)
    const foot=body.skeleton.bones[6]
    const g={x:-3,z:15,hp:2,yaw:0,search:speed>2?1:0}
    let planted=0,lifted=0,previous
    for(let frame=0;frame<120;frame++) {
      g.z-=speed/60
      animate(g,0,frame/60,{x:0,z:20},false)
      const p=foot.getWorldPosition(new T.Vector3())
      if(frame>30 && p.y<.0921 && previous.y<.0921) {
        assert.ok(Math.abs(p.z-previous.z)<.001)
        planted++
      }
      if(p.y>.15) lifted++
      previous=p
    }
    assert.ok(planted>0 && lifted>0)
  }
})
