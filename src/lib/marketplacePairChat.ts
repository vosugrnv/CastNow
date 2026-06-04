import type { MarketplaceBid, MarketplaceJob, MarketplaceMessage } from "../contexts/MarketplaceContext";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidCustomerUuid(s: string | undefined): boolean {
  const t = s?.trim();
  if (!t || t === "null" || t === "undefined") return false;
  return UUID_RE.test(t);
}

/** Chuẩn hóa SĐT để so khớp (bỏ ký tự không phải số, lấy 9 số cuối cho di động VN). */
export function normalizePhoneMatchKey(s: string | undefined): string {
  const d = (s ?? "").replace(/\D/g, "");
  if (d.length >= 9) return d.slice(-9);
  return d;
}

/**
 * Job thuộc khách đang xem: khớp customer_id UUID, hoặc (dữ liệu cũ) khớp tên / SĐT với profile.
 * Chỉ dùng tên & SĐT khi customer_id trên job không phải UUID hợp lệ (tránh “ăn” job người khác).
 */
export function jobBelongsToCustomer(
  job: MarketplaceJob,
  customerId: string,
  customerDisplayName?: string,
  customerPhone?: string,
): boolean {
  const raw = job.customerId?.trim();
  if (isValidCustomerUuid(raw) && raw === customerId) return true;
  const nm = customerDisplayName?.trim().toLowerCase();
  if (nm && job.customerName.trim().toLowerCase() === nm) {
    if (!isValidCustomerUuid(raw)) return true;
  }
  const pk = normalizePhoneMatchKey(customerPhone);
  const jk = normalizePhoneMatchKey(job.customerPhone);
  if (pk && jk && pk === jk && !isValidCustomerUuid(raw)) return true;
  return false;
}

/** Khóa gộp luồng chat theo khách (một đối tác ↔ một khách). */
export function customerThreadKeyFromJob(job: MarketplaceJob): string {
  const raw = job.customerId?.trim();
  if (isValidCustomerUuid(raw)) return `id:${raw}`;
  return `nm:${job.customerName.trim().toLowerCase()}`;
}

/** @deprecated Dùng customerThreadKeyFromJob */
export function customerPairKeyFromJob(job: MarketplaceJob): string {
  return customerThreadKeyFromJob(job);
}

export function workerRelatedToJob(job: MarketplaceJob, workerId: string, bids: MarketplaceBid[]): boolean {
  if (job.assignedWorkerId === workerId) return true;
  return bids.some((b) => b.jobId === job.id && b.workerId === workerId);
}

export function jobIdsForCustomerWorkerThread(
  jobs: MarketplaceJob[],
  bids: MarketplaceBid[],
  customerId: string,
  customerDisplayName: string | undefined,
  workerId: string,
  customerPhone?: string,
): Set<string> {
  const ids = new Set<string>();
  for (const j of jobs) {
    if (!jobBelongsToCustomer(j, customerId, customerDisplayName, customerPhone)) continue;
    if (!workerRelatedToJob(j, workerId, bids)) continue;
    ids.add(j.id);
  }
  return ids;
}

export function jobIdsForWorkerPartnerThread(
  jobs: MarketplaceJob[],
  bids: MarketplaceBid[],
  threadKey: string,
  workerId: string,
): Set<string> {
  const ids = new Set<string>();
  for (const j of jobs) {
    if (customerThreadKeyFromJob(j) !== threadKey) continue;
    if (!workerRelatedToJob(j, workerId, bids)) continue;
    ids.add(j.id);
  }
  return ids;
}

export function canonicalJobIdForCustomerWorker(
  jobs: MarketplaceJob[],
  bids: MarketplaceBid[],
  customerId: string,
  customerDisplayName: string | undefined,
  workerId: string,
  customerPhone?: string,
): string | null {
  const list = jobs.filter(
    (j) =>
      jobBelongsToCustomer(j, customerId, customerDisplayName, customerPhone) &&
      workerRelatedToJob(j, workerId, bids),
  );
  if (list.length === 0) return null;
  const sorted = [...list].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );
  return sorted[0]?.id ?? null;
}

export function canonicalJobIdForWorkerPartner(
  jobs: MarketplaceJob[],
  bids: MarketplaceBid[],
  threadKey: string,
  workerId: string,
): string | null {
  const list = jobs.filter(
    (j) => customerThreadKeyFromJob(j) === threadKey && workerRelatedToJob(j, workerId, bids),
  );
  if (list.length === 0) return null;
  const sorted = [...list].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );
  return sorted[0]?.id ?? null;
}

/** Khách ↔ đối tác: gộp mọi tin trên các job thuộc khách (theo UUID hoặc tên). */
export function messagesForCustomerWorkerThread(
  messages: MarketplaceMessage[],
  jobs: MarketplaceJob[],
  bids: MarketplaceBid[],
  customerId: string,
  customerDisplayName: string | undefined,
  workerId: string,
  customerPhone?: string,
): MarketplaceMessage[] {
  const ids = jobIdsForCustomerWorkerThread(
    jobs,
    bids,
    customerId,
    customerDisplayName,
    workerId,
    customerPhone,
  );
  return messages
    .filter((m) => m.workerId === workerId && ids.has(m.jobId))
    .slice()
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
}

/** Đối tác ↔ một khách (threadKey = customerThreadKeyFromJob). */
export function messagesForWorkerPartnerThread(
  messages: MarketplaceMessage[],
  jobs: MarketplaceJob[],
  bids: MarketplaceBid[],
  threadKey: string,
  workerId: string,
): MarketplaceMessage[] {
  const ids = jobIdsForWorkerPartnerThread(jobs, bids, threadKey, workerId);
  return messages
    .filter((m) => m.workerId === workerId && ids.has(m.jobId))
    .slice()
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
}

/** Tin từ khách sau mốc đọc (đối tác xem phòng chat). */
export function countCustomerMessagesUnreadForWorkerThread(
  messages: MarketplaceMessage[],
  jobs: MarketplaceJob[],
  bids: MarketplaceBid[],
  pairKey: string,
  workerId: string,
  readIso: string | undefined,
): number {
  const conv = messagesForWorkerPartnerThread(messages, jobs, bids, pairKey, workerId);
  const raw = readIso ? new Date(readIso).getTime() : Number.NEGATIVE_INFINITY;
  const watermarkMs = Number.isFinite(raw) ? raw : Number.NEGATIVE_INFINITY;
  let n = 0;
  for (const m of conv) {
    if (m.senderRole !== "customer") continue;
    const t = new Date(m.createdAt).getTime();
    if (t > watermarkMs) n += 1;
  }
  return n;
}

export function countWorkerMessagesUnreadForCustomerWorker(
  messages: MarketplaceMessage[],
  jobs: MarketplaceJob[],
  bids: MarketplaceBid[],
  customerId: string,
  customerDisplayName: string | undefined,
  workerId: string,
  readIso: string | undefined,
  customerPhone?: string,
): number {
  const conv = messagesForCustomerWorkerThread(
    messages,
    jobs,
    bids,
    customerId,
    customerDisplayName,
    workerId,
    customerPhone,
  );
  const raw = readIso ? new Date(readIso).getTime() : Number.NEGATIVE_INFINITY;
  const watermarkMs = Number.isFinite(raw) ? raw : Number.NEGATIVE_INFINITY;
  let n = 0;
  for (const m of conv) {
    if (m.senderRole !== "worker") continue;
    const t = new Date(m.createdAt).getTime();
    if (t > watermarkMs) n += 1;
  }
  return n;
}

/** @deprecated Dùng messagesForCustomerWorkerThread + jobBelongsToCustomer */
export function messagesForCustomerWorkerPair(
  messages: MarketplaceMessage[],
  jobs: MarketplaceJob[],
  bids: MarketplaceBid[],
  pairKey: string,
  workerId: string,
): MarketplaceMessage[] {
  const m = /^id:(.+)$/i.exec(pairKey);
  const customerId = m?.[1]?.trim() ?? "";
  if (!customerId) return [];
  return messagesForCustomerWorkerThread(messages, jobs, bids, customerId, undefined, workerId, undefined);
}

/** @deprecated Dùng canonicalJobIdForCustomerWorker — chỉ đúng khi pairKey = id:uuid */
export function canonicalJobIdForPair(
  jobs: MarketplaceJob[],
  bids: MarketplaceBid[],
  pairKey: string,
  workerId: string,
): string | null {
  const m = /^id:(.+)$/i.exec(pairKey);
  const customerId = m?.[1]?.trim() ?? "";
  if (!customerId) return canonicalJobIdForWorkerPartner(jobs, bids, pairKey, workerId);
  return canonicalJobIdForCustomerWorker(jobs, bids, customerId, undefined, workerId, undefined);
}

/** @deprecated Dùng countWorkerMessagesUnreadForCustomerWorker */
export function countWorkerMessagesUnreadForPair(
  messages: MarketplaceMessage[],
  jobs: MarketplaceJob[],
  bids: MarketplaceBid[],
  pairKey: string,
  workerId: string,
  readIso: string | undefined,
): number {
  const conv = messagesForCustomerWorkerPair(messages, jobs, bids, pairKey, workerId);
  const raw = readIso ? new Date(readIso).getTime() : Number.NEGATIVE_INFINITY;
  const watermarkMs = Number.isFinite(raw) ? raw : Number.NEGATIVE_INFINITY;
  let n = 0;
  for (const m of conv) {
    if (m.senderRole !== "worker") continue;
    const t = new Date(m.createdAt).getTime();
    if (t > watermarkMs) n += 1;
  }
  return n;
}

/** Lưu AsyncStorage: một mốc đọc cho cả luồng chat cặp khách–đối tác. */
export function partnerChatReadKey(customerId: string, workerId: string): string {
  return `${customerId.trim()}|${workerId.trim()}`;
}
