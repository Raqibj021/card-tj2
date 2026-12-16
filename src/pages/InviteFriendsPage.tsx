import { Check, Copy, Share2 } from "lucide-react";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router";
import BrandLogo from "../components/BrandLogo";
import WhatsAppIcon from "../components/icons/WhatsAppIcon";
import { useApp } from "../context/AppContext";
import { referralLink, startRepository } from "../lib/startRepository";
import { useAuth } from "../context/AuthContext";
import { Flag, InstagramIcon, TelegramIcon } from "./FreeCardPage";
import "./FreeCardPage.css";
import "./InviteFriendsPage.css";

type Lang = "tj" | "ru" | "en";
/** Filled in per person: their own /start link carries ?ref=<their card>. */
const URL_FREE = "{url}";
const BASE_URL = "https://vizora.tj/start";


const copy = {
  tj: {
    refTitle: "Пайванди шумо: +2\u00a0моҳ барои ҳар дӯст", copyLink: "Нусха", linkCopied: "Пайванд нусхабардорӣ шуд!", refText: "Агар дӯстатон бо ин пайванд визитка пардохт кунад, ба тарофаи шумо 2 моҳ илова мешавад.", refStats: "Даъват шуд: {n} · Илова шуд: {m} моҳ",
    title: "Дӯстонатонро даъват кунед 🎁",
    text: "Паём ва акс тайёранд — интихоб кунед, ба куҷо фиристед.",
    msg: `✨ Салом! Визиткаи электронии худро дар Vizora созед — телефон, WhatsApp, Telegram ва Instagram дар як пайванд. Ҳамагӣ 1 дақиқа!\n\nБо QR-код ва корти NFC мизоҷон шуморо осон меёбанд 🔥\n\nБарои худ созед 👇\n${URL_FREE}`,
    withPhoto: "Фиристодан бо акс", withPhotoSub: "Барномаро интихоб кунед", copy: "Нусхаи матн", copied: "Нусхабардорӣ шуд!", igHint: "Матн нусхабардорӣ шуд — дар Instagram ба Direct ё Stories гузоред.", back: "Сохтани визитка", preview: "Паём"
  },
  ru: {
    refTitle: "Ваша ссылка: +2\u00a0месяца за каждого друга", copyLink: "Копировать", linkCopied: "Ссылка скопирована!", refText: "Если друг оплатит визитку по этой ссылке, к вашему тарифу добавится 2 месяца.", refStats: "Приглашено: {n} · Добавлено: {m} мес.",
    title: "Пригласите друзей 🎁",
    text: "Сообщение и фото уже готовы — выберите, куда отправить.",
    msg: `✨ Привет! Сделай свою электронную визитку на Vizora — телефон, WhatsApp, Telegram и Instagram в одной ссылке. Всего 1 минута!\n\nС QR-кодом и NFC-картой клиенты легко тебя находят 🔥\n\nСделай себе 👇\n${URL_FREE}`,
    withPhoto: "Отправить с фото", withPhotoSub: "Выберите приложение", copy: "Копировать текст", copied: "Скопировано!", igHint: "Текст скопирован — вставьте его в Direct или Stories в Instagram.", back: "Создать визитку", preview: "Сообщение"
  },
  en: {
    refTitle: "Your link: +2\u00a0months per friend", copyLink: "Copy", linkCopied: "Link copied!", refText: "If a friend pays for a card through this link, 2 months are added to your plan.", refStats: "Invited: {n} · Added: {m} months",
    title: "Invite your friends 🎁",
    text: "The message and photo are ready — choose where to send them.",
    msg: `✨ Hi! Make your digital business card on Vizora — phone, WhatsApp, Telegram and Instagram in one link. Takes 1 minute!\n\nWith a QR code and an NFC card clients find you easily 🔥\n\nMake yours 👇\n${URL_FREE}`,
    withPhoto: "Send with photo", withPhotoSub: "Choose an app", copy: "Copy text", copied: "Copied!", igHint: "Text copied — paste it into Instagram Direct or Stories.", back: "Create a card", preview: "Message"
  }
} as const;

const FbIcon = () => (<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden><circle cx="12" cy="12" r="12" fill="#1877f2" /><path d="M13.4 19v-6h2l.3-2.4h-2.3V9.1c0-.7.2-1.1 1.2-1.1h1.2V5.9c-.2 0-1-.1-1.8-.1-1.8 0-3 1.1-3 3.1v1.7H9v2.4h2v6h2.4z" fill="#fff" /></svg>);
const ViberIcon = () => (<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden><circle cx="12" cy="12" r="12" fill="#7360f2" /><path d="M8.6 6.6c.3-.2.7-.2.9.1l1.2 1.6c.2.3.2.7-.1 1l-.6.6c.4 1.2 1.7 2.6 3 3.1l.6-.6c.3-.3.7-.3 1-.1l1.6 1.2c.3.2.3.6.1.9-.7 1-1.6 1.4-2.6 1-2.7-1-4.9-3.2-5.8-5.9-.3-1 .1-2.1.7-2.9z" fill="#fff" /></svg>);
const OkIcon = () => (<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden><circle cx="12" cy="12" r="12" fill="#ee8208" /><circle cx="12" cy="8.6" r="2.4" fill="none" stroke="#fff" strokeWidth="1.8" /><path d="M8.8 12.8c2 1.3 4.4 1.3 6.4 0M12 14.6l-2.8 3M12 14.6l2.8 3" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" fill="none" /></svg>);

export default function InviteFriendsPage() {
  const { language } = useApp();
  const [params] = useSearchParams();
  const initial = (params.get("lang") ?? language) as string;
  const [lang, setLang] = useState<Lang>(initial === "ru" ? "ru" : initial === "en" ? "en" : "tj");
  const [notice, setNotice] = useState("");
  const { user } = useAuth();
  const [ref, setRef] = useState<{ slug: string; friends: number; months: number } | null>(null);
  useEffect(() => {
    if (!user) { setRef(null); return; }
    void startRepository.state().then((s) => {
      if (s?.card?.slug) setRef({ slug: s.card.slug, friends: s.referral.friends, months: s.referral.months });
    });
  }, [user]);
  const IMAGE = "/og-after.jpg";
  const t = copy[lang];
  const link = ref ? referralLink(ref.slug) : BASE_URL;
  const msg = t.msg.replace(URL_FREE, link);
  const enc = encodeURIComponent(msg);

  const flash = (text: string) => { setNotice(text); window.setTimeout(() => setNotice(""), 3500); };
  const copyLink = async () => { await navigator.clipboard.writeText(link).catch(() => undefined); flash(t.linkCopied); };
  const copyText = async () => { await navigator.clipboard.writeText(msg).catch(() => undefined); flash(t.copied); };

  const shareWithPhoto = async () => {
    try {
      const blob = await (await fetch(IMAGE)).blob();
      const file = new File([blob], "vizora.jpg", { type: blob.type || "image/jpeg" });
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], text: msg }); return; }
      if (navigator.share) { await navigator.share({ text: msg, url: link }); return; }
      await copyText();
    } catch (e) {
      if ((e as Error).name !== "AbortError") await copyText();
    }
  };

  const nets: { key: string; label: string; icon: ReactNode; href?: string; onClick?: () => void }[] = [
    { key: "wa", label: "WhatsApp", icon: <WhatsAppIcon size={24} />, href: `https://wa.me/?text=${enc}` },
    { key: "tg", label: "Telegram", icon: <TelegramIcon size={24} />, href: `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(msg.replace(link, "").trim())}` },
    { key: "ig", label: "Instagram", icon: <InstagramIcon size={24} />, onClick: async () => { await navigator.clipboard.writeText(msg).catch(() => undefined); flash(t.igHint); window.open("https://www.instagram.com/direct/inbox/", "_blank"); } },
    { key: "fb", label: "Facebook", icon: <FbIcon />, href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}` },
    { key: "vb", label: "Viber", icon: <ViberIcon />, href: `viber://forward?text=${enc}` },
    { key: "ok", label: "Одноклассники", icon: <OkIcon />, href: `https://connect.ok.ru/offer?url=${encodeURIComponent(link)}` }
  ];

  const style = { "--c1": "#06142e", "--c2": "#123f86", "--acc": "#60a5fa" } as CSSProperties;
  return (
    <main className="free-page invite-page" style={style}>
      <div className="free-bg" aria-hidden><i /><i /><i /></div>
      <header className="free-top">
        <BrandLogo light />
        <span className="invite-langs">{(["tj", "ru", "en"] as const).map((l) => <button key={l} type="button" className={lang === l ? "on" : ""} onClick={() => setLang(l)} aria-label={l}><Flag code={l} /></button>)}</span>
      </header>
      <section className="invite-wrap">
        <div className="free-panel invite-panel">
          <h1>{t.title}</h1>
          <p>{t.text}</p>
          {ref && (
            <div className="invite-ref" title={t.refText}>
              <b>{t.refTitle}</b>
              <div className="invite-ref-link">
                <code>{link.replace("https://", "")}</code>
                <button type="button" onClick={() => void copyLink()} aria-label={t.copyLink} title={t.copyLink}><Copy size={17} /></button>
              </div>
              <small>{t.refStats.replace("{n}", String(ref.friends)).replace("{m}", String(ref.months))}</small>
            </div>
          )}

          <figure className="invite-preview">
            <img src={IMAGE} alt="" />
            <figcaption><small>{t.preview}</small><span>{msg}</span></figcaption>
          </figure>

          <button type="button" className="free-btn invite-main" onClick={() => void shareWithPhoto()}>
            <Share2 size={20} /> <span><b>{t.withPhoto}</b><small>{t.withPhotoSub}</small></span>
          </button>

          <div className="invite-grid">
            {nets.map((n) => n.href
              ? <a key={n.key} className={`invite-net n-${n.key}`} href={n.href} target="_blank" rel="noreferrer" aria-label={n.label} title={n.label}>{n.icon}<span>{n.label}</span></a>
              : <button key={n.key} type="button" className={`invite-net n-${n.key}`} onClick={n.onClick} aria-label={n.label} title={n.label}>{n.icon}<span>{n.label}</span></button>)}
          </div>

          <div className="invite-foot">
            <button type="button" className="invite-copy" onClick={() => void copyText()}><Copy size={15} /> {t.copy}</button>
            <Link className="invite-back" to="/start">{t.back} →</Link>
          </div>
          {notice && <div className="invite-notice" role="status"><Check size={16} /> {notice}</div>}
        </div>
      </section>
    </main>
  );
}
