const T='도쿄', P='피클', M='뮤즈', Y='여비님'
export const orders={
 '영상·광고 공모전':[M,P,T], '사진·디자인 공모전':[M,T,P],
 '정책·아이디어 공모전':[P,M,T], 'AI 서비스 개발':[T,P,M],
 '인스타그램 콘텐츠':[M,P,T], '블로그 콘텐츠':[P,M,T], '신규 수익사업':[P,T,M]
}
export function plan(type){
 const a=orders[type]
 return [...a,...a,...a,T,P,M,Y].map((who,i)=>({
   who,stage:i===0?'1회전 · 최초 발상':i<3?'1회전 · 발상 확장':i<6?'2회전 · 재검토':i<9?'개별 재창작':i===9?'종합 기획':i<12?'교차 검증':'최종 결정'
 }))
}
export function fields(i){
 if(!i)return ['최초 기획안','목표와 차별점','불확실한 가정','다음 검토 과제']
 if(i<6)return ['수정 통합본','유지할 강점','약점과 실패 가능성','구체적 개선안','기존 전제를 뒤집는 대안','변경 사항과 근거','미해결 사항']
 if(i<9)return ['개별 재창작안','채택한 의견과 근거','제외한 의견과 근거','새로운 시도','남은 위험']
 if(i===9)return ['최종 기획안','세 재창작안 비교와 선정 근거','실행 순서와 제약','검증 요청 사항']
 if(i<12)return ['검증 의견','유지할 요소','수정할 요소와 대안','판단 근거']
 return ['결정 사유 및 후속 지시']
}
const labels=['창의성 / 40','완성도 / 45','목적 적합성 / 15'],limits=[40,45,15]
const key=(id,n)=>'relay1_'+id+'_'+n
export async function append(sdk,ref,uid,data){
 const text=JSON.stringify(data)
 if(text.length>10000)throw Error('저장 한도 초과 · 내용을 줄여 주세요.')
 const result=await sdk.runTransaction(ref,old=>old===null?
  {kind:'relay1',authorUid:uid,text,created:sdk.serverTimestamp()}:undefined,{applyLocally:false})
 if(!result.committed)throw Error('이미 제출된 차례입니다. 최신 이력을 확인하세요.')
}
function read(row,people){
 if(row?.kind!=='relay1'||!Object.hasOwn(people,row.authorUid)||!Number.isFinite(row.created))return
 try{return {...JSON.parse(row.text),by:people[row.authorUid],at:row.created}}catch{}
}
export function projects(rows,people){
 const out=[]
 for(const k of Object.keys(rows)){
  const id=k.match(/^relay1_([a-f0-9]{32})_0$/)?.[1]
  if(!id)continue
  const base=read(rows[k],people)
  if(!base||!Object.hasOwn(orders,base.type)||typeof base.title!=='string'||typeof base.brief!=='string')continue
  const steps=plan(base.type),log=[]
  let blocked=false
  for(let n=1;n<=steps.length;n++){
   const row=rows[key(id,n)]
   if(!row)break
   const e=read(row,people),s=steps[n-1]
   const i=n<=13?n-1:9+(n-14)%4
   if(!e||![s.who,Y].includes(e.by)||!Array.isArray(e.answers)||e.answers.length!==fields(i).length||
     !e.answers.every(x=>typeof x==='string'&&x.trim())||
     (i<12&&(!Array.isArray(e.scores)||!limits.every((v,j)=>Number.isInteger(e.scores[j])&&e.scores[j]>=0&&e.scores[j]<=v)))||
     (i>=10&&!(i===12?['승인','재검토']:['통과','수정 필요']).includes(e.decision))){
    blocked=true;break
   }
   log.push({...e,...s})
   if(i===12&&e.decision==='재검토')steps.push(...plan(base.type).slice(9))
  }
  out.push({id,base,steps,log,blocked,last:log.at(-1)||base})
 }
 return out.sort((a,b)=>b.last.at-a.last.at)
}
export const phase=n=>n<13?n:9+(n-13)%4
function describe(e,j){
 const i=phase(j)
 return [j+1+'. '+e.stage+' · '+e.who+(e.by!==e.who?' (여비님 대리 입력)':''),
  ...fields(i).map((f,k)=>f+'\n'+e.answers[k]),i<12?labels.map((v,k)=>v+'  '+e.scores[k]).join(' · '):'',e.decision].filter(Boolean).join('\n')
}
export function mount({uid,owner,people,add,btn,options,when,panel,problem,watch,ok,online,dbSDK,path}){
 panel.className='workroom'
 add(panel,'style',`
 .workroom{overflow-wrap:anywhere;line-height:1.55}
 .workroom .sheet{padding:16px;margin:12px 0;border:1px solid #dce6df;border-radius:14px;background:#f7faf7}
 .workroom .sheet strong,.workroom label{display:block;margin-top:9px}
 .workroom .turn{color:#115646;font-weight:750;font-size:17px}
 .workroom textarea,.workroom input,.workroom select{display:block;width:100%;box-sizing:border-box;margin:5px 0}
 .workroom textarea{min-height:85px;resize:vertical;font:inherit}
 .workroom .copybody{white-space:pre-wrap;max-height:48vh;overflow:auto}
 .workroom progress{width:100%;accent-color:#18584b}
 .workroom details{margin:10px 0;padding:10px;background:white;border-radius:10px}
 .workroom button{margin:6px 6px 0 0}
 `)
 const bar=add(panel,'div','','vline'),view=add(panel,'div')
 let list=[],id='',stamp='',busy=false,loaded=false
 const draftKey=()=>uid+'-relay-'+id+'-'+stamp
 function go(next){
  if(busy||!loaded)return
  id=next;stamp='';paint()
 }
 btn(bar,'협업 목록',()=>go(''))
 btn(bar,'＋ 새 프로젝트',()=>go('new'))
 function input(p,title,multi=true){
  const label=add(p,'label',title),x=add(label,multi?'textarea':'input')
  x.required=true;return x
 }
 function formFor(p,items,save){
  const k=draftKey(),msg=add(p,'small')
  try{const d=JSON.parse(sessionStorage.getItem(k));if(d)items.forEach((x,j)=>x.value=d[j]??x.value)}catch{}
  p.oninput=()=>{
   try{sessionStorage.setItem(k,JSON.stringify(items.map(x=>x.value)));msg.textContent='현재 탭 임시 저장 · 미제출'}
   catch{msg.textContent='임시 저장 불가'}
  }
  const b=add(p,'button',id==='new'?'프로젝트 만들기':'제출 및 인계')
  b.type='submit'
  p.onsubmit=async ev=>{
   ev.preventDefault()
   if(busy||!ok())return
   if(!online()){msg.textContent='오프라인 · 연결 후 다시 제출하세요.';return}
   if(items.some(x=>!x.value.trim())){msg.textContent='빈 항목을 채워 주세요.';return}
   busy=b.disabled=true;msg.textContent='서버 확인 중…'
   try{
    const next=await save()
    try{sessionStorage.removeItem(k)}catch{}
    if(ok()){id=next;stamp='';paint();problem.textContent='서버 저장 완료'}
   }catch(err){msg.textContent=err.message;problem.textContent='제출 미완료 · 이력을 확인하세요.'}
   finally{busy=b.disabled=false}
  }
 }
 const write=(pid,n,data)=>append(dbSDK,path('messages/'+key(pid,n)),uid,data)
 function paint(){
  view.replaceChildren();problem.textContent=''
  if(id==='new'){
   const form=add(view,'form'),title=input(form,'프로젝트 이름',false)
   title.maxLength=120
   const type=options(form,'업무 유형',Object.fromEntries(Object.keys(orders).map(t=>[t,t])))
   const hint=add(form,'div','','turn')
   const brief=input(form,'공동 과제 · 목표, 제약, 마감, 참고 링크')
   formFor(form,[title,type,brief],async()=>{
    const pid=crypto.randomUUID().replaceAll('-','')
    await write(pid,0,{title:title.value.trim(),brief:brief.value.trim(),type:type.value})
    return pid
   })
   type.onchange=()=>hint.textContent=orders[type.value].join(' → ')+' · 2회 순환'
   type.onchange();return
  }
  if(!id){
   add(view,'small','순환 2회 → 개별 재창작 3안 → 도쿄 종합 → 피클·뮤즈 검증 → 여비님 결정')
   if(!list.length)add(view,'p','첫 프로젝트를 등록하면 업무 유형에 따라 최초 발상자가 정해집니다.')
   for(const p of list){
    const card=add(view,'div','','sheet')
    summary(card,p);btn(card,'작업 열기',()=>go(p.id))
   }
   return
  }
  const p=list.find(x=>x.id===id)
  if(!p){add(view,'p','기록을 확인 중입니다.');return}
  const {log,base,steps}=p,n=log.length,i=phase(n),s=steps[n]
  stamp=String(n)
  summary(view,p)
  add(view,'small',id+' · '+orders[base.type].join(' → '))
  add(view,'p',base.brief,'copybody')
  const latest=log.findLastIndex((_,j)=>phase(j)<6||phase(j)===9)
  if(latest>=0){
   add(view,'strong','공동 최신본 · V'+(latest+1))
   add(view,'div',log[latest].answers[0],'copybody')
  }
  const hist=add(view,'details')
  add(hist,'summary','전체 작업 이력과 점수 · '+n+'건')
  log.forEach((e,j)=>{
   const item=add(hist,'details'),score=phase(j)<12?e.scores.slice(0,3).join(' / '):''
   add(item,'summary','V'+(j+1)+' · '+e.who+' · '+e.stage+' '+score+' '+(e.decision||''))
   add(item,'small',when(e.at)+' · 저장 계정 '+e.by)
   add(item,'div',describe(e,j),'copybody')
  })
  if(n>1){
   const alt=add(view,'details');add(alt,'summary','보존한 대안')
   log.slice(1,6).forEach((e,j)=>add(alt,'p','V'+(j+2)+' · '+e.who+' — '+e.answers[4]))
  }
  if(!s||p.blocked)return
  const box=add(view,'div','','sheet')
  add(box,'strong',s.who+' · '+s.stage)
  const guide=i>=6&&i<=8?'V6과 보존한 대안을 기준으로 다른 재창작안을 모방하지 말고 새로 작성하세요.':i===9?'세 재창작안과 모든 검토 의견을 비교하세요.':i>=10?'최신 종합안을 기준으로 검토하세요.':'앞선 의견을 검토하고 다른 관점의 대안을 구체화하세요.'
  add(box,'p',guide)
  const task=[s.who+' 담당 · '+s.stage,location.origin+location.pathname+' 협업실',base.title+' · '+id,
    '완료 '+n+'건 기준. 담당자나 차례가 바뀌면 제출하지 마세요.',guide,fields(i).join(' / '),
    i<12?'창의성 40, 완성도 45, 목적 적합성 15점 기준으로 채점하세요.':'',
    i===10||i===11?'통과 또는 수정 필요를 선택하세요.':'',
    '협업실에 제출하고 저장 결과를 확인하세요. 접근할 수 없다면 작성 내용만 반환하세요. 외부 제출은 하지 마세요.'].join('\n')
  function copy(label,full){
   btn(box,label,async()=>{
    const text=full?[task,base.brief,...log.map(describe)].join('\n\n'):task
    try{await navigator.clipboard.writeText(text);problem.textContent='복사 완료'}
    catch{const x=add(box,'textarea');x.value=text;x.readOnly=true;x.select()}
   })
  }
  copy('다음 지시문 복사',false);copy('전체 이력 포함 복사',true)
  if(uid!==owner&&people[uid]!==s.who){add(box,'p','현재 담당자만 제출할 수 있습니다.');return}
  const f=add(view,'form')
  if(uid===owner&&s.who!==Y)add(f,'strong',s.who+'의 답변 대리 입력 · 저장자는 여비님으로 기록됩니다.')
  const answers=fields(i).map(t=>input(f,t));answers[0].rows=7
  const scores=i<12?labels.map((l,j)=>{
   const x=input(f,l,false);x.type='number';x.min=0;x.max=limits[j];return x
  }):[]
  const choice=i<10?null:options(f,'판정',i===12?{'':'결정 선택',승인:'승인 · 내부 기획 확정',재검토:'재검토 · 종합부터 다시'}:{'':'검증 선택',통과:'통과','수정 필요':'수정 필요'})
  if(choice)choice.required=true
  if(i===12)add(f,'p','검증 결과 · '+log.slice(-2).map(e=>e.who+' '+e.decision).join(' / ')+' · 승인해도 외부로 제출되지 않습니다.')
  formFor(f,[...answers,...scores,...(choice?[choice]:[])],async()=>{
   await write(p.id,n+1,{answers:answers.map(x=>x.value.trim()),scores:scores.map(x=>+x.value),decision:choice?.value||''})
   return p.id
  })
 }
 function summary(card,p){
  const n=p.log.length,s=p.steps[n],next=p.steps[n+1],e=p.last
  add(card,'strong',p.base.title)
  add(card,'div',p.blocked?'기록 불일치 · 인계 중지':s?'다음 '+s.who+' · '+s.stage:'내부 승인 완료','turn')
  add(card,'small',p.base.type+' · '+n+'/'+p.steps.length+(next?' · 이후 '+next.who:''))
  const meter=add(card,'progress');meter.max=p.steps.length;meter.value=n
  add(card,'div',(n?'V'+n+' '+e.who+' · '+e.stage:'과제 등록')+' · '+e.by+' 저장 · '+when(e.at))
 }
 watch(path('messages'),rows=>{
  loaded=true;list=projects(rows||{},people)
  if(id==="new"||busy)return
  const p=list.find(x=>x.id===id)
  if(id&&p&&stamp===String(p.log.length)&&!p.blocked)return
  paint()
 })
}
