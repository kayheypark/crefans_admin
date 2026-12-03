'use client';
import {useState} from 'react';
import {Bar,BarChart,CartesianGrid,ResponsiveContainer,Tooltip,XAxis,YAxis} from 'recharts';
import {State,useData} from './ConsoleData';

type Report={daily:{date:string;count:number}[];total:number;partial:boolean;cutoff:string};
const format=(n:number)=>n.toLocaleString('ko-KR')+'명';
const today=()=>new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Seoul'});

export function DailySignups(){
 const [days,setDays]=useState(30),[date,setDate]=useState(today);
 const state=useData<Report>(`/admin/daily-signups?date=${date}&days=${days}`);
 const report=state.data,last=report?.daily[report.daily.length-1];
 return <section className="signup-report" aria-labelledby="signup-report-title">
  <h2 id="signup-report-title">날짜별 회원가입</h2>
  <div className="dashboard-tools">
   <label>기준일 <input type="date" value={date} min="2000-01-01" max={today()} onChange={e=>{if(e.target.validity.valid&&e.target.value)setDate(e.target.value);}}/></label>
   <div className="period-pills" role="group" aria-label="회원가입 조회 기간">{[7,30,90].map(n=><button key={n} aria-pressed={days===n} onClick={()=>setDays(n)}>최근 {n}일</button>)}</div>
  </div>
  <State {...state}/>
  {report&&last&&<>
   <div className="signup-stats"><div><span>기간 가입</span><strong>{format(report.total)}</strong></div><div><span>{last.date} 가입</span><strong>{format(last.count)}</strong></div></div>
   <p className="dashboard-basis">{report.daily[0].date} ~ {last.date} · 한국 시간{report.partial&&' · 오늘 '+new Date(report.cutoff).toLocaleTimeString('ko-KR',{timeZone:'Asia/Seoul',hour:'2-digit',minute:'2-digit',hour12:false})+'까지 집계'}</p>
   <div className="trend-chart" role="img" aria-label="일별 가입자 수 막대그래프. 아래 표에서 날짜별 인원을 확인할 수 있습니다."><ResponsiveContainer width="100%" height="100%">
    <BarChart data={report.daily} accessibilityLayer margin={{top:12,right:8,left:0,bottom:0}}>
     <CartesianGrid vertical={false} stroke="var(--border)"/><XAxis dataKey="date" tickFormatter={v=>String(v).slice(5)} minTickGap={24} tick={{fontSize:11}}/><YAxis allowDecimals={false} width={36} domain={[0,(max:number)=>Math.max(1,max)]}/>
     <Tooltip formatter={v=>format(Number(v))}/><Bar name="신규 가입" dataKey="count" fill="var(--brand)" maxBarSize={32} radius={[3,3,0,0]} isAnimationActive={false}/>
    </BarChart>
   </ResponsiveContainer></div>
   <details className="dashboard-data"><summary>날짜별 가입자 수 보기</summary><div className="signup-rows"><table><caption className="sr-only">날짜별 신규 회원 수</caption><thead><tr><th>가입일</th><th className="number">가입자 수</th></tr></thead><tbody>{[...report.daily].reverse().map(row=><tr key={row.date}><td>{row.date}</td><td className="number">{format(row.count)}</td></tr>)}</tbody></table></div></details>
  </>}
 </section>;
}
