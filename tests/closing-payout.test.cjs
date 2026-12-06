// 종료 정산 (계약 제12조②): 2026-12-06 user decision (12-02, re-confirmed 12-06) adds settled supporter beans next to membership revenue.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const read=f=>fs.readFileSync(f,'utf8'),closing=read('src/components/console/ClosingPayout.tsx'),consoleSource=read('src/components/console/Console.tsx');

test('the bean closing payout calls its own API with the confirmed net amount and shows fee and held beans',()=>{
 assert.match(closing,/\/admin\/beans\/creators\/\$\{encodeURIComponent\(creatorId\)\}\/closing-payout/);
 assert.match(closing,/api<\{message\?:string\}>\(path,\{expectedNet:s\.net\}\)/,'the operator confirms the net amount the server checks');
 assert.match(closing,/출금 수수료 \$\{won\(s\.fee\)\}/);assert.match(closing,/heldBeans>0/);
 assert.match(closing,/expectedAmount:s\.amount/,'the membership closing payout is unchanged');
});

test('the bean button shows only to a super admin for a former partner in manual payout mode with beans enabled',()=>{
 assert.match(consoleSource,/r\.creator\.is_verified!==true&&admin\.manualPayouts&&admin\.role==='SUPER_ADMIN'&&!!admin\.beanSupport&&<ClosingBeanPayout /);
 assert.match(consoleSource,/r\.creator\.is_verified!==true&&admin\.manualPayouts&&can\(admin,'revenue','create'\)&&<ClosingPayout /);
});
