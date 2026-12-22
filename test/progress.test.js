import test from 'node:test'
import assert from 'node:assert/strict'

const data=new Map()
globalThis.localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)}
const { adopt, bests, better, compare, forget, items, order, record, store, write }=await import('../src/progress.js')

test('the newest copy of each save wins and a finished chapter stays finished',()=>{
  data.clear()
  write('checkpoint:1','{"stage":2}') // A save from before the family version
  store('checkpoint:2','{"stage":1}',50)
  store('checkpoint:3',null,90)
  const {pull,push}=compare(items(),{
    'checkpoint:1':{data:'{"stage":4}',at:20},'checkpoint:2':{data:'{"stage":3}',at:40},'checkpoint:3':{data:'{"stage":3}',at:80},chapter:{data:'5',at:9}
  })
  assert.deepEqual(Object.keys(pull).sort(),['chapter','checkpoint:1'])
  assert.deepEqual(push,{'checkpoint:2':{data:'{"stage":1}',at:50},'checkpoint:3':{data:null,at:90}})
})
test('guest progress goes to a new account',()=>{
  data.clear()
  write('checkpoint:4','{"stage":2}')
  assert.deepEqual(compare(items(),{}).push,{'checkpoint:4':{data:'{"stage":2}',at:1}})
})
test('a later save always gets a later time, also when the clock goes back',()=>{
  data.clear()
  const ahead=Date.now()+1e7
  store('chapter','2',ahead)
  store('chapter','3')
  assert.equal(items().chapter.at,ahead+1)
})
test('grade comes before time and only better results replace the best',()=>{
  data.clear()
  const ghost={time:900,alarms:0,kills:0},quiet={time:300,alarms:0,kills:4},loud={time:100,alarms:1,kills:9}
  assert.deepEqual([loud,quiet,ghost].sort(order),[ghost,quiet,loud])
  assert.equal(record(1,quiet),true)
  assert.equal(record(1,loud),false)
  assert.equal(record(1,{...quiet,time:299}),true)
  assert.equal(record(1,ghost),true)
  assert.deepEqual(bests()[1],ghost)
  // Only results that the server does not have, or that are better than its copy, go out.
  assert.deepEqual(better({1:ghost,2:quiet,3:loud},{1:quiet,2:quiet}),{1:ghost,3:loud})
  forget()
  assert.equal(data.size,0)
})
test('saves from the old address fill only empty places and contain no code',()=>{
  data.clear()
  const send=saves=>adopt(btoa(JSON.stringify(saves)))
  const save='{"story":true,"stage":2,"player":{"x":-1.5e-7,"weapon":"SR4"}}'
  store('checkpoint:2','{"stage":3}')
  assert.equal(send({chapter:'2','checkpoint:1':save,'checkpoint:2':save,'checkpoint:3':null,owner:'x'}),2)
  assert.deepEqual([localStorage.getItem('cold-signal:checkpoint:1'),localStorage.getItem('cold-signal:checkpoint:2')],[save,'{"stage":3}'])
  assert.equal(localStorage.getItem('cold-signal:owner'),null)
  assert.equal(send({'checkpoint:1':'{"stage":4}'}),0)
  for(const bad of ['{"kills":"<img src=x onerror=alert(1)>"}','{"kills":"\\u003cimg\\u003e"}',5,{}]) assert.equal(send({'checkpoint:5':bad}),0)
  assert.equal(adopt('not base64!'),0)
  assert.equal(adopt(btoa('null')),0)
})
