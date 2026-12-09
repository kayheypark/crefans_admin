// 2026-12-10 user request: the pending report list shows the reported post's link, title, author and posted date.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const s=fs.readFileSync('src/components/console/Console.tsx','utf8');
test('report rows link the post with title, author and posted date',()=>{
 assert.match(s,/\{key:'post',label:'게시물',render:r=><ReportPost post=\{r\.post\} open=\{setSelected\}\/>\}/);
 assert.match(s,/href=\{`\$\{frontOrigin\(window\.location\.hostname\)\}\/service\/post\/\$\{post\.id\}`\} target="_blank" rel="noreferrer">웹에서 열기<\/a>/);
 assert.match(s,/\{post\.author\|\|\(String\(post\.user_sub\)\.startsWith\('guest:'\)\?'비회원':post\.user_sub\)\} · \{date\(post\.created_at\)\} 작성/);
 assert.match(s,/if\(!post\)return <span className="muted">게시물을 찾을 수 없음<\/span>/);
});
test('author-deleted posts still open in the console preview, read-only',()=>{
 assert.match(s,/<button type="button" className="post-preview-link" onClick=\{\(\)=>open\(post\)\}>\{post\.title\|\|'\(제목 없음\)'\}<\/button>\{post\.is_deleted\?<span className="muted"> \(작성자 삭제\)<\/span>/);
 assert.match(s,/\{key:'title',label:'제목',render:r=><button type="button" className="post-preview-link" onClick=\{\(\)=>setSelected\(r\)\}>/);
 assert.match(s,/<PostPreview canEdit=\{can\(admin,'content','update'\)&&!selected\.is_deleted\}/);
});
