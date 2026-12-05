/* AI Starter Hub icon system
 * Brand icons: local SVGs, first-party favicon, then readable initials.
 * UI icons: lightweight inline SVGs for consistent rendering.
 */
(() => {
  const uiPaths = {
    compass: '<path d="m15 6-4.5 4.5L6 15l4.5-1.5L12 9l3-3Z"/><circle cx="12" cy="12" r="9"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z"/>',
    message: '<path d="M21 11.5a8.2 8.2 0 0 1-.9 3.7 8.3 8.3 0 0 1-7.5 4.6 8.2 8.2 0 0 1-3.7-.9L3 21l1.1-5.9a8.2 8.2 0 0 1-.9-3.7A8.3 8.3 0 0 1 7.8 4a8.3 8.3 0 0 1 13.2 7.5Z"/>',
    learn: '<path d="m3 8 9-4 9 4-9 4-9-4Z"/><path d="M7 10.2V15c2.8 2.3 9.2 2.3 12 0v-4.8"/><path d="M21 8v6"/>',
    pen: '<path d="m12 20 8.5-8.5a2.1 2.1 0 0 0-3-3L9 17v3Z"/><path d="m15.5 9.5 3 3"/><path d="M4 20h5"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9" r="1.5"/><path d="m21 15-5-5L5 20"/>',
    video: '<rect x="3" y="5" width="14" height="14" rx="2"/><path d="m17 10 4-2.5v9L17 14"/>',
    code: '<path d="m8 9-4 3 4 3"/><path d="m16 9 4 3-4 3"/><path d="m14 5-4 14"/>',
    external: '<path d="M14 5h5v5"/><path d="M10 14 19 5"/><path d="M19 14v5H5V5h5"/>',
    arrow: '<path d="M5 12h13"/><path d="m13 6 6 6-6 6"/>',
    arrowLeft: '<path d="M19 12H6"/><path d="m11 18-6-6 6-6"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 20c1.2-3.3 3.8-5 8-5s6.8 1.7 8 5"/>',
    star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-2.9-5.6 2.9 1.1-6.2L3 9.6l6.2-.9Z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    login: '<path d="M10 17l5-5-5-5"/><path d="M15 12H3"/><path d="M20 19V5a2 2 0 0 0-2-2h-5"/>',
    logout: '<path d="m14 17 5-5-5-5"/><path d="M19 12H7"/><path d="M11 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h6"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.9-3L3 11"/><path d="M3 5v6h6"/><path d="M4 13a8 8 0 0 0 14.9 3L21 13"/><path d="M21 19v-6h-6"/>',
    play: '<path d="m8 5 11 7-11 7V5Z"/>',
    alert: '<path d="M12 3 2.8 19h18.4L12 3Z"/><path d="M12 9v4"/><path d="M12 16h.01"/>',
    target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v2M22 12h-2M12 22v-2M2 12h2"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    mobile: '<rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M10 5h4M11 18.5h2"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 10v6M12 7.5h.01"/>'
  };

  function svg(name, className = "") {
    const paths = uiPaths[name] || uiPaths.info;
    return '<svg class="ui-svg '+className+'" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+paths+'</svg>';
  }

  // Resolve from the script URL, not the page URL: supports custom domains and nested guides.
  const root = new URL("./", document.currentScript?.src || document.baseURI);
  const localLogos = Object.freeze({
  "ChatGPT": "assets/brand-logos/openai.svg",
  "Gemini": "assets/brand-logos/gemini-app.svg",
  "Claude": "assets/brand-logos/claude.svg",
  "Perplexity": "assets/brand-logos/perplexity.svg",
  "NotebookLM": "assets/brand-logos/notebooklm.svg",
  "Microsoft Copilot": "assets/brand-logos/copilot.svg",
  "GitHub Copilot": "assets/brand-logos/githubcopilot.svg",
  "Gemini Code Assist": "assets/brand-logos/gemini-app.svg",
  "Cursor": "assets/brand-logos/cursor.svg",
  "Hugging Face": "assets/brand-logos/huggingface-app.svg",
  "Ollama": "assets/brand-logos/ollama.svg",
  "LM Studio": "assets/brand-logos/lmstudio.svg",
  "Ideogram": "assets/brand-logos/ideogram.svg",
  "Adobe Firefly": "assets/brand-logos/adobefirefly.svg",
  "CapCut": "assets/brand-logos/capcut.svg",
  "Pika": "assets/brand-logos/pika.svg",
  "Runway": "assets/brand-logos/runway.svg",
  "Kling AI": "assets/brand-logos/kling.svg",
  "Luma Dream Machine": "assets/brand-logos/dreammachine.svg",
  "Hailuo AI": "assets/brand-logos/hailuo.svg",
  "ElevenLabs": "assets/brand-logos/elevenlabs.svg",
  "Suno": "assets/brand-logos/suno.svg",
  "Udio": "assets/brand-logos/udio.svg",
  "DeepSeek": "assets/brand-logos/deepseek.svg",
  "豆包": "assets/brand-logos/doubao.svg",
  "Kimi": "assets/brand-logos/kimi.svg",
  "通义千问": "assets/brand-logos/qwen.svg",
  "文心助手": "assets/brand-logos/wenxin.svg",
  "腾讯元宝": "assets/brand-logos/yuanbao.svg",
  "智谱清言": "assets/brand-logos/qingyan.svg",
  "Poe": "assets/brand-logos/poe.svg",
  "HuggingChat": "assets/brand-logos/huggingface-app.svg",
  "Mistral Le Chat": "assets/brand-logos/mistral-app.svg",
  "Google AI Studio": "assets/brand-logos/aistudio.svg",
  "Groq": "assets/brand-logos/groq.svg",
  "Grammarly": "assets/brand-logos/grammarly.svg",
  "DeepL": "assets/brand-logos/deepl.svg",
  "Google Translate": "assets/brand-logos/googletranslate.svg",
  "即梦AI": "assets/brand-logos/jimeng.svg",
  "Clipdrop": "assets/brand-logos/clipdrop.svg",
  "Remove.bg": "assets/brand-logos/removedotbg.svg",
  "VEED": "assets/brand-logos/veed.svg",
  "ComfyUI": "assets/brand-logos/comfyui.svg",
  "Stable Diffusion": "assets/brand-logos/stability.svg",
  "CodeGeeX": "assets/brand-logos/codegeex.svg",
  "Replit": "assets/brand-logos/replit.svg",
  "Phind": "assets/brand-logos/phind.svg",
  "Symbolab": "assets/brand-logos/symbolab.svg",
  "Grok": "assets/brand-logos/grok.svg",
  "Meta AI": "assets/brand-logos/meta-ai.svg",
  "Pi": "assets/brand-logos/pi.svg",
  "Manus": "assets/brand-logos/manus.svg",
  "Monica": "assets/brand-logos/monica.svg",
  "Exa": "assets/brand-logos/exa.svg",
  "Tavily": "assets/brand-logos/tavily.svg",
  "Brave Search": "assets/brand-logos/brave.svg",
  "Notion AI": "assets/brand-logos/notion.svg",
  "LanguageTool": "assets/brand-logos/languagetool.svg",
  "Midjourney": "assets/brand-logos/midjourney.svg",
  "Krea": "assets/brand-logos/krea.svg",
  "Recraft": "assets/brand-logos/recraft.svg",
  "Freepik AI": "assets/brand-logos/freepik.svg",
  "Pixlr AI": "assets/brand-logos/pixlr.svg",
  "Hedra": "assets/brand-logos/hedra.svg",
  "Devin Desktop": "assets/brand-logos/devin.svg",
  "Lovable": "assets/brand-logos/lovable.svg",
  "v0": "assets/brand-logos/v0.svg",
  "Cline": "assets/brand-logos/cline.svg",
  "Roo Code": "assets/brand-logos/roocode.svg",
  "OpenHands": "assets/brand-logos/openhands.svg",
  "Devin": "assets/brand-logos/devin.svg",
  "Google Antigravity": "assets/brand-logos/antigravity.svg",
  "OpenRouter": "assets/brand-logos/openrouter.svg",
  "Replicate": "assets/brand-logos/replicate.svg",
  "Together AI": "assets/brand-logos/together.svg",
  "Fireworks AI": "assets/brand-logos/fireworks.svg",
  "Cerebras": "assets/brand-logos/cerebras.svg",
  "ModelScope": "assets/brand-logos/modelscope.svg",
  "Kaggle Models": "assets/brand-logos/kaggle.svg",
  "vLLM": "assets/brand-logos/vllm.svg",
  "Open WebUI": "assets/brand-logos/openwebui.svg",
  "Canva": "assets/brand-logos/canva.svg",
  "Bolt.new": "assets/brand-logos/bolt-new.svg",
  "Descript": "assets/brand-logos/descript.svg",
  "Amazon Q Developer": "assets/brand-logos/amazon-q.svg",
  "Otter.ai": "assets/brand-logos/otter-ai.svg"
});
  const noSiteIcon = new Set(["github.com","aws.amazon.com","developers.google.com","aistudio.google.com","www.notion.com","stability.ai","www.kaggle.com","podcast.adobe.com","firefly.adobe.com","lingma.aliyun.com","jimeng.jianying.com","www.nomic.ai"]);
  function esc(value) { return String(value ?? "").replace(/[&<>"']/g, m => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m])); }
  function localUrl(name) { return Object.prototype.hasOwnProperty.call(localLogos,name) ? new URL(localLogos[name],root).href : ""; }
  function firstPartyFaviconUrl(websiteUrl) {
    try {
      const site = new URL(websiteUrl);
      if (site.protocol !== "https:" || noSiteIcon.has(site.hostname) || site.username || site.password) return "";
      return new URL("/favicon.ico", site.origin).href;
    } catch { return ""; }
  }
  function brandUrl(name, websiteUrl) { return localUrl(name) || firstPartyFaviconUrl(websiteUrl); }
  function initials(name) {
    const value=String(name||"").trim();
    const words=value.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    const first=words.length>1?words.slice(0,2).map(w=>Array.from(w)[0]).join(""):Array.from(words[0]||"AI").slice(0,2).join("");
    return first.toUpperCase();
  }
  function brand(name, websiteUrl) {
    const src=brandUrl(name,websiteUrl);
    const handler="this.closest('.brand-icon').dataset.broken='1'";
    return '<span class="brand-icon" aria-hidden="true"'+(src?'':' data-broken="1"')+'>'+(src?'<img src="'+esc(src)+'" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="'+handler+'">':'')+'<span class="brand-fallback brand-initials">'+esc(initials(name))+'</span></span>';
  }

  document.querySelectorAll(".category-brand[data-brand-name], .seo-logo[data-brand-name]").forEach(el => {
    el.innerHTML = brand(el.dataset.brandName, el.dataset.brandUrl);
  });

  window.ASHIcons = { svg, brand, brandUrl, initials };
})();
