// Cloudflare Pages Function. Anyone can create a room. Its private key controls that room.
async function onRequestPost({request:req,env}){
const db=env.DB
const json=x=>Response.json(x,{headers:{'Cache-Control':'no-store'}}),err=error=>json({error})
if(req.method!=='POST'||!req.headers.get('content-type')?.includes('application/json')||+req.headers.get('content-length')>20000)return err('Invalid request')
if(!db)return err('Configure the DB binding in Cloudflare Pages, then redeploy.')
const raw=await req.text()
if(raw.length>20000)return err('Try a simpler sketch')
let body
try{body=JSON.parse(raw)}catch{return err('Invalid request')}
if(!body||typeof body!=='object')return err('Invalid request')
const {op,code,key,id,step,val,task}=body,now=Date.now()
const q=(s,...a)=>a.length?db.prepare(s).bind(...a):db.prepare(s)
if(op==='create'){
await db.batch([
q('CREATE TABLE IF NOT EXISTS rooms (code TEXT PRIMARY KEY NOT NULL,secret TEXT NOT NULL,step INTEGER NOT NULL,expires INTEGER NOT NULL)'),
q('CREATE TABLE IF NOT EXISTS entries (code TEXT NOT NULL,uid TEXT NOT NULL,task TEXT NOT NULL,val TEXT NOT NULL,PRIMARY KEY(code,uid,task))')
])
let code=String(100000+crypto.getRandomValues(new Uint32Array(1))[0]%900000),key=crypto.randomUUID()
await db.batch([q('DELETE FROM entries WHERE code IN (SELECT code FROM rooms WHERE expires<?)',now),q('DELETE FROM rooms WHERE expires<?',now),q('INSERT INTO rooms VALUES(?,?,0,?)',code,key,now+7200000)])
return json({code,key})
}
if(typeof code!=='string'||typeof id!=='string'||!/^\d{6}$/.test(code)||!/^[-\da-f]{36}$/.test(id))return err('Enter the six-digit code')
const r=await q('SELECT * FROM rooms WHERE code=? AND expires>?',code,now).first()
if(!r)return err('Room closed or code incorrect')
let teacher=r.secret===key
if(key&&!teacher)return err('Room closed or code incorrect')
// During most pupil activities the display only changes on a new slide or a submission.
if(!teacher&&op==='poll'&&body.cacheStep===r.step&&![13,16,17].includes(r.step))return json({unchanged:true})
if(teacher&&op==='close'){await db.batch([q('DELETE FROM entries WHERE code=?',code),q('DELETE FROM rooms WHERE code=?',code)]);return json({closed:true})}
if(teacher&&op==='go'&&Number.isInteger(step)&&step>=0&&step<18){
 await q('UPDATE rooms SET step=? WHERE code=?',step,code).run()
 r.step=step
}
if(!teacher&&op==='join')await q("INSERT OR IGNORE INTO entries VALUES(?,?,'join','1')",code,id).run()
const save=(uid,t,v)=>q('INSERT OR REPLACE INTO entries VALUES(?,?,?,?)',code,uid,t,JSON.stringify(v)).run()
const option=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max
if(teacher&&op==='stretch'&&r.step===17&&option(val,1))await save('board','stretch',val)
if(teacher&&op==='reveal'&&r.step===16&&option(val,4))await save('board','reveal',val)
if(teacher&&op==='case'&&r.step===13&&option(val,1))await save('board','case',val)
if(!teacher&&op==='send'){
 if(r.step!==step)return err('Activity has changed')
 if(!await q("SELECT uid FROM entries WHERE code=? AND uid=? AND task='join'",code,id).first())return err('Join this room first.')
 let name=String(step),value=val
 if([6,8].includes(step)){
  if(!val||!option(val.c,2)||!Array.isArray(val.p)||!val.p.length||!val.p.every(l=>Array.isArray(l)&&l.length>=4&&l.length%2===0&&l.every(n=>option(n,255))))return err('Try a simpler sketch')
  value={c:val.c,p:val.p}
  if(step!==8){
   if(!/^[a-f0-9-]{36}$/.test(task))return err('Invalid drawing')
   name=step+'-'+task
   const count=await q('SELECT COUNT(*) AS n FROM entries WHERE code=? AND uid=? AND task LIKE ?',code,id,step+'-%').first()
   if(count.n>=30)return err('30 sketches sent this round. Discuss the examples with a partner.')
  }
 }else if(step===13){
  const current=await q("SELECT val FROM entries WHERE code=? AND uid='board' AND task='case'",code).first()
  if(task!=='13-'+(current?.val||'0')||!option(val,2))return err('Activity has changed')
  name=task
 }else if(step===16){
  const reveal=await q("SELECT val FROM entries WHERE code=? AND uid='board' AND task='reveal'",code).first()
  if(Number(reveal?.val)!==4||!option(val,2))return err('Choose an option while voting is open.')
 }else if(step===15||step===17){
  const bounds=step===15?[2,2,4,4,4,2,2]:[2,2,2]
  if(!Array.isArray(val)||val.length!==bounds.length||!bounds.every((m,i)=>option(val[i],m)))return err('Complete each answer first.')
 }else if(step!==0||!option(val,20))return err('Invalid choice')
 await save(id,name,value)
}
if(teacher&&op==='remove'&&/^(6|10)-[a-f0-9-]{36}$/.test(task))await q('DELETE FROM entries WHERE code=? AND uid=? AND task=?',code,val,task).run()
// Only send class drawings when a view needs them. Other pupils' votes stay private.
const active=[6,7,8,9,11].includes(r.step)
const visible=teacher?"code=?":"code=? AND (uid=? OR uid='board')"
const params=teacher?[code]:[code,id]
const filter=active?'':" AND task NOT LIKE '6-%' AND task NOT LIKE '10-%' AND task!='8'"
const result=await q('SELECT uid,task,val FROM entries WHERE '+visible+filter+' ORDER BY rowid',...params).all()
let data=result.results.map(x=>({u:x.uid,t:x.task,v:JSON.parse(x.val)}))
if(!teacher&&[8,11].includes(r.step)&&data.some(x=>x.t==='8')){
 const samples=await q("SELECT task,val FROM entries WHERE code=? AND task LIKE '6-%' ORDER BY rowid",code).all()
 data=data.filter(x=>!x.t.startsWith('6-')&&!x.t.startsWith('10-'))
 data.push(...samples.results.map(x=>({t:x.task,v:JSON.parse(x.val)})))
}
return json({step:r.step,data})
}
// Explicit entry point shared by Pages advanced mode and Workers.
export default {
 async fetch(request, env) {
  const path = new URL(request.url).pathname
  if (path !== '/class-api' && path !== '/class-api/') {
   return env.ASSETS.fetch(request)
  }
  const result = (body, status=200) => Response.json(body, {
   status, headers:{'Cache-Control':'no-store'}
  })
  try {
   if (!env.DB || typeof env.DB.prepare !== 'function') {
    return result({error:'Lesson service reached. Connect a D1 database with the binding name DB and redeploy.'},503)
   }
   if (request.method === 'GET') {
    await env.DB.prepare('SELECT 1 AS ready').first()
    return result({status:'Lesson service and database connected.'})
   }
   if (request.method !== 'POST') return result({error:'Use POST to join or create a room.'},405)
   return await onRequestPost({request, env})
  } catch (error) {
   console.error('Lesson API failed', error.name, error.message)
   return result({error:'Lesson service reached. Request failed. Check the Cloudflare function logs.'},500)
  }
 }
}
