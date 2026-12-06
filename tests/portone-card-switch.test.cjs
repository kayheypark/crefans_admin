// 2026-12-02 user decision (re-confirmed 12-06): console emergency stop for new PortOne card payments (server admin/portone-card).
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const source=fs.readFileSync('src/components/console/Console.tsx','utf8');

test('the overview has the PortOne card switch next to the tip switch, editable with settings.update',()=>{
 assert.match(source,/const path='\/admin\/portone-card',state=useData<\{enabled:boolean\}>\(path\)/);
 assert.match(source,/await api\(path,\{enabled\},'PUT'\)/);
 assert.match(source,/<TipVisibility canEdit=\{can\(admin,'settings','update'\)\}\/><PortOneCardSwitch canEdit=\{can\(admin,'settings','update'\)\}\/>/);
 assert.match(source,/state\.data\.enabled\?'긴급 중지':'다시 받기'/);
});
