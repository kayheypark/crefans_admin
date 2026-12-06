// 2026-12-06 user request: console checkbox for PG review-hours hiding (server PUT admin/posts/{id}/review-hours).
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const consoleSource=fs.readFileSync('src/components/console/Console.tsx','utf8'),moderation=fs.readFileSync('src/components/console/Moderation.tsx','utf8');

test('the post table has a review-hours checkbox column, editable only with content.update',()=>{
 assert.match(consoleSource,/\{key:'review_hours_hidden',label:'심사 시간 숨김',render:r=>r\.is_deleted\?'—':<PostReviewHours post=\{r as ReviewHoursPost\} canEdit=\{can\(admin,'content','update'\)\} reload=\{posts\.reload\}\/>\}/);
 assert.match(moderation,/await api\(`\/admin\/posts\/\$\{encodeURIComponent\(post\.id\)\}\/review-hours`,\{hidden:!checked\},'PUT'\)/);
 assert.match(moderation,/type="checkbox" aria-label="심사 시간 숨김" checked=\{checked\} disabled=\{!canEdit\|\|busy\}/);
 assert.match(moderation,/08:00~20:00\(한국 시간\)에 작성자와 공식 crefans 계정만/);
});
