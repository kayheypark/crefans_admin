// 2026-12-06 user request: console 공유 분석 (server GET admin/result-shares, content.view); later the same day moved to its own
// sidebar menu right below the AI photo menus ("공유 분석은 전용 메뉴로 따로 나와야함, AI 사진관련메뉴 바로 하단에").
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const consoleSource=fs.readFileSync('src/components/console/Console.tsx','utf8'),source=fs.readFileSync('src/components/console/ResultShares.tsx','utf8');

test('share analytics is its own menu right below the AI photo menus, content.view, not inside the content page',()=>{
 const page=fs.readFileSync('src/app/console/[[...section]]/page.tsx','utf8'),icons=fs.readFileSync('src/components/console/ConsoleIcon.tsx','utf8');
 assert.match(consoleSource,/\['ai-coordi','코디 프리셋'\],\['result-shares','공유 분석'\],/);
 assert.match(consoleSource,/'ai-photo','ai-trials','uploads','ai-presets','ai-coordi','result-shares','ai-advisor'/,'sidebar order');
 assert.match(consoleSource,/section==='result-shares'\?'content':/);
 assert.match(consoleSource,/section==='result-shares'\?<ResultShares\/>:/);
 assert.doesNotMatch(consoleSource,/<ResultShares\/>\{selected/,'removed from the content page');
 assert.match(page,/'ai-coordi','result-shares','ai-advisor'/);assert.match(icons,/'result-shares':\[/);
});
test('list reads the paged API and shows thumbnail, sharer, time with estimate mark, presets, channels, visits and conversions',()=>{
 assert.match(source,/useData<ResultShareList>\('\/admin\/result-shares\?page='\+page\)/);
 for(const label of ['결과','공유한 사람','공유 시각','프리셋','공유 경로','방문','체험','가입','링크'])assert.match(source,new RegExp(`<th[^>]*>${label}</th>`));
 assert.match(source,/r\.owner\.guest\?'비회원':/);
 assert.match(source,/r\.estimated&&<>[^]*추정\(사진 생성 시각\)/);
 assert.match(source,/\['kakao','카카오톡'\],\['copy','링크 복사'\],\['native','기기 공유'\],\['download','사진 저장'\],\['friend','친구 보내기'\]/);
 assert.match(source,/src=\{r\.image\}/,'same-origin console thumbnail, not the service origin');assert.doesNotMatch(source,/src=\{origin\+r\.image\}/);assert.match(source,/r\.deleted\?<span[^>]*>삭제됨<\/span>/);assert.match(source,/href=\{origin\+r\.link\}/);
});
