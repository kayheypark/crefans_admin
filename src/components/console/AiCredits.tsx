'use client';
// 회원에게 AI 사진 이용권 보내기(2026-11-24 사용자 요청: 크리에이터든 아니든 특정 회원에게 전송, 회원은 알림센터에서 확인).
// 서버 /api/v1/admin/members/{id}/ai-credits, 권한 members.view(내역)·members.update(보내기·회수). 회원 화면 '○장 보유'에 더해지는
// 보상 이용권(무상, 환불·정산 없음)이며 유료 상점 이용권과 별개다. 내부 사유는 회원에게 보이지 않고, '회원에게 보일 메시지'만 알림에 붙는다.
// requestId는 폼을 열 때 정하고 성공할 때까지 유지해 같은 제출이 두 번 지급되지 않는다(서버가 같은 requestId를 한 번만 지급).
import {TotalRow,totalUnit} from './TotalRow';
import {useState} from 'react';
import {api} from '@/lib/console-api';
import {useData,State} from './ConsoleData';
import {ConfirmDialog,DialogActions} from './TypedConfirm';
import {EmptyState} from './EmptyState';
import {useSnackbar} from './Snackbar';

export const AI_CREDIT_MAX=100,AI_CREDIT_REASON_MIN=5,AI_CREDIT_REASON_MAX=200,AI_CREDIT_MESSAGE_MAX=100;
export const validCreditQuantity=(n:number)=>Number.isFinite(n)&&n>=0.5&&n<=AI_CREDIT_MAX&&Number.isInteger(n*2);
export const validCreditReason=(v:string)=>v.trim().length>=AI_CREDIT_REASON_MIN&&v.trim().length<=AI_CREDIT_REASON_MAX;
const newRequestId=()=>'grant_'+crypto.randomUUID().replace(/-/g,'');
type Grant={id:string;quantity:number;revokedQuantity:number;status:'granted'|'revoked';reason:string;memberMessage:string|null;grantedByName:string;createdAt:string;revokedAt:string|null;revokedByName:string|null;revokeReason:string|null};
type Credits={total:number;quantity:number;revoked:number;member:{id:string;nickname:string;enabled:boolean};rewardCredits:number;max:number;items:Grant[]};
const date=(value:string)=>new Date(value).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'});

function AiCreditsDialog({memberId,name,canUpdate,onClose,onChanged}:{memberId:string;name:string;canUpdate:boolean;onClose:()=>void;onChanged:()=>void}){
 const state=useData<Credits>(`/admin/members/${encodeURIComponent(memberId)}/ai-credits`),snackbar=useSnackbar();
 const [quantity,setQuantity]=useState('1'),[message,setMessage]=useState(''),[reason,setReason]=useState(''),[requestId,setRequestId]=useState(newRequestId),[confirming,setConfirming]=useState(false);
 const [revoking,setRevoking]=useState<Grant|null>(null),[revokeReason,setRevokeReason]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const qty=Number(quantity),valid=validCreditQuantity(qty)&&validCreditReason(reason)&&message.trim().length<=AI_CREDIT_MESSAGE_MAX;
 async function send(){if(busy||!valid)return;setBusy(true);setError('');
  try{const r=await api<{message:string}>(`/admin/members/${encodeURIComponent(memberId)}/ai-credits`,{quantity:qty,reason:reason.trim(),memberMessage:message.trim()||null,requestId});snackbar(r.message);setQuantity('1');setMessage('');setReason('');setRequestId(newRequestId());setConfirming(false);state.reload();onChanged();}
  catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 async function revoke(e:React.FormEvent){e.preventDefault();if(!revoking||busy||!validCreditReason(revokeReason))return;setBusy(true);setError('');
  try{const r=await api<{message:string}>(`/admin/members/${encodeURIComponent(memberId)}/ai-credits/${encodeURIComponent(revoking.id)}/revoke`,{reason:revokeReason.trim()});snackbar(r.message);setRevoking(null);state.reload();onChanged();}
  catch(err){setError((err as Error).message);}finally{setBusy(false);}}
 return <ConfirmDialog title={`${name} AI 사진 이용권`} onCancel={()=>{if(!busy)onClose();}}><State {...state}/>{state.data&&<div className="editor">
  <p>현재 보상 이용권 <strong>{state.data.rewardCredits}장</strong>{!state.data.member.enabled&&<span className="error"> · 비활성 회원(보낼 수 없음)</span>}</p>
  <p className="muted">보낸 이용권은 회원의 ‘○장 보유’에 바로 더해집니다. 무료 일일 횟수 다음, 유료 이용권보다 먼저 쓰이며 만료·환불·정산이 없습니다. 회원 알림센터에 ‘운영자가 AI 사진 이용권 N장을 보냈어요’가 표시됩니다.</p>
  {state.data.items.length?<div className="table-wrap"><table><thead><tr><th>보낸 날</th><th>수량</th><th>회원 메시지</th><th>내부 사유</th><th>상태</th><th></th></tr></thead><tbody><TotalRow count={state.data.total} cells={[totalUnit(state.data.quantity,"장 지급")+" · "+totalUnit(state.data.revoked,"장 회수")]}/>{state.data.items.map(g=><tr key={g.id}><td>{date(g.createdAt)}<small className="muted"> {g.grantedByName}</small></td><td>{g.quantity}장</td><td>{g.memberMessage||<span className="muted">없음</span>}</td><td className="handle-reason">{g.reason}</td><td>{g.status==='revoked'?<>회수 {g.revokedQuantity}장<small className="muted"> {g.revokedByName} · {g.revokeReason}</small></>:'지급'}</td><td>{canUpdate&&g.status==='granted'&&<button type="button" disabled={busy} onClick={()=>{setRevoking(g);setRevokeReason('');setError('');}}>회수</button>}</td></tr>)}</tbody></table></div>:<EmptyState>보낸 이용권이 없습니다.</EmptyState>}
  {revoking&&<form onSubmit={revoke}><p>{date(revoking.createdAt)}에 보낸 {revoking.quantity}장을 회수합니다. 회원이 이미 쓴 만큼은 회수되지 않고, 남은 보상 이용권 안에서만 회수됩니다.</p><label>회수 사유<textarea required maxLength={AI_CREDIT_REASON_MAX} disabled={busy} value={revokeReason} onChange={e=>setRevokeReason(e.target.value)}/></label>{error&&<p role="alert" className="error">{error}</p>}<DialogActions><button type="button" disabled={busy} onClick={()=>setRevoking(null)}>회수 취소</button><button type="submit" className="primary" disabled={busy||!validCreditReason(revokeReason)}>{busy?'처리 중…':'회수'}</button></DialogActions></form>}
  {canUpdate&&!revoking&&state.data.member.enabled&&(confirming?<div><p><strong>{state.data.member.nickname||name}</strong>님에게 AI 사진 이용권 <strong>{qty}장</strong>을 보냅니다.</p><p className="muted">회원에게 보일 메시지: {message.trim()||'없음'}</p>{error&&<p role="alert" className="error">{error}</p>}<DialogActions><button type="button" disabled={busy} onClick={()=>setConfirming(false)}>수정</button><button type="button" className="primary" disabled={busy||!valid} onClick={()=>void send()}>{busy?'보내는 중…':`${qty}장 보내기`}</button></DialogActions></div>
   :<form onSubmit={e=>{e.preventDefault();if(valid){setError('');setConfirming(true);}}}><label>수량(장)<input type="number" inputMode="decimal" min={0.5} max={AI_CREDIT_MAX} step={0.5} required disabled={busy} value={quantity} onChange={e=>setQuantity(e.target.value)}/></label><label>회원에게 보일 메시지(선택)<input maxLength={AI_CREDIT_MESSAGE_MAX} disabled={busy} placeholder="예: 이벤트 당첨을 축하해요" value={message} onChange={e=>setMessage(e.target.value)}/></label><label>내부 사유(회원에게 보이지 않음)<textarea required maxLength={AI_CREDIT_REASON_MAX} disabled={busy} placeholder="예: 11월 리뷰 이벤트 당첨" value={reason} onChange={e=>setReason(e.target.value)}/></label><p className="muted">0.5장 단위 0.5~{AI_CREDIT_MAX}장, 내부 사유 {AI_CREDIT_REASON_MIN}~{AI_CREDIT_REASON_MAX}자. 처리자와 함께 이력·감사 기록에 남습니다.</p><DialogActions><button type="button" disabled={busy} onClick={onClose}>닫기</button><button type="submit" className="primary" disabled={busy||!valid}>다음</button></DialogActions></form>)}
  {(!canUpdate||!state.data.member.enabled)&&!revoking&&<DialogActions><button type="button" onClick={onClose}>닫기</button></DialogActions>}
 </div>}</ConfirmDialog>;
}

export function AiCreditsButton({memberId,name,canUpdate,onChanged}:{memberId:string;name:string;canUpdate:boolean;onChanged:()=>void}){
 const [open,setOpen]=useState(false);
 return <><button type="button" onClick={()=>setOpen(true)}>{canUpdate?'사진 전용 지급':'사진 전용 지급 내역'}</button>{open&&<AiCreditsDialog memberId={memberId} name={name} canUpdate={canUpdate} onChanged={onChanged} onClose={()=>setOpen(false)}/>}</>;
}

export function ResetFanAiQuotaButton({memberId,name,usedToday,onChanged}:{memberId:string;name:string;usedToday:number;onChanged:()=>void}){
 const snackbar=useSnackbar();
 const [open,setOpen]=useState(false),[reason,setReason]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const trimmed=reason.trim(),valid=trimmed.length>=2&&trimmed.length<=500;
 async function reset(event:React.FormEvent){
  event.preventDefault();
  if(busy||!valid)return;
  setBusy(true);setError('');
  try{
   const result=await api<{message:string}>(`/admin/members/${encodeURIComponent(memberId)}/ai-photo-quota-reset`,{reason:trimmed});
   snackbar(result.message);setOpen(false);onChanged();
  }catch(e){setError((e as Error).message);}
  finally{setBusy(false);}
 }
 return <><button type="button" disabled={usedToday<=0} onClick={()=>{setReason('');setError('');setOpen(true);}}>오늘 횟수 초기화</button>
  {open&&<ConfirmDialog title="오늘 무료 횟수 초기화" onCancel={()=>{if(!busy)setOpen(false);}}>
   <form className="editor" onSubmit={reset}>
    <p>{name || '이 회원'}님의 오늘 무료 사용 기록 {usedToday}회를 초기화합니다.</p>
    <label>초기화 사유<textarea autoFocus required minLength={2} maxLength={500} value={reason} disabled={busy} onChange={event=>setReason(event.target.value)}/></label>
    {error&&<p role="alert" className="error">{error}</p>}
    <DialogActions><button type="button" disabled={busy} onClick={()=>setOpen(false)}>취소</button><button type="submit" className="primary" disabled={busy||!valid}>{busy?'처리 중…':'초기화'}</button></DialogActions>
   </form>
  </ConfirmDialog>}
 </>;
}

type MemberPurchase={id:string;name:string;subscription:boolean;paidAt:string;quantity:number;amount:number;statusLabel:string;refundAmount:number|null};
const purchaseTime=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',dateStyle:'short',timeStyle:'short'});

function MemberPurchases({memberId,name,onClose}:{memberId:string;name:string;onClose:()=>void}){
 const [page,setPage]=useState(1);
 const state=useData<{page:number;hasNext:boolean;items:MemberPurchase[]}>(`/admin/shop/members/${encodeURIComponent(memberId)}/purchases?page=${page}`);
 const data=state.data;
 return <ConfirmDialog title={name+' · AI 이용권 구매 이력'} onCancel={onClose}>
  <State {...state}/>
  {data&&<>{data.items.length?<ul className="editor">{data.items.map(order=><li key={order.id}>
   <strong>{order.name}</strong> · {order.subscription?'월 구독':'개별 구매'}
   <div>{purchaseTime.format(new Date(order.paidAt))} 결제 · {order.amount.toLocaleString('ko-KR')}원 · {order.quantity}장</div>
   <small>{order.statusLabel}{!!order.refundAmount&&` · 환불 금액 ${order.refundAmount.toLocaleString('ko-KR')}원`}</small>
  </li>)}</ul>:<EmptyState>이 회원의 AI 이용권 구매 이력이 없습니다.</EmptyState>}
  {(data.page>1||data.hasNext)&&<div className="actions"><button disabled={state.loading||data.page<=1} onClick={()=>setPage(data.page-1)}>이전</button>
   <span>{data.page}페이지</span><button disabled={state.loading||!data.hasNext} onClick={()=>setPage(data.page+1)}>다음</button></div>}</>}
  <DialogActions><button onClick={onClose}>닫기</button></DialogActions>
 </ConfirmDialog>;
}

export function SharedCreditsButton({memberId,name,balance,sources,canViewPurchases,canSend,onChanged}:{memberId:string;name:string;balance:number|null;sources?:{shop:number;admin:number}|null;canViewPurchases:boolean;canSend:boolean;onChanged:()=>void}){
 const [history,setHistory]=useState(false);
 const snackbar=useSnackbar();
 const [open,setOpen]=useState(false),[qty,setQty]=useState('1'),[days,setDays]=useState('30');
 const [reason,setReason]=useState(''),[key,setKey]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const valid=validCreditQuantity(Number(qty))&&validCreditReason(reason)&&Number.isInteger(Number(days))&&Number(days)>=1&&Number(days)<=365;
 async function submit(event:React.FormEvent){
  event.preventDefault();if(!valid||busy)return;setBusy(true);setError('');
  try{
   const r=await api<{message:string}>(`/admin/members/${encodeURIComponent(memberId)}/shared-ai-credits`,{requestId:key,quantity:Number(qty),reason:reason.trim(),validityDays:Number(days)});
   snackbar(r.message);setOpen(false);onChanged();
  }catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }
 return <div className="actions"><span><strong>총량 중 공용 {balance==null?'미집계':balance+'장'}</strong><br/><small>{sources?`상점 구매·구독 ${sources.shop}장 + 운영자 지급 ${sources.admin}장`:'출처별 잔액 미집계'}</small></span>
  {canViewPurchases&&<button type="button" onClick={()=>setHistory(true)}>상점 구매 이력</button>}
  {canViewPurchases&&history&&<MemberPurchases key={memberId} memberId={memberId} name={name} onClose={()=>setHistory(false)}/>}
  {canSend&&<button type="button" onClick={()=>{setKey(newRequestId());setQty('1');setDays('30');setReason('');setError('');setOpen(true);}}>공용 이용권 지급</button>}
  {open&&<ConfirmDialog title={name+' 사진·영상 공용 이용권 지급'} onCancel={()=>{if(!busy)setOpen(false);}}>
   <form className="editor" onSubmit={submit}>
    <p>사진과 영상에서 함께 사용하는 이용권입니다. 영상 편집 권한은 별도로 관리됩니다.</p>
    <p>현재 잔액 {balance==null?'미집계':balance+'장'}{balance!=null&&validCreditQuantity(Number(qty))&&` → 지급 후 ${balance+Number(qty)}장`}</p>
    <label>지급 수량(장)<input type="number" required min="0.5" max="100" step="0.5" value={qty} onChange={e=>setQty(e.target.value)} disabled={busy}/></label>
    <label>유효기간(일)<input type="number" required min="1" max="365" value={days} onChange={e=>setDays(e.target.value)} disabled={busy}/></label>
    <label>내부 지급 사유<textarea required minLength={5} maxLength={200} value={reason} onChange={e=>setReason(e.target.value)} disabled={busy}/></label>
    {error&&<p role="alert" className="error">{error}</p>}
    <DialogActions><button type="button" disabled={busy} onClick={()=>setOpen(false)}>취소</button><button type="submit" className="primary" disabled={!valid||busy}>{busy?'지급 중…':qty+'장 지급'}</button></DialogActions>
   </form></ConfirmDialog>}
 </div>;
}
