import { num } from "./calc.ts";

/** Instalment (Tabby / Tamara) fees on one order. Rates come from the merchant's own contract, before VAT. */
export type Contract = { pct: string; fixed: string };

export const VAT = 0.15;
/** Round to the nearest halala (toFixed first, so 1.005 × 100 = 100.49999… still rounds up). */
export const r2 = (x: number) => Math.round(+(x * 100).toFixed(6)) / 100;

export type OrderFees = { order: number; commission: number; fixed: number; vat: number; total: number; net: number; share: number };

/** Each line is rounded to the halala and the totals add up the rounded lines, so the receipt always sums. */
export function orderFees(order: string | number, c: Contract, vatOn = true): OrderFees {
  const o = r2(typeof order === "number" ? Math.max(order, 0) : num(order));
  if (o === 0) return { order: 0, commission: 0, fixed: 0, vat: 0, total: 0, net: 0, share: 0 };
  const commission = r2((o * Math.min(num(c.pct), 100)) / 100);
  const fixed = r2(num(c.fixed));
  const vat = vatOn ? r2((commission + fixed) * VAT) : 0;
  const total = r2(commission + fixed + vat);
  return { order: o, commission, fixed, vat, total, net: r2(o - total), share: (total / o) * 100 };
}

/** Selling price that leaves `target` after the fees: (target + fixed × v) ÷ (1 − pct × v). null = impossible. */
export function priceForNet(target: string, c: Contract, vatOn = true): number | null {
  const t = num(target);
  if (t === 0) return 0;
  const v = vatOn ? 1 + VAT : 1;
  const k = 1 - (Math.min(num(c.pct), 100) / 100) * v;
  return k > 1e-9 ? r2((t + num(c.fixed) * v) / k) : null;
}

/** Order value at which two contracts cost the same (null when one is cheaper at every value). */
export function equalAt(a: Contract, b: Contract): number | null {
  const dp = (num(a.pct) - num(b.pct)) / 100;
  if (Math.abs(dp) < 1e-9) return null;
  const x = (num(b.fixed) - num(a.fixed)) / dp;
  return x > 0 ? r2(x) : null;
}

/**
 * Tabby payout fee, per payout and not per order (docs.tabby.ai settlement reports + tabby.ai payout cycles, checked
 * 29 Dec 2026): 6 + VAT; 25 + VAT on the Fixed cycle when the payout after deductions is below 2,500; not charged
 * while a reserve period is active. The Flexible cycle holds the money until it reaches 2,500.
 */
export type Cycle = "fixed" | "flexible";
export const PAYOUT_MIN = 2500;
export function tabbyPayout(amount: string, cycle: Cycle, reserve = false): { status: "empty" | "held" | "paid"; fee: number; vat: number; received: number } {
  const a = r2(num(amount));
  if (a === 0) return { status: "empty", fee: 0, vat: 0, received: 0 };
  if (cycle === "flexible" && a < PAYOUT_MIN) return { status: "held", fee: 0, vat: 0, received: 0 };
  const fee = reserve ? 0 : a < PAYOUT_MIN ? 25 : 6;
  const vat = r2(fee * VAT);
  return { status: "paid", fee, vat, received: r2(a - fee - vat) };
}
