import assert from 'node:assert/strict'
import {orders,projects,fields,phase,plan,append} from './relay.js'
const people={a:'여비님',b:'도쿄',c:'피클',d:'뮤즈'}
for(const type of Object.keys(orders)){
 const id='a'.repeat(32),prefix='relay1_'+id+'_',rows={}
 const current=()=>projects(rows,people)[0]
 const write=(n,by,o)=>rows[prefix+n]={kind:'relay1',authorUid:by,text:JSON.stringify(o),created:Date.now()}
 write(0,'a',{type,title:'Test',brief:'goal'})
 assert.equal(plan(type).length,13)
 for(let n=0;n<17;n++){
  const p=current(),i=phase(n),s=p.steps[n]
  assert.equal(p.log.length,n)
  assert.equal(s.who,i<9?orders[type][i%3]:['도쿄','피클','뮤즈','여비님'][i-9])
  const data={answers:fields(i).map(x=>x+' ok'),scores:[30,40,12],decision:n===12?'재검토':n===16?'승인':'통과'}
  write(n+1,'b',data)
  if(s.who!=='도쿄')assert(current().blocked)
  write(n+1,n===3?'a':Object.keys(people).find(k=>people[k]===s.who),data)
 }
 assert.equal(current().log.length,17)
 assert.equal(current().steps.length,17)
 assert(!current().blocked)
}
await assert.rejects(append({},null,'a',{text:'x'.repeat(10000)}))
console.log('7 plans, 119 turns including return/approval, invalid actors, size limit PASS')
