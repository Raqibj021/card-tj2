import { Copy, Download, ImageUp, Send } from "lucide-react";
import { useEffect, useState } from "react";
import type { AdminCardDetails } from "../../lib/adminCardsRepository";
import { renderInviteCardImage } from "../../lib/inviteCardImage";
import type { CardInvite } from "../../lib/inviteRepository";
import "../../pages/AdminInvitesPage.css";

const SITE = "https://vizora.tj";
type Channel = "whatsapp" | "telegram" | "instagram";
type Lang = "ru" | "tj" | "en";

const digits = (v: string) => v.replace(/\D/g, "");

const messageFor = (card: AdminCardDetails, lang: Lang) => {
  const name = (card.fullName || "").trim().split(/\s+/)[0] || "";
  const link = `${SITE}/${card.slug}`;
  const lines = lang === "ru"
    ? [`${name}, здравствуйте! 🎉`, "", "Ваша электронная визитка Vizora готова 👇", link, "", "📲 Делитесь ею одним касанием: ссылкой в WhatsApp, Telegram и Instagram, QR-кодом или NFC-картой — клиенты сохранят ваш контакт за секунду.", "✏️ Изменить фото, контакты и смотреть статистику можно в кабинете на vizora.tj.", "", "Команда Vizora 💙"]
    : lang === "en"
      ? [`Hi ${name}! 🎉`, "", "Your Vizora digital card is ready 👇", link, "", "📲 Share it in one tap: a link in WhatsApp, Telegram and Instagram, a QR code or an NFC card — clients save your contact in a second.", "✏️ Change the photo, contacts and see stats in your account on vizora.tj.", "", "Team Vizora 💙"]
      : [`${name}, ассалому алайкум! 🎉`, "", "Визиткаи электронии шумо дар Vizora омода шуд 👇", link, "", "📲 Онро бо як ламс мубодила кунед: бо истинод дар WhatsApp, Telegram ва Instagram, QR-код ё корти NFC — мизоҷон тамоси шуморо дар як сония захира мекунанд.", "✏️ Акс, тамосҳоро иваз кардан ва оморро дидан дар кабинет дар vizora.tj мумкин аст.", "", "Дастаи Vizora 💙"];
  return lines.join("\n");
};

/** Sends a published card to its owner: the card picture with a working QR, and a short text. */
export default function CardSendPanel({ card }: { card: AdminCardDetails }) {
  const contacts = card.contacts ?? {};
  const lang = (["ru", "tj", "en"].includes(card.language) ? card.language : "tj") as Lang;
  const phone = digits(contacts.whatsapp || contacts.phone || card.ownerPhone || "");
  const telegram = String(contacts.telegram ?? "").trim();
  const instagram = String(contacts.instagram ?? "").trim();
  const link = `${SITE}/${card.slug}`;
  const text = messageFor(card, lang);

  const [channel, setChannel] = useState<Channel>("whatsapp");
  const [lang2, setLang2] = useState<Lang>(lang);
  const [shot, setShot] = useState<{ file: File; png: Blob; url: string } | null>(null);
  const [shotErr, setShotErr] = useState("");
  const [note, setNote] = useState("");

  const msg = lang2 === lang ? text : messageFor(card, lang2);

  useEffect(() => {
    let alive = true;
    setShot(null); setShotErr("");
    (async () => {
      try {
        const inv = {
          full_name: card.fullName, profession: card.specialistTitle || card.position, city: card.specialistCity || "",
          phone, whatsapp: phone, telegram, instagram, language: lang2, design: card.theme, photo_data: card.photo
        } as CardInvite;
        const blob = await renderInviteCardImage(inv, link, null, true);
        const file = new File([blob], `vizora-${card.slug}.jpg`, { type: "image/jpeg" });
        const bmp = await createImageBitmap(file);
        const canvas = document.createElement("canvas");
        canvas.width = bmp.width; canvas.height = bmp.height;
        canvas.getContext("2d")?.drawImage(bmp, 0, 0);
        const png = await new Promise<Blob>((r, j) => canvas.toBlob((b) => (b ? r(b) : j(new Error("png"))), "image/png"));
        if (alive) setShot({ file, png, url: URL.createObjectURL(file) });
      } catch (e) {
        if (alive) setShotErr(e instanceof Error ? e.message : String(e));
      }
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card.id, lang2]);

  const tgLink = () => {
    if (!telegram) return "";
    if (telegram.startsWith("+") || /^\d+$/.test(telegram)) return `https://t.me/+${digits(telegram)}`;
    return `https://t.me/${telegram.replace(/^@/, "").replace(/^https?:\/\/t\.me\//, "")}`;
  };
  const igLink = () => instagram.startsWith("http") ? instagram : `https://www.instagram.com/${instagram.replace(/^@/, "")}/`;
  const channels: { key: Channel; label: string; ok: boolean }[] = [
    { key: "whatsapp", label: "WhatsApp", ok: phone.length >= 9 },
    { key: "telegram", label: "Telegram", ok: Boolean(telegram) },
    { key: "instagram", label: "Instagram", ok: Boolean(instagram) }
  ];
  const target = () => channel === "whatsapp" ? `https://wa.me/${phone}?text=${encodeURIComponent(msg)}` : channel === "telegram" ? tgLink() : igLink();

  const download = (file: File) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(file); a.download = file.name; a.click();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };

  // WhatsApp gets the text pre-filled; the picture goes to the clipboard (or is downloaded) to paste into the same chat
  const send = async (withPhoto: boolean) => {
    let photoNote = "";
    if (withPhoto) {
      if (!shot) { setNote("Фото визитки ещё готовится — подождите секунду."); return; }
      let copied = false;
      try {
        if ("ClipboardItem" in window && navigator.clipboard?.write) {
          await navigator.clipboard.write([new ClipboardItem({ "image/png": shot.png })]);
          copied = true;
        }
      } catch { copied = false; }
      if (copied) photoNote = "Фото скопировано — в чате удерживайте поле ввода → «Вставить».";
      else { download(shot.file); photoNote = "Фото скачано — прикрепите его через 📎."; }
    }
    if (channel !== "whatsapp") await navigator.clipboard.writeText(msg).catch(() => undefined);
    window.open(target(), "_blank");
    setNote([channel === "whatsapp" ? "Открыт чат WhatsApp с текстом." : "Текст скопирован — вставьте его в чат.", photoNote].filter(Boolean).join(" "));
  };

  const share = async () => {
    if (!shot) return;
    try {
      if (navigator.canShare?.({ files: [shot.file] })) await navigator.share({ files: [shot.file], text: msg });
      else download(shot.file);
    } catch { /* cancelled */ }
  };

  return (
    <section className="card-send">
      <h3>Отправить визитку владельцу</h3>
      {shot ? <img className="inv-shot" src={shot.url} alt="Фото визитки" /> : <div className="inv-shot inv-shot-wait">{shotErr ? `Не удалось сделать фото: ${shotErr}` : "Готовим фото визитки…"}</div>}
      <div className="card-send-row">
        <div className="inv-channels">
          {channels.map((c) => <button key={c.key} type="button" disabled={!c.ok} className={`ch-${c.key}${channel === c.key ? " on" : ""}`} onClick={() => setChannel(c.key)}>{c.label}</button>)}
        </div>
        <div className="card-send-lang">
          {(["tj", "ru", "en"] as const).map((l) => <button key={l} type="button" className={lang2 === l ? "on" : ""} onClick={() => setLang2(l)}>{l.toUpperCase()}</button>)}
        </div>
      </div>
      <div className="inv-row">
        <button type="button" className="inv-btn primary" disabled={!shot || !channels.find((c) => c.key === channel)?.ok} onClick={() => void send(true)}><ImageUp size={16} /> С фото визитки</button>
        <button type="button" className="inv-btn" disabled={!channels.find((c) => c.key === channel)?.ok} onClick={() => void send(false)}><Send size={16} /> Только текст</button>
      </div>
      <div className="inv-row small">
        <button type="button" className="inv-btn" onClick={() => void navigator.clipboard.writeText(msg).then(() => setNote("Текст скопирован"))}><Copy size={15} /> Текст</button>
        <button type="button" className="inv-btn" disabled={!shot} onClick={() => shot && download(shot.file)}><Download size={15} /> Фото</button>
        <button type="button" className="inv-btn" disabled={!shot} onClick={() => void share()}><Send size={15} /> Поделиться</button>
      </div>
      {note && <p className="inv-hint">{note}</p>}
    </section>
  );
}
