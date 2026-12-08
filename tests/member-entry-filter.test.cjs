// 2026-11-23 user decision (가입 시 첫 유입 utm 저장): the member list filters by the signup's first-visit utm_source / utm_campaign
// (server admin/members?utmSource=&utmCampaign=, exact match) and shows a 첫 유입 column.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const source=fs.readFileSync(path.join(__dirname,'../src/components/console/Console.tsx'),'utf8');
const pick=name=>{const line=source.split('\n').find(l=>l.startsWith(`const ${name}=`));assert.ok(line,name+' found');return line;};
const helpers=new Function(ts.transpile([pick('UTM_INPUT'),pick('utmQuery'),pick('entryLabel'),'return{UTM_INPUT,utmQuery,entryLabel};'].join('\n')))();
test('the filter adds only the utm values that were entered, URL-encoded',()=>{
 assert.equal(helpers.utmQuery({source:'',campaign:''}),'');
 assert.equal(helpers.utmQuery({source:'instagram',campaign:''}),'&utmSource=instagram');
 assert.equal(helpers.utmQuery({source:'x',campaign:'ai_photo growth'}),'&utmSource=x&utmCampaign=ai_photo%20growth');
 assert.match(source,/useData<Row>\(`\/admin\/members\?page=\$\{page\}&search=\$\{encodeURIComponent\(search\)\}\$\{type\?'&type='\+type:''\}\$\{utmQuery\(utm\)\}&totals=1`\)/);
 assert.match(source,/setSearch\(draft\);setUtm\(\{source:utmDraft\.source\.trim\(\),campaign:utmDraft\.campaign\.trim\(\)\}\);/,'applied on 검색 only');
});
test('inputs accept the same characters as the server (ASCII letters, digits, _ . -, up to 40)',()=>{
 const re=new RegExp('^(?:'+helpers.UTM_INPUT+')$','v');
 for(const ok of ['instagram','ai_photo_growth_carousel','boost.v4','a-b'])assert.ok(re.test(ok),ok);
 for(const bad of ['a b','a@b.c','캠페인','x'.repeat(41)])assert.ok(!re.test(bad),bad);
 assert.equal((source.match(/maxLength=\{40\} pattern=\{UTM_INPUT\}/g)||[]).length,2);
});
test('the 첫 유입 column joins utm values, falls back to the first page, and shows - without a record',()=>{
 assert.equal(helpers.entryLabel({utmSource:'instagram',utmMedium:null,utmCampaign:'ai_photo_growth_carousel',utmContent:'boost_v4',landingPath:'/service/x'}),'instagram · ai_photo_growth_carousel · boost_v4');
 assert.equal(helpers.entryLabel({utmSource:null,utmMedium:null,utmCampaign:null,utmContent:null,landingPath:'/service/try'}),'/service/try');
 assert.equal(helpers.entryLabel(null),'-');
 assert.match(source,/\{key:'entry',label:'첫 유입',render:r=><>\{entryLabel\(r\.entry\)\}/);
});
// 2026-12-08 user decision (회원 게시물 가입 유도): the member post that led to the signup is linked under the entry, on the service site.
test('the 첫 유입 column links the signup post on the service site of this console',()=>{
 assert.match(source,/\{r\.entry\?\.signupPost&&<div className="muted">유입 게시물 <a href=\{`\$\{frontOrigin\(window\.location\.hostname\)\}\/service\/post\/\$\{r\.entry\.signupPost\.id\}`\} target="_blank" rel="noreferrer">\{r\.entry\.signupPost\.title\|\|'\(제목 없음\)'\}<\/a><\/div>\}/);
 assert.match(source,/signupPost\?:\{id:string;title:string;authorId:string\}\|null/);
});
