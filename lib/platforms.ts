import { SALLA_PLANS, SALLA_SAMPLE_PAYMENTS, type PaymentRow } from "./calc.ts";

/** Platform-specific bits of the calculator: plan picker, the "fill fees" button and the notes citing sources. */
export type Platform = {
  id: "salla" | "zid";
  name: string;
  plans: readonly { value: string; label: string }[];
  plansNote: string;
  samplePayments: PaymentRow[];
  /** how many leading payment rows the fill button sets fees for (used for the "filled" check and highlight) */
  fillRows: number;
  fillLabel: string;
  feesNote: string;
};

export const SALLA: Platform = {
  id: "salla",
  name: "سلة",
  plans: SALLA_PLANS,
  plansNote: "أسعار باقات سلة من صفحة الأسعار الرسمية (1 أكتوبر 2026) وقد تتغير. الاشتراك السنوي مقسوم على 12 شهراً.",
  samplePayments: SALLA_SAMPLE_PAYMENTS,
  fillRows: 2,
  fillLabel: "عبّئ برسوم سلة (مدى والبطاقات)",
  feesNote:
    "مدى: 1% + 1 ريال (مؤكد من سلة). البطاقات: مقال سلة يذكر 2% + 1 ولوحة التحكم تذكر 2.2% + 1، فالزر يستخدم 2.2% حتى لا يبالغ في ربحك. Apple Pay بنفس رسوم البطاقة المستخدمة. مراجعة: 1 أكتوبر 2026.",
};

/** Zid: payment fees from zid.sa/ar/solutions/payments, all three plan tabs read 29 Dec 2026 (before VAT):
 *   الانطلاقة  mada 1% + 1    · Visa/Mastercard 2.4% + 1    · Amex 3.4% + 1
 *   النمو      mada 1% + 1    · Visa/Mastercard 2.3% + 1    · Amex 3.3% + 1
 *   الاحترافية mada 1% + 0.75 · Visa/Mastercard 2.2% + 0.75 · Amex 3.2% + 0.75
 * The fourth rate is American Express, NOT instalments. The preset uses the entry paid plan.
 * Plans from zid.sa/ar/pricing screenshots (monthly + yearly views), 4 Oct 2026. Monthly equivalents;
 * the National Day "extra free year" promo is ignored. Pro (الاحترافية) is quote-only, so not listed. */
export const ZID_PLANS = [
  { value: "0", label: "البداية مجانية" },
  { value: "99", label: "الانطلاقة شهري 99" },
  { value: "82.5", label: "الانطلاقة سنوي (990 في السنة)" },
  { value: "299", label: "النمو شهري 299" },
  { value: "249.17", label: "النمو سنوي (2,990 في السنة)" },
] as const;

export const ZID_SAMPLE_PAYMENTS: PaymentRow[] = [
  { share: "55", pct: "1", fixed: "1" },
  { share: "40", pct: "2.4", fixed: "1" },
  { share: "0", pct: "0", fixed: "0" },
  { share: "0", pct: "0", fixed: "0" },
  { share: "5", pct: "0", fixed: "0" },
];

export const ZID: Platform = {
  id: "zid",
  name: "زد",
  plans: ZID_PLANS,
  plansNote: "أسعار باقات زد من صفحة الأسعار الرسمية (4 أكتوبر 2026) وقد تتغير مع العروض. الاشتراك السنوي مقسوم على 12 شهراً، وباقة الاحترافية بسعر حسب الطلب فأدخلها يدوياً.",
  samplePayments: ZID_SAMPLE_PAYMENTS,
  fillRows: 2,
  fillLabel: "عبّئ برسوم زد باي (مدى والبطاقات)",
  feesNote:
    "رسوم زد باي من صفحة حلول الدفع في زد لباقة الانطلاقة: مدى 1% + 1 ريال، والبطاقات 2.4% + 1، قبل الضريبة. لو باقتك النمو اكتب البطاقات 2.3% + 1، والاحترافية 2.2% + 0.75 (ومدى 1% + 0.75). Amex أعلى من البطاقات الثانية بـ 1%. Apple Pay حسب البطاقة المستخدمة. التقسيط برسوم عقدك مع شركة التقسيط. مراجعة: 29 ديسمبر 2026.",
};
