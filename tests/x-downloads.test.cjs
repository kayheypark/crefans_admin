const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript'),React=require('react');
const {renderToStaticMarkup}=require('react-dom/server');
// 2026-11-22 user request: dev console "X 다운로드" page (crefans_server admin-x-downloads.ts).
function load(path,deps){const code=ts.transpileModule(fs.readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;const m={exports:{}};new Function('require','module','exports',code)(n=>deps[n]||require(n),m,m.exports);return m.exports;}
const stub=()=>null;
const render=data=>{const urls=[];const m=load('src/components/console/XDownloads.tsx',{'./ConsoleData':{useData(u){urls.push(u);return{data}},State:stub},'./EmptyState':{EmptyState:({children})=>React.createElement('p',null,children)}});return{html:renderToStaticMarkup(React.createElement(m.XDownloads)),urls};};
test('lists posts with streamed files; NSFW is badged and blurred; disabled message off the dev server',()=>{
 const {html,urls}=render({enabled:true,folders:['liked','20261122'],folder:'liked',page:1,pageSize:60,total:2,counts:{all:2,nsfw:1},items:[
  {postId:'2',postUrl:'https://x.com/a/status/2',author:'a',createdAt:null,downloadedAt:'2026-11-22T02:00:00Z',nsfw:true,media:[{file:'nsfw_a_2_1.jpg',type:'photo',nsfw:true,score:0.91}]},
  {postId:'1',postUrl:'https://x.com/a/status/1',author:'a',createdAt:null,downloadedAt:'2026-11-22T01:00:00Z',nsfw:false,media:[{file:'a_1_1.mp4',type:'video',nsfw:false,score:null}]}]});
 assert.ok(urls.includes('/admin/x-downloads?page=1'));
 assert.match(html,/src="\/api\/v1\/admin\/x-downloads\/liked\/nsfw_a_2_1\.jpg"/);assert.match(html,/data-blur="true"/);assert.match(html,/NSFW 91/);
 assert.match(html,/<video src="\/api\/v1\/admin\/x-downloads\/liked\/a_1_1\.mp4"/);assert.match(html,/좋아요/);assert.match(html,/NSFW만 1/);
 assert.match(render({enabled:false,folders:[],items:[],total:0,page:1,pageSize:60,counts:{all:0,nsfw:0}}).html,/개발 서버 전용/);
 const con=fs.readFileSync('src/components/console/Console.tsx','utf8');assert.match(con,/\['landing-links','랜딩 링크'\],\['x-downloads','X 다운로드'\]/);assert.match(con,/'landing-links','x-downloads'/);assert.match(con,/section==='x-downloads'\?<XDownloads\/>/);
 assert.match(fs.readFileSync('src/app/console/[[...section]]/page.tsx','utf8'),/'x-downloads'/);
});
