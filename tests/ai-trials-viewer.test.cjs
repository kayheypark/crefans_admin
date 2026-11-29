const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript'),React=require('react');
const {renderToStaticMarkup}=require('react-dom/server');
// 2026-11-21 user request: the history's full-screen photo moves to the previous/next photo by swipe, sideways scroll, ←/→ or buttons.
function load(path,dependencies={}){
 const code=ts.transpileModule(fs.readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 const loaded={exports:{}};new Function('require','module','exports',code)(name=>(name==='./TotalRow'?load('src/components/console/TotalRow.tsx'):dependencies[name])||require(name),loaded,loaded.exports);return loaded.exports;
}
const stub=()=>null;
const m=load('src/components/console/AiTrials.tsx',{'./ConsoleIcon':{ConsoleIcon:stub},'./ConsoleData':{useData(){return{}},State:stub},'./TypedConfirm':{ConfirmDialog:stub,DialogActions:stub},'./EmptyState':{EmptyState:stub},'./TableContent':{TableContent:stub},'@/lib/console-api':{api:async()=>({})}});
test('scroll-snap strip: the slide nearest the scroll position, clamped to the photos',()=>{
 assert.equal(m.slideAt(0,400,3),0);assert.equal(m.slideAt(390,400,3),1,'snaps to the nearest slide');assert.equal(m.slideAt(810,400,3),2);
 assert.equal(m.slideAt(5000,400,3),2,'clamped to the last');assert.equal(m.slideAt(-20,400,3),0);assert.equal(m.slideAt(100,0,3),0,'no width yet');
});
test('photos in history order, each once, deleted ones skipped',()=>{
 const d={id:'guest:abc',uploads:[{id:'u1',at:'2026-11-21T00:00:00Z',sample:false,results:[]},{id:'u2',at:'2026-11-21T00:00:00Z',sample:true,results:[],deleted:true}],
  results:[{id:'r1',at:'2026-11-21T00:01:00Z',sourceId:'u1',croppedFrom:null},{id:'r2',at:'2026-11-21T00:02:00Z',sourceId:'u1',croppedFrom:'r1'}],
  generations:[{resultId:'r1'},{resultId:null}],posts:[{mediaIds:['r1','r2','u1']}]};
 assert.deepEqual(m.trialPhotos(d).map(p=>p.media),['u1','r1','r2']);
});
test('viewer shows position, prev/next buttons and disables them at the ends; one photo has no buttons',()=>{
 const photos=['a','b','c'].map(x=>({media:x,url:'/'+x,label:'사진 '+x}));
 const first=renderToStaticMarkup(React.createElement(m.PhotoViewer,{photos,index:0,onIndex(){},onClose(){}}));
 assert.match(first,/1 \/ 3/);assert.match(first,/aria-label="이전 사진" disabled=""/);assert.doesNotMatch(first,/aria-label="다음 사진" disabled/);assert.match(first,/src="\/a"/);assert.match(first,/src="\/b"/);assert.match(first,/src="\/c"/);assert.match(first,/data-testid="ai-trial-viewer-strip"/);
 const last=renderToStaticMarkup(React.createElement(m.PhotoViewer,{photos,index:2,onIndex(){},onClose(){}}));
 assert.match(last,/3 \/ 3/);assert.match(last,/aria-label="다음 사진" disabled=""/);
 const single=renderToStaticMarkup(React.createElement(m.PhotoViewer,{photos:photos.slice(0,1),index:0,onIndex(){},onClose(){}}));
 assert.doesNotMatch(single,/이전 사진|다음 사진|1 \/ 1/);
});
// 2026-11-23 user request: the trial list shows the IP, the history lists every IP seen, and the search hint mentions IP.
test('trial list has an IP column and the search hint names IP; history lists distinct IPs or says none',()=>{
 const row={id:'guest:'+'a'.repeat(40),startedAt:'2026-11-23T00:00:00Z',lastActivityAt:'2026-11-23T00:00:00Z',uploads:0,sampleUploads:0,generated:0,succeeded:0,failed:0,posts:0,claimed:false,entry:null};
 const list=(items,mobile=false)=>load('src/components/console/AiTrials.tsx',{'./ConsoleIcon':{ConsoleIcon:stub},'./ConsoleData':{useMobileList:()=>mobile,useData(){return{data:{items,total:items.length,page:1,pageSize:30}}},State:stub},'./TypedConfirm':{ConfirmDialog:stub,DialogActions:stub},'./EmptyState':{EmptyState:stub},'@/lib/console-api':{api:async()=>({})}});
 const html=renderToStaticMarkup(React.createElement(list([{...row,ip:'2001:db8::7'},{...row,id:'guest:'+'b'.repeat(40),ip:null}]).AiTrials));
 assert.match(html,/<th>유입<\/th><th>IP<\/th>/);assert.match(html,/<td class="ai-trial-ip"><code>2001:db8::7<\/code><\/td>/);assert.match(html,/<td class="ai-trial-ip">기록 없음<\/td>/);
 assert.match(html,/placeholder="[^"]*IP 주소"/);
 const mobile=renderToStaticMarkup(React.createElement(list([{...row,ip:'2001:db8::7'}],true).AiTrials));
 assert.match(mobile,/member-mobile-list/);assert.doesNotMatch(mobile,/<table/);assert.match(mobile,/체험 aaaaaaaa 히스토리/);assert.match(mobile,/IP 2001:db8::7/);
 const ips=renderToStaticMarkup(React.createElement(m.TrialIps,{ips:[{ip:'198.51.100.7',firstAt:'2026-11-23T00:00:00Z',lastAt:'2026-11-23T01:00:00Z',count:3},{ip:'203.0.113.9',firstAt:'2026-11-22T00:00:00Z',lastAt:'2026-11-22T00:00:00Z',count:1}]}));
 assert.match(ips,/<code>198\.51\.100\.7<\/code>.*3건.*<code>203\.0\.113\.9<\/code>.*1건/);assert.doesNotMatch(ips,/2026\. 11\. 22\. [^<]* ~ /,'one sighting shows a single time');
 assert.equal(renderToStaticMarkup(React.createElement(m.TrialIps,{ips:[]})),'기록 없음');
});
// 2026-11-24 user request: operators comment on a trial post as the official crefans account and delete those comments.
test('official comments: list with operator, form and delete only with content.update and a configured account',()=>{
 const c=load('src/components/console/AiTrials.tsx',{'./ConsoleIcon':{ConsoleIcon:stub},'./ConsoleData':{useData(){return{}},State:stub},'./TypedConfirm':{ConfirmDialog:stub,DialogActions:stub,useConfirm:()=>async()=>true},'./EmptyState':{EmptyState:stub},'@/lib/console-api':{api:async()=>({}),ApiError:class extends Error{}}});
 const comments=[{id:'c1',body:'환영해요 <b>',at:'2026-11-24T00:00:00Z',hidden:false,by:{id:'a1',name:'운영자 김'}},{id:'c2',body:'둘째',at:'2026-11-24T01:00:00Z',hidden:true,by:{id:'a2',name:null}}];
 const props={trial:'guest:'+'a'.repeat(40),post:'p1',comments,onChange(){}};
 const full=renderToStaticMarkup(React.createElement(c.OfficialComments,{...props,account:{name:'크레팬스'},canComment:true}));
 assert.match(full,/공식 계정 댓글 2개/);assert.match(full,/환영해요 &lt;b&gt;/,'body is text, not HTML');assert.match(full,/작성 운영자 운영자 김/);assert.match(full,/작성 운영자 a2 · 운영 숨김/);
 assert.equal((full.match(/>삭제</g)||[]).length,2);assert.match(full,/크레팬스 계정으로 댓글/);assert.match(full,/maxLength="2000"/);assert.match(full,/공식 계정으로 등록/);
 const viewOnly=renderToStaticMarkup(React.createElement(c.OfficialComments,{...props,account:{name:'크레팬스'},canComment:false}));
 assert.doesNotMatch(viewOnly,/>삭제<|<form|<textarea/);assert.match(viewOnly,/환영해요/);
 const unset=renderToStaticMarkup(React.createElement(c.OfficialComments,{...props,comments:[],account:null,canComment:true}));
 assert.match(unset,/공식 계정이 설정되지 않아/);assert.doesNotMatch(unset,/<textarea/);
 assert.match(fs.readFileSync('src/components/console/Console.tsx','utf8'),/<AiTrials canComment=\{can\(admin,'content','update'\)\}\/>/);
});
test('sample sex labels and concealed samples: no image URL until photo viewer opens; ordinary uploads retain thumbnails',()=>{
 assert.equal(m.uploadLabel({sample:true,sampleGender:'male'}),'샘플 사진 · 남성');
 assert.equal(m.uploadLabel({sample:true,sampleGender:'female'}),'샘플 사진 · 여성');
 assert.equal(m.uploadLabel({sample:false}),'직접 올린 사진');
 const props={trial:'guest:test',media:'sample',label:'샘플 사진 · 남성'};
 const hidden=renderToStaticMarkup(React.createElement(m.Thumb,{...props,concealed:true}));
 assert.match(hidden,/>사진 보기</);assert.doesNotMatch(hidden,/<img|src=/);
 const regular=renderToStaticMarkup(React.createElement(m.Thumb,{...props,concealed:false}));
 assert.match(regular,/<img/);assert.match(regular,/\/admin\/ai-trials\//);
 const gone=renderToStaticMarkup(React.createElement(m.Thumb,{...props,concealed:true,deleted:true}));
 assert.match(gone,/삭제됨/);assert.doesNotMatch(gone,/>사진 보기<|<img/);
});
test('trial detail hides both sample thumbnails, retains own upload thumbnail and sex labels in fullscreen viewer',()=>{
 const at='2026-11-29T00:00:00Z';
 const data={id:'guest:test',consents:[],claimed:null,uploads:[{id:'female',sample:true,sampleGender:'female',at},{id:'male',sample:true,sampleGender:'male',at},{id:'own',sample:false,at}],results:[],generations:[],posts:[]};
 const c=load('src/components/console/AiTrials.tsx',{'./ConsoleIcon':{ConsoleIcon:stub},'./ConsoleData':{useData:()=>({data}),State:stub},'./TypedConfirm':{ConfirmDialog:stub,DialogActions:stub},'./EmptyState':{EmptyState:stub},'@/lib/console-api':{api:async()=>({})}});
 const html=renderToStaticMarkup(React.createElement(c.TrialContent,{id:data.id,canComment:false}));
 assert.equal((html.match(/>사진 보기</g)||[]).length,2);assert.match(html,/샘플 사진 · 여성/);assert.match(html,/샘플 사진 · 남성/);
 assert.doesNotMatch(html,/src="[^" ]*\/(female|male)"/);assert.match(html,/src="[^" ]*\/own"/);
 assert.deepEqual(c.trialPhotos(data).map(p=>p.label.split(' · ').slice(0,-1).join(' · ')),['샘플 사진 · 여성','샘플 사진 · 남성','직접 올린 사진']);
});
