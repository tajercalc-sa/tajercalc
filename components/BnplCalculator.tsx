"use client";

import { useEffect, useMemo, useState } from "react";
import { num } from "@/lib/calc";
import { equalAt, orderFees, priceForNet, tabbyPayout, PAYOUT_MIN, type Contract, type Cycle } from "@/lib/bnpl";
import { load, readHash } from "@/lib/state";
import { SITE } from "@/lib/site";
import { useTweened } from "@/lib/motion";
import { box, Calculator, Field, Section, type CalculatorPreset } from "./Calculator";
import { useToast } from "./ui/Toast";

const CUR = "ر.س";
const QUICK = ["100", "300", "500", "1000", "2000"];
const KEY = "tajer-bnpl:v1";
const nf2 = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const nf = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

const SAR = ({ v, minus }: { v: number; minus?: boolean }) => (
  <span className="tabular whitespace-nowrap">
    <span className="num">{(minus && v > 0) || v < 0 ? "−" : ""}{nf2.format(Math.abs(v))}</span> {CUR}
  </span>
);

type State = {
  order: string; a: Contract; vatOn: boolean; mada: Contract;
  nameA: string; nameB: string; b: Contract; target: string; payout: string; cycle: Cycle; reserve: boolean;
};
const START: State = {
  order: "500", a: { pct: "6", fixed: "1" }, vatOn: true, mada: { pct: "1", fixed: "1" },
  nameA: "", nameB: "", b: { pct: "", fixed: "" }, target: "500", payout: "2000", cycle: "fixed", reserve: false,
};

/** Old or hand-edited storage: keep only short strings in known fields. */
function parse(raw: string | null): State | null {
  if (!raw) return null;
  try {
    const o = JSON.parse(raw);
    const s = (v: unknown, d: string) => (typeof v === "string" && v.length <= 30 ? v : d);
    const c = (v: Partial<Contract> | undefined, d: Contract) => ({ pct: s(v?.pct, d.pct), fixed: s(v?.fixed, d.fixed) });
    return {
      order: s(o.order, START.order), a: c(o.a, START.a), vatOn: o.vatOn !== false, mada: c(o.mada, START.mada),
      nameA: s(o.nameA, ""), nameB: s(o.nameB, ""), b: c(o.b, START.b),
      target: s(o.target, START.target), payout: s(o.payout, START.payout), cycle: o.cycle === "flexible" ? "flexible" : "fixed", reserve: o.reserve === true,
    };
  } catch { return null; }
}

const btn = "rounded-lg border px-4 py-2.5 text-sm font-medium transition duration-200 ease-out active:scale-[.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

export function BnplCalculator({ monthly }: { monthly: CalculatorPreset }) {
  const [s, setS] = useState<State>(START);
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [editMada, setEditMada] = useState(false);
  const [monthlyUsed, setMonthlyUsed] = useState(false); // mounted on first open, then kept so its numbers survive closing
  const toast = useToast();
  const set = <K extends keyof State>(k: K, v: State[K]) => setS((x) => ({ ...x, [k]: v }));
  const flip = (k: string) => setOpen((o) => ({ ...o, [k]: !o[k] }));

  useEffect(() => {
    // A shared link to the monthly calculator opens it with the sender's contract; then this visitor's own
    // numbers; then a contract saved by the page's previous version.
    const link = readHash();
    let mine: State | null = null;
    try { mine = parse(localStorage.getItem(KEY)); } catch { /* storage blocked */ }
    const old = link?.inp ?? (mine ? null : load(monthly.storageKey)?.inp);
    const next = mine ?? START;
    if (old) setS({ ...next, a: { pct: old.payments[2].pct, fixed: old.payments[2].fixed }, vatOn: num(old.feeVat) > 0 });
    else setS(next);
    if (link) { setMonthlyUsed(true); setOpen({ monthly: true }); }
    setReady(true);
  }, [monthly.storageKey]);

  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => {
      try {
        const j = JSON.stringify(s);
        if (j === JSON.stringify(START)) localStorage.removeItem(KEY); else localStorage.setItem(KEY, j);
      } catch { /* storage blocked */ }
    }, 400);
    return () => clearTimeout(t);
  }, [ready, s]);

  const f = orderFees(s.order, s.a, s.vatOn);
  const mada = orderFees(s.order, s.mada, s.vatOn);
  const extra = f.total - mada.total;
  const shown = useTweened(f.net);
  const loss = f.net < 0;

  const hasB = s.b.pct !== "" || s.b.fixed !== "";
  const fb = orderFees(s.order, s.b, s.vatOn);
  const nA = s.nameA.trim() || "العرض الأول";
  const nB = s.nameB.trim() || "العرض الثاني";
  const eq = hasB ? equalAt(s.a, s.b) : null;
  const gap = f.total - fb.total;
  const lowPct = num(s.a.pct) < num(s.b.pct) ? nA : nB;

  const price = priceForNet(s.target, s.a, s.vatOn);
  const pay = tabbyPayout(s.payout, s.cycle, s.reserve);

  const vat = s.vatOn ? "15" : "0";
  const preset = useMemo<CalculatorPreset>(() => ({
    ...monthly,
    inputs: {
      ...monthly.inputs, feeVat: vat,
      payments: monthly.inputs!.payments!.map((r, i) => (i === 2 ? { ...r, pct: s.a.pct, fixed: s.a.fixed } : r)),
    },
  }), [monthly, s.a.pct, s.a.fixed, vat]);

  const pct = nf.format(num(s.a.pct)), fix = nf.format(num(s.a.fixed));
  const url = `${SITE.url}/bnpl-calculator/`;
  const text = [
    `رسوم التقسيط على طلب بـ ${nf2.format(f.order)} ريال`,
    `النسبة ${pct}% + ${fix} ريال${s.vatOn ? " + ضريبة 15% على الرسوم" : ""}`,
    `إجمالي الرسوم: ${nf2.format(f.total)} ريال (${nf.format(f.share)}%)`,
    `المتبقي للتاجر: ${nf2.format(f.net)} ريال`,
    `احسب رسوم عقدك: ${url}`,
  ].join("\n");
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); toast.show("تم نسخ النتيجة"); }
    catch { toast.show("ما قدرنا ننسخ تلقائياً. جرّب زر واتساب", { kind: "error" }); }
  };

  const segs = [
    { k: "net", label: "لك", v: Math.max(f.net, 0), c: "var(--color-accent)" },
    { k: "fee", label: "رسوم", v: f.commission + f.fixed, c: "var(--c2)" },
    { k: "vat", label: "ضريبة", v: f.vat, c: "var(--c4)" },
  ].filter((x) => x.v > 0);
  const segSum = segs.reduce((t, x) => t + x.v, 0);

  return (
    <div className="space-y-3">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:items-start">
        {/* ───── inputs ───── */}
        <section aria-label="بيانات الطلب والعقد" className="min-w-0 rounded-2xl bg-surface p-4 sm:p-6">
          <Field label="قيمة الطلب" suffix={CUR} value={s.order} onChange={(v) => set("order", v)} />
          <div role="group" aria-label="مبالغ سريعة" className="mt-2 grid grid-cols-5 gap-1.5">
            {QUICK.map((q) => {
              const on = num(s.order) === Number(q);
              return (
                <button key={q} type="button" aria-pressed={on} onClick={() => set("order", q)}
                  className={`min-w-0 rounded-lg border py-2.5 text-sm tabular transition duration-200 ease-out active:scale-95
                    focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent
                    ${on ? "border-accent bg-accent/10 font-bold text-accent" : "border-line text-muted hover:border-ink hover:text-ink"}`}>{q}</button>
              );
            })}
          </div>
          <div className="mt-4 grid grid-cols-2 items-end gap-3">
            <Field label="نسبة العمولة في عقدك" suffix="%" value={s.a.pct} onChange={(v) => set("a", { ...s.a, pct: v })} />
            <Field label="الرسم الثابت لكل طلب" suffix={CUR} value={s.a.fixed} onChange={(v) => set("a", { ...s.a, fixed: v })} />
          </div>
          <p className="mt-2 text-xs leading-relaxed text-muted">
            6% + 1 ريال مثال افتراضي، مو نسبة تابي أو تمارا الرسمية. اكتب الأرقام اللي في عقدك قبل الضريبة.
          </p>
          <label className="mt-3 flex cursor-pointer items-center justify-between gap-3 text-sm text-ink">
            <span className="min-w-0">أضف ضريبة 15% على الرسوم</span>
            <input type="checkbox" role="switch" checked={s.vatOn} onChange={(e) => set("vatOn", e.target.checked)}
              className="relative h-6 w-11 shrink-0 cursor-pointer appearance-none rounded-full bg-line transition-colors
                before:absolute before:top-0.5 before:right-0.5 before:size-5 before:rounded-full before:bg-white before:shadow before:transition-transform
                checked:bg-accent checked:before:-translate-x-5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent" />
          </label>
        </section>

        {/* ───── result ───── */}
        <section aria-label="النتيجة" className="min-w-0">
          <div className="receipt rounded-t-2xl px-5 pb-5 pt-5 sm:px-6">
            <h2 className="text-base font-bold">{loss ? "الرسوم أكبر من قيمة الطلب" : "يبقى لك بعد رسوم التقسيط"}</h2>
            <p data-testid="bnpl-net" data-value={nf2.format(f.net)} aria-live="polite" aria-label={`${nf2.format(f.net)} ريال`}
              className={`mt-1 text-[2.5rem] font-bold leading-tight sm:text-5xl ${loss ? "text-loss" : "text-accent"}`}>
              <SAR v={shown} />
            </p>

            {f.order > 0 ? (
              <div aria-hidden className="mt-3">
                <div className="flex h-5 gap-[2px]">
                  {segs.map((x) => (
                    <span key={x.k} style={{ flexGrow: x.v / segSum, background: x.c }}
                      className="block min-w-[4px] basis-0 transition-[flex-grow] duration-300 ease-out first:rounded-r-md last:rounded-l-md motion-reduce:transition-none" />
                  ))}
                </div>
              </div>
            ) : <p className="mt-3 text-sm text-muted">اكتب قيمة الطلب عشان تظهر النتيجة.</p>}

            <dl className="m-0 mt-3 text-sm">
              {([
                ["قيمة الطلب", f.order, null, false],
                [`العمولة ${pct}%`, f.commission, "var(--c2)", true],
                ["الرسم الثابت", f.fixed, "var(--c2)", true],
                ["ضريبة الرسوم", f.vat, "var(--c4)", true],
              ] as const).map(([l, v, c, minus]) => (
                <div key={l} className="flex justify-between gap-3 py-1.5">
                  <dt className="flex items-center gap-2">{c && <span className="size-2 rounded-full" style={{ background: c }} />}{l}</dt>
                  <dd className="m-0"><SAR v={v} minus={minus} /></dd>
                </div>
              ))}
              <div className="mt-1 flex justify-between gap-3 border-t-2 border-dashed border-ink/40 pt-3 font-bold">
                <dt>إجمالي الرسوم <span className="font-normal text-muted">(<span className="num tabular">{nf.format(f.share)}%</span>)</span></dt>
                <dd className="m-0"><SAR v={f.total} /></dd>
              </div>
            </dl>

            {f.order > 0 && (
              <div className="mt-4 rounded-xl bg-bg p-3 text-sm leading-relaxed">
                {Math.abs(extra) < 0.005 ? <>نفس تكلفة مدى على هذا الطلب.</>
                  : <>{extra > 0 ? "أغلى" : "أرخص"} من مدى بـ <b><SAR v={Math.abs(extra)} /></b> على نفس الطلب.</>}
                <span className="block text-xs text-muted">
                  رسوم مدى <SAR v={mada.total} />، على أساس <span className="num">{nf.format(num(s.mada.pct))}%</span> + {nf.format(num(s.mada.fixed))} ريال
                  {num(s.mada.pct) === 1 && num(s.mada.fixed) === 1 ? " (رسوم سلة)" : ""}{s.vatOn ? " والضريبة" : ""}.{" "}
                  <button type="button" aria-expanded={editMada} onClick={() => setEditMada(!editMada)}
                    className="py-1 text-accent underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-accent">{editMada ? "إخفاء" : "عدّلها"}</button>
                </span>
                {editMada && (
                  <div className="mt-2 grid grid-cols-2 gap-3">
                    <Field label="نسبة مدى" suffix="%" value={s.mada.pct} onChange={(v) => set("mada", { ...s.mada, pct: v })} />
                    <Field label="رسم مدى الثابت" suffix={CUR} value={s.mada.fixed} onChange={(v) => set("mada", { ...s.mada, fixed: v })} />
                  </div>
                )}
              </div>
            )}

            {f.order > 0 && (
              <div className="mt-4 flex gap-2">
                <button type="button" onClick={copy} className={`${btn} flex-1 border-accent bg-accent text-surface`}>انسخ النتيجة</button>
                <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer"
                  className={`${btn} flex-1 border-accent text-center text-accent hover:bg-accent hover:text-surface`}>أرسلها واتساب</a>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* ───── optional tools ───── */}
      <div className="space-y-3 pt-4">
        <Section title="قارن عقدين" summary="عندك عرضان؟ شوف أيهم أوفر، ومن أي مبلغ" open={!!open.cmp} onToggle={() => flip("cmp")}>
          <div className="grid grid-cols-2 gap-3">
            {([["a", "nameA", "اسم الشركة", "العرض الأول"], ["b", "nameB", "اسم الشركة", "العرض الثاني"]] as const).map(([k, nk, ph, l]) => (
              <div key={k} className="min-w-0 space-y-3 rounded-xl border border-line p-3">
                <label className="block text-sm text-muted">{l}
                  <input type="text" maxLength={20} value={s[nk]} placeholder={ph} onChange={(e) => set(nk, e.target.value)} className={`${box} mt-1 px-3 py-2.5`} />
                </label>
                <Field label="النسبة" ariaLabel={`نسبة ${l}`} suffix="%" value={s[k].pct} onChange={(v) => set(k, { ...s[k], pct: v })} />
                <Field label="الرسم الثابت" ariaLabel={`رسم ${l} الثابت`} suffix={CUR} value={s[k].fixed} onChange={(v) => set(k, { ...s[k], fixed: v })} />
              </div>
            ))}
          </div>
          {!hasB || f.order === 0 ? (
            <p className="mt-3 text-sm text-muted">{f.order === 0 ? "اكتب قيمة الطلب فوق أول." : "اكتب نسبة العرض الثاني ورسمه الثابت عشان تظهر المقارنة."}</p>
          ) : (
            <div className="mt-3 text-sm" aria-live="polite">
              <div className="grid grid-cols-2 gap-3">
                {([[nA, f, gap < 0], [nB, fb, gap > 0]] as const).map(([n, x, best], i) => (
                  <div key={i} className={`min-w-0 rounded-xl p-3 ${best ? "bg-accent/10" : "bg-bg"}`}>
                    <span className="block truncate text-muted">{n}</span>
                    <b className={`block text-lg ${best ? "text-accent" : ""}`}><SAR v={x.net} /></b>
                    <span className="text-xs text-muted">الرسوم <SAR v={x.total} /></span>
                  </div>
                ))}
              </div>
              <p className="mt-3 leading-relaxed">
                {Math.abs(gap) < 0.005 ? "العرضان متساويان على هذا الطلب."
                  : <><b>{gap > 0 ? nB : nA}</b> أوفر لك بـ <b><SAR v={Math.abs(gap)} /></b> على طلب بـ <SAR v={f.order} />.</>}
                {eq !== null && <span className="block text-muted">يتساوى العرضان عند طلب بـ <SAR v={eq} />، وفوقه يصير <b>{lowPct}</b> أوفر.</span>}
              </p>
            </div>
          )}
        </Section>

        <Section title="احسب سعر البيع المستهدف" summary="بكم تبيع عشان يوصلك مبلغ معيّن بعد الرسوم" open={!!open.price} onToggle={() => flip("price")}
          note="يحسب بنفس نسبة عقدك فوق. هذه محاكاة لتسعير المنتج لكل العملاء، مو رسم إضافي على اللي يختار التقسيط.">
          <Field className="sm:max-w-[50%]" label="المبلغ اللي تبغاه يوصلك" suffix={CUR} value={s.target} onChange={(v) => set("target", v)} />
          <div className="mt-3 rounded-xl bg-bg p-3 text-sm leading-relaxed" aria-live="polite">
            {price === null ? <span className="text-warn">غير ممكن: الرسوم بهذه النسبة تاخذ كل السعر.</span>
              : price === 0 ? <span className="text-muted">اكتب المبلغ اللي تبغاه يوصلك.</span>
              : <>بِع بـ <b className="text-lg text-accent" data-testid="bnpl-price"><SAR v={price} /></b>
                  <span className="block text-muted">الرسوم <SAR v={price - num(s.target)} />، يعني زيادة <span className="num tabular">{nf.format((price / num(s.target) - 1) * 100)}%</span> على المبلغ المستهدف.</span></>}
          </div>
        </Section>

        <Section title="رسوم تحويل المبلغ لحسابك (تابي)" summary="رسم على كل دفعة تحويل، مو على كل طلب" open={!!open.payout} onToggle={() => flip("payout")}
          note={<>المصدر: <a className="text-accent underline underline-offset-4" href="https://docs.tabby.ai/merchant-dashboard/payouts-and-settlements/settlement-reports" target="_blank" rel="noopener noreferrer">وثائق تابي الرسمية</a>، مراجعة 29 ديسمبر 2026. الرسم 6 ريال + الضريبة، ويصير 25 ريال + الضريبة في النظام الثابت إذا الدفعة أقل من 2,500 ريال بعد الاستقطاعات. تمارا لها نظامها: وثائقها تذكر رسم 25 ريال في التحويل الثابت إذا الدفعة أقل من 2,500 ريال.</>}>
          <div className="grid gap-3 sm:grid-cols-2 sm:items-end">
            <Field label="مبلغ الدفعة بعد رسوم الطلبات" suffix={CUR} value={s.payout} onChange={(v) => set("payout", v)} />
            <div role="radiogroup" aria-label="نظام التحويل" className="grid grid-cols-2 gap-1 rounded-lg bg-bg p-1">
              {([["fixed", "ثابت (كل أسبوع)"], ["flexible", "مرن (من 2,500)"]] as const).map(([k, l]) => (
                <button key={k} type="button" role="radio" aria-checked={s.cycle === k} onClick={() => set("cycle", k)}
                  className={`min-w-0 rounded-md px-1 py-2.5 text-sm transition duration-200 active:scale-95 focus-visible:outline-2 focus-visible:outline-accent
                    ${s.cycle === k ? "bg-surface font-medium text-ink shadow-sm" : "text-muted hover:text-ink"}`}>{l}</button>
              ))}
            </div>
          </div>
          <label className="mt-3 flex cursor-pointer items-center gap-2.5 py-1 text-sm">
            <input type="checkbox" checked={s.reserve} onChange={(e) => set("reserve", e.target.checked)}
              className="size-5 shrink-0 accent-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent" />
            <span>حسابي في فترة احتياطي نشطة (<bdi>Reserve period</bdi>)</span>
          </label>
          <div className="mt-2 rounded-xl bg-bg p-3 text-sm leading-relaxed" aria-live="polite">
            {pay.status === "empty" ? <span className="text-muted">اكتب مبلغ الدفعة.</span>
              : pay.status === "held" ? <>ما تتحول الحين. النظام المرن ينتظر لين يوصل رصيدك {nf.format(PAYOUT_MIN)} ريال، وباقي <b><SAR v={PAYOUT_MIN - num(s.payout)} /></b>.</>
              : <>{pay.fee === 0 ? "بدون رسم تحويل وقت فترة الاحتياطي" : <>رسم التحويل <b><SAR v={pay.fee + pay.vat} /></b> ({pay.fee} + ضريبة <span className="num">{nf2.format(pay.vat)}</span>)</>}، ويوصل حسابك {pay.received > 0 ? <b><SAR v={pay.received} /></b> : "صفر، لأن الرسم أكبر من الدفعة"}.</>}
          </div>
        </Section>

        <div className="rounded-2xl bg-surface">
          <h2 className="m-0 text-base">
            <button type="button" aria-expanded={!!open.monthly} onClick={() => { setMonthlyUsed(true); flip("monthly"); }}
              className="flex w-full items-center gap-3 rounded-2xl px-4 py-3.5 text-start transition-colors duration-200 hover:bg-ink/[.03]
                focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:px-6">
              <span className="min-w-0 flex-1">
                <span className="block font-bold text-ink">احسب أثر التقسيط على ربحك الشهري</span>
                <span className="text-sm font-normal text-muted">الحساب الكامل: تكلفة المنتج والشحن والإعلان والمرتجعات. رسوم عقدك تنتقل له تلقائياً.</span>
              </span>
              <svg viewBox="0 0 20 20" aria-hidden className={`size-5 shrink-0 fill-none stroke-muted stroke-2 transition-transform duration-300 [stroke-linecap:round] [stroke-linejoin:round] ${open.monthly ? "rotate-180" : ""}`}><path d="M5 8l5 5 5-5" /></svg>
            </button>
          </h2>
        </div>
        {monthlyUsed && (
          <div hidden={!open.monthly}>
            <Calculator siteName={SITE.name} preset={preset} instalment={{ pct: s.a.pct, fixed: s.a.fixed, feeVat: vat }} />
          </div>
        )}
      </div>
    </div>
  );
}
