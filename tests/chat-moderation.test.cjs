// 2026-12-09 user request: anonymous creator chat moderation in the console (report queue + chat message lookup/removal).
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const consoleSource=fs.readFileSync('src/components/console/Console.tsx','utf8'),chat=fs.readFileSync('src/components/console/ChatMessages.tsx','utf8');
test('chat reports show the message and can remove it while resolving',()=>{
 assert.match(consoleSource,/CHAT_MESSAGE:'익명 채팅'/);
 assert.match(consoleSource,/r\.target_type==='CHAT_MESSAGE'\?<ChatPreview message=\{r\.chatMessage\}\/>/);
 assert.match(consoleSource,/if\(hide&&chat\)await removeChatMessage\(row\.target_id,note\);/);
 assert.match(consoleSource,/row\.target_type==='CHAT_MESSAGE'&&row\.chatMessage&&!row\.chatMessage\.is_deleted&&<button disabled=\{busy\|\|!note\.trim\(\)\} onClick=\{\(\)=>resolve\('RESOLVED',true\)\}>메시지 삭제하고 처리 완료<\/button>/);
});
test('content page lists chat messages; removal needs content.update and a reason',()=>{
 assert.match(consoleSource,/<ChatMessages canEdit=\{can\(admin,'content','update'\)\}\/>/);
 assert.match(chat,/useData<\{items:ChatRow\[\]\}>\('\/admin\/chat-messages'\+\(query\?'\?'\+query:''\)\)/);
 assert.match(chat,/api\(`\/admin\/chat-messages\/\$\{encodeURIComponent\(id\)\}\/remove`,\{reason\}\)/);
 assert.match(chat,/<button disabled=\{busy\|\|!reason\.trim\(\)\} onClick=\{\(\)=>void remove\(\)\}>삭제<\/button>/);
 assert.match(chat,/\{canEdit&&<td>/);
});
