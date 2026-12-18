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
   key='';render()
   return {teacher,pupil:stage.innerHTML,controls}
 })`,{document,sessionStorage:{uid:'test'},location:{search:'',origin:'https://example.org'},URLSearchParams,setInterval(){}})
 assert.equal(screens.length,21)
 for(const [i,s] of screens.entries()){
  assert.ok(s.teacher.length>100 && s.pupil.length>100,'slide '+(i+1))
  assert.ok(s.controls.includes((i+1)+' / 21'))
 }
 // The more specific selector keeps the generic white panel background from winning.
 assert.ok(html.includes('.panel.purple{background:var(--v);color:white'))
 const decisions=['I’ve dropped Sam','I’ve flagged this essay','I’ve made you a five-minute practice quiz']
 for(const [i,decision] of decisions.entries()){
  for(const view of ['teacher','pupil']){
   assert.ok(screens[9+i][view].includes('<section class="panel purple"><h2>“'+decision))
  }
 }
 assert.match(screens[1].controls,/Go live/)
 assert.match(screens[2].teacher,/BREAKING NEWS/)
 assert.match(screens[2].pupil,/Eyes on the board/)
 assert.match(screens[2].controls,/Open first vote/)
 assert.match(screens[3].pupil,/Should AI run Fitzalan/)
})
