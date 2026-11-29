// 2026-11-24 user request: from the member list, open one member's AI photo record like the AI trial history — uploaded photos,
// AI results and every generation (success/failure) in time order. Server: /admin/members/{id}/ai-history (members.view).
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript'),React=require('react');
const {renderToStaticMarkup}=require('react-dom/server');
function load(path,dependencies={}){
 const code=ts.transpileModule(fs.readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 const loaded={exports:{}};new Function('require','module','exports',code)(name=>dependencies[name]||require(name),loaded,loaded.exports);return loaded.exports;
}
const stub=({children})=>children??null;
const detail={member:{id:'m-1',nickname:'회원',enabled:true},replays:[{sessionId:'0190f3a2-7c1d-7e2a-9b3c-4d5e6f708192',at:'2026-11-24T00:00:00Z',url:'https://us.posthog.com/replay/0190f3a2-7c1d-7e2a-9b3c-4d5e6f708192'}],promptVisible:true,limit:200,truncated:{uploads:false,results:false,generations:true},
 uploads:[{id:'u1',at:'2026-11-24T00:00:00Z',deleted:false,ready:true,results:['r1']},{id:'u2',at:'2026-11-24T00:01:00Z',deleted:true,ready:true,results:[]}],
 results:[{id:'r1',at:'2026-11-24T00:02:00Z',deleted:false,ready:true,sourceId:'u1',croppedFrom:null},{id:'r2',at:'2026-11-24T00:03:00Z',deleted:false,ready:true,sourceId:'r1',croppedFrom:'r1'}],
 generations:[{at:'2026-11-24T00:01:30Z',outcome:'failed',requestId:'q0',errorCode:'moderation_blocked',resultId:null,detail:'expired',options:null},{at:'2026-11-24T00:02:00Z',outcome:'succeeded',requestId:'q1',errorCode:null,resultId:'r1',detail:'available',options:null,prompt:'창가 포즈'}]};
const trials={Options:()=>React.createElement('i',null,'옵션'),PhotoViewer:()=>null};
const m=load('src/components/console/MemberAiHistory.tsx',{'./MemberStandardFaces':{MemberStandardFaces:()=>null},'./ConsoleData':{useData:()=>({data:detail}),State:stub},'./TypedConfirm':{ConfirmDialog:stub,DialogActions:stub},'./EmptyState':{EmptyState:stub},'./AiTrials':trials});
test('photos come from the member route in history order, once each, deleted ones skipped',()=>{
 assert.deepEqual(m.memberPhotos(detail).map(p=>[p.media,p.url]),[['u1','/api/v1/admin/members/m-1/ai-history/media/u1'],['r1','/api/v1/admin/members/m-1/ai-history/media/r1'],['r2','/api/v1/admin/members/m-1/ai-history/media/r2']]);
});
test('dialog lists uploads, generations (success/failure, prompt when visible) and other results; the member list opens it',()=>{
 const React_=require('react');const realState=React_.useState;
 // render the dialog body directly: the button toggles it open
 React_.useState=init=>[init===false?true:init,()=>{}];
 try{
  const html=renderToStaticMarkup(React.createElement(m.MemberAiHistoryButton,{memberId:'m-1',name:'회원'}));
  assert.match(html,/올린 사진 2장/);assert.match(html,/삭제됨/);assert.match(html,/생성 히스토리 2회 \(성공 1\)/);assert.match(html,/1\. 실패/);assert.match(html,/moderation_blocked/);assert.match(html,/2\. 성공/);
  assert.match(html,/창가 포즈/);assert.match(html,/최근 200개까지만/);assert.match(html,/그 밖의 결과 사진 1장/);assert.match(html,/src="\/api\/v1\/admin\/members\/m-1\/ai-history\/media\/r2"/);
  assert.doesNotMatch(html,/media\/u2"/,'a deleted photo is not requested');
  assert.match(html,/<a href="https:\/\/us\.posthog\.com\/replay\/0190f3a2-7c1d-7e2a-9b3c-4d5e6f708192" target="_blank" rel="noopener noreferrer"[^>]*>PostHog 1 · /,'replay links open in PostHog');
  detail.replays=[];assert.match(renderToStaticMarkup(React.createElement(m.MemberAiHistoryButton,{memberId:'m-1',name:'회원'})),/연결된 리플레이 없음/);
 }finally{React_.useState=realState;}
 const consoleSrc=fs.readFileSync('src/components/console/Console.tsx','utf8');
 assert.match(consoleSrc,/\{key:'aiHistory',label:'AI 사진 기록',render:r=><MemberAiHistoryButton memberId=\{r\.id\} name=\{r\.creator\?\.display_name\|\|r\.nickname\}\/>\}/);
 assert.match(fs.readFileSync('src/components/console/MemberAiHistory.tsx','utf8'),/useData<MemberAiHistory>\(`\/admin\/members\/\$\{encodeURIComponent\(memberId\)\}\/ai-history`\)/);
});

// 2026-11-24 user request: the member's AI photo library — kept and soft-deleted photos with category and times — from the AI photo
// record. Server: /admin/members/{id}/ai-library (members.view, audited); photos through the same audited ai-history/media route.
test('library: opened from the member list; kept and deleted photos with category, upload/save/delete times; cleaned files not requested',()=>{
 const lib={member:{id:'m-1',nickname:'회원',enabled:true},limit:500,truncated:false,counts:{total:4,active:2,deleted:2},items:[
  {id:'l1',category:'mirror',title:'거울 앞',sourceVideo:'ready',status:'active',uploadedAt:'2026-11-24T00:00:00Z',savedAt:'2026-11-24T00:01:00Z',deletedAt:null,fileDeleted:false,aiGenerated:false,ready:true},
  {id:'l2',category:'outfit',title:'옛 옷',sourceVideo:'processing',status:'deleted',uploadedAt:'2026-11-23T00:00:00Z',savedAt:'2026-11-23T00:01:00Z',deletedAt:'2026-11-24T02:00:00Z',fileDeleted:false,aiGenerated:true,ready:true},
  {id:'l3',category:null,title:null,status:'deleted',uploadedAt:'2026-11-20T00:00:00Z',savedAt:null,deletedAt:null,fileDeleted:true,aiGenerated:false,ready:true},
  {id:'l4',category:'video',title:'전체 영상',status:'active',uploadedAt:'2026-11-24T00:00:00Z',savedAt:'2026-11-24T00:01:00Z',deletedAt:null,fileDeleted:false,aiGenerated:false,ready:true,sourceVideo:'ready'}]};
 const paths=[];const L=load('src/components/console/MemberAiLibrary.tsx',{'./MemberStandardFaces':{MemberStandardFaces:()=>null},'./ConsoleData':{useData:p=>{paths.push(p);return {data:lib};},State:stub},'./EmptyState':{EmptyState:stub},'./AiTrials':trials,'./TypedConfirm':{ConfirmDialog:stub,DialogActions:stub}});
 const html=renderToStaticMarkup(React.createElement(L.MemberAiLibraryContent,{memberId:'m-1'}));
 assert.deepEqual(paths,['/admin/members/m-1/ai-library']);
 assert.equal((html.match(/원본 동영상 보기/g)||[]).length,2);assert.match(html,/동영상 준비 중/);assert.match(html,/\/l4\/source-video\/thumbnail/);assert.doesNotMatch(html,/source-video"/,'the list only loads the still image');
 assert.match(html,/전체 4개 · 유지 중 2개 · 삭제됨 2개/);assert.match(html,/거울샷 · 거울 앞/);assert.match(html,/옷 · 옛 옷 · AI 결과/);assert.match(html,/삭제됨 · 2026\. 11\. 24\./);
 assert.match(html,/src="\/api\/v1\/admin\/members\/m-1\/ai-history\/media\/l2"/,'a soft-deleted photo still opens');
 assert.doesNotMatch(html,/media\/l[34]"/,'cleaned photos and standalone videos never use the photo preview route');assert.match(html,/동영상 · 전체 영상 미리보기 재생/);assert.match(html,/원본 파일 정리됨/);assert.match(html,/분류 없음/);
 const section=renderToStaticMarkup(React.createElement(L.MemberAiLibraryButton,{memberId:'m-1',name:'테스트 회원'}));assert.match(section,/테스트 회원 보관함/);assert.equal(paths.length,1,'the list is fetched only after the operator opens it');
 assert.doesNotMatch(fs.readFileSync('src/components/console/MemberAiHistory.tsx','utf8'),/MemberAiLibrary/);
 const row=fs.readFileSync('src/components/console/Console.tsx','utf8');assert.match(row,/cell\(library,row\)[\s\S]*?cell\(history,row\)/);

});
test('standard original remains badged in the generic member photo history',()=>{const d=structuredClone(detail);d.results[0].standardFace=true;assert.equal(m.memberPhotos(d).find(p=>p.media==='r1').badge,'STANDARD');assert.equal(m.memberPhotos(d).find(p=>p.media==='u1').badge,undefined);});
test('standard original remains badged in the generic member library grid',()=>{const lib={member:{id:'member'},items:[{id:'s',title:'face',category:'face',status:'active',uploadedAt:'2026-11-29T00:00:00Z',savedAt:null,deletedAt:null,fileDeleted:false,aiGenerated:true,ready:true,standardFace:true}],counts:{total:1,active:1,deleted:0},limit:500,truncated:false};const L=load('src/components/console/MemberAiLibrary.tsx',{'./MemberStandardFaces':{MemberStandardFaces:()=>null},'./ConsoleData':{useData:()=>({data:lib}),State:stub},'./EmptyState':{EmptyState:stub},'./AiTrials':trials,'./TypedConfirm':{ConfirmDialog:stub,DialogActions:stub}});const html=renderToStaticMarkup(React.createElement(L.MemberAiLibraryContent,{memberId:'member'}));assert.match(html,/class="standard-face-badge">STANDARD/);});
