import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import worker from '../public/_worker.js'
import {readFileSync} from 'node:fs'
const sql=new DatabaseSync(':memory:')
const DB={
 prepare(s){
  let stmt=sql.prepare(s), args=[]
  return {bind(...a){args=a;return this},first(){return stmt.get(...args)},run(){return stmt.run(...args)},all(){return {results:stmt.all(...args)}}}
 },
 batch(qs){return qs.map(q=>q.run())}
}
const env={DB}
const call=async body=>(await worker.fetch(new Request('https://example.org/class-api',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}),env)).json()
test('room permissions, complete lesson sequence, submissions and deletion',async()=>{
 const {key,code}=await call({op:'create'})
 assert.ok(key)
 const second=await call({op:'create'})
 assert.notEqual(second.key,key)
 assert.ok((await call({op:'go',id:crypto.randomUUID(),code,key:second.key,step:1})).error)
 await call({op:'close',id:crypto.randomUUID(),code:second.code,key:second.key})
 assert.match(code,/^\d{6}$/)
 const teacher={key,code,id:crypto.randomUUID()}, pupil={code,id:crypto.randomUUID()}
 const send=(step,val)=>call({...pupil,op:'send',step,val})
 const board=()=>call({...teacher,op:'poll'})
 assert.equal((await call({...pupil,op:'join'})).step,0)
 assert.equal((await call({...pupil,op:'go',step:1})).step,0)
 assert.ok((await call({...pupil,key:'invalid',op:'close'})).error)
 const sketch={c:1,p:[[1,1,20,20,80,60]]}
 const html=readFileSync(new URL('../public/index.html',import.meta.url),'utf8')
 const order=JSON.parse(html.match(/const order=(\[.*?\])/)[1])
 assert.equal(order.length,21)
 for(const step of order){
  await call({...teacher,op:'go',step})
  assert.equal((await call({...pupil,op:'poll'})).step,step)
  if(step===3||step===4){
   assert.ok((await send(step,{c:0,p:[['bad',1]]})).error)
   const x=await send(step,sketch)
   if(step===4)assert.deepEqual(x.data.find(row=>row.t==='sample').v,sketch)
   else assert.deepEqual((await board()).data.find(row=>row.t==='3-1').v,sketch)
  }else if([0,1,5,13,14,6,7,8,9,11].includes(step)){
   await send(step,0)
   await send(step,1)
   assert.deepEqual((await board()).data.filter(row=>row.t===String(step)).map(row=>row.v),[1])
  }else assert.ok((await send(step,0)).error)
 }
 assert.ok((await call({...teacher,op:'close'})).closed)
 assert.ok((await board()).error)
 assert.equal(sql.prepare('SELECT count(*) AS n FROM entries').get().n,0)
})
test('live API routing, D1 diagnostics and asset fallback', async()=>{
 const request=new Request('https://ai.sjclearn.com/class-api')
 assert.equal((await worker.fetch(request,{})).status,503)
 const health=await worker.fetch(request,env)
 assert.equal(health.status,200)
 assert.match((await health.json()).status,/database connected/)
 const home=await worker.fetch(new Request('https://ai.sjclearn.com/'),{ASSETS:{fetch:()=>new Response('homepage')}})
 assert.equal(await home.text(),'homepage')
})
test('both build roots point to the same script, assets and D1 binding',()=>{
 for(const root of ['../','../public/']){
  const base=new URL(root,import.meta.url)
  const config=JSON.parse(readFileSync(new URL('wrangler.jsonc',base),'utf8'))
  assert.equal(new URL(config.main,base).href,new URL('../public/_worker.js',import.meta.url).href)
  assert.equal(new URL(config.assets.directory+'/',base).href,new URL('../public/',import.meta.url).href)
  assert.equal(config.assets.binding,'ASSETS')
  assert.ok(config.assets.run_worker_first.includes('/class-api'))
  assert.equal(config.d1_databases[0].binding,'DB')
 }
})
