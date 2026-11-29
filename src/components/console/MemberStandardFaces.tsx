'use client';
import {useState} from 'react';
import {useData,State} from './ConsoleData';
import {EmptyState} from './EmptyState';
import {PhotoViewer} from './AiTrials';
import {TotalRow} from './TotalRow';
type Face={id:string;libraryId:string;createdAt:string;deletedAt:string|null;status:'applied'|'available'|'deleted';sourceCount:number;archived:boolean;appliedAt?:string|null;ready:boolean};
type Event={id:string;action:string;at:string;mediaId:string|null;operation:string|null};
export type StandardFaces={member:{id:string};items:Face[];total:number;page:number;pageSize:number;events:Event[];eventTotal:number;eventPage:number};
const date=(v:string|null)=>v?new Date(v).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'}):'–';
export const standardFacePhotoUrl=(member:string,media:string)=>`/api/v1/admin/members/${encodeURIComponent(member)}/standard-faces/${encodeURIComponent(media)}/file`;
export function standardFaceEventLabel(event:Pick<Event,'action'|'operation'>){if(event.action==='standard-face.archived')return '생성 이력 보관';if(event.action==='standard-face.applied')return event.operation==='generated'?'생성 후 자동 적용':'표준 얼굴 적용';if(event.action==='standard-face.deactivated')return '적용 해제';if(event.action==='standard-face.deleted')return event.operation==='deleted-active'?'이력 삭제 및 적용 해제':'이력 삭제';if(event.action==='standard-face.migrated')return '기존 이력 파일 분리';return event.action;}
function FaceThumbnail({url,label,onOpen}:{url:string;label:string;onOpen:()=>void}){const[failed,setFailed]=useState(false);return failed?<div className="ai-trial-gone">사진 파일 없음</div>:<button type="button" className="ai-trial-thumb standard-face-thumb" aria-label={label+' 크게 보기'} onClick={onOpen}>{/* eslint-disable-next-line @next/next/no-img-element -- authenticated operator route */}<img src={url} alt={label} loading="lazy" onError={()=>setFailed(true)}/><span className="standard-face-badge">STANDARD</span></button>;}
function Pages({label,page,total,size,busy,onChange}:{label:string;page:number;total:number;size:number;busy:boolean;onChange:(n:number)=>void}){return <div className="pager" aria-label={label}><span>총 {total.toLocaleString('ko-KR')}건</span><button type="button" disabled={busy||page<=1} onClick={()=>onChange(page-1)}>이전</button><span>{page} / {Math.max(1,Math.ceil(total/size))}</span><button type="button" disabled={busy||page*size>=total} onClick={()=>onChange(page+1)}>다음</button></div>;}
export function MemberStandardFaces({memberId}:{memberId:string}){
 const[page,setPage]=useState(1),[eventPage,setEventPage]=useState(1),[viewer,setViewer]=useState<number|null>(null);
 const state=useData<StandardFaces>(`/admin/members/${encodeURIComponent(memberId)}/standard-faces?page=${page}&eventPage=${eventPage}`),d=state.data;
 const photos=d?.items.filter(i=>i.ready).map(i=>({media:i.id,url:standardFacePhotoUrl(memberId,i.id),badge:'STANDARD' as const,label:`STANDARD · ${date(i.createdAt)}${i.status==='deleted'?' · 삭제됨':''}`}))||[];
 return <section className="standard-face-history"><div className="section-head"><h3>표준 얼굴 이력</h3><button type="button" disabled={state.loading} onClick={()=>{setViewer(null);state.reload();}}>새로고침</button></div><State {...state}/>{d&&<>
 <p className="muted">전체 {d.total}개 · 회원이 삭제한 이력도 표시합니다. 사진 파일은 보관 정책에 따라 정리될 수 있습니다.</p>
 {d.items.length?<div className="ai-trial-photos">{d.items.map(face=><figure className="ai-trial-photo" key={face.id} data-status={face.status}>{face.ready?<FaceThumbnail key={face.id} url={standardFacePhotoUrl(memberId,face.id)} label={'표준 얼굴 '+date(face.createdAt)} onOpen={()=>setViewer(photos.findIndex(p=>p.media===face.id))}/>:<div className="ai-trial-gone">사진 준비 안 됨</div>}<figcaption><strong>{face.status==='applied'?'현재 적용 중':face.status==='deleted'?'삭제됨':'보관 중'}</strong><span>생성 {date(face.createdAt)}</span><span>등록 사진 {face.sourceCount}장</span>{face.appliedAt&&<span>마지막 적용 {date(face.appliedAt)}</span>}{face.deletedAt&&<span>삭제 {date(face.deletedAt)}</span>}<small>{face.id}</small></figcaption></figure>)}</div>:<EmptyState>표준 얼굴 이력이 없습니다.</EmptyState>}
 <Pages label="표준 얼굴 페이지" page={page} total={d.total} size={d.pageSize} busy={state.loading} onChange={n=>{setViewer(null);setPage(n);}}/>
 <h4>변경 기록</h4><p className="muted">세부 변경 기록은 기록 기능 적용 이후부터 제공됩니다.</p>
 {d.events.length?<div className="table-wrap"><table><thead><tr><th>시각</th><th>변경 내용</th><th>표준 얼굴 ID</th></tr></thead><tbody><TotalRow count={d.eventTotal} cells={['','']}/>{d.events.map(event=><tr key={event.id}><td>{date(event.at)}</td><td>{standardFaceEventLabel(event)}</td><td className="standard-face-id">{event.mediaId||'–'}</td></tr>)}</tbody></table></div>:<EmptyState>변경 기록이 없습니다.</EmptyState>}
 <Pages label="변경 기록 페이지" page={eventPage} total={d.eventTotal} size={d.pageSize} busy={state.loading} onChange={setEventPage}/>
 </>}{viewer!==null&&viewer>=0&&photos[viewer]&&<PhotoViewer photos={photos} index={viewer} onIndex={setViewer} onClose={()=>setViewer(null)}/>}</section>;
}
