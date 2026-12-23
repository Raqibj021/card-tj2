import { Check, Copy, Download, Instagram, Loader2, Megaphone, RefreshCw, Send, X } from "lucide-react";
import { toJpeg } from "html-to-image";
import { useEffect, useMemo, useState } from "react";
import AdminShell from "../components/admin/AdminShell";
import { makePromoVideo, makeWinnerVideo, silhouette, wishFor } from "../lib/promoVideo";
import { adminSupabase as supabase } from "../lib/supabase";
import "../components/admin/AdminRecords.css";
import "./AdminWorkspacePolish.css";

// TEMPORARY: Instagram posts for the 50 promo winners. Each post is two pictures:
// 1) the winner, 2) «promo closed 50/50» with everyone. Pictures are drawn here, in the browser,
// from the real card photos. Remove this page after the posts are published.
const WINNERS: [number, ...string[]][] = [[1, "fathullo-fozilzoda"], [2, "miraliyon"], [3, "muhammad-davronovich"], [4, "dushanbe"], [5, "mansurov-muhammadi"], [6, "shomahmadzoda-abdullo"], [7, "mirzokhurshed-maksudov"], [8, "firdavs-norov"], [10, "sunnatullo-rakhmatov-mekhmonalievich"], [11, "dodkhudo-sharifzoda", "dodkhudo-sharifzoda-2"], [13, "asrorov-akmal"], [14, "rezka"], [15, "ikrom-babaev"], [16, "abdullozoda-abdullo"], [17, "muhammad-yusuf"], [18, "mukhtor-faiziev"], [19, "https-t-me-animevozok"], [20, "apt-32-2"], [21, "alisher-sharipov"], [22, "boev"], [23, "muhammad-dovud"], [24, "boboev-bakhtovar-ilhomjonovich"], [25, "khamrozoda-ardasher"], [26, "mahmarasul-qurbonov"], [27, "islom-mirzabaev"], [28, "umed-akhmedov"], [29, "umedjon-uzokov"], [30, "zafar-atlasov"], [31, "nasima-bahramova"], [32, "shukhrat-arzumamadov"], [33, "aleksandr-madibaev"], [34, "zuhurov-akbar"], [35, "fazliddin-kutbiddinov"], [36, "sabina-tukhtaeva"], [37, "pulotov-sievush"], [38, "hidoyatullo-ibrohimov"], [39, "salmon-sukhrobzoda"], [40, "nuraliev-firdavs"], [41, "sherzod-bakhriddinov"], [42, "dzhamshed-kholnazarov"], [43, "abdullo-umarov"], [44, "usmonchon-abdurahmonov"], [45, "dzhuraev-khaidar"], [46, "radzhabov-ilkhom"], [47, "farkhod-salimsho"], [48, "sanginmurod-gaforov"], [49, "abdukarim-zarifzoda"], [50, "ilyos-ibragimov"], [0, "jaborov-maqsudjon-muslimovich"]];
// place 0 = winner added by the admin without a number
const CSS = ".vz{position:relative;overflow:hidden;color:#fff;font-family:Manrope,\"Segoe UI\",sans-serif;-webkit-font-smoothing:antialiased;background:radial-gradient(700px 600px at 85% 8%,rgba(250,204,21,.22),transparent 60%),radial-gradient(900px 800px at 10% 95%,rgba(37,99,235,.55),transparent 62%),radial-gradient(600px 500px at 100% 100%,rgba(20,184,166,.35),transparent 60%),linear-gradient(165deg,#0a1f4d 0%,#061433 50%,#030a1c 100%)}.vz *{box-sizing:border-box;margin:0}.vz:before{content:\"\";position:absolute;inset:0;background:repeating-linear-gradient(0deg,rgba(255,255,255,.04) 0 1px,transparent 1px 60px),repeating-linear-gradient(90deg,rgba(255,255,255,.04) 0 1px,transparent 1px 60px);mask-image:radial-gradient(circle at 50% 45%,#000,transparent 75%)}.vz:after{content:\"\";position:absolute;inset:0;background-image:radial-gradient(circle,#fde68a 0 2px,transparent 3px),radial-gradient(circle,#93c5fd 0 2px,transparent 3px),radial-gradient(circle,#fff 0 1.5px,transparent 2.5px);background-size:230px 210px,310px 290px,170px 190px;background-position:30px 40px,120px 160px,70px 90px;opacity:.55}.vz>*{position:absolute;z-index:1}.vz .logo{left:64px;top:60px;height:46px}.vz .gift{right:64px;top:54px;display:flex;align-items:center;gap:10px;padding:13px 24px;border-radius:999px;background:linear-gradient(90deg,#fde68a,#f59e0b);color:#3b2300;font-weight:800;font-size:22px;letter-spacing:.06em;box-shadow:0 10px 30px rgba(245,158,11,.35)}.vz .gift svg{width:26px;height:26px}.vz .kick{font-weight:800;letter-spacing:.32em;font-size:24px;color:#93c5fd}.vz .big{font-weight:800;letter-spacing:-.03em;line-height:.95;background:linear-gradient(180deg,#fff7d6 0%,#fde68a 40%,#f59e0b 100%);-webkit-background-clip:text;color:transparent;filter:drop-shadow(0 6px 24px rgba(245,158,11,.35))}.vz .place{display:inline-flex;align-items:center;gap:10px;padding:10px 24px;border-radius:14px;background:rgba(255,255,255,.1);border:1.5px solid rgba(253,230,138,.6);font-weight:800;font-size:28px;color:#fde68a}.vz .ph{border-radius:50%;padding:9px;background:conic-gradient(from 200deg,#fde68a,#f59e0b,#fff7d6,#60a5fa,#fde68a);box-shadow:0 30px 80px rgba(0,0,0,.55),0 0 100px rgba(250,204,21,.28)}.vz .ph>div{width:100%;height:100%;border-radius:50%;overflow:hidden;border:7px solid #061433;background:linear-gradient(135deg,#1d4ed8,#0f766e);display:grid;place-items:center}.vz .ph img{width:100%;height:100%;object-fit:cover}.vz .ph span{font-size:120px;font-weight:800;color:#fff}.vz .name{font-weight:800;line-height:1.05;letter-spacing:-.015em}.vz .pos{font-weight:600;color:#93c5fd;line-height:1.25}.vz .fan{width:600px;height:330px}.vz .fan img{position:absolute;width:420px;border-radius:22px;box-shadow:0 24px 50px rgba(0,0,0,.55),0 0 0 1.5px rgba(255,255,255,.25)}.vz .fan img:nth-child(1){left:0;top:46px;transform:rotate(-14deg);filter:brightness(.8)}.vz .fan img:nth-child(2){right:0;top:46px;transform:rotate(14deg);filter:brightness(.8)}.vz .fan img:nth-child(3){left:90px;top:10px;transform:rotate(-2deg);box-shadow:0 30px 70px rgba(0,0,0,.6),0 0 60px rgba(96,165,250,.45),0 0 0 2px rgba(255,255,255,.4)}.vz .wave{position:absolute;right:40px;top:-20px;width:84px;height:84px;border-radius:50%;background:linear-gradient(135deg,#60a5fa,#2563eb);display:grid;place-items:center;box-shadow:0 10px 30px rgba(37,99,235,.6);z-index:2}.vz .wave svg{width:44px;height:44px}.vz .note{font-weight:800;line-height:1.2}.vz .note i{font-style:normal;color:#fde68a}.vz .foot{display:flex;align-items:center;justify-content:space-between;gap:20px;padding:20px 26px;border-radius:22px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16)}.vz .foot b{font-size:26px;font-weight:800;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.vz .foot span{font-size:24px;font-weight:700;color:#93c5fd;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.vz .grid{display:grid;gap:12px}.vz .grid div{aspect-ratio:1;border-radius:50%;overflow:hidden;border:3px solid rgba(253,230,138,.55);background:linear-gradient(135deg,#1d4ed8,#14b8a6);display:grid;place-items:center;font-weight:800;font-size:24px}.vz .grid img{width:100%;height:100%;object-fit:cover}.vz .cta{display:inline-block;padding:16px 30px;border-radius:16px;background:linear-gradient(90deg,#fde68a,#f59e0b);color:#3b2300;font-weight:800;font-size:32px}/* winner · post 1080x1080 */.vz-post .w-kick{left:64px;top:150px}.vz-post .w-big{left:60px;top:190px;font-size:104px}.vz-post .w-place{left:64px;top:310px}.vz-post .w-ph{left:64px;top:400px;width:330px;height:330px}.vz-post .w-who{left:430px;top:440px;right:64px}.vz-post .w-who .name{font-size:52px}.vz-post .w-who .pos{margin-top:12px;font-size:28px}.vz-post .w-fan{left:440px;top:560px;transform:scale(.88);transform-origin:left top}.vz-post .w-note{left:64px;top:780px;width:360px;font-size:30px}.vz-post .w-foot{left:64px;right:64px;bottom:56px}/* winner · story 1080x1920 */.vz-story .logo{top:110px}.vz-story .gift{top:104px}.vz-story .w-kick{left:0;right:0;top:250px;text-align:center}.vz-story .w-big{left:0;right:0;top:300px;text-align:center;font-size:132px}.vz-story .w-place{left:50%;top:450px;transform:translateX(-50%)}.vz-story .w-ph{left:50%;top:560px;width:440px;height:440px;margin-left:-220px}.vz-story .w-who{left:70px;right:70px;top:1040px;text-align:center}.vz-story .w-who .name{font-size:66px}.vz-story .w-who .pos{margin-top:14px;font-size:32px}.vz-story .w-fan{left:50%;top:1260px;margin-left:-300px}.vz-story .w-note{left:70px;right:70px;top:1620px;text-align:center;font-size:36px}.vz-story .w-foot{left:64px;right:64px;bottom:120px}/* closed · post */.vz-post .c-big{left:60px;top:150px;font-size:80px}.vz-post .c-sub{left:64px;top:360px;font-size:30px;font-weight:700;color:rgba(255,255,255,.85)}.vz-post .c-num{right:64px;top:150px;text-align:right}.vz-post .c-num b{display:block;font-size:128px;font-weight:800;line-height:.9;color:#fff}.vz-post .c-num small{font-size:24px;font-weight:800;letter-spacing:.12em;color:#fde68a}.vz-post .c-grid{left:64px;right:64px;top:430px;grid-template-columns:repeat(10,1fr)}.vz-post .c-fan{left:40px;bottom:40px;transform:scale(.62);transform-origin:left bottom}.vz-post .c-cta{right:64px;bottom:70px;width:520px;text-align:right}.vz .wish{font-size:24px;font-weight:700;font-style:italic;line-height:1.3;color:#fde68a}.vz-post .w-wish{left:64px;right:64px;top:872px}.vz-story .w-note{top:1590px}.vz-story .w-wish{left:90px;right:90px;top:1655px;text-align:center;font-size:28px}.vz-post .c-sub{font-size:27px;right:64px}.vz-post .c-cta p{font-size:28px;font-weight:800;line-height:1.25;margin-bottom:20px}/* closed · story */.vz-story .c-big{left:0;right:0;top:250px;text-align:center;font-size:130px}.vz-story .c-num{left:0;right:0;top:540px;text-align:center}.vz-story .c-num b{display:block;font-size:190px;font-weight:800;line-height:.9;color:#fff}.vz-story .c-num small{font-size:30px;font-weight:800;letter-spacing:.14em;color:#fde68a}.vz-story .c-sub{left:0;right:0;top:800px;text-align:center;font-size:36px;font-weight:700;color:rgba(255,255,255,.85)}.vz-story .c-grid{left:70px;right:70px;top:880px;grid-template-columns:repeat(8,1fr)}.vz-story .c-grid div:nth-child(n+25),.vz-post .c-grid div:nth-child(n+31){display:none}.vz-story .c-fan{left:50%;top:1340px;margin-left:-300px;transform:scale(.85);transform-origin:center top}.vz-story .c-cta{left:70px;right:70px;bottom:120px;text-align:center}.vz-story .c-cta p{font-size:34px;font-weight:800;line-height:1.25;margin-bottom:22px}";
const LOGO = "/brand/vizora-logo-white.png";

type Lang = "ru" | "tj";
type Person = { noPhoto?: boolean; place: number; slug: string; name: string; pos: string; photo: string; lang: Lang; theme: string; igs: string[] };
type Row = { id: string; owner_id: string; slug: string; full_name: string | null; position: string | null; specialist_title: string | null; specialist_city: string | null; photo_path: string | null; contacts: Record<string, string> | null; language: string | null; theme: string | null };

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c] as string));
const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
const handle = (v?: string) => {
  let s = String(v || "").trim(); if (!s) return "";
  s = s.replace(/^https?:\/\/(www\.)?instagram\.com\//i, "").split("?")[0].replace(/\/+$/, "").replace(/^@/, "").trim();
  return /^[A-Za-z0-9._]{2,30}$/.test(s) ? s.toLowerCase() : "";
};
const cleanPos = (v: string) => {
  const s = v.replace(/^[\s,.\-–—]+/, "").trim();
  if (s.replace(/[^A-Za-zА-Яа-яЁёҲҳҚқҒғӢӣӮӯҶҷ]/g, "").length <= 2) return "";
  return s[0].toUpperCase() + s.slice(1);
};
const num = (n: number) => String(n).padStart(2, "0");

type Fmt = "post" | "story";
const SIZES: Record<Fmt, [number, number]> = { post: [1080, 1080], story: [1080, 1920] };

async function draw(html: string, fmt: Fmt): Promise<Blob> {
  const [W, H] = SIZES[fmt];
  const host = document.createElement("div");
  host.style.cssText = "position:fixed;left:0;top:0;opacity:0.01;pointer-events:none;z-index:-1";
  host.innerHTML = `<style>${CSS}</style><div data-shot class="vz vz-${fmt}" style="width:${W}px;height:${H}px">${html}</div>`;
  document.body.appendChild(host);
  try {
    await document.fonts.ready;
    await Promise.race([
      Promise.all(Array.from(host.querySelectorAll("img")).map((img) => (img.complete ? null : new Promise((r) => { img.onload = img.onerror = r; })))),
      new Promise((r) => setTimeout(r, 10000))
    ]);
    // a long name or title gets smaller until it fits in two lines
    host.querySelectorAll<HTMLElement>("[data-fit]").forEach((el) => {
      const [max, min] = el.dataset.fit!.split(",").map(Number);
      let s = max; el.style.fontSize = `${s}px`;
      const lh = () => parseFloat(getComputedStyle(el).lineHeight) || s * 1.1;
      while (el.scrollHeight > lh() * 2 + 2 && s > min) { s -= 2; el.style.fontSize = `${s}px`; }
    });
    const node = host.querySelector("[data-shot]") as HTMLElement;
    const url = await toJpeg(node, { quality: 0.93, pixelRatio: 1, cacheBust: true, imagePlaceholder: "data:image/gif;base64,R0lGODlhAQABAAAAACw=" });
    return await (await fetch(url)).blob();
  } finally { host.remove(); }
}

const GIFT_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5"/></svg>`;
const WAVE_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"><path d="M6 8.3a6 6 0 0 1 0 7.4M9.5 6a10 10 0 0 1 0 12M13 4a14 14 0 0 1 0 16"/></svg>`;
// the real NFC cards we give: two behind, the classic Vizora card in front
const fan = (cls: string) => `<div class="fan ${cls}"><img src="/images/services/nfc/nfc-04.webp" alt=""><img src="/images/services/nfc/nfc-10.webp" alt=""><img src="/images/services/nfc/nfc-06.webp" alt=""><div class="wave">${WAVE_SVG}</div></div>`;
const top = (gift: string) => `<img class="logo" src="${LOGO}" alt=""><div class="gift">${GIFT_SVG}${gift}</div>`;

function winnerHtml(p: Person) {
  const t = p.lang === "tj"
    ? { gift: "ТӮҲФА", kick: "АКСИЯИ VIZORA", big: "ҒОЛИБ", place: p.place ? `Ҷойи №${num(p.place)} аз 50` : "Ғолиби аксия", note: `Корти NFC-и Vizora <i>тӯҳфа</i> мегирад`, wish: `${wishFor("tj", p.place)} — дастаи Vizora` }
    : { gift: "ПОДАРОК", kick: "АКЦИЯ VIZORA", big: "ПОБЕДИТЕЛЬ", place: p.place ? `Место №${num(p.place)} из 50` : "Победитель акции", note: `Получает NFC-карту Vizora <i>в подарок</i>`, wish: `${wishFor("ru", p.place)} — команда Vizora` };
  const photo = p.photo ? `<img src="${esc(p.photo)}" crossorigin="anonymous" alt="">` : `<span>${esc(initials(p.name))}</span>`;
  return `${top(t.gift)}<div class="kick w-kick">${t.kick}</div><div class="big w-big">${t.big}</div><div class="place w-place">★ ${t.place}</div>
  <div class="ph w-ph"><div>${photo}</div></div>
  <div class="w-who"><div class="name" data-fit="${66},36">${esc(p.name)}</div><div class="pos" data-fit="32,22">${esc(p.pos)}</div></div>
  ${fan("w-fan")}<div class="note w-note">${t.note}</div><div class="wish w-wish">“${t.wish}”</div>
  <div class="foot w-foot"><b>vizora.tj/${esc(p.slug)}</b><span>${p.igs.map((h) => "@" + esc(h)).join(" ")}</span></div>`;
}

function closedHtml(lang: Lang, people: Person[]) {
  const t = lang === "tj"
    ? { gift: "50/50", big: "АКСИЯ<br>АНҶОМ ЁФТ", seats: "ҶОЙ БАНД ШУД", sub: "Ташаккур ба ҳама! Барору комёбӣ ва мизоҷони нав таманно дорем 💙", cta: "Кортҳои NFC дар чоп. Акнун визитка барои ҳама — дар 1 дақиқа" }
    : { gift: "50/50", big: "АКЦИЯ<br>ЗАВЕРШЕНА", seats: "МЕСТ ЗАНЯТО", sub: "Спасибо каждому! Желаем всем успехов и новых клиентов 💙", cta: "NFC-карты уже в печати. Теперь визитка для всех — за 1 минуту" };
  const sorted = [...people.filter((p) => p.photo), ...people.filter((p) => !p.photo)];
  const grid = sorted.slice(0, 49).map((p) => p.photo ? `<div><img src="${esc(p.photo)}" crossorigin="anonymous" alt=""></div>` : `<div>${esc(initials(p.name))}</div>`).join("");
  return `${top(t.gift)}<div class="big c-big">${t.big}</div><div class="c-num"><b>50/50</b><small>${t.seats}</small></div><div class="c-sub">${t.sub}</div>
  <div class="grid c-grid">${grid}</div>${fan("c-fan")}<div class="c-cta"><p>${t.cta}</p><span class="cta">vizora.tj/start</span></div>`;
}

function caption(p: Person) {
  const at = p.igs.map((h) => "@" + h).join(" ");
  if (p.lang === "tj") return [
    p.place ? `🎉 Ғолиби аксияи Vizora — ҷойи №${num(p.place)} аз 50!` : "🎉 Ғолиби аксияи Vizora!", "",
    `Табрик ба ${p.name}${p.pos ? ` (${p.pos})` : ""}${at ? ` — ${at}` : ""}!`,
    "🎁 Корти NFC-и Vizora тӯҳфа мегирад: як ламс бо телефон — ва визиткаи электронӣ кушода мешавад, тамос захира мешавад.", "",
    `👉 Визитка: vizora.tj/${p.slug}`, "",
    "Аксия ба анҷом расид — ҳамаи 50 ҷой банд шуд. Акнун ҳар кас метавонад визиткаи электронӣ дар 1 дақиқа гирад: vizora.tj/start", "",
    "#Vizora #визитка #NFC #Душанбе #Тоҷикистон"].join("\n");
  return [
    p.place ? `🎉 Победитель акции Vizora — место №${num(p.place)} из 50!` : "🎉 Победитель акции Vizora!", "",
    `Поздравляем ${p.name}${p.pos ? ` (${p.pos})` : ""}${at ? ` — ${at}` : ""}!`,
    "🎁 В подарок — NFC-карта Vizora: одно касание телефоном, и электронная визитка открыта, контакт сохранён.", "",
    `👉 Визитка: vizora.tj/${p.slug}`, "",
    "Акция завершена — все 50 мест заняты. Теперь электронную визитку может оформить каждый за 1 минуту: vizora.tj/start", "",
    "#Vizora #визитка #NFC #Душанбе #Таджикистан"].join("\n");
}

export default function AdminPromoPostsPage() {
  const [people, setPeople] = useState<Person[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<Person | null>(null);
  const [shots, setShots] = useState<{ slug: string; files: File[]; urls: string[] } | null>(null);
  const [closed, setClosed] = useState<Partial<Record<string, File>>>({});
  const [fmt, setFmt] = useState<Fmt>("post");
  const [vLang, setVLang] = useState<Lang>("ru");
  const [video, setVideo] = useState<{ file: File; url: string } | null>(null);
  const [vProgress, setVProgress] = useState<number | null>(null);
  const makeVideo = async () => {
    setVideo(null); setVProgress(0);
    try {
      const file = await makePromoVideo(people, vLang, setVProgress);
      setVideo({ file, url: URL.createObjectURL(file) });
    } catch (e) { setError(`Видео: ${e instanceof Error ? e.message : String(e)}`); }
    finally { setVProgress(null); }
  };
  const shareVideo = async () => {
    if (!video) return;
    try { if (navigator.canShare?.({ files: [video.file] })) await navigator.share({ files: [video.file] }); else download(video.file); } catch { /* closed */ }
  };
  const [note, setNote] = useState("");
  const [done, setDone] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem("vizora.promoPostsDone") || "[]"); } catch { return []; } });

  useEffect(() => {
    if (!supabase) return;
    const slugs = WINNERS.flatMap(([, ...s]) => s);
    void supabase.from("cards").select("id,owner_id,slug,full_name,position,specialist_title,specialist_city,photo_path,contacts,language,theme").in("slug", slugs).then(({ data, error: e }) => {
      setLoading(false);
      if (e) { setError(e.message); return; }
      const rows = (data ?? []) as Row[];
      const list: Person[] = [];
      for (const [place, ...s] of WINNERS) {
        const found = s.map((slug) => rows.find((r) => r.slug === slug)).filter(Boolean) as Row[];
        if (!found.length) continue;
        const c = found[0];
        list.push({
          place, slug: c.slug, name: String(c.full_name || "").trim(),
          pos: [cleanPos(String(c.specialist_title || c.position || "")), String(c.specialist_city || "").trim()].filter(Boolean).join(" · "),
          photo: c.photo_path || silhouette(String(c.full_name || "")), noPhoto: !c.photo_path, lang: c.language === "tj" ? "tj" : "ru", theme: c.theme || "blue",
          igs: [...new Set(found.map((r) => handle(r.contacts?.instagram)).filter(Boolean))]
        });
      }
      setPeople(list);
      // cards without photo_path: take any picture that was uploaded into the card's own folder (a logo)
      void Promise.all(list.filter((p) => p.noPhoto).map(async (p) => {
        const r = rows.find((x) => x.slug === p.slug); if (!r || !supabase) return;
        const folder = `${r.owner_id}/${r.id}`;
        const { data: files } = await supabase.storage.from("card-assets").list(folder);
        const f = (files ?? []).find((x) => /\.(webp|png|jpe?g)$/i.test(x.name));
        if (f) p.photo = supabase.storage.from("card-assets").getPublicUrl(`${folder}/${f.name}`).data.publicUrl;
      }).map((x) => x.catch(() => undefined))).then(() => setPeople([...list]));
    });
  }, []);

  const [wVideo, setWVideo] = useState<{ file: File; url: string } | null>(null);
  const [wProg, setWProg] = useState<number | null>(null);
  const openPerson = async (p: Person, f: Fmt = fmt) => {
    setOpen(p); setShots(null); setNote(""); setWVideo(null);
    if (f === "story") {
      setWProg(0);
      try { const file = await makeWinnerVideo(p, p.lang, setWProg); setWVideo({ file, url: URL.createObjectURL(file) }); }
      catch (e) { setNote(`Видео: ${e instanceof Error ? e.message : String(e)}`); }
      finally { setWProg(null); }
      return;
    }
    try {
      const key = `${p.lang}-${f}`;
      let closedFile = closed[key];
      if (!closedFile) {
        closedFile = new File([await draw(closedHtml(p.lang, people), f)], `vizora-aksiya-50-${key}.jpg`, { type: "image/jpeg" });
        const cf = closedFile;
        setClosed((c) => ({ ...c, [key]: cf }));
      }
      const winner = new File([await draw(winnerHtml(p), f)], `vizora-${p.place ? num(p.place) : "pobeditel"}-${p.slug}-${f}.jpg`, { type: "image/jpeg" });
      const files = [winner, closedFile];
      setShots({ slug: p.slug, files, urls: files.map((x) => URL.createObjectURL(x)) });
    } catch (e) {
      setNote(`Не удалось нарисовать: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  const toggleDone = (slug: string) => setDone((d) => {
    const next = d.includes(slug) ? d.filter((x) => x !== slug) : [...d, slug];
    try { localStorage.setItem("vizora.promoPostsDone", JSON.stringify(next)); } catch { /* ignore */ }
    return next;
  });

  // Instagram does not take a caption from other apps: the text goes to the clipboard, the two pictures to the share sheet
  const publish = async () => {
    if (!open || !shots) return;
    await navigator.clipboard.writeText(caption(open)).catch(() => undefined);
    try {
      if (navigator.canShare?.({ files: shots.files })) {
        await navigator.share({ files: shots.files });
        setNote("Текст скопирован. В Instagram вставьте его в подпись" + (open.igs.length ? `, нажмите «Отметить людей» → «Пригласить соавтора» и выберите ${open.igs.map((h) => "@" + h).join(", ")}.` : "."));
      } else {
        shots.files.forEach(download);
        setNote("Этот браузер не умеет «Поделиться» файлами: фото скачаны, текст скопирован. Опубликуйте их в Instagram из галереи.");
      }
    } catch { /* closed the share sheet */ }
  };

  const download = (f: File) => { const a = document.createElement("a"); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
  const withIg = useMemo(() => people.filter((p) => p.igs.length).length, [people]);

  return (
    <AdminShell compact title="Посты акции" description="Временный раздел: готовые публикации победителей для Instagram."
      actions={<button className="admin-toolbar-button" onClick={() => window.location.reload()}><RefreshCw size={16} /><span className="admin-btn-label">Обновить</span></button>}>
      <div className="admin-records-workspace pp-page">
        <p className="pp-hint"><Megaphone size={14} /> Нажмите на человека: появятся 2 фото (победитель + «Акция завершена 50/50») и готовый текст. Опубликовано: {done.length} из {people.length} · с Instagram: {withIg}</p>
        <div className="pp-video">
          <b>🎬 Видео 9:16 — для Stories и Reels</b>
          <div className="pp-fmt">{(["ru", "tj"] as const).map((l) => <button key={l} type="button" className={vLang === l ? "on" : ""} onClick={() => setVLang(l)}>{l.toUpperCase()}</button>)}</div>
          <button type="button" className="pp-main" disabled={!people.length || vProgress !== null} onClick={() => void makeVideo()}>
            {vProgress !== null ? <><Loader2 size={15} className="spin" /> Записываем… {Math.round(vProgress * 100)}%</> : "Сделать видео (14 сек)"}
          </button>
          {vProgress !== null && <small>Не закрывайте и не сворачивайте страницу, пока идёт запись.</small>}
          {video && <><video src={video.url} controls playsInline muted /><small>{video.file.type} · {(video.file.size / 1048576).toFixed(1)} МБ</small><div className="pp-actions"><button type="button" className="pp-main" onClick={() => void shareVideo()}><Send size={15} /> Поделиться в Instagram</button><button type="button" className="pp-ico" title="Скачать" onClick={() => download(video.file)}><Download size={15} /></button></div><small>Без звука — музыку добавьте в Instagram.</small></>}
        </div>
        {loading && <p className="pp-hint"><Loader2 size={14} className="spin" /> Загружаем…</p>}
        {error && <p className="pp-hint pp-err">{error}</p>}
        <ul className="pp-list">
          {people.map((p) => (
            <li key={p.slug}><button type="button" onClick={() => void openPerson(p)} className={done.includes(p.slug) ? "is-done" : ""}>
              <span className="pp-ava">{p.photo ? <img src={p.photo} alt="" /> : initials(p.name)}</span>
              <span className="pp-name"><b>{p.place ? `№${num(p.place)} · ` : ""}{p.name}</b><small>{p.igs.length ? p.igs.map((h) => "@" + h).join(" ") : "без Instagram"}</small></span>
              <Instagram size={16} />
            </button><button type="button" className={`pp-mark${done.includes(p.slug) ? " on" : ""}`} title="Отметить: опубликовано" onClick={() => toggleDone(p.slug)}><Check size={18} strokeWidth={3} /></button></li>
          ))}
        </ul>
      </div>
      {open && (
        <div className="pp-back" onClick={() => setOpen(null)}>
          <div className="pp-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <button type="button" className="pp-close" onClick={() => setOpen(null)} aria-label="Закрыть"><X size={18} /></button>
            <b className="pp-title">{open.place ? `№${num(open.place)} · ` : ""}{open.name}</b>
            <div className="pp-fmt">
              {(["post", "story"] as const).map((f) => <button key={f} type="button" className={fmt === f ? "on" : ""} onClick={() => { setFmt(f); void openPerson(open, f); }}>{f === "post" ? "Пост 1:1 · фото" : "Stories/Reels · видео"}</button>)}
            </div>
            {fmt === "story" ? (
              <div className="pp-video">
                {wVideo ? <video src={wVideo.url} controls playsInline muted autoPlay loop /> : <div className="pp-wait"><Loader2 size={20} className="spin" /> Записываем видео… {Math.round((wProg ?? 0) * 100)}% — не сворачивайте страницу</div>}
                {wVideo && <small>{wVideo.file.type} · {(wVideo.file.size / 1048576).toFixed(1)} МБ</small>}{wVideo && <div className="pp-actions"><button type="button" className="pp-main" onClick={async () => { await navigator.clipboard.writeText(caption(open)).catch(() => undefined); try { if (navigator.canShare?.({ files: [wVideo.file] })) await navigator.share({ files: [wVideo.file] }); else download(wVideo.file); } catch { /* closed */ } }}><Send size={15} /> Поделиться</button><button type="button" className="pp-ico" title="Скачать" onClick={() => download(wVideo.file)}><Download size={15} /></button></div>}
              </div>
            ) : (
            <div className={`pp-shots ${fmt}`}>
              {shots ? shots.urls.map((u, i) => <img key={u} src={u} alt={i ? "Акция завершена" : "Победитель"} />) : <div className="pp-wait"><Loader2 size={20} className="spin" /> Рисуем фото…</div>}
            </div>
            )}
            <textarea readOnly value={caption(open)} rows={7} />
            <div className="pp-actions">
              <button type="button" className="pp-main" disabled={!shots} onClick={() => void publish()}><Send size={15} /> Опубликовать в Instagram</button>
              <button type="button" className="pp-ico" title="Копировать текст" onClick={() => void navigator.clipboard.writeText(caption(open)).then(() => setNote("Текст скопирован"))}><Copy size={15} /></button>
              <button type="button" className="pp-ico" title="Скачать фото" disabled={!shots} onClick={() => shots?.files.forEach(download)}><Download size={15} /></button>
            </div>
            <label className="pp-done"><input type="checkbox" checked={done.includes(open.slug)} onChange={() => toggleDone(open.slug)} /> Опубликовано</label>
            {note && <p className="pp-note">{note}</p>}
          </div>
        </div>
      )}
    </AdminShell>
  );
}
