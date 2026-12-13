import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import vm from 'node:vm'
const html=readFileSync('public/dsd-equity-practice.html','utf8')
const el={}, document={getElementById(id){
 if(['note','decision','follow'].includes(id))return null
 return el[id]??={focus(){},showModal(){this.open=true}}
},addEventListener(){},body:{append(){}},createElement(){return {click(){},remove(){}}}}
let saved
const ctx=vm.createContext({document,window:{scrollTo(){}},Blob,URL:{createObjectURL(b){saved=b}},setTimeout(){}})
const run=code=>vm.runInContext(code,ctx,{timeout:3000})
run(html.split('<script>').pop().split('</script>')[0])
for(let p=0;p<5;p++){
 run('show('+p+')')
 assert.match(el.stage.innerHTML,/<h1/)
 console.log('render',document.title)
}
for(let i=0;i<8;i++){
 run('step='+i+';show(3)')
 assert.match(el.stage.innerHTML,/id="note"/)
}
run("role=2;votes={0:1};notes[7]='fictional';decision='pilot';follow='review';saveProgress()")
const data=JSON.parse(await saved.text())
assert.equal(data.notes[7],'fictional')
const load=async raw=>el.open.onchange({target:{files:[new Blob([raw])]}})
run("notes[7]='newer'")
for(const bad of ['{',' '.repeat(200001),...Object.entries({page:5,step:-1,role:3,notes:[],votes:{0:4},follow:'x'.repeat(2001),format:'wrong'}).map(([k,v])=>JSON.stringify({...data,[k]:v}))]){
 await load(bad)
 assert.match(el.filemsg.textContent,/could not be read/)
 assert.equal(run('notes[7]'),'newer')
}
await load(JSON.stringify(data))
assert.equal(el.swap.open,true)
el.swap.returnValue='';el.swap.onclose()
assert.equal(run('notes[7]'),'newer')
await load(JSON.stringify(data))
el.swap.returnValue='replace';el.swap.onclose()
run('saveProgress()')
assert.deepEqual(JSON.parse(await saved.text()),data)
el.confirm.returnValue='erase';el.confirm.onclose()
assert.equal(run("page+step+role+notes.join('').length+decision.length+follow.length+Object.keys(votes).length"),0)
console.log('PASS 5 views, 8 steps, save, 9 invalid inputs, cancel, restore, clear')
