export type VietQrConfig = {
  bankId: string;
  accountNumber: string;
  accountName: string;
};

export function generateVietQRUrl(amount: number, reference: string, bank: VietQrConfig): string {
  const query = new URLSearchParams({
    amount: String(amount),
    addInfo: reference,
    accountName: bank.accountName,
  });
  return `https://img.vietqr.io/image/${encodeURIComponent(bank.bankId)}-${encodeURIComponent(bank.accountNumber)}-compact2.png?${query}`;
}
