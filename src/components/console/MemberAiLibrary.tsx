'use client';
// 회원 AI 사진 보관함(2026-11-24 사용자 요청): 회원이 '내 보관함'에 넣은 사진 전체 — 유지 중인 것과 회원이 지운 것('삭제됨', 소프트 삭제라
// 원본이 남음) — 을 분류·이름·업로드/보관/삭제 시각과 함께. 회원 리스트에서 열며, 서버 /api/v1/admin/members/{id}/ai-library
// (members.view, 열람마다 admin.member_ai_library_viewed), 사진은 AI 사진 기록과 같은 .../ai-history/media/{mediaId}(열람마다 감사 기록).
import {MemberStandardFaces} from './MemberStandardFaces';
import {useMemo,useState} from 'react';
import {useData,State} from './ConsoleData';
import {EmptyState} from './EmptyState';
import {PhotoViewer} from './AiTrials';
import {ConfirmDialog,DialogActions} from './TypedConfirm';

export type MemberAiLibraryItem={standardFace?:boolean;id:string;category:string|null;title:string|null;status:'active'|'deleted';uploadedAt:string;savedAt:string|null;deletedAt:string|null;fileDeleted:boolean;aiGenerated:boolean;ready:boolean;sourceVideo?:'ready'|'processing'|'unavailable'|null};
export type MemberAiLibrary={member:{id:string;nickname:string|null;enabled:boolean};limit:number;truncated:boolean;counts:{total:number;active:number;deleted:number};items:MemberAiLibraryItem[]};
// Same labels as the service (front lib/crefans/photo-library.ts); 구도·촬영 컨셉·메이크업·표정 are the categories before 2026-11-24.
export const LIBRARY_CATEGORY_LABELS:Record<string,string>={face:'내 얼굴',pose:'포즈',background:'배경',outfit:'옷',mirror:'거울샷',selfie:'셀카',back_view:'뒷모습',camera:'구도',lens:'촬영 컨셉',makeup:'메이크업',expression:'표정',video:'동영상'};
// Same photo route as MemberAiHistory.memberPhotoUrl (kept here to avoid a circular import).
const memberPhotoUrl=(member:string,media:string)=>`/api/v1/admin/members/${encodeURIComponent(member)}/ai-history/media/${encodeURIComponent(media)}`;
const memberVideoUrl=(member:string,media:string)=>`/api/v1/admin/members/${encodeURIComponent(member)}/ai-library/${encodeURIComponent(media)}/source-video`;
const date=(v:string|null)=>v?new Date(v).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'}):'기록 없음';
const FILTERS=[['all','전체'],['active','유지 중'],['deleted','삭제됨']] as const;

export function libraryCaption(i:MemberAiLibraryItem){
 const category=i.category?LIBRARY_CATEGORY_LABELS[i.category]||i.category:'분류 없음';
 return [`${category}${i.title?` · ${i.title}`:''}${i.aiGenerated?' · AI 결과':''}`,`업로드 ${date(i.uploadedAt)}`,`보관 ${date(i.savedAt)}`,...(i.status==='deleted'?[`삭제됨 · ${date(i.deletedAt)}`]:[]),...(i.fileDeleted?['원본 파일 정리됨']:[])];
}

function VideoThumbnail({src,label,onOpen}:{src:string;label:string;onOpen:()=>void}){
 const [failed,setFailed]=useState(false);
 return <button type="button" className="ai-trial-thumb ai-trial-gone ai-library-video-thumb" aria-label={`${label} 미리보기 재생`} onClick={onOpen}>
  {/* eslint-disable-next-line @next/next/no-img-element -- authenticated admin route */}
  {!failed&&<img src={`${src}/thumbnail`} alt="" loading="lazy" onError={()=>setFailed(true)}/>}
  <span className="ai-library-play" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="m9 5 11 7-11 7z"/></svg></span>
 </button>;
}

function VideoViewer({memberId,photo,onClose}:{memberId:string;photo:MemberAiLibraryItem;onClose:()=>void}){
 const [failed,setFailed]=useState(false);
 return <ConfirmDialog title="원본 동영상" onCancel={onClose} className="ai-trial-dialog">
  {failed?<p role="alert">동영상을 재생할 수 없습니다.</p>:<video className="ai-library-video" src={memberVideoUrl(memberId,photo.id)}
   controls playsInline preload="metadata" tabIndex={0} aria-label={photo.title||'원본 동영상'} onError={()=>setFailed(true)}/>}
  <DialogActions><button type="button" onClick={onClose}>닫기</button></DialogActions>
 </ConfirmDialog>;
}

export function MemberAiLibraryContent({memberId}:{memberId:string}){
 const state=useData<MemberAiLibrary>(`/admin/members/${encodeURIComponent(memberId)}/ai-library`),d=state.data;
 const [filter,setFilter]=useState<'all'|'active'|'deleted'>('all'),[viewer,setViewer]=useState<number|null>(null);
 const [video,setVideo]=useState<MemberAiLibraryItem|null>(null);
 const items=useMemo(()=>d?d.items.filter(i=>filter==='all'||i.status===filter):[],[d,filter]);
 const photos=useMemo(()=>d?items.filter(i=>!i.fileDeleted&&i.category!=='video').map(i=>({media:i.id,url:memberPhotoUrl(d.member.id,i.id),badge:i.standardFace?'STANDARD' as const:undefined,label:libraryCaption(i).join(' · ')})):[],[d,items]);
 if(!d)return <State {...state}/>;
 return <div className="ai-library"><MemberStandardFaces memberId={memberId}/><h3>보관함 파일</h3>
  <p className="muted">전체 {d.counts.total}개 · 유지 중 {d.counts.active}개 · 삭제됨 {d.counts.deleted}개. 회원이 지운 파일도 원본이 남아 있으면 열 수 있습니다.{d.truncated&&` 최근 ${d.limit}개까지만 보여 줍니다.`}</p>
  <div className="ai-library-filters" role="group" aria-label="보관함 사진 상태">{FILTERS.map(([value,label])=><button key={value} type="button" className="chip" aria-pressed={filter===value} onClick={()=>{setFilter(value);setViewer(null);}}>{label}</button>)}</div>
  {items.length?<div className="ai-trial-photos">{items.map(i=>{const lines=libraryCaption(i),index=photos.findIndex(p=>p.media===i.id);
   // eslint-disable-next-line @next/next/no-img-element -- authenticated admin route, not an optimizable public image
   return <figure key={i.id} className="ai-trial-photo" data-status={i.status}>{i.category==='video'?(i.sourceVideo==='ready'?<VideoThumbnail key={d.member.id} src={memberVideoUrl(d.member.id,i.id)} label={lines[0]} onOpen={()=>setVideo(i)}/>:<div className="ai-trial-gone">{i.sourceVideo==='processing'?'동영상 준비 중':'원본 동영상 없음'}</div>):index<0?<div className="ai-trial-gone">원본 파일 정리됨</div>:<button type="button" className="ai-trial-thumb standard-face-thumb" aria-label={`${lines[0]} 크게 보기`} onClick={()=>setViewer(index)}><img src={memberPhotoUrl(d.member.id,i.id)} alt={lines[0]} loading="lazy"/>{i.standardFace&&<span className="standard-face-badge">STANDARD</span>}</button>}
    <figcaption>{i.status==='deleted'&&<strong className="ai-library-deleted">삭제됨</strong>}{lines.map(line=><span key={line}>{line}</span>)}</figcaption>
    {i.sourceVideo==='ready'?<button type="button" onClick={()=>setVideo(i)}>원본 동영상 보기</button>
     :i.category!=='video'&&i.sourceVideo&&<span className="muted">{i.sourceVideo==='processing'?'동영상 준비 중':'원본 동영상 없음'}</span>}
   </figure>;})}</div>
   :<EmptyState>{filter==='all'?'보관함에 넣은 파일이 없습니다.':'해당하는 파일이 없습니다.'}</EmptyState>}
  {viewer!==null&&photos[viewer]&&<PhotoViewer photos={photos} index={viewer} onIndex={setViewer} onClose={()=>setViewer(null)}/>}
  {video&&<VideoViewer memberId={d.member.id} photo={video} onClose={()=>setVideo(null)}/>}
 </div>;
}

export function MemberAiLibraryButton({memberId,name}:{memberId:string;name:string}){
 const [open,setOpen]=useState(false);
 return <><button type="button" className="member-history-button" aria-label={name+' 보관함'} onClick={()=>setOpen(true)}>보관함</button>
  {open&&<ConfirmDialog title={name+' 보관함'} onCancel={()=>setOpen(false)} className="ai-trial-dialog">
   <MemberAiLibraryContent memberId={memberId}/>
   <DialogActions><button type="button" onClick={()=>setOpen(false)}>닫기</button></DialogActions>
  </ConfirmDialog>}</>;
}
