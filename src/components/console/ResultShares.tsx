'use client';
import {useEffect,useState} from 'react';
import {useData,State} from './ConsoleData';
import {frontOrigin} from './AiPresets';
// 2026-12-06 user request ("운영콘솔에 공유 분석 있어야함. 결과 페이지 공유한 리스트들"): AI 결과 공유 링크(/r/<code>) 목록과
// 공유 경로·방문·전환. 사용자 결정: 콘텐츠 열람 권한(content.view), 2026-12-06 이전 링크는 사진 생성 시각을 "추정"으로 표시.
// Server: crefans_server src/platform/result-share-analytics.ts (GET /admin/result-shares).
type Counts={native:number;copy:number;kakao:number;download:number;friend:number;visit:number;trial:number;signup:number};
export type ResultShare={code:string;sharedAt:string;estimated:boolean;owner:{id:string;guest:boolean;name:string|null};presets:string[];campaign:string|null;counts:Counts;link:string;image:string;deleted?:boolean};
type ResultShareList={page:number;pageSize:number;total:number;totals:Counts;items:ResultShare[]};
export const SHARE_CHANNEL_LABELS:[keyof Counts,string][]=[['kakao','카카오톡'],['copy','링크 복사'],['native','기기 공유'],['download','사진 저장'],['friend','친구 보내기']];
const when=(v:string)=>new Date(v).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'});
const rate=(n:number,d:number)=>d?` (${Math.round(n/d*100)}%)`:'';
export function ResultShares(){
 const [page,setPage]=useState(1),[origin,setOrigin]=useState(''),state=useData<ResultShareList>('/admin/result-shares?page='+page);
 useEffect(()=>setOrigin(frontOrigin(location.hostname)),[]);
 const d=state.data,t=d?.totals;
 return <section className="result-shares">
  <p className="muted">AI 결과 공유 링크별 공유 경로·방문·전환입니다. 방문·체험·가입은 같은 브라우저 기준 링크당 1번(링크 주인·봇 제외), 체험·가입은 방문 뒤의 브라우저 기록이라 근사치입니다. 공유 경로는 2026-12-06 이후 누른 횟수부터 집계됩니다.</p>
  <State {...state}/>
  {d&&t&&<>
   <div className="metrics">{[['링크',d.total],['방문',t.visit],['체험 시작',t.trial],['가입',t.signup],...SHARE_CHANNEL_LABELS.map(([k,l])=>[l,t[k]] as [string,number])].map(([label,value])=><article key={label as string}><span>{label}</span><strong>{(value as number).toLocaleString()}<small>건</small></strong></article>)}</div>
   {d.items.length?<div className="table-wrap"><table><thead><tr><th>결과</th><th>공유한 사람</th><th>공유 시각</th><th>프리셋</th><th>공유 경로</th><th className="number">방문</th><th className="number">체험</th><th className="number">가입</th><th>링크</th></tr></thead><tbody>
    {d.items.map(r=><tr key={r.code}>
     {/* 2026-12-06 fix ("공유 분석에서 xbox 뜸"): the thumbnail comes from the console's own API (same origin, content.view);
         the service's public image refused other origins (CORP same-origin). Deleted photos show a label instead. */}
     {/* eslint-disable-next-line @next/next/no-img-element -- private console thumbnail, not optimisable by next/image */}
     <td>{r.deleted?<span className="result-share-thumb result-share-gone">삭제됨</span>:<img className="result-share-thumb" src={r.image} alt="" loading="lazy" width={56} height={56}/>}</td>
     <td>{r.owner.guest?'비회원':(r.owner.name||'(이름 없음)')}<br/><small>{r.owner.id}</small></td>
     <td>{when(r.sharedAt)}{r.estimated&&<><br/><small title="2026-12-06 이전 링크는 공유 시각이 없어 사진 생성 시각으로 표시합니다">추정(사진 생성 시각)</small></>}</td>
     <td>{r.presets.length?r.presets.map(p=>p.split('/').pop()).join(', '):'—'}{r.campaign&&<><br/><small>캠페인 {r.campaign}</small></>}</td>
     <td>{SHARE_CHANNEL_LABELS.filter(([k])=>r.counts[k]).map(([k,l])=>`${l} ${r.counts[k]}`).join(' · ')||'—'}</td>
     <td className="number">{r.counts.visit}</td><td className="number">{r.counts.trial}{rate(r.counts.trial,r.counts.visit)}</td><td className="number">{r.counts.signup}{rate(r.counts.signup,r.counts.visit)}</td>
     <td><a href={origin+r.link} target="_blank" rel="noreferrer">열기</a></td>
    </tr>)}
   </tbody></table></div>:<p>아직 공유 링크가 없습니다.</p>}
   <div className="pager"><span>총 {d.total.toLocaleString()}건</span><button disabled={page<=1} onClick={()=>setPage(page-1)}>이전</button><span>{page} / {Math.max(1,Math.ceil(d.total/d.pageSize))}</span><button disabled={page>=Math.ceil(d.total/d.pageSize)} onClick={()=>setPage(page+1)}>다음</button></div>
  </>}
 </section>;
}
