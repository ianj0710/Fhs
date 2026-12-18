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
if(teacher&&op==='close'){await db.batch([q('DELETE FROM entries WHERE code=?',code),q('DELETE FROM rooms WHERE code=?',code)]);return json({closed:true})}
if(teacher&&op==='go'&&Number.isInteger(step)&&step>=0&&step<=20){
await q('UPDATE rooms SET step=? WHERE code=?',step,code).run();r.step=step
}
if(!teacher&&op==='join')await q("INSERT OR IGNORE INTO entries VALUES(?,?,'join','1')",code,id).run()
if(!teacher&&op==='send'){
if(!await q("SELECT uid FROM entries WHERE code=? AND uid=? AND task='join'",code,id).first())return err('Join this room first.')
if(r.step!==step)return err('Activity has changed')
let draw=step===3||step===4
if(draw){
if(!val||![0,1,2].includes(val.c)||!Array.isArray(val.p)||!val.p.length||!val.p.every(l=>Array.isArray(l)&&l.length>=4&&l.length%2===0&&l.every(n=>Number.isInteger(n)&&n>=0&&n<=255)))return err('Try a simpler sketch')
}else if(![0,1,5,6,7,8,9,11,13,14].includes(step)||!Number.isInteger(val)||val<0||val>(step===0?20:step>=6&&step<=9?1:2))return err('Invalid choice')
await q('INSERT OR REPLACE INTO entries VALUES(?,?,?,?)',code,id,step===3?'3-'+val.c:String(step),JSON.stringify(draw?{c:val.c,p:val.p}:val)).run()
}
if(teacher&&op==='remove'&&/^3-[012]$/.test(task))await q('DELETE FROM entries WHERE code=? AND uid=? AND task=?',code,val,task).run()
let rows=(await (teacher?q('SELECT * FROM entries WHERE code=?',code):q('SELECT * FROM entries WHERE code=? AND uid=?',code,id)).all()).results
let data=rows.map(x=>({u:x.uid,t:x.task,v:JSON.parse(x.val)}))
if(!teacher&&r.step===4&&data.some(x=>x.t==='4')){
const samples=(await q("SELECT val FROM entries WHERE code=? AND task LIKE '3-%'",code).all()).results
data.push(...samples.map(x=>({t:'sample',v:JSON.parse(x.val)})))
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
