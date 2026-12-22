// Run with: firebase emulators:exec --project demo-cold-signal --only firestore "node --test test/rules.test.js"
import test from 'node:test'
import assert from 'node:assert/strict'

const host=process.env.FIRESTORE_EMULATOR_HOST
const base='http://'+host+'/v1/projects/demo-cold-signal/databases/(default)/documents'
const encode=value=>Buffer.from(JSON.stringify(value)).toString('base64url')
const login=(uid,email,verified=true)=>encode({alg:'none',typ:'JWT'})+'.'+encode({
  iss:'https://securetoken.google.com/demo-cold-signal',aud:'demo-cold-signal',sub:uid,user_id:uid,email,email_verified:verified,
  iat:1,exp:4102444800,firebase:{sign_in_provider:'google.com',identities:{}}})+'.'
const field=v=>v===null?{nullValue:null}:typeof v==='string'?{stringValue:v}:typeof v==='boolean'?{booleanValue:v}:typeof v==='object'?{mapValue:{fields:fields(v)}}:
  Number.isInteger(v)?{integerValue:String(v)}:{doubleValue:v}
const fields=data=>Object.fromEntries(Object.entries(data).map(([k,v])=>[k,field(v)]))
async function call(token,method,path,data) {
  const reply=await fetch(base+path,{method,headers:{'content-type':'application/json',...token && {authorization:'Bearer '+token}},...data && {body:JSON.stringify({fields:fields(data)})}})
  await reply.arrayBuffer()
  return reply.status
}
const ann=login('ann','ann@example.com'),ben=login('ben','Ben@Example.com'),stranger=login('eve','eve@example.com')
const score={uid:'ann',name:'Ann',chapter:1,time:300.5,alarms:0,kills:2}

test('only family members use the database, each with their own data',{skip:!host},async()=>{
  for(const email of ['ann@example.com','ben@example.com']) assert.equal(await call('owner','PATCH','/family/'+email,{}),200)
  const user={name:'Ann',items:{chapter:{data:'2',at:5}}}
  assert.equal(await call(ann,'PATCH','/users/ann',user),200)
  assert.equal(await call(ann,'GET','/users/ann'),200)
  for(const token of [null,stranger,login('ann','ann@example.com',false),ben]) {
    assert.equal(await call(token,'GET','/users/ann'),403)
    assert.equal(await call(token,'PATCH','/users/ann',user),403)
  }
  for(const token of [null,stranger]) {
    assert.equal(await call(token,'GET','/scores'),403)
    assert.equal(await call(token,'PATCH','/users/eve',{name:'Eve',items:{}}),403)
  }
  // Nobody can join the list, read it or list the players.
  for(const token of [null,stranger,ann]) {
    assert.equal(await call(token,'PATCH','/family/eve@example.com',{}),403)
    assert.equal(await call(token,'GET','/family/ann@example.com'),403)
    assert.equal(await call(token,'GET','/users'),403)
  }
  assert.equal(await call(ann,'PATCH','/users/ann',{...user,admin:true}),403)
  assert.equal(await call(ann,'PATCH','/users/ann',{...user,name:'A name that is too long'}),403)
  assert.equal(await call(ann,'DELETE','/users/ann'),403)
})
test('scores are possible, belong to their player and never get worse',{skip:!host},async()=>{
  const put=(data,token=ann,id='1_ann')=>call(token,'PATCH','/scores/'+id,data)
  for(const bad of [{time:3},{time:-1},{time:'fast'},{chapter:9},{alarms:-1},{kills:1.5},{name:''},{uid:'ben'},{extra:1}]) assert.equal(await put({...score,...bad}),403,JSON.stringify(bad))
  assert.equal(await put(score,ann,'2_ann'),403)
  assert.equal(await put(score,ben),403)
  assert.equal(await put(score),200)
  assert.equal(await put({...score,time:400}),403)
  assert.equal(await put({...score,time:200,alarms:1}),403)
  assert.equal(await put({...score,name:'Annie'}),200)
  assert.equal(await put({...score,time:900,kills:0}),200)
  assert.equal(await call(ben,'GET','/scores/1_ann'),200)
  assert.equal(await put(score,ben,'1_ann'),403)
  assert.equal(await call(ann,'DELETE','/scores/1_ann'),403)
})
test('reports need the server time and cannot be read by players',{skip:!host},async()=>{
  assert.equal(await call(ann,'POST','/reports',{uid:'ann',agent:'x',at:'now'}),403)
  assert.equal(await call(ann,'GET','/reports'),403)
})
