// 2026-11-24 user request: console "AI 가이드 질문 기록" — AI guide questions and answers with links to the member's AI record,
// the guest trial history and the PostHog replay. Server: /admin/guide-advisor-logs (members.view + logs.view, audit-logged).
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript'),React=require('react');
const {renderToStaticMarkup}=require('react-dom/server');
function load(path,dependencies={}){
 const code=ts.transpileModule(fs.readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 const loaded={exports:{}};new Function('require','module','exports',code)(name=>(name==='./TotalRow'?load('src/components/console/TotalRow.tsx'):dependencies[name])||require(name),loaded,loaded.exports);return loaded.exports;
}
const stub=({children})=>children??null;
const list={total:2,page:1,pageSize:30,items:[
 {id:'l1',at:'2026-11-24T00:00:00Z',source:'service',result:'answered',errorCode:null,question:'구독 환불 기준',memberId:'m-1',memberName:'회원A',guestId:null,clientKey:null,replay:true},
 {id:'l2',at:'2026-11-24T00:01:00Z',source:'guide',result:'refused',errorCode:'UNSAFE_INPUT',question:'나쁜 질문',memberId:null,memberName:null,guestId:null,clientKey:'a'.repeat(64),replay:false}]};
const detail={id:'l1',at:'2026-11-24T00:00:00Z',source:'service',result:'blocked',errorCode:null,question:'구독 환불 기준',answer:'가이드에서 확인되지 않는 내용이에요.',modelAnswer:'https://evil.example',
 sources:[{title:'멤버십',section:'환불 기준',url:'https://guide.crefans.com/fans/membership/'}],durationMs:1200,requestId:'r',
 member:{id:'m-1',nickname:'회원A',enabled:true,exists:true},guest:null,replay:{sessionId:'0190f3a2-7c1d-7e2a-9b3c-4d5e6f708192',visitorId:null,url:'https://us.posthog.com/replay/0190f3a2-7c1d-7e2a-9b3c-4d5e6f708192'},clientKey:'b'.repeat(64),sameBrowser:3};
const paths=[];
const deps={'./ConsoleData':{useData:p=>{paths.push(p);return{data:p.startsWith('/admin/guide-advisor-logs?')?list:detail,loading:false,error:'',reload(){}};},State:stub},'./TypedConfirm':{ConfirmDialog:stub,DialogActions:stub},'./EmptyState':{EmptyState:stub},
 './MemberAiHistory':{MemberAiHistoryButton:({memberId})=>React.createElement('button',null,'AI 사진 기록 '+memberId)},'./AiTrials':{TrialContent:()=>null}};
const m=load('src/components/console/GuideAdvisorLogs.tsx',deps);

test('labels: who asked and the result with the refusal reason',()=>{
 assert.equal(m.asker(list.items[0]),'회원 회원A');assert.equal(m.asker({memberId:null,memberName:null,guestId:'guest:0123456789abcdef'}),'비회원 체험 01234567');assert.equal(m.asker(list.items[1]),'비회원');
 assert.equal(m.resultText(list.items[1]),'질문 거절 · 유해 질문');assert.equal(m.resultText({result:'blocked',errorCode:null}),'답변 교체(출력 검사)');
});

test('list and detail: question text, full answer, replaced model answer, member and replay links',()=>{
 const React_=require('react'),real=React_.useState;
 React_.useState=init=>[init===null?'l1':init,()=>{}];// open the first row's detail
 try{
  const html=renderToStaticMarkup(React.createElement(m.GuideAdvisorLogs));
  assert.ok(paths.includes('/admin/guide-advisor-logs?page=1'),paths.join());assert.ok(paths.includes('/admin/guide-advisor-logs/l1'));
  assert.match(html,/구독 환불 기준/);assert.match(html,/질문 거절 · 유해 질문/);assert.match(html,/총 2건/);
  assert.match(html,/질문 상세/);assert.match(html,/가이드에서 확인되지 않는 내용이에요\./);assert.match(html,/교체 전 모델 답변/);assert.match(html,/https:\/\/evil\.example/);
  assert.match(html,/AI 사진 기록 m-1/,'member links to the member AI record (with its replays)');
  assert.match(html,/<a href="https:\/\/us\.posthog\.com\/replay\/0190f3a2-7c1d-7e2a-9b3c-4d5e6f708192" target="_blank" rel="noopener noreferrer"/);
  assert.match(html,/질문 3건/);
 }finally{React_.useState=real;}
});

test('menu: AI 가이드 질문 기록 needs members and logs view',()=>{
 const src=fs.readFileSync('src/components/console/Console.tsx','utf8');
 assert.match(src,/section==='ai-advisor'\?can\(admin,'members'\)&&can\(admin,'logs'\)/);
 assert.match(src,/\['ai-advisor','AI 가이드 질문 기록'\]/);assert.match(src,/section==='ai-advisor'\?<GuideAdvisorLogs\/>/);
 assert.match(fs.readFileSync('src/app/console/[[...section]]/page.tsx','utf8'),/'ai-advisor'/);
});
