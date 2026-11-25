export function sepayBatchAlreadyCredited(
  order: { status: string; sepay_transaction_id: number | null } | null,
  transactionId: number,
): boolean {
  return order?.status === "paid" && order.sepay_transaction_id === transactionId;
}
