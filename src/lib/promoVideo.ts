import { ArrayBufferTarget, Muxer } from "mp4-muxer";
// 9:16 animated video «promo closed, 50 winners, NFC cards are coming», drawn on a canvas in the
// admin's browser from the real card photos and recorded with MediaRecorder (mp4 where supported).
type P = { name: string; photo: string };
type Lang = "ru" | "tj";
const W = 1080, H = 1920, DUR = 14;
const TXT = {
  ru: { kick: "АКЦИЯ VIZORA", a: "АКЦИЯ", b: "ЗАВЕРШЕНА", seats: "МЕСТ ЗАНЯТО", thanks: "Спасибо каждому участнику! 💙", nfc1: "NFC-карты уже в печати", nfc2: "Вручим победителям в ближайшие дни 🎁", cta1: "Теперь визитка для всех", cta2: "за 1 минуту" },
  tj: { kick: "АКСИЯИ VIZORA", a: "АКСИЯ", b: "АНҶОМ ЁФТ", seats: "ҶОЙ БАНД ШУД", thanks: "Ташаккур ба ҳар як иштирокчӣ! 💙", nfc1: "Кортҳои NFC аллакай дар чоп", nfc2: "Дар рӯзҳои наздик ба ғолибон месупорем 🎁", cta1: "Акнун визитка барои ҳама", cta2: "дар 1 дақиқа" }
};
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const ease = (x: number) => 1 - Math.pow(1 - clamp(x), 3);
const back = (x: number) => { x = clamp(x); const c = 1.7; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const load = (src: string) => new Promise<HTMLImageElement | null>((r) => {
  const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => r(i); i.onerror = () => r(null);
  i.src = src.startsWith("http") ? `${src}${src.includes("?") ? "&" : "?"}vz=1` : src;
});
const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");

export async function makePromoVideo(people: P[], lang: Lang, onProgress?: (p: number) => void): Promise<File> {
  const t = TXT[lang];
  const [logo, ...cards] = await Promise.all(["/brand/vizora-logo-white.png", "/images/services/nfc/nfc-04.webp", "/images/services/nfc/nfc-10.webp", "/images/services/nfc/nfc-06.webp"].map(load));
  const list = [...people.filter((p) => p.photo), ...people.filter((p) => !p.photo)].slice(0, 49);
  const photos = await Promise.all(list.map((p) => (p.photo ? load(p.photo) : Promise.resolve(null))));
  await document.fonts.ready;

  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const g = cv.getContext("2d")!;
  const font = (w: number, s: number) => `${w} ${s}px Manrope, "Segoe UI", sans-serif`;
  // where each circle starts (scattered) and lands (7x7 grid)
  const COLS = 7, R = 62, GAP = 22, gx = (W - (COLS * R * 2 + (COLS - 1) * GAP)) / 2 + R, gy = 720;
  const seeds = list.map((_, i) => ({ a: (i * 137.5 * Math.PI) / 180, d: 900 + (i % 5) * 120 }));
  const sparks = Array.from({ length: 70 }, (_, i) => ({ x: (i * 397) % W, y: (i * 811) % H, s: 1 + (i % 3), p: i * 0.37 }));

  const gold = (y0: number, y1: number) => { const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, "#fff7d6"); gr.addColorStop(0.45, "#fde68a"); gr.addColorStop(1, "#f59e0b"); return gr; };
  const text = (s: string, x: number, y: number, f: string, fill: string | CanvasGradient, a = 1, align: CanvasTextAlign = "center") => { g.globalAlpha = a; g.font = f; g.textAlign = align; g.fillStyle = fill; g.fillText(s, x, y); g.globalAlpha = 1; };
  const circle = (i: number, x: number, y: number, r: number, a: number) => {
    if (a <= 0 || r <= 1) return;
    g.save(); g.globalAlpha = a;
    g.shadowColor = "rgba(250,204,21,.55)"; g.shadowBlur = 24;
    g.beginPath(); g.arc(x, y, r + 5, 0, Math.PI * 2); g.fillStyle = gold(y - r, y + r); g.fill();
    g.shadowBlur = 0; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.clip();
    const img = photos[i];
    if (img) { const k = Math.max((2 * r) / img.width, (2 * r) / img.height); g.drawImage(img, x - (img.width * k) / 2, y - (img.height * k) / 2, img.width * k, img.height * k); }
    else { const gr = g.createLinearGradient(x - r, y - r, x + r, y + r); gr.addColorStop(0, "#1d4ed8"); gr.addColorStop(1, "#14b8a6"); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); text(initials(list[i].name), x, y + r * 0.28, font(800, r * 0.75), "#fff"); }
    g.restore();
  };
  const card = (img: HTMLImageElement | null, x: number, y: number, w: number, rot: number, a: number, shine: number) => {
    if (!img || a <= 0) return;
    const h = (w * img.height) / img.width;
    g.save(); g.globalAlpha = a; g.translate(x, y); g.rotate(rot);
    g.shadowColor = "rgba(0,0,0,.55)"; g.shadowBlur = 50; g.shadowOffsetY = 24;
    const rr = new Path2D(); rr.roundRect(-w / 2, -h / 2, w, h, 26); g.fillStyle = "#fff"; g.fill(rr);
    g.shadowColor = "transparent"; g.clip(rr); g.drawImage(img, -w / 2, -h / 2, w, h);
    if (shine > 0 && shine < 1) { const sx = -w + shine * w * 2.4; const gr = g.createLinearGradient(sx, 0, sx + 160, 0); gr.addColorStop(0, "rgba(255,255,255,0)"); gr.addColorStop(0.5, "rgba(255,255,255,.55)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(-w / 2, -h / 2, w, h); }
    g.restore();
  };

  const frame = (s: number) => {
    // background
    const bg = g.createLinearGradient(0, 0, W * 0.4, H); bg.addColorStop(0, "#0a1f4d"); bg.addColorStop(0.55, "#061433"); bg.addColorStop(1, "#030a1c");
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    for (const [cx, cy, col, r] of [[W * 0.85, 260 + Math.sin(s) * 40, "rgba(250,204,21,.22)", 760], [W * 0.1, H * 0.9, "rgba(37,99,235,.5)", 900], [W, H, "rgba(20,184,166,.32)", 700]] as const) {
      const rg = g.createRadialGradient(cx, cy, 0, cx, cy, r); rg.addColorStop(0, col); rg.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = rg; g.fillRect(0, 0, W, H);
    }
    for (const p of sparks) { g.globalAlpha = 0.25 + 0.5 * Math.abs(Math.sin(s * 1.6 + p.p)); g.fillStyle = p.s === 3 ? "#fde68a" : "#bfdbfe"; g.beginPath(); g.arc(p.x, (p.y - s * 18 * p.s + H) % H, p.s, 0, 7); g.fill(); }
    g.globalAlpha = 1;
    if (logo) { const a = ease(s / 0.8); g.globalAlpha = a; g.drawImage(logo, W / 2 - 150, 120, 300, (300 * logo.height) / logo.width); g.globalAlpha = 1; }

    // 1) title (0–4s), then it moves up and becomes smaller
    const up = ease((s - 3.6) / 0.8);
    const ty = 610 - up * 250, ts = 1 - up * 0.42;
    const k1 = back((s - 0.5) / 0.7), k2 = back((s - 0.8) / 0.7);
    if (k1 > 0) { g.save(); g.translate(W / 2, ty - 90 * ts); g.scale(k1 * ts, k1 * ts); text(t.a, 0, 0, font(800, 150), gold(-130, 0)); g.restore(); }
    if (k2 > 0) { g.save(); g.translate(W / 2, ty + 60 * ts); g.scale(k2 * ts, k2 * ts); text(t.b, 0, 0, font(800, lang === "tj" ? 120 : 132), gold(-110, 0)); g.restore(); }
    // 2) 50/50 counter (1.6–3.6s)
    const cIn = ease((s - 1.6) / 0.4), cOut = 1 - ease((s - 3.6) / 0.5);
    if (cIn * cOut > 0) {
      const n = Math.round(50 * ease((s - 1.7) / 1.4));
      text(`${n}/50`, W / 2, 1000, font(800, 230), "#fff", cIn * cOut);
      text(t.seats, W / 2, 1080, font(800, 40), "#fde68a", cIn * cOut);
    }
    // 3) the 50 circles fly in (4–8s), hold, then shrink to make room for the cards
    const shrink = ease((s - 8.6) / 0.9);
    list.forEach((_, i) => {
      const k = back((s - 4 - i * 0.07) / 0.7), a = clamp((s - 4 - i * 0.07) / 0.3);
      const col = i % COLS, row = Math.floor(i / COLS);
      let x = gx + col * (R * 2 + GAP), y = gy + row * (R * 2 + GAP);
      x = W / 2 + (x - W / 2) * (1 - shrink * 0.42); y = 500 + (y - 500) * (1 - shrink * 0.55);
      const sx = W / 2 + Math.cos(seeds[i].a) * seeds[i].d, sy = H / 2 + Math.sin(seeds[i].a) * seeds[i].d;
      circle(i, sx + (x - sx) * clamp(k), sy + (y - sy) * clamp(k), R * (1 - shrink * 0.45) * Math.max(0, k), a);
    });
    text(t.thanks, W / 2, 1720, font(700, 40), "rgba(255,255,255,.88)", ease((s - 7.2) / 0.6) * (1 - ease((s - 8.6) / 0.5)));
    // 4) our NFC cards (9–14s)
    const cIn2 = ease((s - 9) / 0.9);
    if (cIn2 > 0) {
      const cy = 1250 + (1 - cIn2) * 700;
      card(cards[0], W / 2 - 230, cy + 30, 520, -0.26 * cIn2, cIn2, 0);
      card(cards[1], W / 2 + 230, cy + 30, 520, 0.26 * cIn2, cIn2, 0);
      card(cards[2], W / 2, cy - 20 - Math.sin(s * 2) * 8, 600, -0.03, cIn2, (s - 10) / 1.2);
      text(t.nfc1, W / 2, 1600, font(800, 56), "#fff", ease((s - 10) / 0.6));
      text(t.nfc2, W / 2, 1672, font(700, 40), "#fde68a", ease((s - 10.4) / 0.6));
    }
    // 5) call to action (11.6s–end)
    const ca = ease((s - 11.6) / 0.6);
    if (ca > 0) {
      text(t.cta1, W / 2, 1770, font(700, 38), "rgba(255,255,255,.85)", ca);
      const bw = 520, bx = W / 2 - bw / 2, by = 1798 + (1 - ca) * 30;
      g.globalAlpha = ca; const rr = new Path2D(); rr.roundRect(bx, by, bw, 84, 22); g.fillStyle = gold(by, by + 84); g.fill(rr); g.globalAlpha = 1;
      text(`vizora.tj/start · ${t.cta2}`, W / 2, by + 56, font(800, 36), "#3b2300", ca);
    }
  };

  return record(cv, frame, DUR, onProgress, `vizora-aksiya-zavershena-${lang}`);
}


type Winner = { place: number; name: string; pos: string; photo: string; slug: string; igs: string[] };
const WT = {
  ru: { kick: "АКЦИЯ VIZORA", big: "ПОБЕДИТЕЛЬ", place: (n: string) => `★ Место №${n} из 50`, gift: "Получает NFC-карту Vizora", gift2: "в подарок 🎁", wish: "", team: "— команда Vizora" },
  tj: { kick: "АКСИЯИ VIZORA", big: "ҒОЛИБ", place: (n: string) => `★ Ҷойи №${n} аз 50`, gift: "Корти NFC-и Vizora", gift2: "тӯҳфа мегирад 🎁", wish: "", team: "— дастаи Vizora" }
};

export async function makeWinnerVideo(w: Winner, lang: Lang, onProgress?: (p: number) => void): Promise<File> {
  const t = { ...WT[lang], wish: wishFor(lang, w.place) }, D = 11;
  const [logo, c1, c2, c3, photo] = await Promise.all(["/brand/vizora-logo-white.png", "/images/services/nfc/nfc-04.webp", "/images/services/nfc/nfc-10.webp", "/images/services/nfc/nfc-06.webp", w.photo].map((u) => (u ? load(u) : Promise.resolve(null))));
  await document.fonts.ready;
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const g = cv.getContext("2d")!;
  const font = (wt: number, s: number) => `${wt} ${s}px Manrope, "Segoe UI", sans-serif`;
  const gold = (y0: number, y1: number) => { const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, "#fff7d6"); gr.addColorStop(0.45, "#fde68a"); gr.addColorStop(1, "#f59e0b"); return gr; };
  const text = (s: string, x: number, y: number, f: string, fill: string | CanvasGradient, a = 1) => { if (a <= 0) return; g.globalAlpha = a; g.font = f; g.textAlign = "center"; g.fillStyle = fill; g.fillText(s, x, y); g.globalAlpha = 1; };
  const fitFont = (s: string, wt: number, size: number, max: number) => { g.font = font(wt, size); while (g.measureText(s).width > max && size > 30) { size -= 2; g.font = font(wt, size); } return font(wt, size); };
  const sparks = Array.from({ length: 70 }, (_, i) => ({ x: (i * 397) % W, y: (i * 811) % H, s: 1 + (i % 3), p: i * 0.37 }));
  const confetti = Array.from({ length: 90 }, (_, i) => ({ a: (i * 2.399) % (Math.PI * 2), v: 500 + ((i * 53) % 700), c: ["#fde68a", "#f59e0b", "#60a5fa", "#5eead4", "#fff"][i % 5], r: 5 + (i % 4) * 2 }));
  const card = (img: HTMLImageElement | null, x: number, y: number, cw: number, rot: number, a: number, shine: number) => {
    if (!img || a <= 0) return;
    const h = (cw * img.height) / img.width;
    g.save(); g.globalAlpha = a; g.translate(x, y); g.rotate(rot);
    g.shadowColor = "rgba(0,0,0,.55)"; g.shadowBlur = 50; g.shadowOffsetY = 24;
    const rr = new Path2D(); rr.roundRect(-cw / 2, -h / 2, cw, h, 24); g.fillStyle = "#fff"; g.fill(rr);
    g.shadowColor = "transparent"; g.clip(rr); g.drawImage(img, -cw / 2, -h / 2, cw, h);
    if (shine > 0 && shine < 1) { const sx = -cw + shine * cw * 2.4; const gr = g.createLinearGradient(sx, 0, sx + 160, 0); gr.addColorStop(0, "rgba(255,255,255,0)"); gr.addColorStop(0.5, "rgba(255,255,255,.55)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(-cw / 2, -h / 2, cw, h); }
    g.restore();
  };
  const frame = (s: number) => {
    const bg = g.createLinearGradient(0, 0, W * 0.4, H); bg.addColorStop(0, "#0a1f4d"); bg.addColorStop(0.55, "#061433"); bg.addColorStop(1, "#030a1c");
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    for (const [cx, cy, col, r] of [[W * 0.85, 300 + Math.sin(s) * 40, "rgba(250,204,21,.22)", 760], [W * 0.1, H * 0.9, "rgba(37,99,235,.5)", 900], [W, H, "rgba(20,184,166,.32)", 700]] as const) {
      const rg = g.createRadialGradient(cx, cy, 0, cx, cy, r); rg.addColorStop(0, col); rg.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = rg; g.fillRect(0, 0, W, H);
    }
    for (const p of sparks) { g.globalAlpha = 0.25 + 0.5 * Math.abs(Math.sin(s * 1.6 + p.p)); g.fillStyle = p.s === 3 ? "#fde68a" : "#bfdbfe"; g.beginPath(); g.arc(p.x, (p.y - s * 18 * p.s + H) % H, p.s, 0, 7); g.fill(); }
    g.globalAlpha = 1;
    if (logo) { g.globalAlpha = ease(s / 0.6); g.drawImage(logo, W / 2 - 150, 110, 300, (300 * logo.height) / logo.width); g.globalAlpha = 1; }
    // title
    const kb = back((s - 0.4) / 0.7);
    if (kb > 0) { g.save(); g.translate(W / 2, 420); g.scale(kb, kb); text(t.big, 0, 0, fitFont(t.big, 800, 140, 960), gold(-120, 0)); g.restore(); }
    // place pill
    const pa = ease((s - 1) / 0.5);
    if (pa > 0) { g.globalAlpha = pa; const rr = new Path2D(); rr.roundRect(W / 2 - 230, 470, 460, 72, 18); g.fillStyle = "rgba(255,255,255,.1)"; g.fill(rr); g.strokeStyle = "rgba(253,230,138,.7)"; g.lineWidth = 2; g.stroke(rr); g.globalAlpha = 1; text(w.place ? t.place(String(w.place).padStart(2, "0")) : (lang === "tj" ? "★ Ғолиби аксия" : "★ Победитель акции"), W / 2, 518, font(800, 34), "#fde68a", pa); }
    // photo with a turning gold ring and a confetti burst
    const pk = back((s - 1.3) / 0.8), cx = W / 2, cy = 820, R = 230;
    if (pk > 0) {
      g.save(); g.translate(cx, cy); g.scale(pk, pk);
      g.shadowColor = "rgba(250,204,21,.6)"; g.shadowBlur = 80;
      const cg = g.createConicGradient(s * 1.4, 0, 0); cg.addColorStop(0, "#fde68a"); cg.addColorStop(0.3, "#f59e0b"); cg.addColorStop(0.55, "#fff7d6"); cg.addColorStop(0.8, "#60a5fa"); cg.addColorStop(1, "#fde68a");
      g.beginPath(); g.arc(0, 0, R + 14, 0, 7); g.fillStyle = cg; g.fill(); g.shadowBlur = 0;
      g.beginPath(); g.arc(0, 0, R, 0, 7); g.fillStyle = "#061433"; g.fill();
      g.beginPath(); g.arc(0, 0, R - 8, 0, 7); g.clip();
      if (photo) { const k = Math.max((2 * R) / photo.width, (2 * R) / photo.height) * (1.08 - 0.08 * ease((s - 1.3) / 3)); g.drawImage(photo, -(photo.width * k) / 2, -(photo.height * k) / 2, photo.width * k, photo.height * k); }
      else { const gr = g.createLinearGradient(-R, -R, R, R); gr.addColorStop(0, "#1d4ed8"); gr.addColorStop(1, "#14b8a6"); g.fillStyle = gr; g.fillRect(-R, -R, 2 * R, 2 * R); text(initials(w.name), 0, 60, font(800, 170), "#fff"); }
      g.restore();
    }
    const cf = (s - 1.6) / 1.6;
    if (cf > 0 && cf < 1) for (const c of confetti) { const d = c.v * ease(cf); g.globalAlpha = 1 - cf; g.fillStyle = c.c; g.beginPath(); g.arc(cx + Math.cos(c.a) * d, cy + Math.sin(c.a) * d + cf * cf * 300, c.r, 0, 7); g.fill(); }
    g.globalAlpha = 1;
    // name and profession
    const na = ease((s - 2.2) / 0.6);
    text(w.name, W / 2, 1150 + (1 - na) * 40, fitFont(w.name, 800, 74, 960), "#fff", na);
    if (w.pos) text(w.pos, W / 2, 1215 + (1 - na) * 40, fitFont(w.pos, 600, 38, 940), "#93c5fd", ease((s - 2.5) / 0.6));
    // our NFC cards
    const ci = ease((s - 3.4) / 0.9), cyy = 1450 + (1 - ci) * 600;
    card(c1, W / 2 - 200, cyy + 25, 420, -0.26 * ci, ci, 0);
    card(c2, W / 2 + 200, cyy + 25, 420, 0.26 * ci, ci, 0);
    card(c3, W / 2, cyy - 15 - Math.sin(s * 2) * 8, 500, -0.03, ci, (s - 4.4) / 1.2);
    text(t.gift, W / 2, 1690, font(800, 46), "#fff", ease((s - 4.6) / 0.5));
    text(t.gift2, W / 2, 1745, font(800, 46), gold(1705, 1745), ease((s - 4.8) / 0.5));
    // wish, then link and instagram
    const wa = ease((s - 6) / 0.6) * (1 - ease((s - 8.4) / 0.4));
    text(`“${t.wish}”`, W / 2, 1830, fitFont(`“${t.wish}”`, 700, 34, 980), "#fde68a", wa);
    text(t.team, W / 2, 1875, font(700, 30), "rgba(255,255,255,.75)", wa);
    const la = ease((s - 8.6) / 0.5);
    text(`vizora.tj/${w.slug}`, W / 2, 1830, fitFont(`vizora.tj/${w.slug}`, 800, 40, 980), "#fff", la);
    if (w.igs.length) text(w.igs.map((h) => "@" + h).join("  "), W / 2, 1880, font(700, 34), "#93c5fd", la);
  };
  return record(cv, frame, D, onProgress, `vizora-${w.place ? String(w.place).padStart(2, "0") : "pobeditel"}-${w.slug}-${lang}`);
}

async function record(cv: HTMLCanvasElement, frame: (s: number) => void, dur: number, onProgress: ((p: number) => void) | undefined, name: string): Promise<File> {
  const FPS = 30, total = Math.round(dur * FPS);
  const cfg: VideoEncoderConfig = { codec: "avc1.42E032", width: W, height: H, bitrate: 8_000_000, bitrateMode: "constant", framerate: FPS, latencyMode: "quality", avc: { format: "avc" } };
  if (typeof VideoEncoder !== "undefined" && (await VideoEncoder.isConfigSupported(cfg).catch(() => ({ supported: false }))).supported) {
    const muxer = new Muxer({ target: new ArrayBufferTarget(), video: { codec: "avc", width: W, height: H, frameRate: FPS }, fastStart: "in-memory" });
    let failed: unknown = null;
    const enc = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: (e) => { failed = e; } });
    enc.configure(cfg);
    for (let i = 0; i < total; i++) {
      frame(i / FPS);
      const vf = new VideoFrame(cv, { alpha: "discard", timestamp: Math.round((i * 1e6) / FPS), duration: Math.round(1e6 / FPS) });
      enc.encode(vf, { keyFrame: i % (FPS * 2) === 0 }); vf.close();
      if (enc.encodeQueueSize > 8) await new Promise((r) => setTimeout(r, 0));
      if (i % 10 === 0) { onProgress?.(i / total); await new Promise((r) => setTimeout(r, 0)); }
      if (failed) throw failed;
    }
    await enc.flush(); muxer.finalize(); onProgress?.(1);
    return new File([muxer.target.buffer], `${name}.mp4`, { type: "video/mp4" }); // way: encoder
  }
  const mime = ["video/mp4;codecs=avc1.42E01E", "video/mp4", "video/webm;codecs=vp9", "video/webm"].find((m) => MediaRecorder.isTypeSupported(m)) || "video/webm";
  const rec = new MediaRecorder(cv.captureStream(30), { mimeType: mime, videoBitsPerSecond: 8_000_000 });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  const done = new Promise<void>((r) => { rec.onstop = () => r(); });
  frame(0); rec.start(250);
  const t0 = performance.now();
  await new Promise<void>((resolve) => {
    const tick = () => { const s = (performance.now() - t0) / 1000; frame(Math.min(s, dur)); onProgress?.(Math.min(1, s / dur)); if (s >= dur) { rec.stop(); resolve(); } else requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  });
  await done;
  const type = mime.split(";")[0];
  return new File([new Blob(chunks, { type })], `${name}.${type.includes("mp4") ? "mp4" : "webm"}`, { type });
}

// different wishes for different winners (picked by place)
export const WISHES = {
  ru: ["Желаем новых клиентов, процветания и успехов!", "Пусть каждый контакт приносит новые возможности!", "Желаем роста, вдохновения и больших побед!", "Пусть ваше дело растёт, а клиенты возвращаются!", "Желаем уверенных шагов и ярких достижений!", "Пусть удача сопутствует во всех начинаниях!", "Желаем надёжных партнёров и выгодных сделок!", "Пусть ваш профессионализм ценят всё больше людей!", "Желаем новых высот и смелых идей!", "Пусть каждый день приносит хорошие новости!", "Желаем благополучия, роста и признания!", "Пусть ваш бизнес процветает и вдохновляет других!"],
  tj: ["Мизоҷони нав, барор ва комёбӣ таманно дорем!", "Бигзор ҳар як тамос имкониятҳои нав орад!", "Рушд, илҳом ва ғалабаҳои калон таманно дорем!", "Бигзор кори шумо равнақ ёбад ва мизоҷон баргарданд!", "Қадамҳои устувор ва дастовардҳои дурахшон таманно дорем!", "Бигзор бахт дар ҳама корҳо ёр бошад!", "Шарикони боэътимод ва аҳдҳои судманд таманно дорем!", "Бигзор маҳорати шуморо боз ҳам бештар қадр кунанд!", "Қуллаҳои нав ва ғояҳои ҷасурона таманно дорем!", "Бигзор ҳар рӯз хабарҳои хуш орад!", "Осоиштагӣ, рушд ва эътироф таманно дорем!", "Бигзор тиҷорати шумо равнақ ёбад ва дигаронро илҳом бахшад!"]
};
export const wishFor = (lang: Lang, place: number) => WISHES[lang][(place * 7) % WISHES[lang].length];

// a neutral portrait silhouette instead of initials when a card has no picture
const FEMALE = /(ова|ева|ина|ая|ova|eva|ina|aya)$/i;
const FEMALE_NAMES = /^(nasima|sabina|madina|мадина|насима|сабина|зарина|zarina|нигина|nigina|фарангис|parvina|парвина|малика|malika|шаҳло|шахло|дилноза|гулнора)$/i;
export function silhouette(name: string) {
  const words = name.trim().split(/\s+/);
  const female = words.some((w) => FEMALE.test(w) || FEMALE_NAMES.test(w));
  const body = female
    ? '<path d="M100 38c-24 0-40 18-40 44 0 20 6 36 4 52 12-8 18-10 36-10s24 2 36 10c-2-16 4-32 4-52 0-26-16-44-40-44z" fill="#93b4e6"/><circle cx="100" cy="82" r="30" fill="#c9daf5"/><path d="M38 200c4-40 30-60 62-60s58 20 62 60z" fill="#c9daf5"/>'
    : '<path d="M64 76c0-24 16-38 36-38s36 14 36 38c-6-10-18-14-36-14s-30 4-36 14z" fill="#93b4e6"/><circle cx="100" cy="82" r="32" fill="#c9daf5"/><path d="M32 200c4-44 32-66 68-66s64 22 68 66z" fill="#c9daf5"/>';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1e3a8a"/><stop offset="1" stop-color="#0f766e"/></linearGradient></defs><rect width="200" height="200" fill="url(#g)"/>${body}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
