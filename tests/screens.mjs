import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

test('teacher and pupil can display all slides including the 2035 bulletin',()=>{
 const html=readFileSync(new URL('../public/index.html',import.meta.url),'utf8')
 const script=html.split('<script>')[1].split('</script>')[0]
 const elements={}
 const document={querySelector:()=>null,getElementById:id=>id==='pad'?null:(elements[id]??={style:{}})}
 const screens=runInNewContext(script+`
 order.map(n=>{
   step=n;key='teacher';render()
   const teacher=stage.innerHTML, controls=nav.innerHTML
   const demo=[]
   if(n===4){
    const original=feature
    feature=p=>[p.length]
    for(demoStage=0;demoStage<=3;demoStage++){
     render()
     demo.push([stage.innerHTML,nav.innerHTML])
    }
    feature=original
    demoStage=0
   }
   key='';render()
   return {teacher,demo,pupil:stage.innerHTML,controls}
 })`,{document,sessionStorage:{uid:'test'},location:{search:'',origin:'https://example.org'},URLSearchParams,setInterval(){}})
 assert.equal(screens.length,18)
 for(const [i,s] of screens.entries()){
  assert.ok(s.teacher.length>100 && s.pupil.length>100,'slide '+(i+1))
  assert.ok(s.controls.includes((i+1)+' / 18'))
 }
 assert.match(screens[1].teacher,/How does AI learn/)
 for(const i of [1,17])for(const word of ['Identify','Explain','Evaluate'])assert.ok(screens[i].teacher.includes(word))
 const demo=screens[4].demo
 assert.match(screens[4].pupil,/Eyes on the board/)
 assert.match(demo[0][1],/Add labels/)
 assert.doesNotMatch(demo[0][0],/>Sport</)
 assert.match(demo[1][0],/>Transport</)
 assert.match(demo[2][1],/Reveal prediction/)
 assert.doesNotMatch(demo[2][0],/mlHit/)
 assert.equal(demo[3][0].match(/mlHit/g).length,2)
 assert.match(demo[3][0],/Replay/)
 assert.match(demo[3][1],/go\(5\)/)
 assert.match(screens[5].teacher,/Show my label/)
 assert.match(screens[6].pupil,/Send example/)
 assert.match(screens[8].pupil,/Test my drawing/)
 assert.match(screens[10].pupil,/Send example/)
 assert.match(screens[11].teacher,/Before/)
 assert.match(screens[12].teacher,/BREAKING NEWS/)
 assert.match(screens[12].pupil,/Eyes on the board/)
 assert.match(screens[13].pupil,/I’ve dropped Sam/)
 assert.equal(screens[15].pupil.match(/<select/g).length,7)
 assert.match(screens[16].teacher,/Reveal · Identify/)
 assert.match(screens[17].pupil,/Send confidence/)
})
