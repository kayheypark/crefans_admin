// 2026-12-08 user request (크리에이터 가입 유도 집계): a members.view menu lists signups per creator and per post.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'../src/components/console',f),'utf8');
test('the 크리에이터 가입 유도 menu uses members permission and renders the server tally',()=>{
 const c=read('Console.tsx'),v=read('SignupAttribution.tsx');
 assert.match(c,/\['signup-attribution','크리에이터 가입 유도'\]/);
 assert.match(c,/section==='uploads'\|\|section==='signup-attribution'\|\|/,'members permission');
 assert.match(c,/section==='signup-attribution'\?<SignupAttribution\/>:/);
 assert.match(v,/useData<Attribution>\('\/admin\/signup-attribution'\)/);
 assert.match(v,/<td>\{a\.signups\}명<\/td>/);assert.match(v,/\{p\.title\|\|'\(제목 없음\)'\}<\/a> \{p\.signups\}명/);
});
