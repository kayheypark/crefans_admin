'use client';
// 스튜디오 AI 사진 편집 허용 크리에이터(2026-11-08 사용자 요청). 서버 /api/v1/admin/ai-photo-grants, 권한은 members.view(조회)·members.update(허용·해제).
// 허용·해제는 사유가 필수이며 서버가 이력과 감사 기록을 한 트랜잭션에 남긴다.
// 보관형 리셋권(2026-11-13 사용자 결정): 운영자가 N장 지급(지급 30일 뒤 만료)·회수(사유 필수), 크리에이터가 스튜디오에서 언제든 1장 써서 오늘 횟수를 초기화.
// 오늘 사용 횟수 초기화(2026-11-13 사용자 요청): 인원별·전체, 사유 필수, 전체는 확인 문구 입력. 서비스 전체 일일 한도는 서버가 초기화하지 않는다.
import {TotalRow,totalUnit} from './TotalRow';
import {useState} from 'react';
import {EmptyState} from './EmptyState';
import {api} from '@/lib/console-api';
import {useData,State} from './ConsoleData';
import {ConfirmDialog,DialogActions,TypedConfirmDialog} from './TypedConfirm';
import {useSnackbar} from './Snackbar';

type Grant={creatorId:string;handle:string|null;displayName:string|null;creatorActive:boolean;reason:string;grantedBy:string|null;grantedByName:string|null;createdAt:string;usedToday:number;remaining:number;resetTickets:number};
type Ticket={id:string;quantity:number;remaining:number;status:'active'|'used'|'expired'|'revoked';reason:string;grantedByName:string|null;createdAt:string;expiresAt:string;revokedAt:string|null;revokedByName:string|null;revokeReason:string|null};
type Tickets={total:number;quantity:number;summary:{count:number;nextExpiresAt:string|null};days:number;items:Ticket[]};
const TICKET_STATUS:Record<Ticket['status'],string>={active:'사용 가능',used:'모두 사용',expired:'만료',revoked:'회수'};
type Change={id:string;action:'granted'|'revoked'|'quota_reset'|'quota_reset_all'|'ticket_granted'|'ticket_revoked'|'ticket_used';reason:string;changedByName:string|null;createdAt:string};
type Page<T>={items:T[];total:number;page:number;pageSize:number};
const ACTION_LABEL:Record<Change['action'],string>={granted:'허용',revoked:'해제',quota_reset:'횟수 초기화',quota_reset_all:'전체 횟수 초기화',ticket_granted:'리셋권 지급',ticket_revoked:'리셋권 회수',ticket_used:'리셋권 사용'};
const RESET_ALL_PHRASE='전체 초기화';
const RESET_SCOPES=[
 {scope:'all',label:'오늘 횟수 전체 초기화',target:'크리에이터, 일반 회원, 비회원'},
 {scope:'members',label:'회원 전체 초기화',target:'크리에이터와 일반 회원'},
 {scope:'creators',label:'크리에이터 초기화',target:'모든 크리에이터'},
 {scope:'fans',label:'일반(팬) 회원 초기화',target:'모든 일반 회원'},
 {scope:'guests',label:'비회원 초기화',target:'모든 비회원'},
] as const;
type ResetScope=typeof RESET_SCOPES[number];
const date=(value:string)=>new Date(value).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'});
const validReason=(value:string)=>value.trim().length>=2&&value.trim().length<=500;
function Pager({data,page,onChange,disabled=false}:{data:Page<unknown>;page:number;onChange:(page:number)=>void;disabled?:boolean}){return <div className="pager"><span>총 {data.total.toLocaleString()}명</span><button type="button" disabled={disabled||page<=1} onClick={()=>onChange(page-1)}>이전</button><span>{page} / {Math.max(1,Math.ceil(data.total/data.pageSize))}</span><button type="button" disabled={disabled||page*data.pageSize>=data.total} onClick={()=>onChange(page+1)}>다음</button></div>;}
const name=(g:Pick<Grant,'handle'|'displayName'>)=>g.handle?`@${g.handle}`:g.displayName||'알 수 없는 크리에이터';

function History({grant,onClose}:{grant:Grant;onClose:()=>void}){
 const [page,setPage]=useState(1),state=useData<Page<Change>>(`/admin/ai-photo-grants/${encodeURIComponent(grant.creatorId)}/history?page=${page}`);
 return <ConfirmDialog title={`${name(grant)} 허용 이력`} onCancel={onClose}><State {...state}/>{state.data&&<><ol className="handle-history">{state.data.items.map(r=><li key={r.id}><strong>{ACTION_LABEL[r.action]||r.action}</strong><p>{r.reason}</p><small className="muted">{date(r.createdAt)} · {r.changedByName||(r.action==='ticket_used'?'크리에이터':'알 수 없음')}</small></li>)}</ol>{!state.data.items.length&&<EmptyState>변경 이력이 없습니다.</EmptyState>}<Pager data={state.data} page={page} onChange={setPage} disabled={state.loading}/></>}<DialogActions><button type="button" onClick={onClose}>닫기</button></DialogActions></ConfirmDialog>;
}

function TicketsDialog({grant,canUpdate,onClose,onChanged}:{grant:Grant;canUpdate:boolean;onClose:()=>void;onChanged:()=>void}){
 const state=useData<Tickets>(`/admin/ai-photo-grants/${encodeURIComponent(grant.creatorId)}/tickets`),snackbar=useSnackbar();
 const [quantity,setQuantity]=useState('1'),[reason,setReason]=useState(''),[revoking,setRevoking]=useState<Ticket|null>(null),[revokeReason,setRevokeReason]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const qty=Number(quantity),validQty=Number.isInteger(qty)&&qty>=1&&qty<=100;
 async function run(path:string,body:object){setBusy(true);setError('');try{const r=await api<{message:string}>(path,body);snackbar(r.message);state.reload();onChanged();return true;}catch(e){setError((e as Error).message);return false;}finally{setBusy(false);}}
 async function grantTickets(e:React.FormEvent){e.preventDefault();if(busy||!validQty||!validReason(reason))return;if(await run(`/admin/ai-photo-grants/${encodeURIComponent(grant.creatorId)}/tickets`,{quantity:qty,reason:reason.trim()})){setQuantity('1');setReason('');}}
 async function revoke(e:React.FormEvent){e.preventDefault();if(!revoking||busy||!validReason(revokeReason))return;if(await run(`/admin/ai-photo-grants/${encodeURIComponent(grant.creatorId)}/tickets/${encodeURIComponent(revoking.id)}/revoke`,{reason:revokeReason.trim()}))setRevoking(null);}
 return <ConfirmDialog title={`${name(grant)} 리셋권`} onCancel={()=>{if(!busy)onClose();}}><State {...state}/>{state.data&&<div className="editor">
  <p>사용 가능 <strong>{state.data.summary.count}장</strong>{state.data.summary.nextExpiresAt&&<span className="muted"> · 가장 빠른 만료 {date(state.data.summary.nextExpiresAt)}</span>}</p>
  <p className="muted">크리에이터가 스튜디오에서 1장을 쓰면 오늘 사용 횟수가 0으로 돌아갑니다. 하루 사용 제한은 없고, 지급분마다 {state.data.days}일 뒤 만료됩니다. 만료가 빠른 것부터 쓰입니다.</p>
  {state.data.items.length?<div className="table-wrap"><table><thead><tr><th>지급일</th><th>남음/지급</th><th>상태</th><th>만료</th><th>사유</th><th></th></tr></thead><tbody><TotalRow count={state.data.total} cells={[totalUnit(state.data.quantity,"장 지급")]}/>{state.data.items.map(t=><tr key={t.id}><td>{date(t.createdAt)}<small className="muted"> {t.grantedByName||''}</small></td><td>{t.remaining}/{t.quantity}장</td><td>{TICKET_STATUS[t.status]}</td><td>{date(t.expiresAt)}</td><td className="handle-reason">{t.reason}{t.revokeReason&&<small className="muted"> · 회수: {t.revokeReason}</small>}</td><td>{canUpdate&&t.status==='active'&&<button type="button" disabled={busy} onClick={()=>{setRevoking(t);setRevokeReason('');setError('');}}>회수</button>}</td></tr>)}</tbody></table></div>:<EmptyState>지급한 리셋권이 없습니다.</EmptyState>}
  {revoking&&<form onSubmit={revoke}><p>{date(revoking.createdAt)} 지급분의 남은 {revoking.remaining}장을 회수합니다.</p><label>회수 사유<textarea required maxLength={500} disabled={busy} value={revokeReason} onChange={e=>setRevokeReason(e.target.value)}/></label><DialogActions><button type="button" disabled={busy} onClick={()=>setRevoking(null)}>회수 취소</button><button type="submit" className="primary" disabled={busy||!validReason(revokeReason)}>{busy?'처리 중…':'회수'}</button></DialogActions></form>}
  {canUpdate&&!revoking&&<form onSubmit={grantTickets}><label>지급 수량(장)<input type="number" inputMode="numeric" min={1} max={100} step={1} required disabled={busy} value={quantity} onChange={e=>setQuantity(e.target.value)}/></label><label>지급 사유<textarea required maxLength={500} disabled={busy} placeholder="예: 화보 촬영 지원" value={reason} onChange={e=>setReason(e.target.value)}/></label><p className="muted">1~100장, 사유 2~500자. 이력에 남습니다.</p>{error&&<p role="alert" className="error">{error}</p>}<DialogActions><button type="button" disabled={busy} onClick={onClose}>닫기</button><button type="submit" className="primary" disabled={busy||!validQty||!validReason(reason)}>{busy?'지급 중…':`${validQty?qty:''}장 지급`}</button></DialogActions></form>}
  {(revoking||!canUpdate)&&<>{!revoking&&error&&<p role="alert" className="error">{error}</p>}{!canUpdate&&<DialogActions><button type="button" onClick={onClose}>닫기</button></DialogActions>}</>}
 </div>}</ConfirmDialog>;
}

// 2026-12-04 비회원 성공 11건의 추정 원가 $1.037, 환산 기준 1,320원/USD.
const guestPhotoEstimateWon = 124;

function GuestDailyCap({canUpdate}:{canUpdate:boolean}){
 const path='/admin/ai-photo-guest-quota',state=useData<{limit:number;used:number;baseCredits:number;hourlyLimit:number;hourlyUsed:number}>(path),snackbar=useSnackbar();
 const [draft,setDraft]=useState<string|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [creditDraft,setCreditDraft]=useState<string|null>(null),[hourlyDraft,setHourlyDraft]=useState<string|null>(null);
 const hourlyValue=hourlyDraft??String(state.data?.hourlyLimit??''),hourlyLimit=Number(hourlyValue);
 const validHourly=/^\d+$/.test(hourlyValue)&&Number.isSafeInteger(hourlyLimit)&&hourlyLimit<=2147483647;
 const creditValue=creditDraft??String(state.data?.baseCredits??''),baseCredits=Number(creditValue);
 const validCredits=/^\d+$/.test(creditValue)&&Number.isSafeInteger(baseCredits)&&baseCredits<=2147483647;
 const value=draft??String(state.data?.limit??''),limit=Number(value);
 const valid=/^\d+$/.test(value)&&Number.isSafeInteger(limit)&&limit<=2147483647;
 async function save(e:React.FormEvent){
  e.preventDefault();if(!canUpdate||!valid||!validCredits||!validHourly||busy||state.loading)return;
  setBusy(true);setError('');
  try{await api(path,{limit,baseCredits,hourlyLimit},'PUT');setDraft(null);setCreditDraft(null);setHourlyDraft(null);state.reload();snackbar('비회원 생성 한도를 저장했어요.');}
  catch(err){setError((err as Error).message);}finally{setBusy(false);}
 }
 return <section id="guest-daily-cap"><h2>비회원 최대 생성량(하루·시간당)</h2><State {...state}/>{state.data&&<>
  <p>오늘 사용 {state.data.used.toLocaleString()}회 / 한도 {state.data.limit.toLocaleString()}회 · 이번 시간 {state.data.hourlyUsed.toLocaleString()}회 / {state.data.hourlyLimit.toLocaleString()}회 · 비회원 기본 {state.data.baseCredits}장</p>
  {canUpdate&&<form className="filters" onSubmit={save}><label>하루 한도(회)<input type="number" inputMode="numeric" list="guest-cap-options" required min="0" max="2147483647" step="1" value={value} disabled={busy||state.loading} onChange={e=>setDraft(e.target.value)}/></label><datalist id="guest-cap-options">{[0,50,100,200,300,500,1000].map(n=><option key={n} value={n}/>)}</datalist><label>시간당 한도(회)<input type="number" inputMode="numeric" required min="0" max="2147483647" step="1" value={hourlyValue} disabled={busy||state.loading} onChange={e=>setHourlyDraft(e.target.value)}/></label><label>비회원 기본 지급(장)<input type="number" inputMode="numeric" required min="0" max="2147483647" step="1" value={creditValue} disabled={busy||state.loading} onChange={e=>setCreditDraft(e.target.value)}/></label><button className="primary" disabled={busy||state.loading||!valid||!validCredits||!validHourly||(limit===state.data.limit&&baseCredits===state.data.baseCredits&&hourlyLimit===state.data.hourlyLimit)}>저장</button></form>}
  {valid&&<p className="muted" aria-live="polite">(예상 환산금액: 하루 {(limit*guestPhotoEstimateWon).toLocaleString('ko-KR')}원 · 한 달 {(limit*guestPhotoEstimateWon*30).toLocaleString('ko-KR')}원)</p>}
  <p className="muted">기본 지급 장수는 비회원의 하루 이용권과 전체 체험 마감 후 새로 안내하는 가입 보상에 함께 적용돼요.</p>
  <small className="muted">1회 약 {guestPhotoEstimateWon}원으로, 30일간 매일 한도를 모두 사용한다고 가정한 금액이에요.</small>
  <p className="muted">모든 비회원의 합산 한도예요. 저장하면 다음 생성 요청부터 적용돼요. 0회는 즉시 마감이며, 사용량은 매일 오전 9시에 초기화돼요.</p>
  <p className="muted">시간당 한도는 매시 정각에 새로 열려요. 이번 시간이 차면 비회원에게 다음 정각과 가입 보상을 안내하고 텔레그램으로 한 번 알려요. 같은 네트워크(IP)는 시간당 5회까지예요.</p>
  {error&&<p role="alert" className="error">{error}</p>}</>}</section>;
}

export function AiPhotoGrants({canUpdate}:{canUpdate:boolean}){
 const [page,setPage]=useState(1),[search,setSearch]=useState(''),[draft,setDraft]=useState('');
 const state=useData<Page<Grant>&{dailyLimit:number;sums?:{used:number;tickets:number}}>(`/admin/ai-photo-grants?totals=1&page=${page}&search=${encodeURIComponent(search)}`),snackbar=useSnackbar();
 const [adding,setAdding]=useState<{handle:string;reason:string}|null>(null),[revoking,setRevoking]=useState<Grant|null>(null),[history,setHistory]=useState<Grant|null>(null),[resetting,setResetting]=useState<Grant|null>(null),[resetScope,setResetScope]=useState<ResetScope|null>(null),[ticketsFor,setTicketsFor]=useState<Grant|null>(null);
 const [reason,setReason]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const validHandle=!!adding&&/^@?[a-zA-Z0-9_.]{2,30}$/.test(adding.handle.trim());
 async function grant(e:React.FormEvent){e.preventDefault();if(!adding||busy||!validHandle||!validReason(adding.reason))return;setBusy(true);setError('');
  try{const r=await api<{message:string}>('/admin/ai-photo-grants',{handle:adding.handle.trim(),reason:adding.reason.trim()});setAdding(null);state.reload();snackbar(r.message);}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 async function revoke(e:React.FormEvent){e.preventDefault();if(!revoking||busy||!validReason(reason))return;setBusy(true);setError('');
  try{const r=await api<{message:string}>(`/admin/ai-photo-grants/${encodeURIComponent(revoking.creatorId)}`,{reason:reason.trim()},'DELETE');setRevoking(null);state.reload();snackbar(r.message);}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 async function resetOne(e:React.FormEvent){e.preventDefault();if(!resetting||busy||!validReason(reason))return;setBusy(true);setError('');
  try{const r=await api<{message:string}>(`/admin/ai-photo-grants/${encodeURIComponent(resetting.creatorId)}/quota-reset`,{reason:reason.trim()});setResetting(null);state.reload();snackbar(r.message);}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 async function resetBatch(confirm:string){if(!resetScope||busy||!validReason(reason))return;setBusy(true);setError('');
  try{const r=await api<{message:string}>('/admin/ai-photo-grants/quota-reset',{scope:resetScope.scope,reason:reason.trim(),confirm});setResetScope(null);state.reload();snackbar(r.message);}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 return <section className="ai-photo-grants">
  <GuestDailyCap canUpdate={canUpdate}/>
  <p className="notice">AI 사진 편집 허용 이력과 오늘 체험 횟수를 관리합니다. 일괄 초기화는 선택한 대상 전체에 적용됩니다.</p>
  <form className="filters" onSubmit={e=>{e.preventDefault();setSearch(draft);setPage(1);}}><label>크리에이터·사유 검색<input value={draft} maxLength={100} placeholder="핸들, 활동명 또는 허용 사유" onChange={e=>setDraft(e.target.value)}/></label><button type="submit">검색</button>{canUpdate&&<>{RESET_SCOPES.map((scope,index)=><button key={scope.scope} type="button" className={index===0?'toolbar-end':undefined} onClick={()=>{setResetScope(scope);setReason('');setError('');}}>{scope.label}</button>)}<button type="button" className="primary" onClick={()=>{setAdding({handle:'',reason:''});setError('');}}>크리에이터 허용</button></>}</form>
  <State {...state}/>{state.data&&<>{state.data.items.length?<div className="table-wrap"><table><thead><tr><th>크리에이터</th><th>활동명</th><th>허용 사유</th><th>허용한 운영자</th><th>허용일</th><th>오늘 사용</th><th>리셋권</th><th>관리</th></tr></thead><tbody><TotalRow count={state.data.total} cells={[null,null,null,null,totalUnit(state.data.sums?.used,"회"),totalUnit(state.data.sums?.tickets,"장")]}/>{state.data.items.map(g=><tr key={g.creatorId}><td><strong>{name(g)}</strong>{!g.creatorActive&&<span className="muted"> (비활성)</span>}</td><td>{g.displayName||'없음'}</td><td className="handle-reason">{g.reason}</td><td>{g.grantedByName||'알 수 없음'}</td><td>{date(g.createdAt)}</td><td>{g.usedToday}/{state.data!.dailyLimit}회<small className="muted"> 남음 {g.remaining}</small></td><td>{g.resetTickets}장</td><td><div className="actions"><button type="button" onClick={()=>setHistory(g)}>이력</button><button type="button" onClick={()=>setTicketsFor(g)}>리셋권</button>{canUpdate&&<button type="button" disabled={state.loading||g.usedToday<=0} title={g.usedToday<=0?'오늘 사용한 횟수가 없습니다':undefined} onClick={()=>{setResetting(g);setReason('');setError('');}}>횟수 초기화</button>}{canUpdate&&<button type="button" disabled={state.loading} onClick={()=>{setRevoking(g);setReason('');setError('');}}>해제</button>}</div></td></tr>)}</tbody></table></div>:<EmptyState>{search?'검색 결과가 없습니다.':'아직 허용한 크리에이터가 없습니다.'}</EmptyState>}<Pager data={state.data} page={page} onChange={setPage} disabled={state.loading}/></>}
  {adding&&<ConfirmDialog title="AI 사진 편집 허용" onCancel={()=>{if(!busy)setAdding(null);}}><form className="editor" onSubmit={grant}><label>크리에이터 핸들<input required autoCapitalize="none" autoComplete="off" spellCheck={false} maxLength={31} placeholder="@handle" disabled={busy} value={adding.handle} onChange={e=>setAdding({...adding,handle:e.target.value})}/></label><p className="muted">활성 크리에이터의 핸들을 정확히 입력하세요. 대문자는 소문자로 바뀝니다.</p><label>허용 사유<textarea required maxLength={500} disabled={busy} placeholder="예: 코스프레 화보 시범 운영 대상" value={adding.reason} onChange={e=>setAdding({...adding,reason:e.target.value})}/></label><p className="muted">2~500자. 이력에 그대로 남습니다.</p>{error&&<p role="alert" className="error">{error}</p>}<DialogActions><button type="button" disabled={busy} onClick={()=>setAdding(null)}>취소</button><button type="submit" className="primary" disabled={busy||!validHandle||!validReason(adding.reason)}>{busy?'저장 중…':'허용'}</button></DialogActions></form></ConfirmDialog>}
  {revoking&&<ConfirmDialog title="AI 사진 편집 허용 해제" onCancel={()=>{if(!busy)setRevoking(null);}}><form className="editor" onSubmit={revoke}><p>{name(revoking)}의 AI 사진 편집 허용을 해제합니다. 해제 즉시 새로 만들 수 없고, 이미 게시물에 넣은 사진은 그대로 남습니다.</p><label>해제 사유<textarea required maxLength={500} disabled={busy} value={reason} onChange={e=>setReason(e.target.value)}/></label>{error&&<p role="alert" className="error">{error}</p>}<DialogActions><button type="button" disabled={busy} onClick={()=>setRevoking(null)}>취소</button><button type="submit" className="primary" disabled={busy||!validReason(reason)}>{busy?'처리 중…':'해제'}</button></DialogActions></form></ConfirmDialog>}
  {resetting&&<ConfirmDialog title="오늘 사용 횟수 초기화" onCancel={()=>{if(!busy)setResetting(null);}}><form className="editor" onSubmit={resetOne}><p>{name(resetting)}의 오늘 사용 횟수({resetting.usedToday}회)를 0으로 되돌립니다. 바로 다시 {state.data?.dailyLimit??''}회까지 만들 수 있습니다. 횟수는 매일 오전 9시에 자동으로 초기화됩니다.</p><label>초기화 사유<textarea required maxLength={500} disabled={busy} placeholder="예: 촬영 일정으로 추가 사용 요청" value={reason} onChange={e=>setReason(e.target.value)}/></label><p className="muted">2~500자. 이력에 그대로 남습니다.</p>{error&&<p role="alert" className="error">{error}</p>}<DialogActions><button type="button" disabled={busy} onClick={()=>setResetting(null)}>취소</button><button type="submit" className="primary" disabled={busy||!validReason(reason)}>{busy?'처리 중…':'초기화'}</button></DialogActions></form></ConfirmDialog>}
  {resetScope&&<TypedConfirmDialog title={resetScope.label} phrase={RESET_ALL_PHRASE} actionLabel="초기화" busy={busy} confirmDisabled={!validReason(reason)} error={error} onCancel={()=>setResetScope(null)} onConfirm={resetBatch}>
   <p><strong>{resetScope.target}</strong>의 오늘 체험 횟수를 초기화합니다. 서비스 전체 하루 한도와 회원의 구매·보상 이용권은 그대로입니다.</p>
   <label>초기화 사유<textarea required maxLength={500} disabled={busy} value={reason} onChange={e=>setReason(e.target.value)}/></label><p className="muted">2~500자.</p>
  </TypedConfirmDialog>}
  {ticketsFor&&<TicketsDialog grant={ticketsFor} canUpdate={canUpdate} onClose={()=>setTicketsFor(null)} onChanged={()=>state.reload()}/>}
  {history&&<History grant={history} onClose={()=>setHistory(null)}/>}
 </section>;
}
