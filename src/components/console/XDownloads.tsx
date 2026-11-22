'use client';
import {useState} from 'react';
import {useData,State} from './ConsoleData';
import {EmptyState} from './EmptyState';
// 2026-11-22 user request: the dev console shows the X posts saved by /x-down on the devbox 2TB disk. Server: crefans_server
// src/platform/admin-x-downloads.ts (members.view, only when X_DOWN_DIR is set). NSFW photos stay blurred until clicked.
type Media={file:string;type:string;nsfw:boolean;score:number|null};
type Post={postId:string;postUrl:string;author:string;createdAt:string|null;downloadedAt:string;nsfw:boolean;media:Media[]};
type List={enabled:boolean;folders:string[];folder?:string;items:Post[];total:number;page:number;pageSize:number;counts:{all:number;nsfw:number}};
const fileUrl=(folder:string,file:string)=>`/api/v1/admin/x-downloads/${encodeURIComponent(folder)}/${encodeURIComponent(file)}`;
const date=(v:string|null)=>v?new Date(v).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'}):'-';
const folderLabel=(f:string)=>f==='liked'?'좋아요':/^\d{8}$/.test(f)?`${f.slice(0,4)}-${f.slice(4,6)}-${f.slice(6)}`:f;

export function XDownloads(){
 const [folder,setFolder]=useState(''),[nsfw,setNsfw]=useState(''),[page,setPage]=useState(1),[shown,setShown]=useState<Set<string>>(new Set());
 const q=new URLSearchParams({page:String(page),...(folder?{folder}:{}),...(nsfw?{nsfw}:{})});
 const state=useData<List>(`/admin/x-downloads?${q}`),d=state.data;
 const pick=(set:(v:string)=>void)=>(e:{target:{value:string}})=>{set(e.target.value);setPage(1);};
 return <section className="x-downloads">
  <p className="notice">개발 PC 2TB 디스크(/data/x-down)에 /x-down 으로 받은 X 게시물입니다. NSFW는 X의 민감 표시나 사진 판별 결과이며, 누르기 전까지 흐리게 보입니다. 다른 사람의 사진이므로 참고용으로만 씁니다.</p>
  <State {...state}/>{d&&!d.enabled&&<EmptyState>이 서버에서는 X 다운로드 보기가 꺼져 있습니다(개발 서버 전용).</EmptyState>}
  {d?.enabled&&<>
   <div className="filters"><label>폴더<select value={d.folder||''} onChange={pick(setFolder)}>{d.folders.map(f=><option key={f} value={f}>{folderLabel(f)}</option>)}</select></label>
    <label>NSFW<select value={nsfw} onChange={pick(setNsfw)}><option value="">전체 {d.counts.all}</option><option value="only">NSFW만 {d.counts.nsfw}</option><option value="hide">NSFW 제외 {d.counts.all-d.counts.nsfw}</option></select></label></div>
   {d.items.length?<ul className="x-downloads-grid">{d.items.map(p=><li key={p.postId} data-nsfw={p.nsfw||undefined}>
    <div className="x-downloads-media">{p.media.map(m=>{const key=p.postId+m.file,blur=m.nsfw&&!shown.has(key);return <button key={m.file} type="button" className="x-downloads-thumb" data-blur={blur||undefined} aria-label={blur?'NSFW 사진 보기':m.file} onClick={()=>setShown(s=>new Set(s).add(key))}>
     {m.type==='photo'?/* eslint-disable-next-line @next/next/no-img-element -- admin-only streamed file */<img src={fileUrl(d.folder||'',m.file)} alt="" loading="lazy"/>:<video src={fileUrl(d.folder||'',m.file)} preload="metadata" muted controls={!blur}/>}
     {m.nsfw&&<span className="x-downloads-badge">NSFW{m.score!==null?` ${Math.round(m.score*100)}`:''}</span>}</button>;})}</div>
    <div className="x-downloads-meta"><a href={p.postUrl} target="_blank" rel="noopener noreferrer">@{p.author}</a><span className="muted">게시 {date(p.createdAt)} · 받음 {date(p.downloadedAt)}</span></div>
   </li>)}</ul>:<EmptyState>받은 게시물이 없습니다.</EmptyState>}
   <div className="pager"><span>총 {d.total.toLocaleString()}개 게시물</span><button type="button" disabled={state.loading||page<=1} onClick={()=>setPage(v=>v-1)}>이전</button><span>{page} / {Math.max(1,Math.ceil(d.total/d.pageSize))}</span><button type="button" disabled={state.loading||page*d.pageSize>=d.total} onClick={()=>setPage(v=>v+1)}>다음</button></div>
  </>}
 </section>;
}
