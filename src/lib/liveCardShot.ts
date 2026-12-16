// Takes a picture of the published card exactly as visitors see it: the real card page
// is opened in a hidden same-site frame (?shot=1, no view counted) and captures itself.
export async function captureLiveCard(slug: string, lang: string, timeoutMs = 45000): Promise<Blob> {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.tabIndex = -1;
  // kept inside the screen (invisible): phones pause frames that are far off-screen
  frame.style.cssText = "position:fixed;left:0;top:0;width:420px;height:1100px;border:0;opacity:0.01;pointer-events:none;z-index:-1";
  frame.src = `/${encodeURIComponent(slug)}?shot=1&lang=${encodeURIComponent(lang)}`;
  document.body.appendChild(frame);
  try {
    const started = Date.now();
    type ShotWindow = Window & { __vizoraShot?: () => Promise<string>; __vizoraShotReady?: boolean };
    while (Date.now() - started < timeoutMs) {
      const w = frame.contentWindow as ShotWindow | null;
      if (w?.__vizoraShotReady && w.__vizoraShot) {
        let url = "";
        try { url = await w.__vizoraShot(); }
        catch (e) { throw new Error(`снимок: ${e instanceof Error ? e.message : String(e)}`); }
        if (!url || url.length < 1000) throw new Error("пустой снимок");
        return await (await fetch(url)).blob();
      }
      await new Promise((r) => setTimeout(r, 300));
    }
    throw new Error(frame.contentWindow ? "визитка не загрузилась вовремя" : "окно не открылось");
  } finally {
    frame.remove();
  }
}
