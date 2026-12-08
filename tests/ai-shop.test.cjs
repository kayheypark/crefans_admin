// AI 이용권 상품 (2026-11-16): 1회 단가 원가 하한 98원·정수, 횟수형과 월 구독의 기간 표시·저장 조건을 확인한다.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
const code=ts.transpileModule(fs.readFileSync('src/lib/ai-shop.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
const loaded={exports:{}};new Function('module','exports',code)(loaded,loaded.exports);
const {unitPriceCheck,MIN_UNIT_PRICE,MAX_PACK_VALIDITY_DAYS,LEGACY_SUBSCRIPTION_DAYS,SUBSCRIPTION_PERIOD,KIND_LABELS,orderSourceLabel}=loaded.exports;
const products=fs.readFileSync('src/components/console/ShopProducts.tsx','utf8');

test('unit price is amount/quantity with the 98 won floor and whole-won rule',()=>{
 assert.equal(MIN_UNIT_PRICE,98);
 assert.deepEqual(unitPriceCheck(9800,100),{unitPrice:98,warning:null});
 assert.deepEqual(unitPriceCheck(10000,10),{unitPrice:1000,warning:null});
 assert.match(unitPriceCheck(9700,100).warning,/98원/);
 assert.match(unitPriceCheck(1000,3).warning,/정수/);
 assert.deepEqual(unitPriceCheck(0,10),{unitPrice:null,warning:null});
 assert.deepEqual(unitPriceCheck(1000,0),{unitPrice:null,warning:null});
});

test('kind labels match the server contract',()=>{
 assert.deepEqual(KIND_LABELS,{pack:'개별 구매',subscription:'월 구독'});
 assert.equal(LEGACY_SUBSCRIPTION_DAYS,30);
 assert.equal(SUBSCRIPTION_PERIOD,'결제일부터 다음 결제 시각 전까지');
});

test('individual purchase defaults to 90 days and applies the same cap to the input and save button',()=>{
 assert.equal(MAX_PACK_VALIDITY_DAYS,90);
 assert.match(products,/const blank:ShopProductDraft=.+validityDays:MAX_PACK_VALIDITY_DAYS/);
 assert.match(products,/min=\{1\} max=\{MAX_PACK_VALIDITY_DAYS\}/);
 assert.match(products,/edit\.validityDays>0&&edit\.validityDays<=MAX_PACK_VALIDITY_DAYS/);
});

test('each order label follows its own funding source',()=>{
 for(const method of ['card','bank_transfer']){
  assert.equal(orderSourceLabel({amount:1900,subscription:false,method,environment:'test'}),'개별 구매');
 }
 assert.equal(orderSourceLabel({amount:1900,subscription:true,method:'card',environment:'live'}),'월 구독');
 assert.equal(orderSourceLabel({amount:0,subscription:false,method:'card',environment:'admin'}),'운영 지급');
 assert.equal(orderSourceLabel({amount:0,subscription:false,method:'card',environment:'live'}),'무상 지급');
 assert.equal(orderSourceLabel({amount:1900,subscription:false,method:'admin_grant',environment:'live'}),'운영 지급');
});

test('save is disabled by the same rules and 98 is defined only once',()=>{
 const valid=products.match(/const valid=[^;]+;/)[0];
 assert.match(valid,/!unitPriceCheck\(edit\.amount,edit\.quantity\)\.warning/);
 assert.match(valid,/edit\.kind==='subscription'\|\|\(Number\.isSafeInteger\(edit\.validityDays\)/);
 assert.match(products,/type="submit" className="primary" disabled=\{!valid\|\|busy\}/);
 assert.match(products,/product\.kind==='subscription'\?SUBSCRIPTION_PERIOD:/);
 assert.match(products,/readOnly value=\{SUBSCRIPTION_PERIOD\}/);
 assert.match(products,/edit\.kind==='subscription'\?\{\.\.\.body,validityDays:LEGACY_SUBSCRIPTION_DAYS,bonusQuantity:0,oncePerMember:false\}:\{\.\.\.body,/);
 assert.doesNotMatch(products,/\b98\b/);
});

// 2026-12-08 첫구매 특가 상품: packs carry a bonus quantity and a once-per-member switch; subscriptions never send a bonus.
test('first-purchase pack fields: bonus and once-per-member are edited and sent for packs only, loss guard counts the bonus',()=>{
 assert.match(products,/보너스 이용권 수량 \(첫구매 특가\)/);assert.match(products,/회원당 1회만 구매/);
 assert.match(products,/validityDays:LEGACY_SUBSCRIPTION_DAYS,bonusQuantity:0,oncePerMember:false/);
 assert.match(products,/bonusQuantity:edit\.bonusQuantity\?\?0,oncePerMember:edit\.oncePerMember\?\?false/);
 const guard=products.match(/const bonusBelowCost=\(p:ShopProductDraft\)=>([^;]+);/)[1];
 const below=new Function('MIN_UNIT_PRICE','p','return '+guard)
 assert.equal(below(98,{kind:'pack',amount:2200,quantity:10,bonusQuantity:10}),false,'110원/장');
 assert.equal(below(98,{kind:'pack',amount:2200,quantity:10,bonusQuantity:13}),true,'95.6원/장');
 assert.equal(below(98,{kind:'subscription',amount:2200,quantity:10,bonusQuantity:13}),false);
});
