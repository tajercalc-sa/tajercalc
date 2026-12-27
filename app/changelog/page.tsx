import type { Metadata } from "next";
import { SITE } from "@/lib/site";

// Built from the repository's commit history: every date below is a real publish date.
export const metadata: Metadata = {
  title: "سجل التحديثات: وش تغيّر في حاسبة تاجر ومتى",
  description: `كل التغييرات في حاسبات ${SITE.name} ومقالاته بتاريخها: الصفحات الجديدة، وتصحيحات الحساب، ومراجعات الرسوم.`,
  alternates: { canonical: "/changelog/" },
};

const LOG: { date: string; items: React.ReactNode[] }[] = [
  { date: "27 ديسمبر 2026", items: [<>صفحة <a href="/methodology/">منهجية الحساب</a> تشرح طريقة الحساب بمثال، وهذا السجل.</>] },
  { date: "21 ديسمبر 2026", items: [<>مقال جديد: <a href="/guide-digital-cards/">مشروع بيع البطاقات الرقمية: هل هو مربح؟</a></>, <>قسم جديد في <a href="/guide-bnpl/">مقال تابي وتمارا</a> عن الرسوم على العميل.</>] },
  { date: "9 ديسمبر 2026", items: [<>حاسبة جديدة: <a href="/bnpl-calculator/">حاسبة رسوم تابي وتمارا</a>.</>] },
  { date: "4 ديسمبر 2026", items: [<>مقالان جديدان: <a href="/guide-vat/">ضريبة القيمة المضافة للمتجر</a> و<a href="/guide-shipping/">الشحن المجاني ولا على العميل؟</a></>, <>مقال تابي وتمارا صار يجاوب مباشرة على "كم نسبة تمارا من التاجر"، مع مراجعة مصادر تمارا الرسمية.</>] },
  { date: "28 نوفمبر 2026", items: [<>مقالان جديدان: <a href="/guide-import-cost/">تكلفة المنتج المستورد</a> و<a href="/guide-break-even/">نقطة التعادل</a>.</>] },
  { date: "21 نوفمبر 2026", items: [<>مقالان جديدان: <a href="/guide-margin/">هامش الربح</a> و<a href="/guide-bnpl/">تابي وتمارا</a>.</>, <>صفحة <a href="/about/">من نحن</a>: إفصاح عن روابط الإحالة.</>] },
  { date: "18 نوفمبر 2026", items: [<>صفحة <a href="/guides/">المقالات</a> تجمع كل الأدلة والحاسبات.</>, <>توسيع صفحة من نحن: طريقة الحساب، والمصادر، وكيف نختبر الأرقام.</>] },
  { date: "11 نوفمبر 2026", items: [<>حاسبة جديدة: <a href="/digital-cards-calculator/">حاسبة أرباح بطاقات الشحن</a>.</>] },
  { date: "1 نوفمبر 2026", items: [<>مقال جديد: <a href="/salla-vs-zid/">سلة أو زد</a> بمقارنة التكلفة بالأرقام.</>] },
  { date: "26 أكتوبر 2026", items: [<>مقال جديد: <a href="/guide-pricing/">دليل التسعير</a>.</>, <>مقال رسوم زد صار يغطي أسعار الباقات.</>] },
  { date: "22 أكتوبر 2026", items: [<><a href="/pricing-calculator/">حاسبة التسعير</a> صارت تجاوب مباشرة على "بكم أبيع؟" مع مثال محسوب.</>] },
  { date: "19 أكتوبر 2026", items: [<>مقالان جديدان: <a href="/salla-fees/">رسوم سلة</a> و<a href="/zid-fees/">رسوم زد</a>.</>, <>تصحيح: الإعفاء من رسوم الإيداع في زد لعملاء بنك الرياض.</>] },
  { date: "6 أكتوبر 2026", items: [<>خانة الخصم بجانب السعر، ومساعد "اشتريت بالجملة" لحساب تكلفة القطعة، والربح الشهري في الإيصال.</>, <>تصحيح: ROAS التعادل صار يحسب نسبة التأكيد في الدفع عند الاستلام، وعدد طلبات التعادل صار يحسب ميزانية الإعلان الشهرية.</>, <>الحاسبة الرئيسية صارت تبدأ برسوم دفع واقعية (أسعار سلة) بدل صفر.</>] },
  { date: "4 أكتوبر 2026", items: [<>أسعار باقات زد تأكدنا منها من صفحة الأسعار الرسمية.</>, <>تبسيط الحاسبة على الجوال: الأساسيات أول، والتفاصيل في أقسام تنفتح.</>] },
  { date: "3 أكتوبر 2026", items: [<>إطلاق الموقع: <a href="/">الحاسبة الرئيسية</a>، وحاسبات <a href="/salla-profit-calculator/">سلة</a> و<a href="/zid-profit-calculator/">زد</a> و<a href="/cod-calculator/">الدفع عند الاستلام</a> و<a href="/roas-calculator/">ROAS</a> و<a href="/pricing-calculator/">التسعير</a>.</>] },
];

export default function Page() {
  return (
    <main className="prose-ar mx-auto max-w-3xl px-4 py-8">
<h1>سجل التحديثات</h1>
<p>كل تغيير مهم في الحاسبات والمقالات، بتاريخ نشره الفعلي، والأحدث أول. طريقة الحساب نفسها مشروحة في <a href="/methodology/">منهجية الحساب</a>.</p>
{LOG.map((e) => (
  <section key={e.date}>
    <h2>{e.date}</h2>
    <ul>{e.items.map((it, i) => <li key={i}>{it}</li>)}</ul>
  </section>
))}
    </main>
  );
}
