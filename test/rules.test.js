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

test('each account has its own saves and only the family sees the scores',{skip:!host},async()=>{
  for(const [email,data] of [['ann@example.com',{}],['ben@example.com',{role:'owner'}]]) assert.equal(await call('owner','PATCH','/family/'+email,data),200)
  const user={name:'Ann',items:{chapter:{data:'2',at:5}}}
  assert.equal(await call(ann,'PATCH','/users/ann',user),200)
  assert.equal(await call(ann,'GET','/users/ann'),200)
  for(const token of [null,stranger,login('ann','ann@example.com',false),ben]) {
    assert.equal(await call(token,'GET','/users/ann'),403)
    assert.equal(await call(token,'PATCH','/users/ann',user),403)
  }
  for(const token of [null,stranger]) {
    assert.equal(await call(token,'GET','/scores'),403)
    assert.equal(await call(token,'PATCH','/scores/1_eve',{...score,uid:'eve'}),403)
    assert.equal(await call(token,'POST','/reports',{uid:'eve',agent:'x'}),403)
  }
  const save=(items,token=stranger,best='{}')=>call(token,'PATCH','/users/eve',{name:'Eve',items,best})
  const all=JSON.stringify(Object.fromEntries(Array.from({length:8},(_,i)=>[i+1,{time:86400.5,alarms:999,kills:999}])))
  assert.equal(await save({},null),403)
  assert.equal(await save({},login('eve','eve@example.com',false)),403)
  assert.equal(await save({}),200)
  assert.equal(await save(Object.fromEntries(['chapter',...Array.from({length:8},(_,i)=>'checkpoint:'+(i+1))].map(key=>[key,{data:'x'.repeat(9000),at:5}])),stranger,all),200)
  for(const bad of ['x'.repeat(1001),{1:'x'},5]) assert.equal(await save({},stranger,bad),403)
  assert.equal(await save({chapter:{data:null,at:5}}),200)
  for(const bad of [{photo:{data:'x',at:5}},{chapter:{data:'x'.repeat(20001),at:5}},{'checkpoint:8':{data:'x',at:5,more:'x'}},{chapter:{data:5,at:5}},{chapter:'x'},
    {chapter:{data:'1',at:'x'.repeat(100000)}},{chapter:{data:{a:'x'.repeat(100000)},at:5}},{chapter:{data:'1',at:null}}]) assert.equal(await save(bad),403,JSON.stringify(bad).slice(0,60))
  // Nobody can join the list, read it or list the players.
  for(const token of [null,stranger,ann]) {
    assert.equal(await call(token,'PATCH','/family/eve@example.com',{}),403)
    assert.equal(await call(token,'GET','/family/ben@example.com'),403)
    assert.equal(await call(token,'GET','/family'),403)
    assert.equal(await call(token,'GET','/users'),403)
  }
  assert.equal(await call(ann,'PATCH','/users/ann',{...user,admin:true}),403)
  assert.equal(await call(ann,'PATCH','/users/ann',{...user,name:'A name that is too long'}),403)
  assert.equal(await call(ann,'DELETE','/users/ann'),403)
})
test('a player asks to join and only the owner approves',{skip:!host},async()=>{
  const commit=(token,email,name='Eve')=>fetch('http://'+host+'/v1/projects/demo-cold-signal/databases/(default)/documents:commit',{method:'POST',headers:{authorization:'Bearer '+token},
    body:JSON.stringify({writes:[{update:{name:'projects/demo-cold-signal/databases/(default)/documents/requests/'+email,fields:fields({name})},updateTransforms:[{fieldPath:'at',setToServerValue:'REQUEST_TIME'}]}]})}).then(r=>r.status)
  assert.equal(await commit(stranger,'someone@example.com'),403)
  assert.equal(await commit(login('eve','eve@example.com',false),'eve@example.com'),403)
  assert.equal(await commit(stranger,'eve@example.com','A name that is too long'),403)
  assert.equal(await commit(ann,'ann@example.com'),403)
  assert.equal(await commit(stranger,'eve@example.com'),200)
  assert.equal(await commit(stranger,'eve@example.com'),403)
  assert.equal(await call(stranger,'GET','/requests/eve@example.com'),200)
  for(const token of [null,stranger,ann]) {
    assert.equal(await call(token,'GET','/requests'),403)
    assert.equal(await call(token,'PATCH','/family/eve@example.com',{}),403)
    assert.equal(await call(token,'DELETE','/requests/eve@example.com'),403)
  }
  assert.equal(await call(ben,'GET','/requests'),200)
  assert.equal(await call(ben,'PATCH','/family/eve@example.com',{role:'owner'}),403)
  assert.equal(await call(ben,'PATCH','/family/eve@example.com',{}),200)
  assert.equal(await call(ben,'DELETE','/requests/eve@example.com'),200)
  assert.equal(await call(stranger,'GET','/scores'),200)
  // A new player cannot approve others or change the own place.
  assert.equal(await call(stranger,'PATCH','/family/eve@example.com',{role:'owner'}),403)
  assert.equal(await call(stranger,'GET','/requests'),403)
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
  const send=(data,token=ann)=>fetch('http://'+host+'/v1/projects/demo-cold-signal/databases/(default)/documents:commit',{method:'POST',headers:{authorization:'Bearer '+token},
    body:JSON.stringify({writes:[{update:{name:'projects/demo-cold-signal/databases/(default)/documents/reports/'+Math.random().toString(36).slice(2),fields:fields({uid:'ann',agent:'x',...data})},updateTransforms:[{fieldPath:'at',setToServerValue:'REQUEST_TIME'}]}]})}).then(r=>r.status)
  const real={chapter:8,load:5321,time:912,fps:59,slow:.013,worst:87,detail:.75,build:'0123456789abcdef',screen:'1180x820@2.625',error:'x'.repeat(300)}
  assert.equal(await send(real),200)
  assert.equal(await send(real,stranger),403)
  for(const bad of [{build:'x'.repeat(41)},{screen:'x'.repeat(41)},{error:'x'.repeat(301)},{build:5},...['chapter','load','time','fps','slow','worst','detail'].map(key=>({[key]:'x'.repeat(1000)}))]) {
    assert.equal(await send({...real,...bad}),403,Object.keys(bad)[0])
  }
})
