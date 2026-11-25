import type {ReactNode} from 'react';

export function totalUnit(value:number|string|null|undefined,unit:string){
 if(value==null)return '—';
 return (typeof value==='string'&&/^-?\d+$/.test(value)?BigInt(value):Number(value)).toLocaleString('ko-KR')+unit;
}

export function TotalRow({count,cells=[]}:{count?:number;cells?:ReactNode[]}){
 return <tr className="table-total"><th scope="row">전체 합계{count!=null&&<small> {totalUnit(count,'건')}</small>}</th>{cells.map((cell,i)=><td key={i}>{cell}</td>)}</tr>;
}
