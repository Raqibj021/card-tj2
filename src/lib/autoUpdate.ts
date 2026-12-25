declare const __BUILD_ID__: string;

/**
 * Keeps open tabs on the latest release. Browsers may hold the old page for a
 * few minutes after a deploy; this asks /version.json (never cached) and, when
 * the site has a newer build, reloads the page at a safe moment: when the tab
 * comes back to the foreground, or right away if the page was idle in view.
 */
export function startAutoUpdate() {
  if (import.meta.env.DEV || typeof window === "undefined") return;
  const url = `${import.meta.env.BASE_URL}version.json`;
  let reloading = false;
  let lastInput = Date.now();
  ["pointerdown", "keydown", "input"].forEach((e) => window.addEventListener(e, () => { lastInput = Date.now(); }, { passive: true }));

  const typing = () => {
    const el = document.activeElement as HTMLElement | null;
    return !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable);
  };

  const busyPage = () => /^\/(start|free|create|payment|register|login|claim|reset-password|forgot-password|organization)/.test(window.location.pathname);
  const formHasValues = () => Array.from(document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input, textarea"))
    .some((el) => !["hidden", "checkbox", "radio", "button", "submit"].includes((el as HTMLInputElement).type) && el.value.trim() !== "" && !el.readOnly);

  const payPage = () => /^\/(?:pay(?:\/|$)|admin\/pay\/?$)/.test(window.location.pathname);
  const check = async (reason: "visible" | "timer" | "chunk") => {
    if (reloading) return;
    try {
      const res = await fetch(`${url}?t=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) return;
      const { id } = (await res.json()) as { id?: string };
      if (!id || id === __BUILD_ID__ || reloading) return;
      // never interrupt someone filling a form or in the middle of sign-up / payment
      if (busyPage() || formHasValues()) return;
      const idle = Date.now() - lastInput > 60_000 && !typing();
      if (reason === "visible" || reason === "chunk" || idle) {
        // once per new release: if the server still hands out the old page, don't loop
        const key = "vizora.reloadedFor";
        try { if (sessionStorage.getItem(key) === id) return; sessionStorage.setItem(key, id); } catch { /* private mode */ }
        if (payPage()) {
          const next = new URL(window.location.href);
          if (next.searchParams.get("__vizora_release") === id) return;
          next.searchParams.set("__vizora_release", id);
          reloading = true;
          window.location.replace(next.toString());
        } else {
          reloading = true;
          window.location.reload();
        }
      }
    } catch {
      /* offline: try again later */
    }
  };

  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") void check("visible"); });
  window.addEventListener("focus", () => void check("visible"));
  // A previous build may request a lazy route that was replaced during deployment.
  // Check the release before retrying; leave the error boundary intact if offline.
  window.addEventListener("vite:preloadError", () => { if (payPage()) void check("chunk"); });
  window.setInterval(() => { if (document.visibilityState === "visible") void check("timer"); }, 60_000);
  window.setTimeout(() => void check("timer"), 5_000);
}
