import { Copy, Download, Instagram, Loader2, Megaphone, RefreshCw, Send, X } from "lucide-react";
import { toJpeg } from "html-to-image";
import { useEffect, useMemo, useState } from "react";
import AdminShell from "../components/admin/AdminShell";
import { adminSupabase as supabase } from "../lib/supabase";
import "../components/admin/AdminRecords.css";
import "./AdminWorkspacePolish.css";

// TEMPORARY: Instagram posts for the 50 promo winners. Each post is two pictures:
// 1) the winner, 2) «promo closed 50/50» with everyone. Pictures are drawn here, in the browser,
// from the real card photos. Remove this page after the posts are published.
const WINNERS: [number, ...string[]][] = [[1, "fathullo-fozilzoda"], [2, "miraliyon"], [3, "muhammad-davronovich"], [4, "dushanbe"], [5, "mansurov-muhammadi"], [6, "shomahmadzoda-abdullo"], [7, "mirzokhurshed-maksudov"], [8, "firdavs-norov"], [10, "sunnatullo-rakhmatov-mekhmonalievich"], [11, "dodkhudo-sharifzoda", "dodkhudo-sharifzoda-2"], [13, "asrorov-akmal"], [14, "rezka"], [15, "ikrom-babaev"], [16, "abdullozoda-abdullo"], [17, "muhammad-yusuf"], [18, "mukhtor-faiziev"], [19, "https-t-me-animevozok"], [20, "apt-32-2"], [21, "alisher-sharipov"], [22, "boev"], [23, "muhammad-dovud"], [24, "boboev-bakhtovar-ilhomjonovich"], [25, "khamrozoda-ardasher"], [26, "mahmarasul-qurbonov"], [27, "islom-mirzabaev"], [28, "umed-akhmedov"], [29, "umedjon-uzokov"], [30, "zafar-atlasov"], [31, "nasima-bahramova"], [32, "shukhrat-arzumamadov"], [33, "aleksandr-madibaev"], [34, "zuhurov-akbar"], [35, "fazliddin-kutbiddinov"], [36, "sabina-tukhtaeva"], [37, "pulotov-sievush"], [38, "hidoyatullo-ibrohimov"], [39, "salmon-sukhrobzoda"], [40, "nuraliev-firdavs"], [41, "sherzod-bakhriddinov"], [42, "dzhamshed-kholnazarov"], [43, "abdullo-umarov"], [44, "usmonchon-abdurahmonov"], [45, "dzhuraev-khaidar"], [46, "radzhabov-ilkhom"], [47, "farkhod-salimsho"], [48, "sanginmurod-gaforov"], [49, "abdukarim-zarifzoda"], [50, "ilyos-ibragimov"]];
const POSTER_CSS = ".pz-p{position:relative;width:1080px;height:1350px;overflow:hidden;color:#fff;  background:radial-gradient(900px 700px at 88% -8%,var(--a1) 0%,transparent 62%),radial-gradient(800px 700px at -10% 108%,#1d4ed8 0%,transparent 60%),linear-gradient(160deg,#071a3d 0%,#050f26 55%,#040a1a 100%)}.pz-p:before{content:\"\";position:absolute;inset:0;background:repeating-linear-gradient(0deg,rgba(255,255,255,.035) 0 1px,transparent 1px 54px),repeating-linear-gradient(90deg,rgba(255,255,255,.035) 0 1px,transparent 1px 54px);mask-image:radial-gradient(circle at 50% 40%,#000 0%,transparent 75%)}.pz-top{position:absolute;left:64px;right:64px;top:58px;display:flex;align-items:center;justify-content:space-between}.pz-top img{height:44px}.pz-pill{display:flex;align-items:center;gap:12px;padding:14px 24px;border-radius:999px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.18);font-weight:800;font-size:22px;letter-spacing:.06em}.pz-pill svg{width:28px;height:28px;color:var(--a2)}.pz-head{position:absolute;left:0;right:0;top:165px;text-align:center}.pz-head h1{font-size:74px;font-weight:800;letter-spacing:-.02em;line-height:1}.pz-head .pz-place{display:inline-flex;margin-top:22px;padding:10px 26px;border-radius:999px;background:linear-gradient(90deg,var(--a1),var(--a2));font-size:28px;font-weight:800;color:#04122b;letter-spacing:.02em}.pz-ph{position:absolute;left:50%;top:372px;width:400px;height:400px;margin-left:-200px;border-radius:50%;padding:10px;background:conic-gradient(from 210deg,var(--a2),#fff 25%,var(--a1) 50%,#3b82f6 75%,var(--a2));box-shadow:0 30px 90px rgba(0,0,0,.55),0 0 120px color-mix(in srgb,var(--a1) 45%,transparent)}.pz-id-photo{width:100%;height:100%;border-radius:50%;overflow:hidden;background:#0b1834;border:8px solid #061331;display:grid;place-items:center}.pz-ph img{width:100%;height:100%;object-fit:cover}.pz-ph span{font-size:150px;font-weight:800;background:linear-gradient(135deg,#fff,var(--a2));-webkit-background-clip:text;color:transparent}.pz-badge{position:absolute;right:18px;bottom:22px;width:86px;height:86px;border-radius:50%;background:linear-gradient(135deg,#ffd76a,#f59e0b);border:7px solid #061331;display:grid;place-items:center;color:#3b2300}.pz-badge svg{width:40px;height:40px}.pz-who{position:absolute;left:70px;right:70px;top:808px;text-align:center}.pz-who h2{font-size:64px;font-weight:800;line-height:1.08;letter-spacing:-.015em}.pz-who p{margin-top:14px;font-size:31px;font-weight:600;color:var(--a2);line-height:1.25}.pz-bottom{position:absolute;left:64px;right:64px;bottom:60px;display:flex;align-items:center;gap:34px;padding:28px 30px;border-radius:30px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.14);backdrop-filter:blur(6px)}.pz-nfc{flex:none;position:relative;width:250px;height:158px;border-radius:18px;transform:rotate(-7deg);background:linear-gradient(135deg,#0b2d6b 0%,var(--a1) 120%);box-shadow:0 18px 40px rgba(0,0,0,.5),inset 0 0 0 1.5px rgba(255,255,255,.22);overflow:hidden}.pz-nfc:after{content:\"\";position:absolute;inset:0;background:linear-gradient(120deg,transparent 40%,rgba(255,255,255,.18) 50%,transparent 60%)}.pz-nfc img{position:absolute;left:18px;top:18px;height:20px}.pz-nfc .pz-w{position:absolute;right:16px;top:14px;width:30px;height:30px;color:#fff;opacity:.9}.pz-nfc b{position:absolute;left:18px;right:18px;bottom:36px;font-size:17px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.pz-nfc small{position:absolute;left:18px;bottom:16px;font-size:12px;font-weight:700;letter-spacing:.12em;opacity:.75}.pz-txt{min-width:0}.pz-txt b{display:block;font-size:31px;font-weight:800;line-height:1.2}.pz-txt span{display:block;margin-top:12px;font-size:24px;font-weight:700;color:var(--a2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.pz-txt em{display:block;margin-top:6px;font-style:normal;font-size:22px;font-weight:700;color:rgba(255,255,255,.7)}";
const CLOSED_CSS = ".pzc-p{position:relative;width:1080px;height:1350px;overflow:hidden;color:#fff;background:radial-gradient(900px 700px at 90% -10%,#2563eb 0%,transparent 60%),radial-gradient(800px 700px at -10% 110%,#14b8a6 0%,transparent 55%),linear-gradient(160deg,#071a3d,#040a1a)}.pzc-p:before{content:\"\";position:absolute;inset:0;background:repeating-linear-gradient(0deg,rgba(255,255,255,.035) 0 1px,transparent 1px 54px),repeating-linear-gradient(90deg,rgba(255,255,255,.035) 0 1px,transparent 1px 54px)}.pzc-top{position:absolute;left:64px;right:64px;top:58px;display:flex;align-items:center;justify-content:space-between}.pzc-top img{height:44px}.pzc-stamp{padding:12px 22px;border-radius:999px;border:2px solid #fbbf24;color:#fbbf24;font-weight:800;font-size:22px;letter-spacing:.1em}.pzc-head{position:absolute;left:64px;right:64px;top:160px}.pzc-head h1{font-size:80px;max-width:560px;font-weight:800;line-height:.98;letter-spacing:-.03em}.pzc-head h1 i{font-style:normal;background:linear-gradient(90deg,#7cc4ff,#5eead4);-webkit-background-clip:text;color:transparent}.pzc-head p{margin-top:24px;font-size:34px;font-weight:700;color:rgba(255,255,255,.82)}.pzc-big{position:absolute;right:64px;top:170px;text-align:right}.pzc-big b{display:block;font-size:136px;font-weight:800;line-height:.9;background:linear-gradient(180deg,#fff,#7cc4ff);-webkit-background-clip:text;color:transparent}.pzc-big small{font-size:26px;font-weight:800;color:#7cc4ff;letter-spacing:.06em}.pzc-grid{position:absolute;left:64px;right:64px;top:520px;display:grid;grid-template-columns:repeat(8,1fr);gap:14px}.pzc-grid div{aspect-ratio:1;border-radius:50%;overflow:hidden;border:4px solid rgba(255,255,255,.18);background:linear-gradient(135deg,#1d4ed8,#14b8a6);display:grid;place-items:center;font-weight:800;font-size:30px}.pzc-grid img{width:100%;height:100%;object-fit:cover}.pzc-foot{position:absolute;left:64px;right:64px;bottom:60px;padding:30px 34px;border-radius:30px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.16)}.pzc-foot b{display:block;font-size:34px;font-weight:800}.pzc-foot span{display:block;margin-top:10px;font-size:26px;font-weight:600;color:rgba(255,255,255,.78)}.pzc-foot em{display:inline-block;margin-top:16px;padding:10px 22px;border-radius:14px;background:linear-gradient(90deg,#7cc4ff,#5eead4);color:#04122b;font-style:normal;font-weight:800;font-size:28px}";
const LOGO = "/brand/vizora-logo-white.png";

type Lang = "ru" | "tj";
type Person = { place: number; slug: string; name: string; pos: string; photo: string; lang: Lang; theme: string; igs: string[] };
type Row = { slug: string; full_name: string | null; position: string | null; specialist_title: string | null; specialist_city: string | null; photo_path: string | null; contacts: Record<string, string> | null; language: string | null; theme: string | null };

const COLORS: Record<string, [string, string]> = { teal: ["#14b8a6", "#5eead4"], blue: ["#2563eb", "#7cc4ff"], navy: ["#1e3a8a", "#93c5fd"], graphite: ["#475569", "#cbd5e1"], burgundy: ["#9f1239", "#fda4af"], violet: ["#7c3aed", "#c4b5fd"] };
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

// the design is 1080x1350; it is scaled into a square post or a 9:16 story on the same dark background
async function draw(html: string, css: string, fmt: Fmt): Promise<Blob> {
  const [W, H] = SIZES[fmt]; const k = Math.min(W / 1080, H / 1350);
  const host = document.createElement("div");
  host.style.cssText = "position:fixed;left:0;top:0;opacity:0.01;pointer-events:none;z-index:-1;font-family:Manrope,'Segoe UI',sans-serif;-webkit-font-smoothing:antialiased";
  host.innerHTML = `<style>${css}</style><div data-shot style="width:${W}px;height:${H}px;display:grid;place-items:center;overflow:hidden;background:radial-gradient(900px 900px at 90% 0%,#123a7a,transparent 60%),radial-gradient(900px 900px at 0% 100%,#0e2f6e,transparent 60%),#050f26"><div style="width:1080px;height:1350px;flex:none;transform:scale(${k})">${html}</div></div>`;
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

function winnerHtml(p: Person) {
  const t = p.lang === "tj"
    ? { pill: "КОРТИ NFC ТӮҲФА", title: "Ғолиби аксия", place: `Ҷойи №${num(p.place)} аз 50`, gift: "Корти NFC-и Vizora тӯҳфа мегирад" }
    : { pill: "NFC-КАРТА В ПОДАРОК", title: "Победитель акции", place: `Место №${num(p.place)} из 50`, gift: "Получает NFC-карту Vizora в подарок" };
  const [a1, a2] = COLORS[p.theme] ?? COLORS.blue;
  const photo = p.photo ? `<img src="${esc(p.photo)}" crossorigin="anonymous" alt="">` : `<span>${esc(initials(p.name))}</span>`;
  return `<div class="pz-p" style="--a1:${a1};--a2:${a2}">
  <div class="pz-top"><img src="${LOGO}" alt=""><div class="pz-pill"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5"/></svg><span>${t.pill}</span></div></div>
  <div class="pz-head"><h1>${t.title}</h1><div class="pz-place">${t.place}</div></div>
  <div class="pz-ph"><div class="pz-id-photo">${photo}</div><div class="pz-badge"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7.1L12 17.3 5.8 21l1.6-7.1L2 9.2l7.1-.6z"/></svg></div></div>
  <div class="pz-who"><h2 data-fit="64,40">${esc(p.name)}</h2><p data-fit="31,22">${esc(p.pos)}</p></div>
  <div class="pz-bottom"><div class="pz-nfc"><img src="${LOGO}" alt=""><svg class="pz-w" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 8.3a6 6 0 0 1 0 7.4M9.5 6a10 10 0 0 1 0 12M13 4a14 14 0 0 1 0 16"/></svg><b>${esc(p.name)}</b><small>NFC · VIZORA.TJ</small></div>
  <div class="pz-txt"><b>${t.gift}</b><span>vizora.tj/${esc(p.slug)}</span><em>${p.igs.map((h) => "@" + esc(h)).join("  ")}</em></div></div></div>`;
}

function closedHtml(lang: Lang, people: Person[]) {
  const t = lang === "tj"
    ? { stamp: "АНҶОМ ЁФТ", h: "Аксия<br><i>ба анҷом расид</i>", sub: "Ташаккур ба ҳар як иштирокчӣ!", seats: "ҶОЙ БАНД ШУД", f1: "Кортҳои NFC-и ғолибон аллакай дар чоп", f2: "Акнун ҳар кас метавонад визиткаи электронӣ гирад — дар 1 дақиқа" }
    : { stamp: "ЗАВЕРШЕНО", h: "Акция<br><i>завершена</i>", sub: "Спасибо каждому участнику!", seats: "МЕСТ ЗАНЯТО", f1: "NFC-карты победителей уже в печати", f2: "Теперь электронную визитку может оформить каждый — за 1 минуту" };
  const sorted = [...people.filter((p) => p.photo), ...people.filter((p) => !p.photo)].slice(0, 32);
  const grid = sorted.map((p) => p.photo ? `<div><img src="${esc(p.photo)}" crossorigin="anonymous" alt=""></div>` : `<div>${esc(initials(p.name))}</div>`).join("");
  return `<div class="pzc-p"><div class="pzc-top"><img src="${LOGO}" alt=""><div class="pzc-stamp">${t.stamp}</div></div>
  <div class="pzc-head"><h1>${t.h}</h1><p>${t.sub}</p></div><div class="pzc-big"><b>50/50</b><small>${t.seats}</small></div>
  <div class="pzc-grid">${grid}</div><div class="pzc-foot"><b>${t.f1}</b><span>${t.f2}</span><em>vizora.tj/start</em></div></div>`;
}

function caption(p: Person) {
  const at = p.igs.map((h) => "@" + h).join(" ");
  if (p.lang === "tj") return [
    `🎉 Ғолиби аксияи Vizora — ҷойи №${num(p.place)} аз 50!`, "",
    `Табрик ба ${p.name}${p.pos ? ` (${p.pos})` : ""}${at ? ` — ${at}` : ""}!`,
    "🎁 Корти NFC-и Vizora тӯҳфа мегирад: як ламс бо телефон — ва визиткаи электронӣ кушода мешавад, тамос захира мешавад.", "",
    `👉 Визитка: vizora.tj/${p.slug}`, "",
    "Аксия ба анҷом расид — ҳамаи 50 ҷой банд шуд. Акнун ҳар кас метавонад визиткаи электронӣ дар 1 дақиқа гирад: vizora.tj/start", "",
    "#Vizora #визитка #NFC #Душанбе #Тоҷикистон"].join("\n");
  return [
    `🎉 Победитель акции Vizora — место №${num(p.place)} из 50!`, "",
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
  const [note, setNote] = useState("");
  const [done, setDone] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem("vizora.promoPostsDone") || "[]"); } catch { return []; } });

  useEffect(() => {
    if (!supabase) return;
    const slugs = WINNERS.flatMap(([, ...s]) => s);
    void supabase.from("cards").select("slug,full_name,position,specialist_title,specialist_city,photo_path,contacts,language,theme").in("slug", slugs).then(({ data, error: e }) => {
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
          photo: c.photo_path || "", lang: c.language === "tj" ? "tj" : "ru", theme: c.theme || "blue",
          igs: [...new Set(found.map((r) => handle(r.contacts?.instagram)).filter(Boolean))]
        });
      }
      setPeople(list);
    });
  }, []);

  const openPerson = async (p: Person, f: Fmt = fmt) => {
    setOpen(p); setShots(null); setNote("");
    try {
      const key = `${p.lang}-${f}`;
      let closedFile = closed[key];
      if (!closedFile) {
        closedFile = new File([await draw(closedHtml(p.lang, people), CLOSED_CSS, f)], `vizora-aksiya-50-${key}.jpg`, { type: "image/jpeg" });
        const cf = closedFile;
        setClosed((c) => ({ ...c, [key]: cf }));
      }
      const winner = new File([await draw(winnerHtml(p), POSTER_CSS, f)], `vizora-${num(p.place)}-${p.slug}-${f}.jpg`, { type: "image/jpeg" });
      const files = [winner, closedFile];
      setShots({ slug: p.slug, files, urls: files.map((x) => URL.createObjectURL(x)) });
    } catch (e) {
      setNote(`Не удалось нарисовать: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  const markDone = (slug: string) => setDone((d) => {
    const next = d.includes(slug) ? d : [...d, slug];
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
        markDone(open.slug);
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
        {loading && <p className="pp-hint"><Loader2 size={14} className="spin" /> Загружаем…</p>}
        {error && <p className="pp-hint pp-err">{error}</p>}
        <ul className="pp-list">
          {people.map((p) => (
            <li key={p.slug}><button type="button" onClick={() => void openPerson(p)} className={done.includes(p.slug) ? "is-done" : ""}>
              <span className="pp-ava">{p.photo ? <img src={p.photo} alt="" /> : initials(p.name)}</span>
              <span className="pp-name"><b>№{num(p.place)} · {p.name}</b><small>{p.igs.length ? p.igs.map((h) => "@" + h).join(" ") : "без Instagram"}</small></span>
              {done.includes(p.slug) ? <em>✓</em> : <Instagram size={16} />}
            </button></li>
          ))}
        </ul>
      </div>
      {open && (
        <div className="pp-back" onClick={() => setOpen(null)}>
          <div className="pp-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <button type="button" className="pp-close" onClick={() => setOpen(null)} aria-label="Закрыть"><X size={18} /></button>
            <b className="pp-title">№{num(open.place)} · {open.name}</b>
            <div className="pp-fmt">
              {(["post", "story"] as const).map((f) => <button key={f} type="button" className={fmt === f ? "on" : ""} onClick={() => { setFmt(f); void openPerson(open, f); }}>{f === "post" ? "Пост 1:1" : "Stories 9:16"}</button>)}
            </div>
            <div className={`pp-shots ${fmt}`}>
              {shots ? shots.urls.map((u, i) => <img key={u} src={u} alt={i ? "Акция завершена" : "Победитель"} />) : <div className="pp-wait"><Loader2 size={20} className="spin" /> Рисуем фото…</div>}
            </div>
            <textarea readOnly value={caption(open)} rows={7} />
            <div className="pp-actions">
              <button type="button" className="pp-main" disabled={!shots} onClick={() => void publish()}><Send size={15} /> Опубликовать в Instagram</button>
              <button type="button" className="pp-ico" title="Копировать текст" onClick={() => void navigator.clipboard.writeText(caption(open)).then(() => setNote("Текст скопирован"))}><Copy size={15} /></button>
              <button type="button" className="pp-ico" title="Скачать фото" disabled={!shots} onClick={() => shots?.files.forEach(download)}><Download size={15} /></button>
            </div>
            {note && <p className="pp-note">{note}</p>}
          </div>
        </div>
      )}
    </AdminShell>
  );
}
