'use client';
import {TotalRow,totalUnit} from './TotalRow';
import {createContext,useContext,useEffect,useRef,useState,useMemo} from 'react';
import {ConsoleIcon} from './ConsoleIcon';
import {useData,State,useMobileList} from './ConsoleData';
import {ConfirmDialog,DialogActions,useConfirm} from './TypedConfirm';
import {EmptyState} from './EmptyState';
import {api,ApiError} from '@/lib/console-api';
// 2026-11-20 user request: "AI 체험관리" — each signed-out AI photo trial: uploaded photos (the built-in sample marked as the sample),
// every generation with the presets used and its result photo, and whether a post followed. Server: crefans_server
// src/platform/admin-ai-trials.ts (members.view; prompts need logs.view; every detail and photo opened is audit-logged).
type TrialRow={/** 2026-11-22: starred by the signed-in operator. */favorite?:boolean;id:string;startedAt:string;lastActivityAt:string;uploads:number;sampleUploads:number;generated:number;succeeded:number;failed:number;posts:number;claimed:boolean;entry:string|null;/** 2026-11-23: first consent IP, else the trial's latest own IP. */ip?:string|null};
type TrialIp={ip:string;firstAt:string;lastAt:string;count:number};
type TrialList={sums?:Record<string,number>;items:TrialRow[];total:number;page:number;pageSize:number};
type Photo={id:string;at:string;deleted:boolean;ready:boolean};
export type Generation={at:string;outcome:'succeeded'|'failed';requestId:string|null;errorCode:string|null;resultId:string|null;detail:'available'|'expired';prompt?:string|null;
 options:{mode:string|null;kind:string|null;editKinds:string[]|null;targetGender:string|null;costumes:{id:string;name:string}[];backgroundId:string|null;presets:{kind:string;key:string}[];aspectRatio:string|null;generationMethod:string|null}|null};
type OfficialComment={id:string;body:string;at:string;hidden:boolean;by:{id:string;name:string|null}};
type TrialDetail={/** 2026-11-24: the official crefans account comments are written as; null = not set on the server. */officialAccount?:{name:string}|null;favorite?:boolean;id:string;startedAt:string;consents:{at:string;version:string|null}[];claimed:{at:string}|null;promptVisible:boolean;replays?:{sessionId:string;at:string;url:string}[];/** 2026-11-23: distinct IPs seen on the trial's own rows, newest first (max 20). */ips?:TrialIp[];entry?:{label:string;landingPath:string|null;at:string}|null;
 uploads:(Photo&{sample:boolean;sampleGender?:'female'|'male'|null;results:string[]})[];results:(Photo&{sourceId:string|null;croppedFrom:string|null})[];generations:Generation[];
 posts:{id:string;title:string;body:string;status:string;public:boolean;deleted:boolean;hidden:boolean;publishedAt:string|null;createdAt:string;mediaIds:string[];officialComments?:OfficialComment[]}[]};
export const uploadLabel=(u:{sample:boolean;sampleGender?:'female'|'male'|null})=>u.sample?`샘플 사진${u.sampleGender==='male'?' · 남성':u.sampleGender==='female'?' · 여성':''}`:'직접 올린 사진';
const date=(v:string|null)=>v?new Date(v).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'}):'없음';
const short=(id:string)=>id.slice(6,14);
const kinds:Record<string,string>={makeup:'메이크업',expression:'표정',pose:'포즈',camera:'구도',lens:'렌즈',body:'신체',background:'배경',outfit:'의상'};
const methods:Record<string,string>={fast:'빠른 생성',precise:'정밀 생성'};
const photoUrl=(trial:string,media:string)=>`/api/v1/admin/ai-trials/${encodeURIComponent(trial)}/media/${encodeURIComponent(media)}`;

// 2026-11-21 user request: AI photo reviews (stars, choice, words) in the same menu, next to the trial list.
export function AiTrials({canComment=false}:{canComment?:boolean}){
 const [view,setView]=useState<'trials'|'reviews'>('trials');
 return <>
  <div className="period-pills ai-trials-views" role="group" aria-label="AI 체험관리 보기"><button type="button" aria-pressed={view==='trials'} onClick={()=>setView('trials')}>체험 기록</button><button type="button" aria-pressed={view==='reviews'} onClick={()=>setView('reviews')}>리뷰</button></div>
  {view==="trials"?<TrialsView canComment={canComment}/>:<AiReviews/>}
 </>;
}

type ReviewRow={id:string;guest:boolean;userId:string;nickname:string|null;rating:number;sentiment:'good'|'bad'|'unsure';comment:string;rewardHearts:number;rewardTickets:number;/** 2026-11-23: true = sent with the preselected 5 stars + 좋아요 untouched; null = older rows. */defaultsKept?:boolean|null;createdAt:string};
type ReviewList={items:ReviewRow[];total:number;page:number;pageSize:number;summary:{count:number;hearts?:number;tickets?:number;averageRating:number;bySentiment:Record<'good'|'bad'|'unsure',number>}};
const sentimentLabel={good:'좋아요',bad:'별로예요',unsure:'잘 모르겠어요'} as const;
export const stars=(n:number)=>'★'.repeat(n)+'☆'.repeat(5-n);
function AiReviews(){
 const [page,setPage]=useState(1),[who,setWho]=useState(''),[sentiment,setSentiment]=useState(''),[rating,setRating]=useState('');
 const q=new URLSearchParams({page:String(page),...(who?{who}:{}),...(sentiment?{sentiment}:{}),...(rating?{rating}:{})});
 const state=useData<ReviewList>(`/admin/ai-photo-reviews?${q}`),d=state.data;
 const filter=(set:(v:string)=>void)=>(e:{target:{value:string}})=>{set(e.target.value);setPage(1);};
 return <section className="ai-reviews">
  <p className="notice">AI 사진을 한 번 이상 만든 사람이 다시 만들 때 하트 게임 대신 남긴 리뷰입니다. 회원은 하트 20개, 비회원은 체험 이용권 0.5장을 받습니다.</p>
  <div className="filters"><label>작성자<select value={who} onChange={filter(setWho)}><option value="">전체</option><option value="member">회원</option><option value="guest">비회원</option></select></label>
   <label>평가<select value={sentiment} onChange={filter(setSentiment)}><option value="">전체</option>{(['good','bad','unsure'] as const).map(k=><option key={k} value={k}>{sentimentLabel[k]}</option>)}</select></label>
   <label>별점<select value={rating} onChange={filter(setRating)}><option value="">전체</option>{[5,4,3,2,1].map(n=><option key={n} value={n}>{n}점</option>)}</select></label></div>
  <State {...state}/>{d&&<>
   <p className="ai-reviews-summary"><strong>평균 {d.summary.count?d.summary.averageRating.toFixed(1):'-'}</strong><span className="ai-reviews-stars" aria-hidden="true">{stars(Math.round(d.summary.averageRating))}</span><span className="muted">리뷰 {d.summary.count.toLocaleString()}개 · 좋아요 {d.summary.bySentiment.good} · 별로예요 {d.summary.bySentiment.bad} · 잘 모르겠어요 {d.summary.bySentiment.unsure}</span></p>
   {d.items.length?<div className="table-wrap"><table data-mobile-key="2"><thead><tr><th>작성</th><th>작성자</th><th>별점</th><th>평가</th><th>한마디</th><th>보상</th></tr></thead>
    <tbody><TotalRow count={d.total} cells={[null,totalUnit(d.summary.averageRating,"점"),null,null,totalUnit(d.summary.hearts,"하트")+" · "+totalUnit(d.summary.tickets,"장")]}/>{d.items.map(r=><tr key={r.id}><td>{date(r.createdAt)}</td><td>{r.guest?<span title={r.userId}>비회원 {short(r.userId)}</span>:<span title={r.userId}>{r.nickname||'회원'}</span>}</td>
     <td><span className="ai-reviews-stars" aria-label={`별 ${r.rating}개`}>{stars(r.rating)}</span></td><td><span className="ai-reviews-chip" data-kind={r.sentiment}>{sentimentLabel[r.sentiment]}</span>{r.defaultsKept&&<span className="muted" title="기본 선택(별 5개·좋아요)을 바꾸지 않고 보냄"> 기본값 그대로</span>}</td>
     <td className="ai-reviews-comment">{r.comment||<span className="muted">없음</span>}</td><td>{r.guest?(r.rewardTickets?`이용권 ${r.rewardTickets}장`:'한도 초과'):(r.rewardHearts?`하트 ${r.rewardHearts}개`:'한도 초과')}</td></tr>)}</tbody></table></div>:<EmptyState>아직 리뷰가 없습니다.</EmptyState>}
   <div className="pager"><span>총 {d.total.toLocaleString()}건</span><button type="button" disabled={state.loading||page<=1} onClick={()=>setPage(v=>v-1)}>이전</button><span>{page} / {Math.max(1,Math.ceil(d.total/d.pageSize))}</span><button type="button" disabled={state.loading||page*d.pageSize>=d.total} onClick={()=>setPage(v=>v+1)}>다음</button></div></>}
 </section>;
}

// 2026-11-22 user request: each signed-in operator stars trials (server keeps one list per operator) and can list only the stars.
function Star({id,on,onChange}:{id:string;on:boolean;onChange:()=>void}){
 const [busy,setBusy]=useState(false);
 return <button type="button" className="ai-trial-star" aria-pressed={on} disabled={busy} aria-label={on?'즐겨찾기 해제':'즐겨찾기'} title={on?'즐겨찾기 해제':'즐겨찾기'}
  onClick={async()=>{setBusy(true);try{await api(`/admin/ai-trials/${encodeURIComponent(id)}/favorite`,{favorite:!on});onChange();}catch{}finally{setBusy(false);}}}>{on?'★':'☆'}</button>;
}

function TrialMobileList({data,onOpen,onFavorite}:{data:TrialList;onOpen:(id:string)=>void;onFavorite:()=>void}){
 const {sums}=data;
 return <><p className="member-total">전체 합계 {totalUnit(data.total,'건')} · 업로드 {totalUnit(sums?.uploads,'장')} · 성공 {totalUnit(sums?.succeeded,'회')} · 실패 {totalUnit(sums?.failed,'회')} · 결과 {totalUnit(sums?.generated,'장')} · 게시 {totalUnit(sums?.posts,'건')}</p>
  <ul className="member-mobile-list trial-mobile-list">{data.items.map(r=><li key={r.id}>
   <div className="member-mobile-line">
    <Star id={r.id} on={!!r.favorite} onChange={onFavorite}/>
    <div className="member-identity"><strong title={r.id}>체험 {short(r.id)}</strong><small>{date(r.startedAt)} 시작</small></div>
    <button type="button" className="member-history-button" aria-label={`체험 ${short(r.id)} 히스토리`} onClick={()=>onOpen(r.id)}>히스토리</button>
   </div>
   <div className="member-balances">
    <div>업로드 {r.uploads}장{r.sampleUploads>0&&` (샘플 ${r.sampleUploads}장)`} · 생성 성공 {r.succeeded}회 · 실패 {r.failed}회</div>
    <div>결과 {r.generated}장 · 게시 {r.posts}건 · {r.claimed?'회원 연결됨':'회원 미연결'}</div>
    <div>유입 {r.entry||'기록 없음'} · IP {r.ip||'기록 없음'}</div>
    <div>마지막 활동 {date(r.lastActivityAt)}</div>
   </div>
  </li>)}</ul></>;
}

function TrialSwipeBody({children,onMove}:{children:React.ReactNode;onMove:(step:1|-1)=>void}){
 const start=useRef<{x:number;y:number;top:boolean;bottom:boolean}|null>(null);
 return <div className="trial-swipe-body" onTouchStart={e=>{
  start.current=null;
  if(e.touches.length!==1||(e.target as Element).closest('input,textarea,select,video,[role="dialog"].ai-trial-viewer')||!e.currentTarget.contains(e.target as Node))return;
  const el=e.currentTarget,t=e.touches[0];
  start.current={x:t.clientX,y:t.clientY,top:el.scrollTop<=1,bottom:el.scrollTop+el.clientHeight>=el.scrollHeight-1};
 }} onTouchCancel={()=>{start.current=null;}} onTouchEnd={e=>{
  const from=start.current;start.current=null;
  if(!from||e.touches.length||!e.changedTouches.length)return;
  const dx=e.changedTouches[0].clientX-from.x,dy=e.changedTouches[0].clientY-from.y;
  if(Math.abs(dy)<64||Math.abs(dy)<Math.abs(dx)*1.5)return;
  if(dy<0&&from.bottom)onMove(1);
  if(dy>0&&from.top)onMove(-1);
 }}>{children}</div>;
}

function TrialsView({canComment}:{canComment:boolean}){
 const mobile=useMobileList();
 const [page,setPage]=useState(1),[selected,setSelected]=useState<string|null>(null),[draft,setDraft]=useState(''),[search,setSearch]=useState(''),[starred,setStarred]=useState(false);
 // 2026-11-22 user request: find a trial by its id or a PostHog number (replay session or visitor/distinct_id) — server validates.
 // 2026-11-23 user request: also by an exact IP address (IPv4/IPv6).
 const state=useData<TrialList>(`/admin/ai-trials?totals=1&${new URLSearchParams({page:String(page),...(search?{q:search}:{}),...(starred?{favorites:'1'}:{})})}`),d=state.data;
 const [pending,setPending]=useState<{page:number;step:1|-1}|null>(null);
 const index=d?.items.findIndex(row=>row.id===selected)??-1;
 const canMove=(step:1|-1)=>!!d&&index>=0&&!pending&&!state.loading&&
  (step===1?index<d.items.length-1||page*d.pageSize<d.total:index>0||page>1);
 function move(step:1|-1){
  if(!d||!canMove(step))return;
  const neighbor=d.items[index+step];
  if(neighbor){setSelected(neighbor.id);return;}
  setPending({page:page+step,step});setPage(page+step);
 }
 useEffect(()=>{
  if(!pending||d?.page!==pending.page)return;
  const row=pending.step===1?d.items[0]:d.items[d.items.length-1];
  setSelected(row?.id??null);setPending(null);
 },[d,pending]);
 function closeHistory(){setPending(null);setSelected(null);state.reload();}
 const find=(value:string)=>{setSearch(value.trim());setPage(1);};
 return <section className="ai-trials">
  <div className="notice">
   <p>비회원 AI 사진 체험을 최근 시작한 순서로 표시합니다. 히스토리에서 업로드 사진, 생성 결과, 게시글을 확인할 수 있습니다. 히스토리와 사진 열람은 감사 기록에 남습니다. 유입 경로는 체험 동의 시 기록한 첫 방문 정보입니다.</p>
   <ul>
    <li><strong>사진</strong> — 비회원 소유의 업로드·결과 사진은 생성 후 10년이 지나야 미사용 파일 정리 대상이 됩니다. 파일 삭제가 활성화된 경우에만 실제로 삭제합니다. 운영자 한 명이라도 해당 체험을 즐겨찾기한 동안에는 회원 계정으로 연결된 뒤에도 해당 파일을 자동 정리에서 제외합니다.</li>
    <li><strong>게시글</strong> — 회원 계정에 연결되지 않은 게시글은 작성 후 10년이 지나면 삭제 상태로 표시합니다. 이때 사진 파일을 함께 삭제하지는 않습니다.</li>
    <li><strong>생성 요청 상세</strong> — 새로 저장하는 프롬프트·옵션의 만료일은 저장일로부터 10년입니다. 각 기록은 자체 만료일이 지나면 조회할 수 없으며 정리 작업에서 삭제됩니다.</li>
   </ul>
  </div>
  <form className="filters" onSubmit={e=>{e.preventDefault();find(draft);}}><label>검색<input type="search" maxLength={100} placeholder="체험 번호 또는 IP 주소" aria-describedby="trial-search-hint" value={draft} onChange={e=>setDraft(e.target.value)}/><small className="field-hint" id="trial-search-hint">체험 번호(guest:…), PostHog 세션·방문자 번호 또는 IP 주소로 검색할 수 있어요.</small></label><button type="submit">검색</button>{search&&<button type="button" onClick={()=>{setDraft('');find('');}}>전체 보기</button>}<button type="button" className="ai-trial-starred" aria-pressed={starred} onClick={()=>{setStarred(v=>!v);setPage(1);}}>{starred?'★ 즐겨찾기만':'☆ 즐겨찾기만'}</button></form>
  <State {...state}/>{d&&<>{d.items.length?mobile?<TrialMobileList data={d} onOpen={setSelected} onFavorite={state.reload}/>:<div className="table-wrap"><table><thead><tr><th>체험</th><th>시작</th><th>유입</th><th>IP</th><th>마지막 활동</th><th>올린 사진</th><th>생성 성공·실패</th><th>결과 사진</th><th>게시</th><th>가입 연결</th><th>관리</th></tr></thead>
   <tbody><TotalRow count={d.total} cells={[null,null,null,null,totalUnit(d.sums?.uploads,"장"),totalUnit(d.sums?.succeeded,"회")+" / "+totalUnit(d.sums?.failed,"회"),totalUnit(d.sums?.generated,"장"),totalUnit(d.sums?.posts,"건")]}/>{d.items.map(r=><tr key={r.id}>
    <td><Star id={r.id} on={!!r.favorite} onChange={state.reload}/> <strong title={r.id}>{short(r.id)}</strong></td><td>{date(r.startedAt)}</td><td className="ai-trial-entry">{r.entry||'기록 없음'}</td><td className="ai-trial-ip">{r.ip?<code>{r.ip}</code>:'기록 없음'}</td><td>{date(r.lastActivityAt)}</td>
    <td>{r.uploads}장{r.sampleUploads>0&&<small className="muted"> 샘플 {r.sampleUploads}</small>}</td>
    <td>{r.succeeded}회 · {r.failed}회</td><td>{r.generated}장</td>
    <td>{r.posts>0?`${r.posts}건`:'미게시'}</td><td>{r.claimed?'연결됨':'없음'}</td>
    <td><div className="actions"><button type="button" onClick={()=>setSelected(r.id)}>히스토리</button></div></td></tr>)}</tbody></table></div>:<EmptyState>{starred?'즐겨찾기한 체험이 없습니다.':search?'검색한 번호·IP의 체험이 없습니다.':'아직 체험 기록이 없습니다.'}</EmptyState>}
   <div className="pager"><span>총 {d.total.toLocaleString()}건</span><button type="button" disabled={state.loading||page<=1} onClick={()=>setPage(v=>v-1)}>이전</button><span>{page} / {Math.max(1,Math.ceil(d.total/d.pageSize))}</span><button type="button" disabled={state.loading||page*d.pageSize>=d.total} onClick={()=>setPage(v=>v+1)}>다음</button></div></>}
  {selected&&<ConfirmDialog title={`체험 ${short(selected)} 히스토리`} onCancel={closeHistory} className="ai-trial-dialog trial-session-dialog">
   <button type="button" className="log-detail-close" aria-label="체험 히스토리 닫기" onClick={closeHistory}><ConsoleIcon name="close"/></button>
   {mobile?<TrialSwipeBody key={selected} onMove={move}><TrialContent id={selected} canComment={canComment}/></TrialSwipeBody>:<TrialContent key={selected} id={selected} canComment={canComment}/>}
   <DialogActions>{mobile&&<>{pending&&state.error&&<button type="button" onClick={state.reload}>다시 시도</button>}
    <button type="button" disabled={!canMove(-1)} onClick={()=>move(-1)}>이전 체험</button>
    <button type="button" disabled={!canMove(1)} onClick={()=>move(1)}>다음 체험</button></>}
    <button type="button" onClick={closeHistory}>닫기</button></DialogActions>
  </ConfirmDialog>}
 </section>;
}

// 2026-11-20 user request: tapping a photo opens it full screen over the history dialog (it used to open a new tab).
// 2026-11-21 user request: the full-screen view moves to the previous/next photo by swiping (touch or mouse drag), a sideways
// trackpad/mouse scroll, ←/→ keys or the buttons. The order is the history's: uploads, generation results, other results, post photos
// (deleted photos skipped, each photo once).
type Viewer={media:string;url:string;label:string;badge?:'STANDARD'};
const ViewerContext=createContext<(media:string)=>void>(()=>{});
export function Thumb({trial,media,label,deleted,concealed=false}:{trial:string;media:string;label:string;deleted?:boolean;concealed?:boolean}){
 const open=useContext(ViewerContext),url=photoUrl(trial,media);
 // eslint-disable-next-line @next/next/no-img-element -- authenticated admin route, not an optimizable public image
 return <figure className="ai-trial-photo">{deleted?<div className="ai-trial-gone">삭제됨</div>:concealed?<button type="button" onClick={()=>open(media)}>사진 보기</button>:<button type="button" className="ai-trial-thumb" aria-label={`${label} 크게 보기`} onClick={()=>open(media)}><img src={url} alt={label} loading="lazy"/></button>}<figcaption>{label}</figcaption></figure>;
}
/** Slide index shown by a horizontal scroll-snap strip (each slide is one strip width). */
export function slideAt(scrollLeft:number,width:number,count:number){return width>0?Math.max(0,Math.min(count-1,Math.round(scrollLeft/width))):0;}
// 2026-11-21 user report "스와이프가 안 된다": the photos sit side by side in a native scroll-snap strip, so a finger, trackpad or
// shift+wheel drags the photo itself and it snaps to the previous/next one (the earlier version only switched on release).
export function PhotoViewer({photos,index,onIndex,onClose}:{photos:Viewer[];index:number;onIndex:(next:number)=>void;onClose:()=>void}){
 const close=useRef<HTMLButtonElement>(null),strip=useRef<HTMLDivElement>(null),shown=useRef(index),target=useRef<number|null>(null),photo=photos[index];
 // While a button/key scroll is animating, the passing positions must not change the photo back (target is cleared on arrival).
 const scrollTo=(i:number,smooth:boolean)=>{const el=strip.current;if(!el)return;target.current=smooth?i:null;if(smooth)window.setTimeout(()=>{if(target.current===i)target.current=null;},800);el.scrollTo({left:i*el.clientWidth,behavior:smooth?'smooth':'auto'});};
 const go=(step:number)=>{const next=index+step;if(step&&next>=0&&next<photos.length){shown.current=next;onIndex(next);scrollTo(next,true);}};
 useEffect(()=>{close.current?.focus({preventScroll:true});scrollTo(index,false);},[]);// eslint-disable-line react-hooks/exhaustive-deps
 useEffect(()=>{
  // Window capture runs before the dialog's own Escape handler, so Esc closes only the photo.
  const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();onClose();}else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();e.stopPropagation();go(e.key==='ArrowLeft'?-1:1);}};
  const resize=()=>scrollTo(shown.current,false);
  window.addEventListener('keydown',key,true);window.addEventListener('resize',resize);
  return()=>{window.removeEventListener('keydown',key,true);window.removeEventListener('resize',resize);};});
 if(!photo)return null;
 return <div className="ai-trial-viewer" role="dialog" aria-modal="true" aria-label={photo.label} aria-roledescription="사진 넘겨보기">
  {photo.badge&&<span className="standard-face-viewer-badge">{photo.badge}</span>}<button ref={close} type="button" className="ai-trial-viewer-close" aria-label="사진 닫기" onClick={onClose}><ConsoleIcon name="close"/></button>
  {photos.length>1&&<><button type="button" className="ai-trial-viewer-nav" data-side="prev" aria-label="이전 사진" disabled={index===0} onClick={()=>go(-1)}>‹</button><button type="button" className="ai-trial-viewer-nav" data-side="next" aria-label="다음 사진" disabled={index===photos.length-1} onClick={()=>go(1)}>›</button></>}
  <div ref={strip} className="ai-trial-viewer-strip" data-testid="ai-trial-viewer-strip" onScroll={e=>{const el=e.currentTarget;if(target.current!==null){if(Math.abs(el.scrollLeft-target.current*el.clientWidth)>2)return;target.current=null;}const i=slideAt(el.scrollLeft,el.clientWidth,photos.length);if(i!==shown.current){shown.current=i;onIndex(i);}}}
   onTouchStart={()=>{target.current=null;}} onWheel={()=>{target.current=null;}}>
   {photos.map((p,i)=><div key={p.media} className="ai-trial-viewer-slide" onClick={e=>{if(e.target===e.currentTarget)onClose();}}>
    {/* eslint-disable-next-line @next/next/no-img-element -- authenticated admin route */}
    <img src={p.url} alt={p.label} draggable={false} loading={Math.abs(i-index)<=1?'eager':'lazy'}/>
   </div>)}
  </div>
  <p><span>{photo.label}</span>{photos.length>1&&<span className="ai-trial-viewer-count" aria-live="polite"> · {index+1} / {photos.length}</span>}</p>
 </div>;
}

export function Options({g}:{g:Generation}){
 const o=g.options;if(!o)return <span className="muted">이 요청에서 확인할 수 있는 옵션 기록이 없습니다.</span>;
 const items:[string,string][]=[];
 if(o.costumes.length)items.push(['의상',o.costumes.map(c=>c.name).join(', ')]);
 if(o.backgroundId)items.push(['배경 ID',o.backgroundId]);
 for(const p of o.presets.filter(p=>p.kind!=='outfit'&&!(p.kind==='background'&&/^[0-9a-f]{6}$/.test(p.key))))items.push([kinds[p.kind]||p.kind,p.key]);
 if(o.editKinds?.length)items.push(['편집 항목',o.editKinds.join(', ')]);
 if(o.targetGender)items.push(['성별',o.targetGender]);
 if(o.generationMethod)items.push(['생성 방식',methods[o.generationMethod]||o.generationMethod]);
 if(o.aspectRatio)items.push(['비율',o.aspectRatio]);
 return items.length?<dl className="ai-trial-options">{items.map(([k,v],i)=><div key={k+i}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>:<span className="muted">고른 프리셋 없음</span>;
}

/** Every viewable photo of a trial in history order (uploads, generation results, other results, post photos), once each. */
export function trialPhotos(d:TrialDetail):Viewer[]{
 const deleted=new Map([...d.uploads.map(u=>[u.id,!!u.deleted] as const),...d.results.map(r=>[r.id,!!r.deleted] as const)]),seen=new Set<string>(),list:Viewer[]=[];
 const add=(media:string|null|undefined,label:string)=>{if(!media||seen.has(media)||deleted.get(media))return;seen.add(media);list.push({media,url:photoUrl(d.id,media),label});};
 for(const u of d.uploads)add(u.id,`${uploadLabel(u)} · ${date(u.at)}`);
 for(const g of d.generations)add(g.resultId,'생성 결과');
 for(const r of d.results)add(r.id,`${r.croppedFrom?'자른 사진':'생성 결과'} · ${date(r.at)}`);
 for(const p of d.posts)for(const m of p.mediaIds)add(m,'게시 사진');
 return list;
}
export function TrialIps({ips}:{ips?:TrialIp[]}){
 if(!ips?.length)return <>기록 없음</>;
 return <ul className="ai-trial-ips">{ips.map(x=><li key={x.ip}><code>{x.ip}</code> <span className="muted">{date(x.firstAt)}{x.lastAt!==x.firstAt&&` ~ ${date(x.lastAt)}`} · {x.count}건</span></li>)}</ul>;
}
export function TrialContent({id,canComment}:{id:string;canComment:boolean}){
 const [viewer,setViewer]=useState<number|null>(null);
 const state=useData<TrialDetail>(`/admin/ai-trials/${encodeURIComponent(id)}`),d=state.data;
 const photos=useMemo(()=>d?trialPhotos(d):[],[d]);
 if(!d)return <State {...state}/>;
 const resultDeleted=new Map(d.results.map(r=>[r.id,r.deleted]));
 const open=(media:string)=>{const i=photos.findIndex(p=>p.media===media);if(i>=0)setViewer(i);};
 return <ViewerContext.Provider value={open}><div className="ai-trial-detail">
  <dl className="ai-trial-summary">
   <div><dt>체험 ID</dt><dd><Star id={d.id} on={!!d.favorite} onChange={state.reload}/> <code>{d.id}</code></dd></div>
   <div><dt>동의</dt><dd>{d.consents.map(c=>`${date(c.at)}${c.version?` (${c.version})`:''}`).join(' / ')}</dd></div>
   <div><dt>유입 경로</dt><dd>{d.entry?<>{d.entry.label}{d.entry.landingPath&&<span className="muted"> · 첫 페이지 /{d.entry.landingPath.replace(/:/g,'/')}</span>}</>:'기록 없음(유입 기록 전 체험)'}</dd></div>
   <div><dt>IP</dt><dd><TrialIps ips={d.ips}/></dd></div>
   <div><dt>가입 연결</dt><dd>{d.claimed?date(d.claimed.at):'안 함'}</dd></div>
   <div><dt>리플레이</dt><dd>{d.replays?.length?<span className="ai-trial-replays">{d.replays.map((r,i)=><a key={r.sessionId} href={r.url} target="_blank" rel="noopener noreferrer" title={r.sessionId}>PostHog {i+1} · {date(r.at)}</a>)}</span>:'연결된 리플레이 없음'}</dd></div>
  </dl>
  <h3>올린 사진 {d.uploads.length}장</h3>
  {d.uploads.length?<div className="ai-trial-photos">{d.uploads.map(u=><Thumb key={u.id} trial={d.id} media={u.id} deleted={u.deleted} concealed={u.sample} label={`${uploadLabel(u)} · ${date(u.at)}`}/>)}</div>:<EmptyState>올린 사진이 없습니다.</EmptyState>}
  <h3>생성 히스토리 {d.generations.length}회 (성공 {d.generations.filter(g=>g.outcome==='succeeded').length})</h3>
  {d.generations.length?<ol className="ai-trial-timeline">{d.generations.map((g,i)=><li key={g.requestId||i} data-outcome={g.outcome}>
   <div className="ai-trial-when"><strong>{i+1}. {g.outcome==='succeeded'?'성공':'실패'}</strong> {date(g.at)}{g.errorCode&&<span className="muted"> · {g.errorCode}</span>}</div>
   <Options g={g}/>
   {d.promptVisible&&g.prompt&&<p className="ai-trial-prompt">{g.prompt}</p>}
   {g.resultId&&<div className="ai-trial-photos"><Thumb trial={d.id} media={g.resultId} deleted={resultDeleted.get(g.resultId)} label="생성 결과"/></div>}
  </li>)}</ol>:<EmptyState>생성 기록이 없습니다.</EmptyState>}
  {(()=>{const shown=new Set(d.generations.map(g=>g.resultId));const extra=d.results.filter(r=>!shown.has(r.id));return extra.length?<><h3>그 밖의 결과 사진 {extra.length}장</h3><p className="muted">자르기 결과이거나 요청 기록이 지난 생성 결과입니다.</p><div className="ai-trial-photos">{extra.map(r=><Thumb key={r.id} trial={d.id} media={r.id} deleted={r.deleted} label={`${r.croppedFrom?'자른 사진':'생성 결과'} · ${date(r.at)}`}/>)}</div></>:null;})()}
  <h3>게시글 {d.posts.length}건</h3>
  {d.posts.length?d.posts.map(p=><article key={p.id} className="ai-trial-post">
   <div className="ai-trial-when"><strong>{p.title||'(제목 없음)'}</strong> {date(p.publishedAt||p.createdAt)} · {p.deleted?'삭제':p.hidden?'운영 숨김':p.public?'공개':'비공개'}</div>
   <p>{p.body}</p>
   <div className="ai-trial-photos">{p.mediaIds.map(m=><Thumb key={m} trial={d.id} media={m} label="게시 사진"/>)}</div>
   <OfficialComments trial={d.id} post={p.id} account={d.officialAccount??null} comments={p.officialComments||[]} canComment={canComment&&!p.deleted} onChange={state.reload}/>
  </article>):<EmptyState>게시하지 않았습니다.</EmptyState>}
 </div>{viewer!==null&&<PhotoViewer photos={photos} index={viewer} onIndex={setViewer} onClose={()=>setViewer(null)}/>}</ViewerContext.Provider>;
}

// 2026-11-24 user request: operators comment on a trial's post as the official crefans account (server content.update; the
// post stays closed to member and visitor comments). Lists the official comments with the operator who wrote each, and deletes.
export function OfficialComments({trial,post,account,comments,canComment,onChange}:{trial:string;post:string;account:{name:string}|null;comments:OfficialComment[];canComment:boolean;onChange:()=>void}){
 const confirmAction=useConfirm(),[body,setBody]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const path=`/admin/ai-trials/${encodeURIComponent(trial)}/posts/${encodeURIComponent(post)}/official-comments`;
 const run=async(action:()=>Promise<unknown>)=>{setBusy(true);setError('');try{await action();onChange();return true;}catch(e){setError(e instanceof ApiError?e.message:'요청을 처리하지 못했습니다.');return false;}finally{setBusy(false);}};
 return <div className="ai-trial-official">
  <strong>공식 계정 댓글 {comments.length}개</strong>
  {comments.length>0&&<ul>{comments.map(c=><li key={c.id}><p>{c.body}</p><span className="muted">{date(c.at)} · 작성 운영자 {c.by.name||c.by.id}{c.hidden&&' · 운영 숨김'}</span>
   {canComment&&<button type="button" className="danger" disabled={busy} onClick={async()=>{if(await confirmAction({title:'공식 댓글 삭제',message:'이 공식 계정 댓글을 삭제할까요? 게시물에서 바로 사라집니다.',actionLabel:'삭제',danger:true}))await run(()=>api(`${path}/${encodeURIComponent(c.id)}`,undefined,'DELETE'));}}>삭제</button>}</li>)}</ul>}
  {!account?<p className="muted">공식 계정이 설정되지 않아 댓글을 쓸 수 없습니다(서버 CREFANS_OFFICIAL_ACCOUNT_ID).</p>
   :canComment?<form onSubmit={async e=>{e.preventDefault();const text=body.trim();if(!text||busy)return;if(await run(()=>api(path,{body:text})))setBody('');}}>
    <label><span>{account.name} 계정으로 댓글</span><textarea value={body} maxLength={2000} rows={2} placeholder="체험한 분에게 보이는 공식 댓글" onChange={e=>setBody(e.target.value)}/></label>
    <button type="submit" className="primary" disabled={busy||!body.trim()}>{busy?'등록 중…':'공식 계정으로 등록'}</button>
   </form>:null}
  {error&&<p role="alert" className="error">{error}</p>}
 </div>;
}
