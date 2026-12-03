import { entries,id,record,type NormalizedSale } from "./contracts";

export function ebaySales(orders:Record<string,unknown>[]):NormalizedSale[] {
  return orders.filter(o=>o.orderPaymentStatus==="PAID"&&record(o.cancelStatus).cancelState!=="CANCELED").flatMap(order=>entries(order.lineItems).map(line=>({eventId:`${id(order.orderId)}:${id(line.lineItemId)}`,externalId:id(line.legacyItemId),sku:typeof line.sku==="string"?line.sku:undefined,amount:Number(record(line.discountedLineItemCost||line.lineItemCost).value),currency:id(record(line.discountedLineItemCost||line.lineItemCost).currency),quantity:Number(line.quantity),soldAt:id(order.creationDate)})));
}
export function etsySales(receipts:Record<string,unknown>[]):NormalizedSale[] {
  return receipts.filter(r=>r.is_paid===true&&r.status!=="canceled").flatMap(receipt=>entries(receipt.transactions).map(line=>{const money=record(line.price);return {eventId:`${id(receipt.receipt_id)}:${id(line.transaction_id)}`,externalId:id(line.listing_id),sku:typeof line.sku==="string"?line.sku:undefined,amount:Number(money.amount)/Number(money.divisor),currency:id(money.currency_code),quantity:Number(line.quantity),soldAt:new Date(Number(line.paid_timestamp||receipt.created_timestamp)*1000).toISOString()};}));
}
export function depopSales(orders:Record<string,unknown>[]):NormalizedSale[] {
  return orders.filter(o=>!["CANCELLED","REFUNDED"].includes(String(o.status))).flatMap(order=>entries(order.line_items).map(line=>({eventId:`${id(order.purchase_id)}:${id(line.purchase_item_id)}`,externalId:id(line.product_id),sku:typeof line.sku==="string"?line.sku:undefined,amount:Number(line.sold_price),currency:id(order.currency),soldAt:id(order.created_at),quantity:1})));
}
