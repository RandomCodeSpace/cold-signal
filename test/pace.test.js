import test from 'node:test'
import assert from 'node:assert/strict'
import { createPace } from '../src/pace.js'

// Plays 10 seconds. `gap` gives the display interval for the current resolution.
function play(gap) {
  const steps=[]
  let detail=1,now=0,frames=0
  const pace=createPace(value=>steps.push(detail=value))
  pace.start(0)
  while(now<10000) {
    now+=gap(detail)
    if(pace.next(now)) frames++
  }
  return {rate:frames/10,steps}
}
test('fast displays draw at most 60 frames per second at full resolution',()=>{
  for(const hz of [60,72,90,120,144,165]) {
    const {rate,steps}=play(()=>1000/hz)
    assert.ok(rate>59 && rate<60.5,hz+' Hz gave '+rate)
    assert.deepEqual(steps,[])
  }
})
test('a slow phone lowers the resolution only while that helps',()=>{
  assert.deepEqual(play(detail=>Math.max(1000/60,30*detail**2)).steps,[.75])
  assert.deepEqual(play(detail=>50*detail**2).steps,[.75,.6])
  // A fixed 30 frames per second returns to full resolution once.
  assert.deepEqual(play(()=>1000/30).steps,[.75,1])
})
