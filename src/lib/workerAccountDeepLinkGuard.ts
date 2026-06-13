/** Khi mở app từ push casting — tránh `WorkerAccountDeepLink` ép sang tab Activity trùng luồng điều hướng push. */
let suppressUntilMs = 0;

export function suppressWorkerAccountNavToOrders(ms: number): void {
  suppressUntilMs = Date.now() + Math.max(0, ms);
}

export function shouldSuppressWorkerAccountNavToOrders(): boolean {
  return Date.now() < suppressUntilMs;
}
