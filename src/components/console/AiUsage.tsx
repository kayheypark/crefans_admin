type AiToday={day:string;requests:number;succeeded:number;failed:number;providerCalls:number;estimatedMilliUsd:number;averageSuccessMs:number|null};
export function AiUsage({data}:{data:AiToday}){
 const completed=data.succeeded+data.failed;
 const successRate=completed?(100*data.succeeded/completed).toLocaleString('ko-KR',{maximumFractionDigits:1})+'%':'—';
 const cost=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',minimumFractionDigits:3}).format(data.estimatedMilliUsd/1000);
 return <section className="ai-usage"><header><h2>AI 사진 편집</h2><time dateTime={data.day}>{data.day} · 한국 시간</time></header>
  <div className="metrics"><article><span>생성 요청</span><strong>{data.requests.toLocaleString()}<small>건</small></strong></article>
   <article><span>완료 건 성공률</span><strong>{successRate}</strong><small>성공 {data.succeeded.toLocaleString()} · 실패 {data.failed.toLocaleString()}</small></article>
   <article><span>성공 평균 소요 시간</span><strong>{data.averageSuccessMs===null?'—':(data.averageSuccessMs/1000).toLocaleString('ko-KR',{maximumFractionDigits:1})}{data.averageSuccessMs!==null&&<small>초</small>}</strong></article>
   <article><span>Seedream 예상 API 비용</span><strong>{cost}</strong><small>호출 시도 {data.providerCalls.toLocaleString()}회</small></article></div>
  <p className="muted">오늘 시작한 요청과 오늘 종료된 결과를 각각 집계합니다. 비용은 재시도·실패를 포함해 호출마다 이미지 1장 출력을 가정한 USD 예산 추정치입니다. 실제 청구액과 다를 수 있습니다.</p>
 </section>;
}
