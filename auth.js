let createClient;
let sdkLoadError = null;
try {
  ({ createClient } = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm"));
} catch (error) {
  sdkLoadError = error;
  console.error("Supabase SDK failed to load:", error);
}

/*
  AI Starter Hub · Google Auth
  The publishable key is intended for browser code.
  Never put a Supabase secret/service_role key here.
*/
const SUPABASE_URL = "https://rebwsnahwpyqahmuycri.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_TVRAm1r1Er3xBfrtA6Q8DA_eeCYqQZk";

export const supabase = createClient ? createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true
  }
}) : null;

export async function signInWithGoogle({ redirectTo, prompt } = {}) {
  if (!supabase) throw new Error("Google 登录组件加载失败，请检查网络后刷新页面。");
  const options = {
    redirectTo: redirectTo || (window.location.origin + window.location.pathname)
  };
  if (prompt) options.queryParams = { prompt };

  return supabase.auth.signInWithOAuth({
    provider: "google",
    options
  });
}

const button = document.getElementById("authButton");

function label(name) {
  const value = String(name || "").trim();
  if (!value) return "已登录";
  return value.length > 12 ? value.slice(0, 12) + "…" : value;
}

function makeText(tag, text, className) {
  const el = document.createElement(tag);
  el.textContent = text;
  if (className) el.className = className;
  return el;
}

let currentUser = null;

function renderUser(user) {
  currentUser = user || null;
  if (!button) return;

  button.replaceChildren();

  if (!user) {
    button.className = "auth-button";
    button.title = "使用 Google 账号登录";

    const mark = makeText("span", "G", "google-mark");
    mark.setAttribute("aria-hidden", "true");
    button.append(mark, makeText("span", "使用 Google 登录"));

    button.onclick = async () => {
      if (button.disabled) return;
      const originalLabel = button.lastElementChild?.textContent || "使用 Google 登录";
      button.disabled = true;
      button.setAttribute("aria-busy", "true");
      if (button.lastElementChild) button.lastElementChild.textContent = "正在连接 Google…";

      try {
        const { data, error } = await signInWithGoogle();
        if (error) throw error;
        // Supabase normally redirects the page. If it returns without redirecting,
        // surface a useful diagnostic instead of leaving the button looking inert.
        if (data?.url) {
          window.location.assign(data.url);
        } else {
          throw new Error("Supabase 未返回 Google 授权地址，请检查 OAuth 配置。");
        }
      } catch (error) {
        console.error("Google sign-in failed:", error);
        window.alert("Google 登录暂时无法启动：" + (error?.message || "未知错误") + "\\n\\n请稍后重试；如果持续出现，请联系站点管理员检查 Supabase 与 Google OAuth 配置。");
        button.disabled = false;
        button.removeAttribute("aria-busy");
        if (button.lastElementChild) button.lastElementChild.textContent = originalLabel;
      }
    };
    return;
  }

  const name = label(user.user_metadata?.full_name || user.user_metadata?.name || user.email);
  const avatar = String(user.user_metadata?.avatar_url || "").trim();

  button.className = "auth-button auth-user";
  button.title = "打开个人主页";

  if (avatar) {
    const img = document.createElement("img");
    img.src = avatar;
    img.alt = "";
    img.referrerPolicy = "no-referrer";
    button.append(img);
  } else {
    button.append(makeText("span", "●", "avatar-fallback"));
  }

  button.append(
    makeText("span", name),
    makeText("b", window.ASHI18n?.t("profileMe") || "我的")
  );

  button.onclick = () => {
    window.location.href = new URL("./profile.html", window.location.href).href;
  };
}

window.addEventListener("ash:language-changed", () => renderUser(currentUser));

if (supabase) {
  supabase.auth.onAuthStateChange((_event, session) => {
    renderUser(session?.user || null);
  });

  supabase.auth.getSession().then(({ data, error }) => {
    if (error) {
      console.warn("Auth session read failed:", error);
      return;
    }
    renderUser(data.session?.user || null);
  });
} else if (button) {
  const message = "Google 登录组件加载失败，请检查网络后刷新页面。";
  button.className = "auth-button auth-unavailable";
  button.title = message;
  button.replaceChildren(makeText("span", "!", "auth-error-mark"), makeText("span", "登录暂不可用"));
  button.setAttribute("aria-label", message);
  button.onclick = () => window.alert("Google 登录组件加载失败：" + (sdkLoadError?.message || message));
}
