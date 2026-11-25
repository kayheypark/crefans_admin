'use client';
// AI 가이드 질문 기록(2026-11-24 사용자 요청): guide.crefans.com 과 서비스 고객센터 AI 가이드에 들어온 질문과 답변. 서버
// /api/v1/admin/guide-advisor-logs(members.view + logs.view, 목록·상세 열람마다 감사 기록). 회원이면 그 회원의 AI 사진 기록(리플레이 포함),
// 비회원 체험이면 체험 히스토리, PostHog 세션이 있으면 리플레이로 잇는다. 기록은 기간 제한 없이 보관되고 회원 파기 때 함께 지워진다.
import {TotalRow} from './TotalRow';
import {useEffect,useRef,useState} from 'react';
import {useData,State} from './ConsoleData';
import {ConfirmDialog,DialogActions} from './TypedConfirm';
import {EmptyState} from './EmptyState';
import {MemberAiHistoryButton} from './MemberAiHistory';
import {TrialContent} from './AiTrials';

export type AdvisorResult='answered'|'not_found'|'blocked'|'refused'|'limited'|'error';
type Row={id:string;at:string;source:'guide'|'service';result:AdvisorResult;errorCode:string|null;question:string;memberId:string|null;memberName:string|null;guestId:string|null;clientKey:string|null;replay:boolean};
type List={items:Row[];total:number;page:number;pageSize:number};
export type AdvisorDetail={id:string;at:string;source:'guide'|'service';result:AdvisorResult;errorCode:string|null;question:string;answer:string|null;modelAnswer:string|null;
 sources:{title:string;section:string;url:string}[];durationMs:number|null;requestId:string|null;
 member:{id:string;nickname:string|null;enabled:boolean|null;exists:boolean}|null;guest:{id:string;trial:boolean}|null;
 replay:{sessionId:string;visitorId:string|null;url:string}|null;clientKey:string|null;sameBrowser:number};
export const RESULT_LABEL:Record<AdvisorResult,string>={answered:'답변',not_found:'근거 없음',blocked:'답변 교체(출력 검사)',refused:'질문 거절',limited:'횟수 제한',error:'오류'};
const CODE_LABEL:Record<string,string>={OUT_OF_SCOPE:'역할 변경·지침 요구',UNSAFE_INPUT:'유해 질문',PERSONAL_DATA:'개인정보 포함',DAILY_LIMIT:'하루 질문 한도',RATE_LIMITED:'요청 과다',ADVISOR_UNAVAILABLE:'답변 생성 실패',ADVISOR_TIMEOUT:'시간 초과'};
const SOURCE_LABEL={guide:'가이드',service:'서비스'} as const;
const date=(v:string)=>new Date(v).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'});
const shortGuest=(id:string)=>id.slice(6,14);
export const resultText=(r:{result:AdvisorResult;errorCode:string|null})=>RESULT_LABEL[r.result]+(r.errorCode?` · ${CODE_LABEL[r.errorCode]||r.errorCode}`:'');
export function asker(r:{memberId:string|null;memberName:string|null;guestId:string|null}){return r.memberId?`회원 ${r.memberName||r.memberId.slice(0,8)}`:r.guestId?`비회원 체험 ${shortGuest(r.guestId)}`:'비회원';}

function Detail({id,onSearch,onClose}:{id:string;onSearch:(q:string)=>void;onClose:()=>void}){
 const state=useData<AdvisorDetail>(`/admin/guide-advisor-logs/${encodeURIComponent(id)}`),d=state.data,[trial,setTrial]=useState(false),ref=useRef<HTMLElement>(null);
 useEffect(()=>{ref.current?.scrollIntoView({block:'start'});},[id]);
 return <section ref={ref} className="advisor-log-detail" aria-label="질문 상세">
  <div className="advisor-log-head"><h2>질문 상세</h2><button type="button" onClick={onClose}>닫기</button></div>
  {!d||d.id!==id?<State {...state}/>:<>
   <dl className="ai-trial-summary">
    <div><dt>시각</dt><dd>{date(d.at)} · {SOURCE_LABEL[d.source]}{d.durationMs!=null&&<span className="muted"> · {(d.durationMs/1000).toFixed(1)}초</span>}</dd></div>
    <div><dt>결과</dt><dd>{resultText(d)}</dd></div>
    <div><dt>질문자</dt><dd>{d.member?<>회원 {d.member.nickname||d.member.id}{d.member.exists?(d.member.enabled===false?' · 비활성':''):' · 삭제된 회원'} <code>{d.member.id}</code>{' '}{d.member.exists&&<MemberAiHistoryButton memberId={d.member.id} name={d.member.nickname||d.member.id}/>}{' '}<button type="button" onClick={()=>onSearch(d.member!.id)}>이 회원 질문 모두</button></>
     :d.guest?<>비회원 체험 <code>{d.guest.id}</code>{' '}{d.guest.trial?<button type="button" onClick={()=>setTrial(true)}>체험 히스토리</button>:<span className="muted">체험 동의 기록 없음</span>}{' '}<button type="button" onClick={()=>onSearch(d.guest!.id)}>이 체험 질문 모두</button></>
     :<span className="muted">{d.source==='guide'?'가이드는 로그인·체험 쿠키가 전달되지 않아 익명 브라우저로만 구분합니다.':'로그인·체험 기록 없는 방문자'}</span>}</dd></div>
    <div><dt>리플레이</dt><dd>{d.replay?<a href={d.replay.url} target="_blank" rel="noopener noreferrer" title={d.replay.sessionId}>PostHog 세션 열기</a>:'연결된 리플레이 없음'}</dd></div>
    <div><dt>같은 브라우저</dt><dd>{d.clientKey?<>질문 {d.sameBrowser}건 <button type="button" onClick={()=>onSearch(d.clientKey!)}>모두 보기</button></>:'익명 ID 없음(IP 기준 한도)'}</dd></div>
   </dl>
   <h3>질문</h3><p className="advisor-log-text">{d.question}</p>
   <h3>답변</h3>{d.answer!=null?<p className="advisor-log-text">{d.answer}</p>:<EmptyState>답변하지 않았습니다.</EmptyState>}
   {d.modelAnswer!=null&&<><h3>교체 전 모델 답변</h3><p className="muted">출력 검사(공급사·링크·개인정보·유해성)에 걸려 방문자에게는 고정 안내가 보였습니다.</p><p className="advisor-log-text">{d.modelAnswer}</p></>}
   {d.sources.length>0&&<><h3>근거 문서</h3><ul>{d.sources.map(s=><li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer">{s.title} › {s.section}</a></li>)}</ul></>}
   {trial&&d.guest&&<ConfirmDialog title={`체험 ${shortGuest(d.guest.id)} 히스토리`} onCancel={()=>setTrial(false)} className="ai-trial-dialog"><TrialContent id={d.guest.id} canComment={false}/><DialogActions><button type="button" onClick={()=>setTrial(false)}>닫기</button></DialogActions></ConfirmDialog>}
  </>}
 </section>;
}

export function GuideAdvisorLogs(){
 const [page,setPage]=useState(1),[draft,setDraft]=useState(''),[search,setSearch]=useState(''),[source,setSource]=useState(''),[result,setResult]=useState(''),[selected,setSelected]=useState<string|null>(null);
 const state=useData<List>(`/admin/guide-advisor-logs?${new URLSearchParams({page:String(page),...(search?{q:search}:{}),...(source?{source}:{}),...(result?{result}:{})})}`),d=state.data;
 const find=(value:string)=>{setDraft(value);setSearch(value.trim());setPage(1);};
 return <section className="advisor-logs">
  <p className="notice">guide.crefans.com 과 서비스 고객센터의 AI 가이드에 들어온 질문과 답변입니다(최신순). 회원·비회원 체험 연결은 서비스 화면에서 질문한 경우에만 됩니다. 목록과 상세를 열면 운영 감사 기록에 남습니다.</p>
  <form className="filters" onSubmit={e=>{e.preventDefault();find(draft);}}>
   <label>검색<input type="search" maxLength={100} placeholder="검색어 입력" aria-describedby="guide-search-hint" value={draft} onChange={e=>setDraft(e.target.value)}/><small className="field-hint" id="guide-search-hint">질문 내용, 회원 ID, 체험 번호(guest:…), PostHog 번호, 브라우저 ID로 검색할 수 있어요.</small></label>
   <label>출처<select value={source} onChange={e=>{setSource(e.target.value);setPage(1);}}><option value="">전체</option><option value="guide">가이드</option><option value="service">서비스</option></select></label>
   <label>결과<select value={result} onChange={e=>{setResult(e.target.value);setPage(1);}}><option value="">전체</option>{(Object.keys(RESULT_LABEL) as AdvisorResult[]).map(k=><option key={k} value={k}>{RESULT_LABEL[k]}</option>)}</select></label>
   <button type="submit">검색</button>{search&&<button type="button" onClick={()=>find('')}>전체 보기</button>}
  </form>
  <State {...state}/>{d&&<>{d.items.length?<div className="table-wrap"><table data-mobile-key="3"><thead><tr><th>시각</th><th>출처</th><th>질문자</th><th>질문</th><th>결과</th><th>관리</th></tr></thead>
   <tbody><TotalRow count={d.total}/>{d.items.map(r=><tr key={r.id} aria-selected={selected===r.id||undefined}><td>{date(r.at)}</td><td>{SOURCE_LABEL[r.source]}</td><td title={r.memberId||r.guestId||r.clientKey||''}>{asker(r)}</td>
    <td className="advisor-log-question">{r.question}</td><td><span className="advisor-log-result" data-result={r.result}>{resultText(r)}</span>{r.replay&&<small className="muted"> · 리플레이</small>}</td>
    <td><div className="actions"><button type="button" onClick={()=>setSelected(r.id)}>상세</button></div></td></tr>)}</tbody></table></div>:<EmptyState>{search||source||result?'조건에 맞는 질문이 없습니다.':'아직 질문 기록이 없습니다.'}</EmptyState>}
   <div className="pager"><span>총 {d.total.toLocaleString()}건</span><button type="button" disabled={state.loading||page<=1} onClick={()=>setPage(v=>v-1)}>이전</button><span>{page} / {Math.max(1,Math.ceil(d.total/d.pageSize))}</span><button type="button" disabled={state.loading||page*d.pageSize>=d.total} onClick={()=>setPage(v=>v+1)}>다음</button></div></>}
  {selected&&<Detail id={selected} onSearch={q=>{find(q);}} onClose={()=>setSelected(null)}/>}
 </section>;
}
