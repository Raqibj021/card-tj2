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
    const ty = 470 - up * 170, ts = 1 - up * 0.42;
    text(t.kick, W / 2, ty - 210 * ts, font(800, 34 * ts), "#93c5fd", ease((s - 0.3) / 0.6) * (1 - up));
    const k1 = back((s - 0.5) / 0.7), k2 = back((s - 0.8) / 0.7);
    if (k1 > 0) { g.save(); g.translate(W / 2, ty - 90 * ts); g.scale(k1 * ts, k1 * ts); text(t.a, 0, 0, font(800, 150), gold(-130, 0)); g.restore(); }
    if (k2 > 0) { g.save(); g.translate(W / 2, ty + 60 * ts); g.scale(k2 * ts, k2 * ts); text(t.b, 0, 0, font(800, lang === "tj" ? 120 : 132), gold(-110, 0)); g.restore(); }
    // 2) 50/50 counter (1.6–3.6s)
    const cIn = ease((s - 1.6) / 0.4), cOut = 1 - ease((s - 3.6) / 0.5);
    if (cIn * cOut > 0) {
      const n = Math.round(50 * ease((s - 1.7) / 1.4));
      text(`${n}/50`, W / 2, 900, font(800, 230), "#fff", cIn * cOut);
      text(t.seats, W / 2, 980, font(800, 40), "#fde68a", cIn * cOut);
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

  const mime = ["video/mp4;codecs=avc1.42E01E", "video/mp4", "video/webm;codecs=vp9", "video/webm"].find((m) => MediaRecorder.isTypeSupported(m)) || "video/webm";
  const stream = cv.captureStream(30);
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8_000_000 });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  const done = new Promise<void>((r) => { rec.onstop = () => r(); });
  frame(0); rec.start(250);
  const t0 = performance.now();
  await new Promise<void>((resolve) => {
    const tick = () => {
      const s = (performance.now() - t0) / 1000;
      frame(Math.min(s, DUR)); onProgress?.(Math.min(1, s / DUR));
      if (s >= DUR) { rec.stop(); resolve(); } else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await done;
  const ext = mime.includes("mp4") ? "mp4" : "webm";
  return new File([new Blob(chunks, { type: mime.split(";")[0] })], `vizora-aksiya-zavershena-${lang}.${ext}`, { type: mime.split(";")[0] });
}

