(() => {
  "use strict";
  try {
    if (!("serviceWorker" in navigator) || !window.isSecureContext) return;
    // Never register from an OAuth callback or a query-bearing entry.
    if (location.search || /(?:access_token|refresh_token|code|error)=/i.test(location.hash)) return;
    const base = new URL("./",location.href);
    if (!/^(?:\/ai-tools)?\/$/.test(base.pathname)) return;
    const wrap=document.getElementById("ash-pwa-install");
    const button=document.getElementById("ash-install-button");
    const note=document.getElementById("ash-install-note");
    let promptEvent=null;
    const standalone=()=>window.matchMedia?.("(display-mode: standalone)")?.matches||navigator.standalone===true;
    const ios=()=>/iPad|iPhone|iPod/.test(navigator.userAgent)||(/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1);
    function refresh(){
      if(!wrap||!button||!note)return;
      const lang=window.ASHI18n?.current?.()||"zh";
      const installed=standalone();
      button.hidden=installed||!promptEvent;
      note.hidden=installed||!!promptEvent||!ios();
      button.textContent=lang==="en"?"Install AI Starter Hub":lang==="zh-TW"?"安裝 AI Starter Hub":"安装 AI Starter Hub";
      note.textContent=lang==="en"?"In Safari, use Share → Add to Home Screen.":lang==="zh-TW"?"在 Safari 點擊分享，再選擇加入主畫面。":"在 Safari 点击分享，再选择添加到主屏幕。";
      wrap.hidden=button.hidden&&note.hidden;
      // Some existing flex rules override the HTML hidden attribute.
      wrap.style.display=wrap.hidden?"none":"";
      button.style.display=button.hidden?"none":"";
      note.style.display=note.hidden?"none":"";
    }
    window.addEventListener("beforeinstallprompt",event=>{event.preventDefault();promptEvent=event;refresh();});
    window.addEventListener("appinstalled",()=>{promptEvent=null;if(wrap){wrap.hidden=true;wrap.style.display="none";}});
    window.addEventListener("ash:language-changed",refresh);
    button?.addEventListener("click",async()=>{
      const event=promptEvent; if(!event)return;
      promptEvent=null;refresh();
      try{await event.prompt();await event.userChoice;}catch(_){}
    });
    refresh();
    const register=()=>navigator.serviceWorker.register(new URL("sw.js",base),{scope:base.pathname,updateViaCache:"none"}).catch(()=>{});
    if(document.readyState==="complete")register();else window.addEventListener("load",register,{once:true});
  }catch(_){/* PWA is optional; never block directory or login. */}
})();
