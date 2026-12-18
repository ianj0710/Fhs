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
 assert.equal(order.length,18)
 for(const step of order){
  await call({...teacher,op:'go',step})
  assert.equal((await call({...pupil,op:'poll'})).step,step)
  if(step===6){
   const draw=task=>call({...pupil,op:'send',task,step,val:sketch})
   let token=crypto.randomUUID()
   await draw(token);await draw(token)
   await draw(crypto.randomUUID())
   const rows=(await board()).data.filter(row=>row.t.startsWith(step+'-'))
   assert.equal(rows.length,2)
   assert.equal(rows[0].v.c,rows[1].v.c)
  }else if(step===8){
   assert.ok((await send(step,{c:0,p:[['bad',1]]})).error)
   const x=await send(step,sketch)
   assert.equal(x.data.filter(row=>row.t.startsWith('6-')).length,2)
   assert.deepEqual(x.data.find(row=>row.t==='8').v,sketch)
  }else if(step===10){
   assert.ok((await send(step,sketch)).error)
   assert.equal((await board()).data.filter(x=>x.t.startsWith('6-')).length,0)
  }else if(step===11){
   const rows=(await call({...pupil,op:'poll'})).data
   assert.equal(rows.filter(x=>x.t.startsWith('6-')).length,2)
   assert.deepEqual(rows.find(x=>x.t==='8').v,sketch)
  }else if(step===13){
   for(const val of [0,1]){
    await call({...teacher,op:'case',val})
    await call({...pupil,op:'send',step,val,task:'13-'+val})
   }
   assert.equal((await board()).data.filter(x=>x.t.startsWith('13-')).length,2)
  }else if(step===15){
   assert.ok((await send(step,[0])).error)
   const answers=[1,0,3,1,2,2,1]
   await send(step,answers)
   assert.deepEqual((await board()).data.find(x=>x.t==='15').v,answers)
  }else if(step===16){
   await call({...teacher,op:'reveal',val:2})
   assert.equal((await call({...pupil,op:'poll'})).data.find(x=>x.t==='reveal').v,2)
   await call({...teacher,op:'reveal',val:3})
   assert.ok((await send(step,1)).error)
   await call({...teacher,op:'reveal',val:4})
   assert.ok((await send(step,3)).error)
   await send(step,0);await send(step,2)
   assert.deepEqual((await board()).data.filter(x=>x.t==='16').map(x=>x.v),[2])
  }else if(step===17){
   assert.ok(!(await send(step,[2,1,0])).error)
   await call({...pupil,op:'stretch',val:1})
   assert.ok(!(await board()).data.some(x=>x.t==='stretch'))
   for(const val of [1,0]){
    await call({...teacher,op:'stretch',val})
    const rows=(await call({...pupil,op:'poll',cacheStep:17})).data
    assert.equal(rows.find(x=>x.t==='stretch').v,val)
    assert.deepEqual(rows.find(x=>x.t==='17').v,[2,1,0])
   }
  }else if(step===0){
   await send(step,0);await send(step,1)
   assert.deepEqual((await board()).data.filter(row=>row.t==='0').map(row=>row.v),[1])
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
