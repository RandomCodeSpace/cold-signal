import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { project } from '../src/surfaces.js'

test('a triangle never mixes two texture planes, so stones on round walls are not smeared',()=>{
  for(const shape of [new T.CylinderGeometry(2,2.1,.8,8),new T.CylinderGeometry(.5,.5,1,14),new T.IcosahedronGeometry(1,2)]) {
    project(shape,1)
    const {position:p,uv}=shape.attributes,index=shape.index
    const planes=[j=>[p.getX(j),-p.getZ(j)],j=>[p.getZ(j),p.getY(j)],j=>[p.getX(j),p.getY(j)]]
    const near=(j,[u,v])=>Math.abs(uv.getX(j)-u)+Math.abs(uv.getY(j)-v)<1e-5
    for(let i=0;i<(index??p).count;i+=3) {
      const corners=[i,i+1,i+2].map(k=>index?index.getX(k):k)
      assert(planes.some(plane=>corners.every(j=>near(j,plane(j)))),'triangle '+i/3)
    }
  }
})
