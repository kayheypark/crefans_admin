'use client';
// 회원 AI 사진 보관함(2026-11-24 사용자 요청): 회원이 '내 보관함'에 넣은 사진 전체 — 유지 중인 것과 회원이 지운 것('삭제됨', 소프트 삭제라
// 원본이 남음) — 을 분류·이름·업로드/보관/삭제 시각과 함께. 'AI 사진 기록' 대화상자에서 열며, 서버 /api/v1/admin/members/{id}/ai-library
// (members.view, 열람마다 admin.member_ai_library_viewed), 사진은 AI 사진 기록과 같은 .../ai-history/media/{mediaId}(열람마다 감사 기록).
import {useEffect,useMemo,useRef,useState} from 'react';
import {useData,State} from './ConsoleData';
import {EmptyState} from './EmptyState';
import {PhotoViewer} from './AiTrials';
import {ConfirmDialog,DialogActions} from './TypedConfirm';

export type MemberAiLibraryItem={id:string;category:string|null;title:string|null;status:'active'|'deleted';uploadedAt:string;savedAt:string|null;deletedAt:string|null;fileDeleted:boolean;aiGenerated:boolean;ready:boolean;sourceVideo?:'ready'|'processing'|'unavailable'|null};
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
 const tile=useRef<HTMLButtonElement>(null),player=useRef<HTMLVideoElement>(null);
 const [visible,setVisible]=useState(false),[frame,setFrame]=useState<string|null>(null),[failed,setFailed]=useState(false);
 useEffect(()=>{
  if(!tile.current)return;
  if(typeof IntersectionObserver==='undefined'){setVisible(true);return;}
  const observer=new IntersectionObserver(([entry])=>{if(entry.isIntersecting){observer.disconnect();setVisible(true);}});
  observer.observe(tile.current);
  return()=>observer.disconnect();
 },[]);
 useEffect(()=>{
  const video=player.current;if(!video)return;
  video.muted=true;
  void video.play().catch(()=>setFailed(true));
  const timeout=window.setTimeout(()=>setFailed(true),8000);
  return()=>{window.clearTimeout(timeout);video.pause();};
 },[visible,frame,failed]);
 function capture(video:HTMLVideoElement){
  if(video.readyState<2||!video.videoWidth||!video.videoHeight)return;
  try{
   const scale=Math.min(1,360/Math.max(video.videoWidth,video.videoHeight));
   const canvas=document.createElement('canvas');
   canvas.width=Math.max(1,Math.round(video.videoWidth*scale));
   canvas.height=Math.max(1,Math.round(video.videoHeight*scale));
   const context=canvas.getContext('2d');
   if(!context){setFailed(true);return;}
   context.drawImage(video,0,0,canvas.width,canvas.height);
   setFrame(canvas.toDataURL('image/jpeg',0.86));
  }catch{setFailed(true);}
 }
 return <button ref={tile} type="button" className="ai-trial-thumb ai-trial-gone ai-library-video-thumb" aria-label={`${label} 미리보기 재생`} onClick={onOpen}>
  {/* eslint-disable-next-line @next/next/no-img-element -- the frame is generated in the authenticated browser */}
  {frame?<img src={frame} alt=""/>:visible&&!failed&&<video ref={player} src={src} muted playsInline preload="auto" aria-hidden="true"
   onTimeUpdate={event=>{const video=event.currentTarget;const position=Number.isFinite(video.duration)?Math.min(.15,video.duration/2):.15;if(!video.paused&&video.currentTime>=position)capture(video);}}
   onEnded={event=>capture(event.currentTarget)} onError={()=>setFailed(true)}/>}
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
 const photos=useMemo(()=>d?items.filter(i=>!i.fileDeleted&&i.category!=='video').map(i=>({media:i.id,url:memberPhotoUrl(d.member.id,i.id),label:libraryCaption(i).join(' · ')})):[],[d,items]);
 if(!d)return <State {...state}/>;
 return <div className="ai-library">
  <p className="muted">전체 {d.counts.total}개 · 유지 중 {d.counts.active}개 · 삭제됨 {d.counts.deleted}개. 회원이 지운 파일도 원본이 남아 있으면 열 수 있습니다.{d.truncated&&` 최근 ${d.limit}개까지만 보여 줍니다.`}</p>
  <div className="ai-library-filters" role="group" aria-label="보관함 사진 상태">{FILTERS.map(([value,label])=><button key={value} type="button" className="chip" aria-pressed={filter===value} onClick={()=>{setFilter(value);setViewer(null);}}>{label}</button>)}</div>
  {items.length?<div className="ai-trial-photos">{items.map(i=>{const lines=libraryCaption(i),index=photos.findIndex(p=>p.media===i.id);
   // eslint-disable-next-line @next/next/no-img-element -- authenticated admin route, not an optimizable public image
   return <figure key={i.id} className="ai-trial-photo" data-status={i.status}>{i.category==='video'?(i.sourceVideo==='ready'?<VideoThumbnail key={d.member.id} src={memberVideoUrl(d.member.id,i.id)} label={lines[0]} onOpen={()=>setVideo(i)}/>:<div className="ai-trial-gone">{i.sourceVideo==='processing'?'동영상 준비 중':'원본 동영상 없음'}</div>):index<0?<div className="ai-trial-gone">원본 파일 정리됨</div>:<button type="button" className="ai-trial-thumb" aria-label={`${lines[0]} 크게 보기`} onClick={()=>setViewer(index)}><img src={memberPhotoUrl(d.member.id,i.id)} alt={lines[0]} loading="lazy"/></button>}
    <figcaption>{i.status==='deleted'&&<strong className="ai-library-deleted">삭제됨</strong>}{lines.map(line=><span key={line}>{line}</span>)}</figcaption>
    {i.sourceVideo==='ready'?<button type="button" onClick={()=>setVideo(i)}>원본 동영상 보기</button>
     :i.category!=='video'&&i.sourceVideo&&<span className="muted">{i.sourceVideo==='processing'?'동영상 준비 중':'원본 동영상 없음'}</span>}
   </figure>;})}</div>
   :<EmptyState>{filter==='all'?'보관함에 넣은 파일이 없습니다.':'해당하는 파일이 없습니다.'}</EmptyState>}
  {viewer!==null&&photos[viewer]&&<PhotoViewer photos={photos} index={viewer} onIndex={setViewer} onClose={()=>setViewer(null)}/>}
  {video&&<VideoViewer memberId={d.member.id} photo={video} onClose={()=>setVideo(null)}/>}
 </div>;
}

/** Opened on demand inside the AI photo record so the list is fetched (and audit-logged) only when an operator asks for it. */
export function MemberAiLibrarySection({memberId}:{memberId:string}){
 const [open,setOpen]=useState(false);
 return <section className="ai-library-section"><h3>AI 사진 보관함</h3>{open?<MemberAiLibraryContent memberId={memberId}/>:<button type="button" onClick={()=>setOpen(true)}>보관함 사진 보기</button>}</section>;
}
