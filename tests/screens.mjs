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
   let revealed=''
   if(n===11){
    showAnswer=true;render();revealed=stage.innerHTML;showAnswer=false
   }
   key='';render()
   return {teacher,demo,revealed,pupil:stage.innerHTML,controls}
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
 for(const view of [screens[10].teacher,screens[10].pupil]){
  assert.equal(view.match(/<figure>/g).length,15)
  assert.doesNotMatch(view,/canvas|Send example/)
 }
 assert.match(screens[11].controls,/Reveal class scores/)
 assert.match(screens[11].revealed,/Before/)
 assert.match(screens[9].teacher,/AI bias/)
 assert.match(screens[9].teacher,/Whose drawings would you add/)
 assert.match(screens[11].pupil,/partner/)
 assert.match(screens[12].teacher,/BREAKING NEWS/)
 assert.match(screens[12].pupil,/Eyes on the board/)
 assert.match(screens[13].pupil,/I’ve dropped Sam/)
 assert.equal(screens[15].pupil.match(/<select/g).length,7)
 assert.match(screens[16].teacher,/Reveal · Identify/)
 assert.match(screens[17].pupil,/Send confidence/)
 assert.match(screens[17].teacher,/Reveal final stretch/)
 assert.doesNotMatch(screens[17].pupil,/Since when is pizza a sport/)
})

test('pupil retests the saved sketch with 15 additional labelled examples',()=>{
 const script=readFileSync(new URL('../public/index.html',import.meta.url),'utf8').split('<script>')[1].split('</script>')[0]
 const elements={}
 const document={querySelector:()=>null,getElementById:id=>id==='pad'?null:(elements[id]??={style:{}})}
 runInNewContext(script+`
 assert.equal(library.length,15)
 for(let c=0;c<3;c++)assert.equal(library.filter(x=>x.v.c===c).length,5)
 for(const {v} of library)for(const l of v.p)assert.ok(l.length%2===0&&l.length>=4&&l.every(x=>x>=0&&x<256))
 feature=p=>[p[0][0]]
 key='';step=11
 data=[{t:'6-1',v:{c:1,p:[[0,0,1,1]]}},{t:'8',v:{c:0,p:[[220,144,218,148]]}}]
 render()
 assert.match(stage.innerHTML,/Retest my drawing/)
 assert.equal(first().length,1)
 assert.equal(all().length,16)
 assert.ok(!all().includes(tests()[0]))
 showAnswer=true;render()
 assert.match(stage.innerHTML,/Before.*Transport.*After.*Food/)
 key='teacher';render()
 assert.match(stage.innerHTML,/Before.*0 of 1 matched.*After.*1 of 1 matched/)
 `,{assert,document,sessionStorage:{uid:'test'},location:{search:'',origin:'https://example.org'},URLSearchParams,setInterval(){}})
})

test('evaluation gives thinking time before an individual vote and partner explanation',()=>{
 const script=readFileSync(new URL('../public/index.html',import.meta.url),'utf8').split('<script>')[1].split('</script>')[0]
 const elements={}
 const document={querySelector:()=>null,getElementById:id=>id==='pad'?null:(elements[id]??={style:{}})}
 runInNewContext(script+`
 step=16;key='teacher';data=[{t:'reveal',v:3}];render()
 assert.match(stage.innerHTML,/10 seconds/)
 assert.match(stage.innerHTML,/mix up similar shapes/)
 assert.match(nav.innerHTML,/Open vote/)
 key='';render()
 assert.doesNotMatch(stage.innerHTML,/aria-pressed/)
 data[0].v=4;render()
 assert.equal(stage.innerHTML.match(/aria-pressed/g).length,3)
 assert.match(stage.innerHTML,/partner/)
 data.push({t:'16',v:1});render()
 assert.match(stage.innerHTML,/Vote saved/)
 key='teacher';render()
 assert.match(stage.innerHTML,/Show results/)
 assert.doesNotMatch(stage.innerHTML,/checking<strong>/)
 showAnswer=true;render()
 assert.match(stage.innerHTML,/checking<strong>1/)
 step=17;data=[{t:'stretch',v:1}];render()
 assert.match(stage.innerHTML,/Back to confidence check/)
 assert.match(stage.innerHTML,/Who keeps losing points/)
 assert.match(notes[17],/completely free from human bias/)
 key='';render()
 assert.match(stage.innerHTML,/Since when is pizza a sport/)
 assert.match(stage.innerHTML,/I’d show the AI/)
 assert.match(stage.innerHTML,/tell your partner/)
 assert.doesNotMatch(stage.innerHTML,/Back to confidence check/)
 `,{assert,document,sessionStorage:{uid:'test'},location:{search:'',origin:'https://example.org'},URLSearchParams,setInterval(){}})
})
