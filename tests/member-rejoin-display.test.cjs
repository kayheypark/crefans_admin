// 2026-11-24 user decision (탈퇴한 사람 재가입 허용): withdrawal moves the email to released_email so the same person can sign up as a
// new account. The member list shows the withdrawn row with its original email and '탈퇴 날짜', the new account with '· 재가입',
// and the erase dialog asks for the original email. Same day: 카메라 뒷면(rear_camera) merged into 뒷모습(back_view).
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'../src/components/console/'+f),'utf8');
test('member list tells a withdrawn account and its rejoined account apart',()=>{
 const source=read('Console.tsx');
 assert.match(source,/\{key:'email',label:'이메일',render:r=>r\.withdrawn_at&&r\.released_email\?r\.released_email:r\.email\}/);
 assert.match(source,/render:r=>r\.withdrawn_at\?`탈퇴 \$\{date\(r\.withdrawn_at\)\}`:\(r\.enabled\?'활성':'비활성'\)\+\(r\.rejoined_from\?' · 재가입':''\)\+\(r\.suspension_from\?' · 이전 계정 제한 승계':''\)/);
 assert.match(read('Moderation.tsx'),/phrase=\{member\.released_email\|\|member\.email\}/,'erase confirms with the original email');
});
test('library labels have no 카메라 뒷면 (merged into 뒷모습)',()=>{
 const line=read('MemberAiLibrary.tsx').split('\n').find(l=>l.startsWith('export const LIBRARY_CATEGORY_LABELS'));
 assert.doesNotMatch(line,/rear_camera|카메라 뒷면/);assert.match(line,/back_view:'뒷모습'/);
});
