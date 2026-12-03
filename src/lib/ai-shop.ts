// AI 이용권 상품 규칙 (2026-11-16). 서버 feat/ai-subscription 검증과 같은 규칙: 1회 단가(결제금액÷수량)는 원 단위 정수이고
// 98원 미만이면 PRICE_BELOW_COST.
export const MIN_UNIT_PRICE=98;
export const MAX_PACK_VALIDITY_DAYS=90;
// 구버전 API가 요구하는 호환값. 실제 사용 기한은 결제 회차의 다음 결제 시각이다.
export const LEGACY_SUBSCRIPTION_DAYS=30;
export const SUBSCRIPTION_PERIOD='결제일부터 다음 결제 시각 전까지';
export type ShopKind='pack'|'subscription';
export const KIND_LABELS:Record<ShopKind,string>={pack:'개별 구매',subscription:'월 구독'};

export function orderSourceLabel(order:{subscription:boolean;method:string;environment:string;amount:number}):string{
 if(order.method==='admin_grant'||order.environment==='admin')return '운영 지급';
 if(order.subscription)return KIND_LABELS.subscription;
 return order.amount>0?KIND_LABELS.pack:'무상 지급';
}

/** 1회 단가와 경고. 수량·금액이 아직 비었으면 둘 다 null. */
export function unitPriceCheck(amount:number,quantity:number):{unitPrice:number|null;warning:string|null}{
 if(!(amount>0)||!(quantity>0))return {unitPrice:null,warning:null};
 const unitPrice=amount/quantity;
 if(!Number.isSafeInteger(unitPrice))return {unitPrice,warning:'1회 단가가 원 단위 정수가 되도록 결제금액과 수량을 맞춰 주세요.'};
 if(unitPrice<MIN_UNIT_PRICE)return {unitPrice,warning:`1회 단가는 원가 하한 ${MIN_UNIT_PRICE}원 이상이어야 합니다.`};
 return {unitPrice,warning:null};
}
