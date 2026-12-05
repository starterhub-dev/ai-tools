/* AI Starter Hub icon system
 * Brand icons: verified first-party assets, then existing third-party fallbacks.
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

  const brandSlugs = {
    "ChatGPT":"openai",
    "Gemini":"googlegemini",
    "Claude":"claude",
    "Perplexity":"perplexity",
    "NotebookLM":"notebooklm",
    "GitHub Copilot":"githubcopilot",
    "Gemini Code Assist":"googlegemini",
    "Cursor":"cursor",
    "Hugging Face":"huggingface",
    "Ollama":"ollama",
    "LM Studio":"lmstudio",
    "ElevenLabs":"elevenlabs",
    "Suno":"suno",
    "DeepSeek":"deepseek",
    "Kimi":"kimi",
    "Poe":"poe",
    "HuggingChat":"huggingface",
    "Mistral Le Chat":"mistralai",
    "Grammarly":"grammarly",
    "DeepL":"deepl",
    "Google Translate":"googletranslate",
    "VEED":"veed",
    "Replit":"replit",
    "Symbolab":"symbolab",
    "Meta AI":"metaai",
    "Monica":"monica",
    "Freepik AI":"freepik",
    "Pixlr AI":"pixlr",
    "v0":"v0",
    "Cline":"cline",
    "OpenRouter":"openrouter",
    "Replicate":"replicate",
    "ModelScope":"modelscope",
    "vLLM":"vllm"
  };

  const verifiedSimpleIconSlugs = new Set(["openai","googlegemini","claude","perplexity","notebooklm","githubcopilot","cursor","huggingface","ollama","lmstudio","elevenlabs","suno","deepseek","kimi","poe","huggingface","mistralai","grammarly","deepl","googletranslate","veed","replit","symbolab","metaai","monica","freepik","pixlr","v0","cline","openrouter","replicate","modelscope","vllm"]);

  function svg(name, className = "") {
    const paths = uiPaths[name] || uiPaths.info;
    return '<svg class="ui-svg '+className+'" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+paths+'</svg>';
  }

  // First-party assets copied unchanged from official repositories; see docs/brand-logo-sources.json.
  const brandAssetBase = new URL(".", document.currentScript?.src || document.baseURI);
  const officialLocalAssets = {
  "DeepSeek": "assets/brand-logos/deepseek.svg",
  "Ollama": "assets/brand-logos/ollama.svg",
  "ComfyUI": "assets/brand-logos/comfyui.svg",
  "Jan": "assets/brand-logos/jan.svg",
  "Open WebUI": "assets/brand-logos/open-webui.svg",
  "llama.cpp": "assets/brand-logos/llama-cpp.svg",
  "Cline": "assets/brand-logos/cline.svg",
  "LocalAI": "assets/brand-logos/localai.svg",
  "KoboldCpp": "assets/brand-logos/koboldcpp.svg",
  "Roomote": "assets/brand-logos/roomote.svg",
  "Roo Code": "assets/brand-logos/roo-code.svg",
  "OpenHands": "assets/brand-logos/openhands.svg",
  "GPT4All": "assets/brand-logos/gpt4all.svg",
  "AnythingLLM": "assets/brand-logos/anythingllm.png",
  "vLLM": "assets/brand-logos/vllm.png",
  "Continue": "assets/brand-logos/continue.png"
};
  // BEGIN VERIFIED WEBSITE ICONS
  const officialWebsiteIcons = {
  "ChatGPT": "https://chatgpt.com/cdn/assets/startup-v2/optimized/assets/favicon.6a33781f61.svg",
  "Gemini": "https://www.gstatic.com/lamda/images/gemini_sparkle_4g_512_lt_f94943af3be039176192d.png",
  "NotebookLM": "https://www.gstatic.com/tailwind/_/static/branding/v6/light_mode/favicon/favicon.svg",
  "Microsoft Copilot": "https://res.cdn.office.net/officehub/images/content/images/unauth-copilotcom/favicon-copilot-brand-refresh-23392c1f66.ico",
  "Cursor": "https://cursor.com/marketing-static/favicon.svg",
  "LM Studio": "https://lmstudio.ai/assets/marketing/logo-192x192.png",
  "Ideogram": "https://ideogram.ai/favicon.svg?v=new-brand-20261020",
  "Microsoft Designer": "https://res.public.onecdn.static.microsoft/designer/client/prod/static/media/favicon-64.png",
  "PhotoRoom": "https://www.photoroom.com/favicons/apple-touch-icon.png",
  "CapCut": "https://sf16-web-tos-buz.capcutcdn-us.com/obj/capcut-web-buz-tx2/common/images/lv_web-2.ico",
  "Pika": "https://pika.art/icon.svg?icon.3bty87qirfeg8.svg",
  "Runway": "https://runway.com/icon.png?icon.35ps9bmugbe1e.png",
  "Kling AI": "https://s16-kling.klingai.com/kos/s101/nlav112918/kling-homepage-aio/logo-180x180.png",
  "Luma Dream Machine": "https://lumalabs.ai/favicons/favicon-white.ico",
  "Hailuo AI": "https://cdn.hailuoai.video/open-hailuo-video-web/public_assets/favicon.png",
  "ElevenLabs": "https://elevenlabs.io/icon.svg?c23f5371fdd26632",
  "Suno": "https://cdn-o.suno.com/favicon-512x512.png",
  "Udio": "https://www.udio.com/favicon.ico?favicon.2fjj5kpqr5_sf.ico",
  "Napkin AI": "https://www.napkin.ai/apple-touch-icon.png?v=2",
  "Descript": "https://static-cdn.descript.com/web/icons/favicon.svg",
  "豆包": "https://lf-flow-web-cdn.doubao.com/obj/flow-doubao/doubao/doubao_avatar_red_favicon.png",
  "Kimi": "https://www.kimi.com/pwa-192.png",
  "通义千问": "https://img.alicdn.com/imgextra/i4/O1CN01PIhuaD29Z9kq4Y1xq_!!6000000008081-2-tps-80-80.png",
  "智谱清言": "https://chatglm.cn/favicon.ico",
  "秘塔AI搜索": "https://metaso.cn/apple-touch-icon.png",
  "Groq": "https://groq.com/favicon.svg",
  "Grammarly": "https://static-web.grammarly.com/cms/master/public/favicon.ico",
  "DeepL": "https://www.deepl.com/icon?29370e53abcc4a3b",
  "即梦AI": "https://lf3-lv-buz.vlabstatic.com/obj/image-lvweb-buz/common/images/dreamina-v1.ico",
  "SeaArt AI": "https://www.seaart.ai/favicon.ico",
  "Mage.space": "https://www.mage.space/favicon-192x192.png",
  "Cleanup.pictures": "https://cleanup.pictures/logo192.png",
  "OpusClip": "https://cdn.prod.website-files.com/6388604483b03a9ecb34d695/64351a9e4e9223f5e0f46d64_ico-final.png",
  "VEED": "https://www.veed.io/favicon.ico",
  "InVideo AI": "https://invideo.io/favicon.svg",
  "HeyGen": "https://www.heygen.com/favicon.ico?favicon.2m321y0geyyfh.ico",
  "TTSMaker": "https://ttsmaker.com/static/v3_theme_01_asset/logo/favicon.ico?version=4",
  "AIVA": "https://www.aiva.ai/assets/img/favicon.ico",
  "Soundraw": "https://soundraw.io/assets/apple-touch-icon-4ffadde212293f472dc6fde485807f0a51992631e0f2d9169dfac04b84d5e98e.png",
  "Beautiful.ai": "https://cdn.prod.website-files.com/59deb588800ae30001ec19c9/691b4ae4a724e6c686bfb035_BAI%20symbol%3Dfull%20color%20black.png",
  "Otter.ai": "https://cdn.prod.website-files.com/618e9316785b3582a5178502/618e94bcbca88b51e2ad81f7_favicon.png",
  "Fireflies.ai": "https://fireflies.ai/icon.png?icon.3227koqampzl_.png",
  "CodeGeeX": "https://codegeex.cn/assets/images/only_logo_dark.png",
  "Blackbox AI": "https://www.blackbox.ai/icon.png?icon.1v940t4cxvy07.png",
  "Replit": "https://replit.com/public/icons/favicon-prompt-192-rebrand.png",
  "Symbolab": "https://www.symbolab.com/public/favicon.svg",
  "Grok": "https://grok.com/images/android-chrome-512x512.png",
  "You.com": "https://you.com/icon.svg?icon.1r1kw8cf43bjt.svg",
  "Manus": "https://manus.im/icon.svg?icon.2kbcs13ndm9it.svg",
  "Replika": "https://replika.com/apple-icon.png?58c5aabf1e3f85c0",
  "Monica": "https://monica.im/logo.png",
  "Consensus": "https://consensus.app/favicon.svg",
  "Elicit": "https://framerusercontent.com/images/nTulAU73crVvwMnbFVIXh8QTIfo.png",
  "scite": "https://cdn.scite.ai/assets/images/favicon.ico",
  "Genspark": "https://www.genspark.ai/apple-touch-icon.png",
  "Felo": "https://felo.ai/icon.ico",
  "Exa": "https://exa.ai/icon.svg?v=2026-12-01",
  "Tavily": "https://www.tavily.com/icon.svg?icon.0v6b1ltlljvdd.svg",
  "WolframAlpha": "https://www.wolframalpha.com/_next/static/images/favicon_b48d893b991ff67016124a4d51822e63.ico",
  "Brave Search": "https://cdn.search.brave.com/serp/v3/_app/immutable/assets/favicon.CVXAaejQ.svg",
  "Jasper": "https://cdn.prod.website-files.com/6807ee8d73c233fb82842313/681e121f9445a06741087852_Webclip.png",
  "Copy.ai": "https://cdn.prod.website-files.com/628288c5cd3e8411b90a36a4/6793eea6a090d6d2f4fa5570_favicon_256x256%20(2).png",
  "Writesonic": "https://writesonic.com/icon.svg?icon.0hdydehcy1ouj.svg",
  "Rytr": "https://rytr.me/favicon.ico?favicon.1rqy3u3pdrfn3.ico",
  "Wordtune": "https://cdn.prod.website-files.com/5f7e0f9d75fee6f6f546df46/6672cdfc1b7a70cf85686651_256x256.png",
  "LanguageTool": "https://languagetool.org/images/favicons/android-chrome-192x192.png",
  "Anyword": "https://cdn.prod.website-files.com/65a5365ee6f4219bc2d2f822/65e05bb0fa8c35f3c2c9fa58_Faf-icon.ico",
  "Sudowrite": "https://framerusercontent.com/images/QCeJzXxRJC6SF9Wc7FSkc1qkA.png",
  "Krea": "https://www.krea.ai/favicon/favicon-192.png",
  "Recraft": "https://www.recraft.ai/apps/icon.png",
  "OpenArt": "https://openart.ai/pageforge-assets/favicon/favicon-192x192.png",
  "Pixlr AI": "https://pixlr.com/apple-touch-icon.png",
  "getimg.ai": "https://getimg.ai/icons/favicon.svg?v=20260703",
  "Dzine": "https://staticglobal.dzine.ai/static/images/favicon/g-favicon-d.ico",
  "Hedra": "https://imagedelivery.net/yn_JX_LzJpQI9TTynGwR_Q/brand/favicon-20261020/favicon-32x32.png/public",
  "Synthesia": "https://cdn.prod.website-files.com/65e89895c5a4b8d764c0d710/664f0f482fa5a4d527d892bc_Favicon-Web-Security%201.png",
  "Captions": "https://captions.ai/mrkt-static/favicon.svg",
  "Vizard": "https://vizard.ai/favicon.png",
  "Wisecut": "https://wisecut.ai/favicon.svg",
  "Vidnoz AI": "https://www.vidnoz.com/touch-icon-ios/touch-icon-iphone-retina.png",
  "Riverside": "https://cdn.prod.website-files.com/685be7dcd32275d3830651d3/685be7dcd32275d383065e49_RS_favicon-black.png",
  "Krisp": "https://krisp.ai/wp-content/uploads/2023/12/cropped-favicon-1-192x192.png",
  "Bolt.new": "https://bolt.new/static/favicon.svg",
  "Devin": "https://devin.ai/favicon.svg",
  "Google Antigravity": "https://antigravity.google/favicon.svg",
  "OpenRouter": "https://openrouter.ai/apple-touch-icon.png",
  "Replicate": "https://static.replicateassets.com/fe/4695020632c35357955d28410fab6cac36f42c78/favicon-CKiqAkf2.png",
  "Together AI": "https://cdn.prod.website-files.com/69654e88dce9154b5f1206dd/69a59cff65ed0f267dd2fbe8_touchicon.png",
  "Fireworks AI": "https://fireworks.ai/icon0.svg?26fd47f5c5eddcac",
  "Cerebras": "https://cdn.sanity.io/images/e4qjo92p/production/e7a55ae5ab7e2c4fdfd4e66a51f628d1f2f44207-967x967.png?w=512&h=512&fit=max&auto=format",
  "ModelScope": "https://g.alicdn.com/sail-web/maas/2.13.192/favicon/128.ico",
  "Msty": "https://msty.ai/brands/msty-cube.webp",
  "Pinokio": "https://pinokio.co/logo.png"
};
  // END VERIFIED WEBSITE ICONS

  const brandImageUrls = {
    "ChatGPT":"https://chatgpt.com/favicon.ico",
    "GPT4All":"https://raw.githubusercontent.com/nomic-ai/gpt4all/main/gpt4all-chat/icons/gpt4all.svg",
    "Fooocus":"https://github.com/lllyasviel/Fooocus/assets/19834515/483fb86d-c9a2-4c20-997c-46dafc124f25"
  };

  function firstPartyFaviconUrl(websiteUrl) {
    try {
      const host = new URL(websiteUrl).hostname;
      return 'https://' + host + '/favicon.ico';
    } catch {
      return '';
    }
  }

  function googleFaviconUrl(websiteUrl) {
    try {
      const host = new URL(websiteUrl).hostname;
      return 'https://www.google.com/s2/favicons?domain=' + encodeURIComponent(host) + '&sz=128';
    } catch {
      return '';
    }
  }

  function brandUrl(name, websiteUrl) {
    if (Object.hasOwn(officialLocalAssets, name)) return new URL(officialLocalAssets[name], brandAssetBase).href;
    if (Object.hasOwn(officialWebsiteIcons, name)) return officialWebsiteIcons[name];
    if (brandImageUrls[name]) return brandImageUrls[name];
    const slug = brandSlugs[name];
    if (slug && verifiedSimpleIconSlugs.has(slug)) return 'https://cdn.simpleicons.org/' + slug;
    // Domain-based favicon resolution is more reliable than assuming /favicon.ico is the correct icon.
    return googleFaviconUrl(websiteUrl) || firstPartyFaviconUrl(websiteUrl);
  }

  function escapeAttribute(value) {
    return String(value).replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
  }

  function brand(name, websiteUrl) {
    const src = brandUrl(name, websiteUrl);
    const slug = brandSlugs[name];
    const legacySimple = slug && verifiedSimpleIconSlugs.has(slug) ? 'https://cdn.simpleicons.org/' + slug : '';
    const fallback = [...new Set([brandImageUrls[name], legacySimple, googleFaviconUrl(websiteUrl), firstPartyFaviconUrl(websiteUrl)].filter(url => url && url !== src))];
    const fallbackAttr = fallback.length ? ' data-fallbacks="'+escapeAttribute(JSON.stringify(fallback))+'"' : '';
    const handler = "const items=JSON.parse(this.dataset.fallbacks||'[]');if(items.length){this.dataset.fallbacks=JSON.stringify(items.slice(1));this.src=items[0];return;}this.closest('.brand-icon').dataset.broken='1'";
    return '<span class="brand-icon" aria-hidden="true"><img src="'+escapeAttribute(src)+'" alt="" loading="lazy" referrerpolicy="no-referrer"'+fallbackAttr+' onerror="'+handler+'"><span class="brand-fallback">'+svg("info")+'</span></span>';
  }

  document.querySelectorAll(".category-brand[data-brand-name], .seo-logo[data-brand-name]").forEach(el => {
    el.innerHTML = brand(el.dataset.brandName, el.dataset.brandUrl);
  });

  window.ASHIcons = { svg, brand, brandUrl };
})();
