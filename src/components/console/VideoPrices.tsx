'use client';
import {useState,type FormEvent} from 'react';
import {api} from '@/lib/console-api';
import {useData,State} from './ConsoleData';

const sizes=[480,720,1080] as const;
type Prices=Record<typeof sizes[number],number>;
const path='/admin/shop/video-prices';

export function VideoPrices({canUpdate}:{canUpdate:boolean}){
 const state=useData<Prices>(path);
 return <section><h2>영상 생성 가격</h2><p>영상 한 편에 차감할 이용권 수예요. 4초·5초·8초에 동일하게 적용해요.</p><State {...state}/>
  {state.data&&<PriceForm key={JSON.stringify(state.data)} current={state.data} canUpdate={canUpdate} reload={state.reload}/>}
 </section>;
}
function PriceForm({current,canUpdate,reload}:{current:Prices;canUpdate:boolean;reload:()=>void}){
 const [draft,setDraft]=useState(current),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function save(event:FormEvent){
  event.preventDefault();
  if(busy||!canUpdate)return;
  setBusy(true);setError('');
  try{await api(path,{prices:draft,previous:current},'PUT');reload();}
  catch(e){setError(e instanceof Error?e.message:'저장하지 못했어요.');}
  finally{setBusy(false);}
 }
 return <form onSubmit={save}><div className="form-grid">{sizes.map(size=><label key={size}>{size}p 이용권 수 (장)
  <input type="number" min={1} max={2147483647} step={1} required disabled={busy||!canUpdate} value={Number.isNaN(draft[size])?'':draft[size]} onChange={e=>setDraft({...draft,[size]:e.target.valueAsNumber})}/>
 </label>)}</div>{error&&<p role="alert">{error} <button type="button" onClick={reload}>새로고침</button></p>}
 {canUpdate&&<button className="primary" disabled={busy||sizes.every(size=>draft[size]===current[size])}>{busy?'저장 중…':'가격 저장'}</button>}</form>;
}
