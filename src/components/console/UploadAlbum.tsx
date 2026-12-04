'use client';
import {useState} from 'react';
import {State,useData} from './ConsoleData';
import {ConfirmDialog} from './TypedConfirm';
import {EmptyState} from './EmptyState';

const tabs={all:'전체',member:'회원',guest:'비회원'};
type Tab=keyof typeof tabs;
type Photo={id:string;at:string;ownerId:string;nickname:string|null;trialId:string|null};
type Album={items:Photo[];counts:Record<Tab,number>;pageSize:number};
const time=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',hour:'2-digit',minute:'2-digit',hour12:false});
function imageUrl(p:Photo){
 const owner=encodeURIComponent(p.ownerId),id=encodeURIComponent(p.id);
 return '/api/v1/admin/'+(p.ownerId.startsWith('guest:')?'ai-trials/'+owner+'/media/':'members/'+owner+'/ai-history/media/')+id;
}
export function UploadAlbum(){
 const [tab,setTab]=useState<Tab>('all'),[page,setPage]=useState(1),[selected,select]=useState<Photo|null>(null);
 const state=useData<Album>(`/admin/uploads?tab=${tab}&page=${page}`),data=state.data;
 const groups=new Map<string,Photo[]>();
 for(const photo of data?.items??[]){
  const key=photo.trialId??photo.ownerId,group=groups.get(key);
  if(group)group.push(photo);else groups.set(key,[photo]);
 }
 const pages=data?Math.max(1,Math.ceil(data.counts[tab]/data.pageSize)):1;
 return <section className="upload-album">
  <div className="album-tabs" role="group" aria-label="업로드 당시 회원 구분">{(Object.keys(tabs) as Tab[]).map(key=><button key={key} aria-pressed={tab===key} onClick={()=>{setPage(1);setTab(key);}}>{tabs[key]} {data?.counts[key].toLocaleString()}</button>)}</div>
  <State {...state}/>
  {data&&groups.size===0&&<EmptyState>직접 올린 사진이 없습니다.</EmptyState>}
  {Array.from(groups,([key,photos])=><section key={key}><h2>{photos[0].trialId?'체험 '+key.replace(/^guest:/,'').slice(0,8):'회원 '+(photos[0].nickname||key)}</h2>
   <div className="album-grid">{photos.map(photo=><button key={photo.id} onClick={()=>select(photo)} aria-label={(photo.nickname||'비회원')+' 업로드 상세 '+time.format(new Date(photo.at))}>
    <img loading="lazy" src={imageUrl(photo)+'?view=thumbnail'} alt=""/><small>{photo.trialId?'비회원':'회원'} · {time.format(new Date(photo.at))}</small>
   </button>)}</div></section>)}
  {data&&pages>1&&<div className="actions"><button disabled={state.loading||page===1} onClick={()=>setPage(page-1)}>이전</button><span>{page} / {pages}</span><button disabled={state.loading||page>=pages} onClick={()=>setPage(page+1)}>다음</button></div>}
  {selected&&<ConfirmDialog title="업로드 상세" onCancel={()=>select(null)}>
   <img className="album-original" src={imageUrl(selected)} alt="업로드 원본"/>
   <dl className="album-fields"><dt>업로드 당시</dt><dd>{selected.trialId?'비회원':'회원'}</dd>
    {selected.trialId&&<><dt>체험 ID</dt><dd>{selected.trialId}</dd></>}
    {!selected.ownerId.startsWith('guest:')&&<><dt>연결 회원</dt><dd>{selected.nickname}<br/>{selected.ownerId}</dd></>}
    <dt>업로드 일시</dt><dd>{new Date(selected.at).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})}</dd></dl>
   <button onClick={()=>select(null)}>닫기</button>
  </ConfirmDialog>}
 </section>;
}
