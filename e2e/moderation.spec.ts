import {test,expect,type Page} from '@playwright/test';
// Console side of terms §8 actions against an API stand-in; server rules are covered by server tests/platform-moderation.test.cjs.
async function fixture(page:Page,edit=true){const mutations:any[]=[];const post={id:'post-1',title:'신고된 게시물',user_sub:'creator-1',status:'PUBLISHED',is_membership:false,is_public:true,is_deleted:false,hidden_at:null as string|null,hidden_reason:null as string|null,reviewed_at:null as string|null,created_at:'2026-10-29T00:00:00Z'};const queries:string[]=[];const member={id:'member-1',nickname:'하늘',email:'sky@example.invalid',creator:null,enabled:true,status:'CONFIRMED',suspended_at:null as string|null,suspended_until:null as string|null,suspension_reason:null as string|null,created_at:'2026-10-29T00:00:00Z'};const history:any[]=[];
 await page.route('**/api/v1/admin/**',async route=>{const url=new URL(route.request().url()),method=route.request().method();let data:any={};
  if(url.pathname.endsWith('/me'))data={id:'operator',name:'검수',role:'ADMIN',permissions:{content:{view:true,update:edit},members:{view:true,update:edit}}};
  else if(url.pathname.endsWith('/posts')){queries.push(url.search);data={items:url.searchParams.get('review')==='pending'&&(post.reviewed_at||post.hidden_at)?[]:[post],total:1,page:1};}
  else if(url.pathname.endsWith('/review')){mutations.push({path:url.pathname,body:route.request().postDataJSON()});post.reviewed_at='2026-10-29T13:00:00Z';data={message:'검수 완료로 표시했습니다.'};}else if(url.pathname.endsWith('/reports'))data=[];
  else if(url.pathname.endsWith('/members'))data={items:[member],total:1,page:1};
  else if(method==='GET')data=history;
  else if(url.pathname.endsWith('/visibility')){const b=route.request().postDataJSON();mutations.push({path:url.pathname,body:b});post.is_public=b.public;history.unshift({action:b.public?'post.republished':'post.unpublished',reason:b.reason,publicReason:null,until:null,actorType:'admin',actorName:'검수',adminName:'검수',createdAt:'2026-11-07T03:00:00Z'});data={message:b.public?'게시물을 다시 공개했습니다.':'게시물을 미공개로 바꿨습니다. 작성자에게만 보입니다.'};}
  else{const b=route.request().postDataJSON();mutations.push({path:url.pathname,body:b});if(url.pathname.includes('/posts/')){post.hidden_at=b.hidden?'2026-10-29T13:00:00Z':null;post.hidden_reason=b.hidden?b.reason:null;history.unshift({action:b.hidden?'post.hidden':'post.unhidden',reason:b.reason,publicReason:b.publicReason,until:null,adminName:'검수',createdAt:'2026-10-29T13:00:00Z'});data={message:b.hidden?'게시물을 숨겼습니다. 작성자에게만 보입니다.':'게시물 숨김을 해제했습니다.'};}else{member.suspended_at=b.suspended?'2026-10-29T13:00:00Z':null;member.suspended_until=b.suspended&&b.days?'2026-11-05T13:00:00Z':null;history.unshift({action:b.suspended?'member.suspended':'member.unsuspended',reason:b.reason,publicReason:b.publicReason,until:member.suspended_until,adminName:'검수',createdAt:'2026-10-29T13:00:00Z'});data={message:b.suspended?'회원 이용을 제한했습니다. 로그인 세션을 종료했습니다.':'회원 이용 제한을 해제했습니다.'};}}
  await route.fulfill({contentType:'application/json',body:JSON.stringify({success:true,data,errorMessage:null,errorCode:null})});});return Object.assign(mutations,{queries});}
test('게시물 숨기기는 내부 사유와 당사자에게 보일 사유가 모두 있어야 하고 이력에 남는다 (API 대역)',async({page},info)=>{const mutations=await fixture(page);await page.goto('/console/content');await page.getByRole('button',{name:'숨기기',exact:true}).click();let dialog=page.getByRole('dialog');await expect(dialog).toContainText('작성자 본인 외에는');await expect(dialog.getByRole('button',{name:'숨기기',exact:true})).toBeDisabled();await dialog.getByLabel('조치 사유').fill('신고 확인 — 저작권 침해');await expect(dialog.getByRole('button',{name:'숨기기',exact:true})).toBeDisabled();await expect(dialog).toContainText('앱 알림과 이메일로 당사자에게 전달됩니다.');await expect(dialog).toContainText('내부 기록용, 당사자에게 보이지 않음');await dialog.getByLabel('당사자에게 보일 사유').fill('저작권 침해 신고가 확인되어 게시물을 숨겼습니다.');await page.screenshot({path:info.outputPath('post-hide.png')});await dialog.getByRole('button',{name:'숨기기',exact:true}).click();await expect(dialog).toBeHidden();expect(mutations[0]).toEqual({path:'/api/v1/admin/posts/post-1/moderation',body:{hidden:true,reason:'신고 확인 — 저작권 침해',publicReason:'저작권 침해 신고가 확인되어 게시물을 숨겼습니다.'}});await expect(page.getByText('운영자 숨김',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'숨김 해제',exact:true}).click();dialog=page.getByRole('dialog');await expect(dialog).toContainText('현재 숨김 사유: 신고 확인 — 저작권 침해');const row=dialog.getByRole('row',{name:/신고 확인/});await expect(row).toContainText('검수');await expect(row).toContainText('저작권 침해 신고가 확인되어 게시물을 숨겼습니다.');await expect(dialog.getByRole('columnheader',{name:'당사자 안내 사유'})).toBeVisible();});
test('회원 이용 제한은 기간·사유를 보내고 제한 상태를 보여준다 (API 대역)',async({page},info)=>{const mutations=await fixture(page);await page.goto('/console/members');await page.getByRole('button',{name:'이용 제한',exact:true}).click();const dialog=page.getByRole('dialog');await dialog.getByLabel('제한 기간').selectOption('7');await dialog.getByLabel('조치 사유').fill('반복 스팸');await dialog.getByLabel('당사자에게 보일 사유').fill('반복적인 스팸 게시로 운영정책을 위반했습니다.');await page.screenshot({path:info.outputPath('member-suspend.png')});await dialog.getByRole('button',{name:'이용 제한',exact:true}).click();await expect(dialog).toBeHidden();expect(mutations[0]).toEqual({path:'/api/v1/admin/members/member-1/suspension',body:{suspended:true,days:7,reason:'반복 스팸',publicReason:'반복적인 스팸 게시로 운영정책을 위반했습니다.'}});await expect(page.getByText(/제한 중 · 2026\. 11\. 5\.까지/)).toBeVisible();
 // Both actions confirm with the console-wide snackbar (same look as the service app's Toast); it outlives the list reload.
 const snackbar=page.locator('.console-snackbar');await expect(snackbar).toContainText('회원 이용을 제한했습니다. 로그인 세션을 종료했습니다.');await expect(snackbar.locator('.console-snackbar-progress')).toBeVisible();await page.screenshot({path:info.outputPath('member-suspend-snackbar.png')});
 await snackbar.getByRole('button',{name:'알림 닫기'}).click();await expect(snackbar).toBeHidden();
 await page.getByRole('button',{name:'제한 해제',exact:true}).click();await page.getByRole('dialog').getByLabel('조치 사유').fill('소명 확인');await expect(page.getByRole('dialog').getByRole('button',{name:'제한 해제',exact:true})).toBeDisabled();await page.getByRole('dialog').getByLabel('당사자에게 보일 사유').fill('소명이 확인되어 제한을 해제했습니다.');await page.getByRole('dialog').getByRole('button',{name:'제한 해제',exact:true}).click();
 expect(mutations[1]).toEqual({path:'/api/v1/admin/members/member-1/suspension',body:{suspended:false,reason:'소명 확인',publicReason:'소명이 확인되어 제한을 해제했습니다.'}});await expect(snackbar).toContainText('회원 이용 제한을 해제했습니다.');await expect(page.getByText('정상',{exact:true})).toBeVisible();await page.screenshot({path:info.outputPath('member-unsuspend-snackbar.png')});});
test('조회 권한만 있으면 조치 버튼 대신 이력만 볼 수 있다 (API 대역)',async({page})=>{const mutations=await fixture(page,false);await page.goto('/console/content');await expect(page.getByRole('button',{name:'숨기기',exact:true})).toHaveCount(0);await page.getByRole('button',{name:'이력',exact:true}).click();await expect(page.getByRole('dialog')).toContainText('조치 이력이 없습니다.');await expect(page.getByLabel("조치 사유")).toHaveCount(0);await expect(page.getByLabel('당사자에게 보일 사유')).toHaveCount(0);expect([...mutations]).toEqual([]);});
test('미검수 필터와 검수 완료 버튼 (API 대역)',async({page})=>{const mutations=await fixture(page);await page.goto('/console/content');await page.getByLabel('검수 상태').selectOption('pending');await expect(page.getByText('미검수',{exact:true})).toBeVisible();expect((mutations as any).queries.at(-1)).toContain('review=pending');await page.getByRole('button',{name:'검수 완료',exact:true}).click();await expect(page.getByText('표시할 데이터가 없습니다.')).toBeVisible();expect(mutations[0].path).toBe('/api/v1/admin/posts/post-1/review');});
test('공개 상태 전환은 사유가 있어야 하고, 크리에이터·운영자 처리 이력을 함께 보여 준다 (API 대역)',async({page})=>{const mutations=await fixture(page);
 await page.goto('/console/content');await expect(page.getByRole('columnheader',{name:'공개 상태'})).toBeVisible();await page.getByRole('button',{name:'미공개로 전환',exact:true}).click();
 const dialog=page.getByRole('dialog',{name:'게시물 미공개로 전환'});await expect(dialog).toContainText('크리에이터에게 알림을 보내지 않으며');const submit=dialog.getByRole('button',{name:'미공개로 전환',exact:true});await expect(submit).toBeDisabled();await dialog.getByLabel('변경 사유').fill('   ');await expect(submit).toBeDisabled();expect([...mutations]).toEqual([]);
 await dialog.getByLabel('변경 사유').fill('신고 검토 중 임시 미공개');await page.screenshot({path:'.local/post-unpublish-20261107/'+(page.viewportSize()!.width<768?'mobile':'pc')+'-console-unpublish.png',fullPage:true});await submit.click();await expect(dialog).toBeHidden();
 expect(mutations[0]).toEqual({path:'/api/v1/admin/posts/post-1/visibility',body:{public:false,reason:'신고 검토 중 임시 미공개'}});await expect(page.locator('.console-snackbar')).toContainText('게시물을 미공개로 바꿨습니다.');await expect(page.getByText('미공개',{exact:true})).toBeVisible();
 // A creator's own earlier switch (no reason) is in the same history.
await page.getByRole('button',{name:'공개로 전환',exact:true}).click();const again=page.getByRole('dialog',{name:'게시물 공개로 전환'});const row=again.getByRole('row',{name:/신고 검토 중 임시 미공개/});await expect(row).toContainText('미공개 전환 (공개→미공개)');await expect(row).toContainText('검수');
 await page.screenshot({path:'.local/post-unpublish-20261107/'+(page.viewportSize()!.width<768?'mobile':'pc')+'-console-history.png',fullPage:true});
 await again.getByLabel('변경 사유').fill('검토 완료');await again.getByRole('button',{name:'공개로 전환',exact:true}).click();await expect(again).toBeHidden();expect(mutations[1]).toEqual({path:'/api/v1/admin/posts/post-1/visibility',body:{public:true,reason:'검토 완료'}});await expect(page.getByText('공개',{exact:true})).toBeVisible();});
test('조회 권한만 있으면 공개 전환 대신 처리 이력만 본다·크리에이터 처리는 사유 없이 표시 (API 대역)',async({page})=>{const mutations=await fixture(page,false);
 await page.route('**/api/v1/admin/posts/post-1/moderation',route=>route.fulfill({contentType:'application/json',body:JSON.stringify({success:true,data:[{action:'post.republished',reason:null,publicReason:null,until:null,actorType:'creator',actorId:'creator-1',actorName:'하늘 크리에이터',adminName:null,createdAt:'2026-11-07T02:00:00Z'},{action:'post.unpublished',reason:'신고 검토',publicReason:null,until:null,actorType:'admin',actorId:'a',actorName:'검수',adminName:'검수',createdAt:'2026-11-07T01:00:00Z'}],errorMessage:null,errorCode:null})}));
 await page.goto('/console/content');await expect(page.getByRole('button',{name:'미공개로 전환',exact:true})).toHaveCount(0);await page.getByRole('button',{name:'공개 이력',exact:true}).click();const dialog=page.getByRole('dialog');await expect(dialog.getByLabel('변경 사유')).toHaveCount(0);
 const creator=dialog.getByRole('row',{name:/하늘 크리에이터/});await expect(creator).toContainText('다시 공개 (미공개→공개)');await expect(creator).toContainText('크리에이터 · 하늘 크리에이터');await expect(creator.getByRole('cell').nth(3)).toHaveText('—');
 await expect(dialog.getByRole('row',{name:/신고 검토/})).toContainText('검수');await page.screenshot({path:'.local/post-unpublish-20261107/'+(page.viewportSize()!.width<768?'mobile':'pc')+'-console-history-readonly.png',fullPage:true});expect([...mutations]).toEqual([]);});

test('일반 회원 무료 횟수 초기화 후 회원 목록의 보유 이용권을 다시 조회한다',async({page})=>{
 const calls:unknown[]=[];
 const member={id:'fan-1',nickname:'일반 회원 QA',email:'fan@example.test',enabled:true,creator:null,status:'CONFIRMED',created_at:'2026-11-24T00:00:00Z'};
 const creator={...member,id:'creator-1',email:'creator@example.test',nickname:'크리에이터 QA',creator:{display_name:'크리에이터 QA',is_verified:true}};
 const balance={usedToday:2.5,freeRemaining:7.5,paidRemaining:4.5,rewardRemaining:2.5,remaining:14.5};
 let used=balance;
 await page.route('**/api/v1/admin/**',async route=>{
  const path=new URL(route.request().url()).pathname;
  let data:unknown=null;
  if(path.endsWith('/me'))data={id:'qa',name:'검수',role:'ADMIN',permissions:{members:{view:true,update:true}}};
  if(path.endsWith('/members'))data={items:[{...member,spendableBeans:1234,aiPhotoBalance:used},{...creator,spendableBeans:0,aiPhotoBalance:balance}],total:2,page:1};
  if(path.endsWith('/ai-photo-quota-reset')){
   calls.push({path,method:route.request().method(),body:route.request().postDataJSON()});
   used={...balance,usedToday:0,freeRemaining:10,remaining:17};
   data={message:'초기화했습니다.'};
  }
  await route.fulfill({json:{success:true,data,errorMessage:null,errorCode:null}});
 });
 await page.goto('/console/members');
 const fan=page.getByRole('row',{name:/fan@example\.test/}).first();
 const creatorRow=page.getByRole('row').filter({hasText:'크리에이터 QA'}).filter({hasNotText:'일반 회원 QA'});
 await expect(fan).toContainText('14.5장 보유');
 await expect(fan.getByRole('cell',{name:'1,234콩',exact:true})).toBeVisible();
 await expect(creatorRow.getByRole('cell',{name:'0콩',exact:true})).toBeVisible();
 await expect(creatorRow.getByRole('button',{name:'오늘 횟수 초기화'})).toHaveCount(0);
 await fan.getByRole('button',{name:'오늘 횟수 초기화'}).click();
 const dialog=page.getByRole('dialog',{name:'오늘 무료 횟수 초기화'});
 const submit=dialog.getByRole('button',{name:'초기화',exact:true});
 await expect(submit).toBeDisabled();
 await dialog.getByLabel('초기화 사유').fill('일반 회원 요청 QA');
 await submit.click();
 await expect(dialog).toBeHidden();
 expect(calls).toEqual([{path:'/api/v1/admin/members/fan-1/ai-photo-quota-reset',method:'POST',body:{reason:'일반 회원 요청 QA'}}]);
 await expect(fan).toContainText('17장 보유');
 await expect(fan.getByRole('button',{name:'오늘 횟수 초기화'})).toBeDisabled();
});
