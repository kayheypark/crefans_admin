'use client';
// 2026-12-08 user request (크리에이터 가입 유도 집계): members who signed up after pressing "회원가입하고 보기" on a creator's post,
// per creator and per post (server admin/signup-attribution). The reward rule is not decided; this is the count it would use.
import {State,useData} from './ConsoleData';
import {EmptyState} from './EmptyState';
import {frontOrigin} from './AiPresets';

type Attribution={total:number;items:{authorId:string;name:string;signups:number;lastSignupAt:string;posts:{id:string;title:string;signups:number}[]}[]};
const day=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false});
export function SignupAttribution(){
 const state=useData<Attribution>('/admin/signup-attribution'),data=state.data;
 return <section className="signup-attribution">
  <p className="notice">비회원이 크리에이터 게시물에서 &quot;회원가입하고 보기&quot;를 누른 뒤 가입한 회원 수입니다(가입 직전 마지막으로 누른 게시물 기준). 탈퇴 후 정리된 회원은 빠집니다.</p>
  <State {...state}/>
  {data&&data.items.length===0&&<EmptyState>아직 게시물을 통해 가입한 회원이 없습니다.</EmptyState>}
  {data&&data.items.length>0&&<table><caption>합계 {data.total}명</caption><thead><tr><th>크리에이터</th><th>가입 수</th><th>마지막 가입</th><th>게시물별</th></tr></thead><tbody>
   {data.items.map(a=><tr key={a.authorId}><td><strong title={a.authorId}>{a.name||a.authorId.slice(0,8)}</strong></td><td>{a.signups}명</td><td>{day.format(new Date(a.lastSignupAt))}</td>
    <td>{a.posts.map(p=><div key={p.id}><a href={`${frontOrigin(window.location.hostname)}/service/post/${p.id}`} target="_blank" rel="noreferrer">{p.title||'(제목 없음)'}</a> {p.signups}명</div>)}</td></tr>)}
  </tbody></table>}
 </section>;
}
