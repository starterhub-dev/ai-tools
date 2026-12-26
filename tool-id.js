(() => {
  const PREFIX = "ash-";
  function hash(value) {
    let h1 = 2166136261;
    let h2 = 2246822519;
    const s = String(value || "");
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 16777619);
      h2 = Math.imul(h2 ^ c, 3266489917);
    }
    return ((h1 >>> 0).toString(36) + (h2 >>> 0).toString(36)).slice(0, 10);
  }
  function normalizeUrl(url) {
    return String(url || "").trim().toLowerCase().replace(/\/+$/, "");
  }
  function fromUrl(url) {
    const normalized = normalizeUrl(url);
    // Preserve existing URL-derived favorites/recent IDs across known product migrations.
    const stableUrls = {"https://devin.ai/desktop":"https://windsurf.com","https://www.canva.com/features/background-remover":"https://www.remove.bg","https://www.tricentis.com/products":"https://www.tabnine.com","https://www.magnific.com":"https://magnific.ai","https://www.magnific.com/ai":"https://www.freepik.com/ai","https://www.ycombinator.com/companies/phind":"https://www.phind.com"};
    const stableUrl = stableUrls[normalized] || normalized;
    return stableUrl ? PREFIX + hash(stableUrl) : "";
  }
  window.ASHToolId = { fromUrl };
})();
