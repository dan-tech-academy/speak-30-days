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
  // The square code alone: the VietQR screen draws it in a square tile and shows the amount and note beside it
  return `https://img.vietqr.io/image/${encodeURIComponent(bank.bankId)}-${encodeURIComponent(bank.accountNumber)}-qr_only.png?${query}`;
}
