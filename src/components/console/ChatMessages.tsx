'use client';
import {useState} from 'react';
import {api} from '@/lib/console-api';
import {useData,State} from './ConsoleData';
import {useConfirm} from './TypedConfirm';

// 2026-12-09 user decision: operators can look up anonymous creator chat messages and remove one (soft delete with a
// required internal reason, kept in moderation_actions) — the deletion/temporary-measure path for reported messages.
type ChatRow={id:string;creatorId:string;creatorName:string|null;nickname:string|null;isCreator:boolean;body:string;isPrivate:boolean;deleted:boolean;createdAt:string};
const kst=(iso:string)=>new Date(iso).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',hour12:false});
export function ChatPreview({message}:{message?:{body:string;nickname:string|null;is_creator?:boolean;is_deleted?:boolean}|null}){
 if(!message)return <span className="muted">메시지를 찾을 수 없음</span>;
 return <span>{message.is_creator?'[크리에이터] ':message.nickname?`[${message.nickname}] `:''}{message.body}{message.is_deleted&&<span className="muted"> (삭제됨)</span>}</span>;
}
export function removeChatMessage(id:string,reason:string){return api(`/admin/chat-messages/${encodeURIComponent(id)}/remove`,{reason});}
export function ChatMessages({canEdit}:{canEdit:boolean}){
 const [filters,setFilters]=useState({creatorId:'',nickname:'',search:''}),[applied,setApplied]=useState(filters);
 const query=new URLSearchParams(Object.entries(applied).filter(([,v])=>v.trim()).map(([k,v])=>[k,v.trim()])).toString();
 const state=useData<{items:ChatRow[]}>('/admin/chat-messages'+(query?'?'+query:''));
 return <section><h2>익명 채팅</h2>
  <form className="actions" onSubmit={e=>{e.preventDefault();setApplied(filters);}}>
   <input aria-label="크리에이터 ID" placeholder="크리에이터 ID" value={filters.creatorId} onChange={e=>setFilters({...filters,creatorId:e.target.value})}/>
   <input aria-label="익명 닉네임" placeholder="익명 닉네임" value={filters.nickname} onChange={e=>setFilters({...filters,nickname:e.target.value})}/>
   <input aria-label="내용 검색" placeholder="내용 검색" value={filters.search} onChange={e=>setFilters({...filters,search:e.target.value})}/>
   <button type="submit">조회</button>
  </form>
  <State {...state}/>
  {state.data&&(state.data.items.length?<div className="table-wrap"><table><thead><tr><th>시각</th><th>크리에이터</th><th>작성자</th><th>내용</th><th>상태</th>{canEdit&&<th>조치</th>}</tr></thead><tbody>{state.data.items.map(m=><tr key={m.id}>
   <td>{kst(m.createdAt)}</td><td>{m.creatorName||m.creatorId}</td><td>{m.isCreator?'크리에이터':<button type="button" className="post-preview-link" onClick={()=>{const next={creatorId:m.creatorId,nickname:m.nickname||'',search:''};setFilters(next);setApplied(next);}}>{m.nickname}</button>}</td>
   <td>{m.body}</td><td>{m.deleted?'삭제':m.isPrivate?'나만 보기':'공개'}</td>{canEdit&&<td>{m.deleted?'—':<RemoveChat id={m.id} reload={state.reload}/>}</td>}
  </tr>)}</tbody></table></div>:<p className="muted">메시지가 없습니다.</p>)}
 </section>;
}
function RemoveChat({id,reload}:{id:string;reload:()=>void}){
 const confirmAction=useConfirm(),[reason,setReason]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function remove(){if(!await confirmAction({title:'채팅 메시지 삭제',message:'메시지를 대화방에서 삭제할까요? 삭제 사유는 내부 기록으로 남습니다.',actionLabel:'삭제',danger:true}))return;setBusy(true);setError('');try{await removeChatMessage(id,reason);reload();}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 return <div className="actions"><input aria-label="삭제 사유" placeholder="삭제 사유" maxLength={500} value={reason} onChange={e=>setReason(e.target.value)}/><button disabled={busy||!reason.trim()} onClick={()=>void remove()}>삭제</button>{error&&<span role="alert" className="error">{error}</span>}</div>;
}
