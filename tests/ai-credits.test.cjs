// 2026-11-24 user request: send AI photo 이용권 to any member from the member list; the member sees it in 알림센터.
// The dialog asks quantity (0.5 steps, ≤100), an optional member-facing message and a required internal reason (5~200),
// shows a confirmation with the member's nickname and quantity, keeps one requestId per submission, and lists past grants.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const dir=path.join(__dirname,'../src/components/console'),src=fs.readFileSync(path.join(dir,'AiCredits.tsx'),'utf8'),console_=fs.readFileSync(path.join(dir,'Console.tsx'),'utf8');
test('limits match the server: 0.5 steps up to 100, reason 5~200, message ≤100',()=>{
 assert.match(src,/AI_CREDIT_MAX=100,AI_CREDIT_REASON_MIN=5,AI_CREDIT_REASON_MAX=200,AI_CREDIT_MESSAGE_MAX=100/);
 const quantity=new Function('AI_CREDIT_MAX','return '+src.match(/validCreditQuantity=(\(n:number\)=>[^;]*);/)[1].replace('(n:number)','(n)'))(100);
 for(const n of [0.5,1,2.5,100])assert.equal(quantity(n),true,String(n));
 for(const n of [0,0.25,1.3,100.5,101,NaN])assert.equal(quantity(n),false,String(n));
 assert.match(src,/step=\{0\.5\}/);
});
test('sends to the member endpoint with requestId, after a confirmation that repeats nickname and quantity',()=>{
 assert.match(src,/`\/admin\/members\/\$\{encodeURIComponent\(memberId\)\}\/ai-credits`,\{quantity:qty,reason:reason\.trim\(\),memberMessage:message\.trim\(\)\|\|null,requestId\}/);
 assert.match(src,/setConfirming\(true\)/);assert.match(src,/님에게 AI 사진 이용권 <strong>\{qty\}장<\/strong>을 보냅니다/);
 assert.match(src,/if\(busy\|\|!valid\)return;/,'no request while busy or invalid');
 assert.match(src,/setRequestId\(newRequestId\(\)\)/,'a new requestId only after success');
 assert.match(src,/내부 사유\(회원에게 보이지 않음\)/);assert.match(src,/회원에게 보일 메시지\(선택\)/);
});
test('history lists grants with revoke for members.update; the member list shows the column for every member',()=>{
 assert.match(src,/\/ai-credits\/\$\{encodeURIComponent\(revoking\.id\)\}\/revoke`/);
 assert.match(src,/canUpdate&&g\.status==='granted'&&<button/);
 assert.match(console_,/key:'aiCredits',label:'사진 편집 가능 총량'/);
 assert.match(console_,/key:'sharedCredits',label:'사진·영상 공용 이용권'/);
 assert.match(console_,/<AiCreditsButton memberId=\{r\.id\} name=\{r\.creator\?\.display_name\|\|r\.nickname\} canUpdate=\{can\(admin,'members','update'\)\} onChanged=\{state.reload\}\/>/);
});
