/**
 * cPoints sau đơn casting hoàn thành (đối tác được gán, trạng thái completed):
 * - Cơ sở: mỗi 10.000 VNĐ giá trị đơn (theo chào giá đã chốt) ≈ 1 điểm nền.
 * - Hệ số theo hạng tích lũy (lifetimeEarned): Thành viên & Bạc ×1, Vàng ×1.2, Bạch kim ×1.4
 *   — xem `LOYALTY_EARN_MULTIPLIER` và `pointsEarnedFromOrderVnd` trong `CPointsContext`.
 */
export const CPOINTS_VND_PER_BASE_POINT = 10_000;

export type LoyaltyTierKey = "member" | "silver" | "gold" | "platinum";

export const LOYALTY_TIER_ORDER: { key: LoyaltyTierKey; labelVi: string }[] = [
  { key: "member", labelVi: "Thành viên" },
  { key: "silver", labelVi: "Bạc" },
  { key: "gold", labelVi: "Vàng" },
  { key: "platinum", labelVi: "Bạch kim" },
];

/** Ngưỡng tích lũy cPoint (đổi điểm không làm giảm hạng). */
export const LOYALTY_TIER_THRESHOLDS: Record<LoyaltyTierKey, number> = {
  member: 0,
  silver: 200,
  gold: 600,
  platinum: 3000,
};

/** Hệ số khi hoàn thành đơn: Thành viên & Bạc = 1, Vàng = 1.2, Bạch kim = 1.4 */
export const LOYALTY_EARN_MULTIPLIER: Record<LoyaltyTierKey, number> = {
  member: 1,
  silver: 1,
  gold: 1.2,
  platinum: 1.4,
};

export function tierFromLifetimePoints(lifetimeEarned: number): LoyaltyTierKey {
  const pts = Math.max(0, Math.floor(lifetimeEarned));
  if (pts >= LOYALTY_TIER_THRESHOLDS.platinum) return "platinum";
  if (pts >= LOYALTY_TIER_THRESHOLDS.gold) return "gold";
  if (pts >= LOYALTY_TIER_THRESHOLDS.silver) return "silver";
  return "member";
}

export function pointsEarnedFromOrderVnd(amountVnd: number, tier: LoyaltyTierKey): number {
  const vnd = Math.max(0, Math.round(amountVnd));
  if (vnd < CPOINTS_VND_PER_BASE_POINT) return 0;
  const base = vnd / CPOINTS_VND_PER_BASE_POINT;
  const mult = LOYALTY_EARN_MULTIPLIER[tier];
  return Math.round(base * mult * 100) / 100;
}

export function pointsToNextTier(
  tier: LoyaltyTierKey,
  lifetimeEarned: number,
): { need: number; nextKey: LoyaltyTierKey; nextLabelVi: string } | null {
  const idx = LOYALTY_TIER_ORDER.findIndex((t) => t.key === tier);
  if (idx < 0 || idx >= LOYALTY_TIER_ORDER.length - 1) return null;
  const next = LOYALTY_TIER_ORDER[idx + 1];
  const threshold = LOYALTY_TIER_THRESHOLDS[next.key];
  const need = Math.max(0, Math.ceil(threshold - lifetimeEarned));
  return { need, nextKey: next.key, nextLabelVi: next.labelVi };
}

export function tierProgressRatio(tier: LoyaltyTierKey, lifetimeEarned: number): number {
  const next = pointsToNextTier(tier, lifetimeEarned);
  if (!next) return 1;
  const cur = LOYALTY_TIER_THRESHOLDS[tier];
  const span = LOYALTY_TIER_THRESHOLDS[next.nextKey] - cur;
  if (span <= 0) return 1;
  return Math.min(1, Math.max(0, (lifetimeEarned - cur) / span));
}

export function formatCPointsDisplay(points: number): string {
  const n = Math.max(0, points);
  if (Number.isInteger(n)) return String(n);
  return n.toFixed(1).replace(/\.0$/, "");
}
