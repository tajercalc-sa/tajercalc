// Differential test: the original HTML prototype vs lib/calc.ts on random inputs.
import { readFileSync } from "node:fs";
import { ZID_SAMPLE_PAYMENTS } from "../lib/platforms.ts";
import { equalAt, orderFees, priceForNet, tabbyPayout } from "../lib/bnpl.ts";
import { calculate, fmt, num, priceForTarget, DEFAULT_INPUTS, SALLA_SAMPLE_PAYMENTS, type Inputs } from "../lib/calc.ts";

const html = readFileSync(new URL("./fixtures/prototype.html", import.meta.url), "utf8");
const els: Record<string, any> = {};
for (const m of html.matchAll(/<(?:input|select|label|div|span|b|ul|p|button)[^>]*\sid="([^"]+)"[^>]*>/g)) {
  const vm = /value="([^"]*)"/.exec(m[0]);
  els[m[1]] = { value: vm ? vm[1] : "", checked: false, innerHTML: "", textContent: "", className: "", hidden: false, disabled: false, listeners: {} as any,
    addEventListener(t: string, f: Function) { (this.listeners[t] ||= []).push(f); } };
}
(globalThis as any).document = { getElementById: (id: string) => els[id], title: "" };
(globalThis as any).window = { addEventListener() {}, print() {} };
new Function(/<script>([\s\S]*)<\/script>/.exec(html)![1])();
const strip = (s: string) => s.replace(/<[^>]+>/g, "");

let seed = 7;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = (a: string[]) => a[Math.floor(rnd() * a.length)];
const r = (max: number) => (rnd() < 0.15 ? pick(["0", "", "-5", "abc"]) : (rnd() * max).toFixed(rnd() < 0.5 ? 0 : 2));

let fails = 0;
const N = 600;
for (let t = 0; t < N; t++) {
  const inp: Inputs = {
    ...DEFAULT_INPUTS,
    price: r(500), disc: r(60), cost: r(300), vatOn: rnd() < 0.4, vat: r(20), ship: r(40), comm: r(10),
    fixedMonthly: r(400), orders: r(1000), feeVat: r(20), ret: r(40), retShip: r(40),
    adMode: pick(["order", "budget", "cpc"]) as Inputs["adMode"], ads: r(60), adBudget: r(5000), cpc: r(5), conv: r(10),
    payments: Array.from({ length: 5 }, () => ({ share: r(100), pct: r(8), fixed: r(3) })),
  };
  const map: Record<string, string> = { price: inp.price, disc: inp.disc, cost: inp.cost, vat: inp.vat, ship: inp.ship, comm: inp.comm,
    fixedm: inp.fixedMonthly, orders: inp.orders, feevat: inp.feeVat, ret: inp.ret, retship: inp.retShip, admode: inp.adMode,
    ads: inp.ads, adbudget: inp.adBudget, cpc: inp.cpc, conv: inp.conv };
  inp.payments.forEach((p, k) => { map["sh" + (k + 1)] = p.share; map["pc" + (k + 1)] = p.pct; map["fx" + (k + 1)] = p.fixed; });
  for (const k in map) els[k].value = map[k];
  els.vatOn.checked = inp.vatOn;
  els.price.listeners.input.forEach((f: Function) => f());

  const o = calculate(inp);
  const got = {
    profit: fmt(o.profit),
    margin: o.marginPct === null ? "-" : fmt(o.marginPct) + "%",
    monthly: fmt(o.monthlyProfit),
    beo: o.breakEvenOrders === null ? "غير ممكن" : fmt(o.breakEvenOrders),
    cpa: o.maxAdCost > 0 ? fmt(o.maxAdCost) : "لا يوجد هامش",
    roas: o.breakEvenRoas === null ? "غير ممكن" : fmt(o.breakEvenRoas) + "x",
    minp: o.minPrice === null ? "غير ممكن بهذه الرسوم"
      : fmt(o.minPrice) + (o.discount > 0 && o.discount < 1 ? "قبل الخصم: " + fmt(o.minPriceBeforeDiscount!) : ""),
  };
  for (const k of Object.keys(got) as (keyof typeof got)[]) {
    // budget mode: the prototype ignored that the monthly ad budget is a fixed cost (fixed on purpose, tested below)
    if (k === "beo" && inp.adMode === "budget") continue;
    const want = strip(els[k].innerHTML);
    if (want !== got[k]) { fails++; if (fails <= 5) console.log("MISMATCH", t, k, "proto=", want, "new=", got[k]); }
  }
}

// COD example from the conversation: 100 incoming orders × 20 ad = 2,000; 90% confirm → 90 shipped; 70% delivered → 63 paid.
// Real ad cost per paid order = 2000 / 63 = 31.75, per shipped order = 2000 / 90 = 22.22.
const cod = calculate({ ...DEFAULT_INPUTS, adMode: "order", ads: "20", confirm: "90", ret: "30" });
const codOk = fmt(cod.adPerOrder) === "22.22" && fmt(cod.adPerPaidOrder!) === "31.75";
console.log(codOk ? "COD confirmation example: 22.22 per shipped, 31.75 per paid ✓" : `COD example FAILED ${cod.adPerOrder} ${cod.adPerPaidOrder}`);
// break-even ad cost (per incoming order) must make profit exactly 0
const be = calculate({ ...DEFAULT_INPUTS, ads: String(cod.maxAdCostPerLead), confirm: "90", ret: "30" });
const beOk = Math.abs(be.profit) < 1e-9;
console.log(beOk ? "break-even ad cost per incoming order gives profit 0 ✓" : `break-even FAILED ${be.profit}`);

// "بكم أبيع؟" with the default numbers (Salla fees): 30% margin → 125.57, 30 SAR per order → 116.90, 90% impossible (returns + fees)
const d0 = calculate(DEFAULT_INPUTS);
const tm = priceForTarget(d0, { kind: "margin", value: "30" });
const ta = priceForTarget(d0, { kind: "amount", value: "30" });
const ti = priceForTarget(d0, { kind: "margin", value: "90" });
// and the price it returns must actually give that margin when typed back into the calculator
const back = tm.ok ? calculate({ ...DEFAULT_INPUTS, price: String(tm.priceBeforeDiscount) }) : null;
const tgtOk = tm.ok && fmt(tm.price) === "125.57" && ta.ok && fmt(ta.price) === "116.9" && !ti.ok && ti.reason === "impossible"
  && fmt(ti.maxMarginPct) === "88.52" && back !== null && Math.abs(back.marginPct! - 30) < 1e-9;
console.log(tgtOk ? "target price: 30% → 125.57, 30 SAR → 116.90, 90% impossible (max 88.52%), round-trip margin = 30% ✓" : "target price FAILED");
// with a discount the visitor types the price BEFORE the discount
const dd = calculate({ ...DEFAULT_INPUTS, disc: "20" });
const td = priceForTarget(dd, { kind: "margin", value: "30" });
const backD = td.ok ? calculate({ ...DEFAULT_INPUTS, disc: "20", price: String(td.priceBeforeDiscount) }) : null;
const discOk = backD !== null && Math.abs(backD.marginPct! - 30) < 1e-9;
console.log(discOk ? "target price with 20% discount round-trips to 30% margin ✓" : "target with discount FAILED");

// anchor cases from the conversation
const salla = calculate({ ...DEFAULT_INPUTS, cost: "0", ship: "0", ret: "0", retShip: "0", ads: "0",
  payments: [{ share: "100", pct: "1", fixed: "1" }, ...DEFAULT_INPUTS.payments.slice(1).map(() => ({ share: "0", pct: "0", fixed: "0" }))] });
const anchor = fmt(salla.profit) === "97.7";
console.log(anchor ? "anchor Salla 100 via mada = 97.7 ✓" : "anchor FAILED " + salla.profit);
// budget mode: break-even orders must be exactly where the monthly profit turns non-negative (what the chart shows)
const bud = { ...DEFAULT_INPUTS, adMode: "budget" as const, adBudget: "2000", fixedMonthly: "99" };
const bo = calculate(bud).breakEvenOrders!;
const mAt = (n: number) => calculate({ ...bud, orders: String(n) }).monthlyProfit;
const budOk = bo === 60 && mAt(bo) >= 0 && mAt(bo - 1) < 0;
console.log(budOk ? "budget mode: 99 + 2,000 budget → 60 orders, matches the monthly-profit crossing ✓" : `budget beo FAILED ${bo}`);
// break-even ROAS with confirmation: price ÷ break-even ad cost per incoming order (COD page: 4.53x)
const codPage = calculate({ ...DEFAULT_INPUTS, confirm: "75", ret: "20",
  payments: [{ share: "30", pct: "1", fixed: "1" }, { share: "0", pct: "0", fixed: "0" }, { share: "0", pct: "0", fixed: "0" }, { share: "0", pct: "0", fixed: "0" }, { share: "70", pct: "0", fixed: "0" }] });
const roasOk = Math.abs(codPage.breakEvenRoas! - 100 / codPage.maxAdCostPerLead) < 1e-9 && fmt(codPage.breakEvenRoas!) === "4.53";
console.log(roasOk ? "break-even ROAS with 75% confirmation = 4.53x ✓" : `ROAS FAILED ${codPage.breakEvenRoas}`);
// pricing page meta description quotes this example (Salla fees, 25% margin → 115.69)
const pr = priceForTarget(calculate({ ...DEFAULT_INPUTS, payments: SALLA_SAMPLE_PAYMENTS }), { kind: "margin", value: "25" });
const prOk = pr.ok && fmt(pr.priceBeforeDiscount) === "115.69";
console.log(prOk ? "pricing page example: 25% margin → 115.69 ✓" : "pricing example FAILED");
// /guide-pricing/ quotes these (pricing-page assumptions, 25% margin)
const gp = (o: Partial<Inputs>) => { const r = calculate({ ...DEFAULT_INPUTS, payments: SALLA_SAMPLE_PAYMENTS, ...o }); const t = priceForTarget(r, { kind: "margin", value: "25" }); return [fmt(r.minPrice!), t.ok ? fmt(t.priceBeforeDiscount) : ""].join("/"); };
const guideOk = gp({ cost: "10" }) === "52.51/73.18" && gp({ cost: "20" }) === "62.68/87.35" && gp({}) === "83.01/115.69"
  && gp({ cost: "80" }) === "123.68/172.36" && gp({ cost: "150" }) === "194.85/271.54"
  && gp({ ads: "10" }).endsWith("/99.94") && gp({ ship: "0" }).endsWith("/92.07")
  && fmt(calculate({ ...DEFAULT_INPUTS, payments: SALLA_SAMPLE_PAYMENTS, price: "99" }).profit) === "14.15";
console.log(guideOk ? "pricing guide figures ✓" : "pricing guide figures FAILED");
// /salla-vs-zid/ quotes these (55% mada, 40% cards, 5% COD; Salla cards 2.2%, Zid 2.3%)
const vzMix = (card: string) => [{ share: "55", pct: "1", fixed: "1" }, { share: "40", pct: card, fixed: "1" }, { share: "0", pct: "0", fixed: "0" }, { share: "0", pct: "0", fixed: "0" }, { share: "5", pct: "0", fixed: "0" }];
const vzOk = fmt(calculate({ ...DEFAULT_INPUTS, payments: vzMix("2.2") }).profit) === "15.04" && fmt(calculate({ ...DEFAULT_INPUTS, payments: vzMix("2.3") }).profit) === "15";
console.log(vzOk ? "salla vs zid profit per order 15.04 / 15.00 ✓" : "salla vs zid FAILED");
// /digital-cards-calculator/ quotes these (no ship/returns/ads; 60% mada, 40% cards)
const dc = (price: string, cost: string, m = "60", c = "40") => calculate({ ...DEFAULT_INPUTS, ship: "0", ret: "0", ads: "0", price, cost,
  payments: [{ share: m, pct: "1", fixed: "1" }, { share: c, pct: "2.2", fixed: "1" }, { share: "0", pct: "0", fixed: "0" }, { share: "0", pct: "0", fixed: "0" }, { share: "0", pct: "0", fixed: "0" }] });
const dcT = priceForTarget(dc("50", "47"), { kind: "amount", value: "3" });
const dcOk = fmt(dc("50", "47").profit) === "1" && fmt(dc("50", "47").minPrice!) === "48.98" && fmt(dc("100", "94").profit) === "3.15"
  && fmt(dc("200", "188").profit) === "7.45" && fmt(dc("500", "470").profit) === "20.34"
  && fmt(dc("50", "47", "100", "0").profit) === "1.28" && fmt(dc("50", "47", "0", "100").profit) === "0.59"
  && dcT.ok && fmt(dcT.priceBeforeDiscount) === "52.04";
console.log(dcOk ? "digital cards page figures ✓" : "digital cards FAILED");
// /guide-margin/ and /guide-bnpl/ quote these
const gmD = { ...DEFAULT_INPUTS, payments: SALLA_SAMPLE_PAYMENTS };
const gmR = calculate(gmD);
const gmT = (m: string) => { const t = priceForTarget(gmR, { kind: "margin", value: m }); return t.ok ? fmt(t.priceBeforeDiscount) : ""; };
const gmOk = fmt(gmR.profit) === "15.04" && gmT("10") === "93.59" && gmT("20") === "107.24" && gmT("30") === "125.57"
  && [["99", 7], ["299", 20], ["1000", 67], ["3000", 200]].every(([f, n]) => calculate({ ...gmD, fixedMonthly: String(f) }).breakEvenOrders === n)
  && fmt(calculate({ ...gmD, disc: "10" }).profit) === "6.18";
const bn = (pct: string) => calculate({ ...DEFAULT_INPUTS, price: "300", cost: "150",
  payments: [{ share: "100", pct, fixed: "1" }, { share: "0", pct: "0", fixed: "0" }, { share: "0", pct: "0", fixed: "0" }, { share: "0", pct: "0", fixed: "0" }, { share: "0", pct: "0", fixed: "0" }] }).profit;
const bnOk = fmt(bn("1")) === "94.36" && fmt(bn("4")) === "85.05" && fmt(bn("6")) === "78.84" && fmt(bn("8")) === "72.63"
  && Math.ceil(9436 / bn("4")) === 111 && Math.ceil(9436 / bn("6")) === 120 && Math.ceil(9436 / bn("8")) === 130;
console.log(gmOk && bnOk ? "margin and BNPL guide figures ✓" : `margin/BNPL FAILED ${gmOk} ${bnOk}`);
// /guide-import-cost/ and /guide-break-even/ quote these
const ic = (cost: string) => calculate({ ...DEFAULT_INPUTS, payments: SALLA_SAMPLE_PAYMENTS, price: "150", cost });
const icM = (cost: string) => calculate({ ...DEFAULT_INPUTS, payments: SALLA_SAMPLE_PAYMENTS, price: "150", cost, orders: "100" }).monthlyProfit;
const beG = calculate({ ...DEFAULT_INPUTS, payments: SALLA_SAMPLE_PAYMENTS });
const icOk = fmt(ic("50").profit) === "50.3" && fmt(ic("60.90").profit) === "40.49" && fmt(ic("70.04").profit) === "32.26"
  && fmt(icM("50")) === "5,029.67" && fmt(icM("70.04")) === "3,226.07" && fmt(ic("50").minPrice!) === "93.18" && fmt(ic("70.04").minPrice!) === "113.56"
  && fmt(beG.minPrice!) === "83.01" && fmt(beG.maxAdCost) === "35.04" && fmt(beG.breakEvenRoas!) === "2.85"
  && calculate({ ...DEFAULT_INPUTS, payments: SALLA_SAMPLE_PAYMENTS, fixedMonthly: "299" }).breakEvenOrders === 20;
console.log(icOk ? "import-cost and break-even guide figures ✓" : "import/break-even FAILED");
// /guide-vat/ and /guide-shipping/ quote these
const g = (o: Partial<Inputs>) => calculate({ ...DEFAULT_INPUTS, payments: SALLA_SAMPLE_PAYMENTS, ...o });
const vsOk = fmt(g({ vatOn: true }).profit) === "3.3" && fmt(g({ vatOn: true }).monthlyProfit) === "329.76"
  && fmt(g({ vatOn: true }).minPrice!) === "95.71" && fmt(g({ vatOn: true, price: "115" }).profit) === "14.81"
  && fmt(g({ vatOn: true, price: "115" }).monthlyProfit) === "1,481.47" && fmt(g({ vatOn: true, price: "115", feeVat: "0" }).profit) === "15.16"
  && fmt(g({}).monthlyProfit) === "1,503.67" && fmt(g({ price: "115" }).profit) === "28.31" && fmt(g({ price: "115" }).marginPct!) === "24.62"
  && fmt(g({ price: "115" }).monthlyProfit) === "2,831.47" && fmt(g({ ship: "0", retShip: "0" }).profit - g({}).profit) === "16.5"
  && Math.ceil(g({ price: "115" }).monthlyProfit / g({}).profit) === 189;
console.log(vsOk ? "VAT and shipping guide figures ✓" : "VAT/shipping FAILED");
// /bnpl-calculator/ quotes these (hypothetical BNPL rates, labelled on the page)
const bp = (pct: string, m = "70", b = "30") => calculate({ ...DEFAULT_INPUTS, price: "300", cost: "150", ship: "15", ads: "20", ret: "10",
  payments: [{ share: m, pct: "1", fixed: "1" }, { share: "0", pct: "2.2", fixed: "1" }, { share: b, pct, fixed: "1" }, { share: "0", pct: "0", fixed: "0" }, { share: "0", pct: "0", fixed: "0" }] });
const allMada = bp("6", "100", "0");
const bcOk = fmt(allMada.profit) === "94.36" && fmt(allMada.monthlyProfit) === "9,436" && fmt(bp("6").profit) === "89.7"
  && fmt(bp("4").profit) === "91.57" && fmt(bp("8").profit) === "87.84"
  && [bp("4"), bp("6"), bp("8")].map((x) => Math.ceil(allMada.monthlyProfit / x.profit)).join() === "104,106,108"
  && fmt((0.01 * 300 + 1) * 1.15) === "4.6" && fmt((0.06 * 300 + 1) * 1.15) === "21.85";
console.log(bcOk ? "BNPL calculator figures ✓" : "BNPL calculator FAILED");
// /guide-digital-cards/ quotes these (100 SAR card bought at 94 is illustrative)
const dcp = (cardPct: string) => [{ share: "60", pct: "1", fixed: "1" }, { share: "40", pct: cardPct, fixed: "1" }, { share: "0", pct: "0", fixed: "0" }, { share: "0", pct: "0", fixed: "0" }, { share: "0", pct: "0", fixed: "0" }];
const dg = (o: Partial<Inputs>, cardPct = "2.2") => calculate({ ...DEFAULT_INPUTS, ship: "0", ret: "0", ads: "0", price: "100", cost: "94", payments: dcp(cardPct), ...o });
const dgOk = fmt(dg({}).profit) === "3.15" && fmt(dg({}, "2.3").profit) === "3.1"
  && dg({ fixedMonthly: "99" }).breakEvenOrders === 32 && dg({ fixedMonthly: "299" }).breakEvenOrders === 95
  && fmt(dg({ orders: "300", fixedMonthly: "99" }).monthlyProfit) === "845.4" && fmt(dg({ orders: "1000", fixedMonthly: "99" }).monthlyProfit) === "3,049"
  && fmt(dg({ orders: "3000", fixedMonthly: "99" }).monthlyProfit) === "9,345" && Math.ceil((3000 + 299) / dg({}).profit) === 1048
  && fmt(dg({ ads: "5" }).profit) === "-1.85" && fmt(dg({ orders: "1000", fixedMonthly: "299" }).monthlyProfit) === "2,849"
  && fmt(dg({ orders: "1000", fixedMonthly: "338" }, "2.3").monthlyProfit) === "2,764";
console.log(dgOk ? "digital-cards guide figures ✓" : "digital-cards guide FAILED");
// /methodology/ quotes these (DEFAULT_INPUTS)
const md = calculate(DEFAULT_INPUTS);
const mdOk = md.parts.map((x) => fmt(x.value)).join() === "36,16.5,2.46,10,0,20,15.04" && fmt(md.minPrice!) === "83.01"
  && fmt(md.maxAdCost) === "35.04" && fmt(md.breakEvenRoas!) === "2.85" && fmt(md.marginPct!) === "15.04" && fmt(md.monthlyProfit) === "1,503.67"
  && fmt(20 / 0.75) === "26.67" && fmt(100 / 1.15) === "86.96";
console.log(mdOk ? "methodology figures ✓" : "methodology FAILED");
// lib/bnpl.ts: figures on /bnpl-calculator/ and /methodology/, plus edge cases
const ex = { pct: "6", fixed: "1" };
const q = (o: string, c = ex, v = true) => { const x = orderFees(o, c, v); return [x.total, x.net, +x.share.toFixed(2)].join(); };
const po = (a: string, c: "fixed" | "flexible", rs = false) => { const x = tabbyPayout(a, c, rs); return [x.fee, x.vat, x.received].join(); };
const blOk = q("100") === "8.05,91.95,8.05" && q("300") === "21.85,278.15,7.28" && q("500") === "35.65,464.35,7.13"
  && q("1000") === "70.15,929.85,7.02" && q("2000") === "139.15,1860.85,6.96"
  && q("500", ex, false) === "31,469,6.2" && q("500", { pct: "1", fixed: "1" }) === "6.9,493.1,1.38"
  && q("") === "0,0,0" && q("0") === "0,0,0" && q("-5") === "0,0,0" && q("500", { pct: "", fixed: "" }) === "0,500,0"
  && orderFees("1", { pct: "0", fixed: "10" }).net === -10.5 && orderFees("100", { pct: "250", fixed: "0" }).commission === 100
  && priceForNet("500", ex) === 538.29 && +((538.29 / 500 - 1) * 100).toFixed(2) === 7.66 && Math.abs(orderFees(538.29, ex).net - 500) <= 0.01
  && priceForNet("", ex) === 0 && priceForNet("500", { pct: "90", fixed: "0" }) === null && priceForNet("500", ex, false) === 532.98
  && equalAt(ex, { pct: "5", fixed: "6" }) === 500 && equalAt(ex, { pct: "5", fixed: "1" }) === null && equalAt(ex, ex) === null
  && po("2499.99", "fixed") === "25,3.75,2471.24" && po("2500", "fixed") === "6,0.9,2493.1" && po("2500.01", "fixed") === "6,0.9,2493.11"
  && po("2000", "fixed") === "25,3.75,1971.25" && po("2000", "fixed", true) === "0,0,2000" && po("20", "fixed") === "25,3.75,-8.75"
  && tabbyPayout("2499.99", "flexible").status === "held" && tabbyPayout("2000", "flexible", true).status === "held" && tabbyPayout("2000", "flexible").status === "held"
  && po("2500", "flexible") === "6,0.9,2493.1" && tabbyPayout("", "fixed").status === "empty"
  && Array.from({ length: 2000 }, () => { const o = (rnd() * 5000).toFixed(2), c = { pct: (rnd() * 12).toFixed(2), fixed: (rnd() * 5).toFixed(2) };
    const x = orderFees(o, c), p = priceForNet(o, c)!;
    return Math.abs(x.net + x.commission + x.fixed + x.vat - x.order) < 1e-6 && Math.abs(orderFees(p, c).net - num(o)) < 0.021; }).every(Boolean);
console.log(blOk ? "BNPL quick calculator ✓" : "BNPL quick calculator FAILED");
// /zid-profit-calculator/ and /zid-fees/ quote these (Launch cards 2.4%, Growth 2.3%, Amex 3.4%)
const zp = (payments: Inputs["payments"], fixedMonthly = "0") => calculate({ ...DEFAULT_INPUTS, payments, fixedMonthly });
const one = (pct: string) => [{ share: "100", pct, fixed: "1" }, ...vzMix("0").slice(1).map((r) => ({ ...r, share: "0" }))];
const fee100 = (o: number, p: number) => (Math.round(((o * p) / 100 + 1) * 1.15 * 100 + 1e-6) / 100).toFixed(2);
const zdOk = JSON.stringify(ZID_SAMPLE_PAYMENTS) === JSON.stringify(vzMix("2.4")) && fmt(zp(ZID_SAMPLE_PAYMENTS).profit) === "14.95"
  && fmt(zp(one("1")).profit) === "15.43" && fmt(zp(one("2.4")).profit) === "13.98" && fmt(zp(one("3.4")).profit) === "12.95"
  && zp(vzMix("2.4"), "99").breakEvenOrders === 7 && zp(vzMix("2.4"), "82.5").breakEvenOrders === 6
  && zp(vzMix("2.3"), "299").breakEvenOrders === 20 && zp(vzMix("2.3"), "249.17").breakEvenOrders === 17
  && [50, 100, 200, 500].map((o) => [1, 2.4, 2.3].map((p) => fee100(o, p)).join()).join("|") === "1.73,2.53,2.47|2.30,3.91,3.80|3.45,6.67,6.44|6.90,14.95,14.38";
console.log(zdOk ? "Zid fee figures ✓" : "Zid fees FAILED");
console.log(`${N} random cases × 7 outputs: ${fails === 0 ? "all identical to prototype ✓" : fails + " mismatches ✗"}`);
process.exit(fails === 0 && anchor && codOk && beOk && tgtOk && discOk && budOk && roasOk && prOk && guideOk && vzOk && dcOk && gmOk && bnOk && icOk && vsOk && bcOk && dgOk && mdOk && blOk && zdOk ? 0 : 1);
