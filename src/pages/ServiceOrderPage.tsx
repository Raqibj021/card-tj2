import { inside } from "../lib/telegramMini";
import { Check, Copy, Minus, Plus, ShoppingBag, Upload } from "lucide-react";
import { useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import Footer from "../components/layout/Footer";
import { useApp } from "../context/AppContext";
import { useAuth } from "../context/AuthContext";
import { createServiceOrder, submitServicePayment, type OrderItem } from "../lib/commerceRepository";
import { nfcUnitPrice, WALLETS } from "../lib/startRepository";
import "./ServiceOrderPay.css";

const allServices = [
  { id: "turnkey", category: "digital", price: 0, title: ["Визитки организации под ключ", "Варақаҳои ташкилот бо омодасозии пурра", "Turnkey organization cards"] },
  { id: "digital", category: "design", price: 80, title: ["Дизайн электронной визитки", "Дизайни варақаи электронӣ", "Digital card design"] },
  { id: "print-design", category: "design", price: 100, title: ["Дизайн печатной визитки", "Дизайни варақаи чопӣ", "Print card design"] },
  { id: "print-one", category: "print", price: 0.8, title: ["Односторонняя печать", "Чопи яктарафа", "Single-sided printing"] },
  { id: "print-two", category: "print", price: 1.2, title: ["Двусторонняя печать", "Чопи дутарафа", "Double-sided printing"] },
  { id: "lamination", category: "materials", price: 0.6, title: ["Ламинация", "Ламинатсия", "Lamination"] },
  { id: "plastic", category: "materials", price: 8, title: ["Пластиковая визитка", "Варақаи пластикӣ", "Plastic card"] },
  { id: "nfc", category: "materials", price: 45, title: ["NFC-карта", "Корти NFC", "NFC card"] },
  { id: "badge", category: "materials", price: 12, title: ["Бейдж или пропуск с QR", "Бейҷ ё иҷозатнома бо QR", "QR badge or pass"] },
  { id: "desk", category: "materials", price: 35, title: ["QR-табличка на стол", "QR-лавҳаи рӯимизӣ", "QR desk sign"] },
  { id: "door", category: "materials", price: 45, title: ["QR-табличка на дверь", "QR-лавҳаи дар", "QR door sign"] },
  { id: "sticker", category: "materials", price: 2, title: ["Наклейка с QR-кодом", "Часпак бо QR-код", "QR sticker"] },
  { id: "delivery", category: "extras", price: 25, title: ["Доставка", "Расонидан", "Delivery"] },
  { id: "urgent", category: "extras", price: 50, title: ["Срочное изготовление", "Омодасозии фаврӣ", "Urgent production"] }
] as const;
const catalog = inside ? allServices.filter(s => ["nfc", "delivery"].includes(s.id)) : allServices;

export default function ServiceOrderPage() {
  const { language } = useApp();
  const { user, profile } = useAuth();
  const lang = language === "ru" ? 0 : language === "tj" ? 1 : 2;
  const [searchParams] = useSearchParams();
  const requestedService = inside ? "nfc" : searchParams.get("service");
  const requestedQuantity = Math.max(1, Number(searchParams.get("qty")) || 1);
  const requestedVariant = searchParams.get("variant")?.trim() ?? "";
  const requestedImageKey = searchParams.get("image")?.trim() ?? "";
  const text = [
    { label: "Заказ услуг", title: "Соберите заказ", note: "Цены указаны. Для услуг «по договорённости» менеджер согласует стоимость, остальное оплачивается сразу с чеком.", quantity: "Количество", customer: "Контактные данные", submit: "Отправить заказ", total: "Предварительный итог", success: "Заказ принят", byAgreement: "По договору" },
    { label: "Фармоиши хизмат", title: "Фармоишро ҷамъ кунед", note: "Нархҳо нишон дода шудаанд. Барои хизматҳои «бо мувофиқа» менеҷер нархро мувофиқа мекунад, боқимонда фавран бо чек пардохт мешавад.", quantity: "Миқдор", customer: "Маълумоти тамос", submit: "Фиристодани фармоиш", total: "Ҷамъбасти пешакӣ", success: "Фармоиш қабул шуд", byAgreement: "Бо шартнома" },
    { label: "Service order", title: "Build your order", note: "Prices are listed. For “by agreement” services a manager confirms the price; everything else is paid right away with a receipt.", quantity: "Quantity", customer: "Contact details", submit: "Submit order", total: "Estimated total", success: "Order received", byAgreement: "By agreement" }
  ][lang];
  const [selected, setSelected] = useState<Record<string, number>>(() => requestedService ? { [requestedService]: requestedQuantity } : {});
  const [customer, setCustomer] = useState({ fullName: profile?.fullName ?? "", phone: profile?.phone ?? "", email: profile?.email?.endsWith("@telegram.vizora.tj") ? "" : profile?.email ?? "" });
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState("");
  const [payer, setPayer] = useState("");
  const [receipt, setReceipt] = useState<File | null>(null);
  const [done, setDone] = useState(false);
  const pay = [
    { title: "Оплата", text: "Переведите сумму на один из кошельков и прикрепите чек. Заказ уйдёт в работу после проверки оплаты.", payer: "Имя плательщика (как в банке)", receipt: "Прикрепить чек (PNG, JPG или PDF до 5 МБ)", submit: "Отправить заказ с чеком", copy: "Копировать", done: "Заказ и чек получены. Мы проверим оплату и сообщим вам." },
    { title: "Пардохт", text: "Маблағро ба яке аз ҳамёнҳо гузаронед ва чекро замима кунед. Фармоиш баъди санҷиши пардохт ба кор меравад.", payer: "Номи пардохткунанда (мисли бонк)", receipt: "Чекро замима кунед (PNG, JPG ё PDF то 5 МБ)", submit: "Фиристодани фармоиш бо чек", copy: "Нусха", done: "Фармоиш ва чек гирифта шуд. Мо пардохтро месанҷем ва ба шумо хабар медиҳем." },
    { title: "Payment", text: "Transfer the amount to one of the wallets and attach the receipt. The order starts once the payment is checked.", payer: "Payer name (as in the bank)", receipt: "Attach receipt (PNG, JPG or PDF up to 5 MB)", submit: "Send order with receipt", copy: "Copy", done: "Order and receipt received. We will check the payment and let you know." }
  ][lang];

  const items = useMemo<OrderItem[]>(() => catalog.flatMap((service) => {
    const quantity = selected[service.id] ?? 0;
    const title = requestedVariant && service.id === requestedService ? `${service.title[lang]} — ${requestedVariant}` : service.title[lang];
    return quantity ? [{ id: service.id, title, category: service.category, quantity, unitPrice: service.id === "nfc" ? nfcUnitPrice(quantity) : service.price, imageKey: service.id === requestedService ? requestedImageKey || undefined : undefined }] : [];
  }), [selected, lang, requestedService, requestedVariant, requestedImageKey]);
  const total = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const payable = items.length > 0 && items.every((item) => item.unitPrice > 0);

  const submit = async () => {
    if (!user || !items.length || !customer.fullName || !customer.phone) return;
    setBusy(true);
    try {
      if (payable) {
        if (!receipt || payer.trim().length < 2) return;
        const order = await submitServicePayment(customer, items, payer.trim(), receipt);
        setResult(`${pay.done} № ${order.order_number}`);
        setDone(true);
      } else {
        const order = await createServiceOrder(user.id, customer, items);
        setResult(`${text.success}: ${order.order_number}`);
      }
    } catch (error) {
      setResult(error instanceof Error ? error.message : "Ошибка");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <main className="commerce-page">
        <section className="site-container commerce-shell">
          <div className="commerce-heading">
            <span className="section-label"><ShoppingBag size={15} /> {text.label}</span>
            <h1>{text.title}</h1><p>{text.note}</p>
          </div>
          <div className="order-layout">
            <div className="order-catalog">
              {catalog.map((service) => {
                const quantity = selected[service.id] ?? 0;
                return <article className={`order-item ${quantity ? "selected" : ""}`} key={service.id}>
                  <button type="button" className="order-toggle" onClick={() => setSelected((value) => ({ ...value, [service.id]: quantity ? 0 : 1 }))}>
                    <span>{quantity ? <Check size={16} /> : null}</span>
                    <strong>{service.title[lang]}</strong>
                    <b>{service.price ? `${service.price} c.` : text.byAgreement}</b>
                  </button>
                  {quantity > 0 && service.id !== "turnkey" && <div className="quantity-control" aria-label={text.quantity}>
                    <button type="button" onClick={() => setSelected((value) => ({ ...value, [service.id]: Math.max(0, quantity - 1) }))}><Minus size={14} /></button>
                    <span>{quantity}</span>
                    <button type="button" onClick={() => setSelected((value) => ({ ...value, [service.id]: quantity + 1 }))}><Plus size={14} /></button>
                  </div>}
                </article>;
              })}
            </div>
            <aside className="order-summary">
              <h2>{text.customer}</h2>
              <input value={customer.fullName} onChange={(e) => setCustomer({ ...customer, fullName: e.target.value })} placeholder="ФИО / Full name" />
              <input value={customer.phone} onChange={(e) => setCustomer({ ...customer, phone: e.target.value })} placeholder="+992" inputMode="tel" />
              <input value={customer.email} onChange={(e) => setCustomer({ ...customer, email: e.target.value })} placeholder="email@example.com" type="email" />
              <div className="summary-lines">{items.map((item) => <div key={item.id}><span>{item.title} × {item.quantity}</span><b>{item.unitPrice ? `${item.unitPrice * item.quantity} c.` : text.byAgreement}</b></div>)}</div>
              <div className="summary-total"><span>{text.total}</span><strong>{total} c.</strong></div>
              {payable && !done && <div className="svc-pay">
                <h3>{pay.title}</h3>
                <p>{pay.text}</p>
                {([["DC Next", WALLETS.dc], ["Alif", WALLETS.alif]] as const).map(([name, num]) => (
                  <div className="svc-wallet" key={name}><span><small>{name}</small><b>{num.replace(/^(\d{3})(\d{3})(\d{3})$/, "$1 $2 $3")}</b></span>
                    <button type="button" onClick={() => void navigator.clipboard?.writeText(num)}><Copy size={14} /> {pay.copy}</button></div>
                ))}
                <input value={payer} onChange={(e) => setPayer(e.target.value)} placeholder={pay.payer} maxLength={100} />
                <label className={`svc-receipt${receipt ? " on" : ""}`}><Upload size={18} /><span>{receipt ? receipt.name : pay.receipt}</span>
                  <input type="file" accept="image/png,image/jpeg,application/pdf" onChange={(e) => { const f = e.target.files?.[0] ?? null; e.target.value = ""; setReceipt(f && f.size <= 5 * 1024 * 1024 ? f : null); }} /></label>
              </div>}
              {!done && <button type="button" className="button button-primary w-full" disabled={busy || !items.length || !customer.fullName || !customer.phone || (payable && (!receipt || payer.trim().length < 2))} onClick={submit}>{busy ? "…" : payable ? pay.submit : text.submit}</button>}
              {result && <p className="form-notice">{result}</p>}
            </aside>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
