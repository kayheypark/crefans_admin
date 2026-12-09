// 2026-12-10 user request: the pending report list shows the reported post's link, title, author and posted date.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const s=fs.readFileSync('src/components/console/Console.tsx','utf8');
test('report rows link the post with title, author and posted date',()=>{
 assert.match(s,/\{key:'post',label:'게시물',render:r=><ReportPost post=\{r\.post\}\/>\}/);
 assert.match(s,/href=\{`\$\{frontOrigin\(window\.location\.hostname\)\}\/service\/post\/\$\{post\.id\}`\} target="_blank" rel="noreferrer">\{post\.title\|\|'\(제목 없음\)'\}<\/a>/);
 assert.match(s,/\{post\.author\|\|\(String\(post\.user_sub\)\.startsWith\('guest:'\)\?'비회원':post\.user_sub\)\} · \{date\(post\.created_at\)\} 작성/);
 assert.match(s,/if\(!post\)return <span className="muted">게시물을 찾을 수 없음<\/span>/);
});
