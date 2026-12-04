'use client';
// 회원 AI 사진 기록(2026-11-24 사용자 요청: 'AI 체험관리' 히스토리처럼 특정 회원 — 크리에이터 여부 무관 — 이 올린 사진, AI로 만든 사진,
// 생성 성공·실패 이력을 시간순으로). 서버 /api/v1/admin/members/{id}/ai-history(members.view, 요청 문장은 logs.view도 필요,
// 열람마다 admin.member_ai_viewed; 회원 브라우저가 보고한 PostHog 리플레이 링크 replays 포함), 사진은 .../ai-history/media/{mediaId}(운영자 세션으로만 전송, 열람마다 admin.member_ai_media_viewed).
import {MemberStandardFaces} from './MemberStandardFaces';
import {useMemo,useState} from 'react';
import {useData,State} from './ConsoleData';
import {ConfirmDialog,DialogActions} from './TypedConfirm';
import {EmptyState} from './EmptyState';
import {Options,PhotoViewer,type Generation} from './AiTrials';

type Photo={standardFace?:boolean;id:string;at:string;deleted:boolean;ready:boolean};
export type MemberAiHistory={member:{id:string;nickname:string|null;enabled:boolean};promptVisible:boolean;limit:number;truncated:{uploads:boolean;results:boolean;generations:boolean};
 /** 2026-11-24: PostHog replays reported by the member's browser, oldest first. */replays?:{sessionId:string;at:string;url:string}[];
 uploads:(Photo&{results:string[]})[];results:(Photo&{sourceId:string|null;croppedFrom:string|null})[];generations:Generation[]};
const date=(v:string)=>new Date(v).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'});
export const memberPhotoUrl=(member:string,media:string)=>`/api/v1/admin/members/${encodeURIComponent(member)}/ai-history/media/${encodeURIComponent(media)}`;
/** Every viewable photo in history order (uploads, generation results, other results), once each, deleted ones skipped. */
export function memberPhotos(d:MemberAiHistory){
 const deleted=new Map([...d.uploads,...d.results].map(p=>[p.id,p.deleted] as const)),seen=new Set<string>(),list:{media:string;url:string;label:string;badge?:'STANDARD'}[]=[];
 const standard=new Set(d.results.filter(p=>p.standardFace).map(p=>p.id));
 const add=(media:string|null|undefined,label:string)=>{if(!media||seen.has(media)||deleted.get(media)!==false)return;seen.add(media);list.push({media,url:memberPhotoUrl(d.member.id,media),label,...(standard.has(media)?{badge:'STANDARD' as const}:{})});};
 for(const u of d.uploads)add(u.id,`올린 사진 · ${date(u.at)}`);
 for(const g of d.generations)add(g.resultId,'생성 결과');
 for(const r of d.results)add(r.id,`${r.croppedFrom?'자른 사진':'생성 결과'} · ${date(r.at)}`);
 return list;
}

function MemberAiContent({memberId}:{memberId:string}){
 const state=useData<MemberAiHistory>(`/admin/members/${encodeURIComponent(memberId)}/ai-history`),d=state.data;
 const photos=useMemo(()=>d?memberPhotos(d):[],[d]),[viewer,setViewer]=useState<number|null>(null);
 if(!d)return <State {...state}/>;
 const open=(media:string)=>{const i=photos.findIndex(p=>p.media===media);if(i>=0)setViewer(i);};
 const deleted=new Map([...d.uploads,...d.results].map(p=>[p.id,p.deleted] as const)),standard=new Set(d.results.filter(p=>p.standardFace).map(p=>p.id));
 // eslint-disable-next-line @next/next/no-img-element -- authenticated admin route, not an optimizable public image
 const thumb=(media:string,label:string)=><figure key={media} className="ai-trial-photo">{deleted.get(media)!==false?<div className="ai-trial-gone">{deleted.has(media)?'삭제됨':'목록 밖'}</div>:<button type="button" className="ai-trial-thumb standard-face-thumb" aria-label={`${label} 크게 보기`} onClick={()=>open(media)}><img src={memberPhotoUrl(d.member.id,media)} alt={label} loading="lazy"/>{standard.has(media)&&<span className="standard-face-badge">STANDARD</span>}</button>}<figcaption>{label}</figcaption></figure>;
 const cut=(on:boolean)=>on?<p className="muted">최근 {d.limit}개까지만 보여 줍니다.</p>:null;
 const shown=new Set(d.generations.map(g=>g.resultId)),extra=d.results.filter(r=>!shown.has(r.id));
 return <div className="ai-trial-detail"><MemberStandardFaces memberId={memberId}/>
  <p className="muted">회원 {d.member.nickname||d.member.id}{!d.member.enabled&&' · 비활성'} · 사진과 열람은 감사 기록에 남습니다.{!d.promptVisible&&' 요청 문장은 로그 조회 권한이 있어야 보입니다.'}</p>
  <dl className="ai-trial-summary"><div><dt>리플레이</dt><dd>{d.replays?.length?<span className="ai-trial-replays">{d.replays.map((r,i)=><a key={r.sessionId} href={r.url} target="_blank" rel="noopener noreferrer" title={r.sessionId}>PostHog {i+1} · {date(r.at)}</a>)}</span>:'연결된 리플레이 없음'}</dd></div></dl>
  <h3>올린 사진 {d.uploads.length}장</h3>{cut(d.truncated.uploads)}
  {d.uploads.length?<div className="ai-trial-photos">{d.uploads.map(u=>thumb(u.id,`올린 사진 · ${date(u.at)}${u.results.length?` · 결과 ${u.results.length}장`:''}`))}</div>:<EmptyState>올린 사진이 없습니다.</EmptyState>}
  <h3>생성 히스토리 {d.generations.length}회 (성공 {d.generations.filter(g=>g.outcome==='succeeded').length})</h3>{cut(d.truncated.generations)}
  {d.generations.length?<ol className="ai-trial-timeline">{d.generations.map((g,i)=><li key={g.requestId||i} data-outcome={g.outcome}>
   <div className="ai-trial-when"><strong>{i+1}. {g.outcome==='succeeded'?'성공':'실패'}</strong> {date(g.at)}{g.errorCode&&<span className="muted"> · {g.errorCode}</span>}</div>
   <Options g={g}/>
   {d.promptVisible&&g.prompt&&<p className="ai-trial-prompt">{g.prompt}</p>}
   {g.resultId&&<div className="ai-trial-photos">{thumb(g.resultId,'생성 결과')}</div>}
  </li>)}</ol>:<EmptyState>생성 기록이 없습니다.</EmptyState>}
  {extra.length>0&&<><h3>그 밖의 결과 사진 {extra.length}장</h3>{cut(d.truncated.results)}<p className="muted">자르기 결과이거나 요청 기록이 남지 않은 생성 결과입니다.</p><div className="ai-trial-photos">{extra.map(r=>thumb(r.id,`${r.croppedFrom?'자른 사진':'생성 결과'} · ${date(r.at)}`))}</div></>}
  {viewer!==null&&<PhotoViewer photos={photos} index={viewer} onIndex={setViewer} onClose={()=>setViewer(null)}/>}
 </div>;
}

export function MemberAiHistoryButton({memberId,name}:{memberId:string;name:string}){
 const [open,setOpen]=useState(false);
 return <><button type="button" className="member-history-button" onClick={()=>setOpen(true)}>AI 이용 기록</button>{open&&<ConfirmDialog title={`${name} AI 사진 기록`} onCancel={()=>setOpen(false)} className="ai-trial-dialog"><MemberAiContent memberId={memberId}/><DialogActions><button type="button" onClick={()=>setOpen(false)}>닫기</button></DialogActions></ConfirmDialog>}</>;
}
