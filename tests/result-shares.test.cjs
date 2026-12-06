// 2026-12-06 user request: console 공유 분석 (server GET admin/result-shares, content.view) inside the content page.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const consoleSource=fs.readFileSync('src/components/console/Console.tsx','utf8'),source=fs.readFileSync('src/components/console/ResultShares.tsx','utf8');

test('the content page (content.view) shows the share analytics section',()=>{
 assert.match(consoleSource,/function Content\(\{admin\}[^\n]*<ResultShares\/>\{selected&&<PostPreview/);
 assert.match(consoleSource,/section==='content'\?<Content admin=\{admin\}\/>/);
});
test('list reads the paged API and shows thumbnail, sharer, time with estimate mark, presets, channels, visits and conversions',()=>{
 assert.match(source,/useData<ResultShareList>\('\/admin\/result-shares\?page='\+page\)/);
 for(const label of ['결과','공유한 사람','공유 시각','프리셋','공유 경로','방문','체험','가입','링크'])assert.match(source,new RegExp(`<th[^>]*>${label}</th>`));
 assert.match(source,/r\.owner\.guest\?'비회원':/);
 assert.match(source,/r\.estimated&&<>[^]*추정\(사진 생성 시각\)/);
 assert.match(source,/\['kakao','카카오톡'\],\['copy','링크 복사'\],\['native','기기 공유'\],\['download','사진 저장'\],\['friend','친구 보내기'\]/);
 assert.match(source,/src=\{origin\+r\.image\}/);assert.match(source,/href=\{origin\+r\.link\}/);
});
