#!/usr/bin/env python3
"""Read-only audit of declared first-party website icons, not product-logo endorsement."""
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
from urllib.parse import urlsplit, urljoin
from urllib.request import Request, build_opener, HTTPRedirectHandler
import hashlib, ipaddress, json, re, socket
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MAX = 2_000_000
PRODUCT_PATHS = {"GitHub Copilot", "HuggingChat", "Gemini Code Assist", "Google AI Studio", "Google Translate", "Adobe Firefly", "Adobe Podcast", "Amazon Q Developer", "Devin Desktop", "Kaggle Models", "Stable Diffusion", "通义灵码", "文心助手", "腾讯元宝"}

def domain(host):
    parts = (host or "").lower().split(".")
    n = 3 if len(parts) >= 3 and ".".join(parts[-2:]) in {"co.uk", "com.cn", "net.cn", "org.cn", "com.au", "co.jp", "co.kr"} else 2
    return ".".join(parts[-n:])

def safe(url, allowed):
    p = urlsplit(url)
    if p.scheme != "https" or not p.hostname or p.username or p.password or p.port not in (None,443) or domain(p.hostname) != allowed:
        raise ValueError("non-first-party or unsafe URL")
    for answer in socket.getaddrinfo(p.hostname, 443, type=socket.SOCK_STREAM):
        if not ipaddress.ip_address(answer[4][0]).is_global:
            raise ValueError("non-public address")
    return url

class Redirect(HTTPRedirectHandler):
    def __init__(self, allowed):
        self.allowed = allowed
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return super().redirect_request(req, fp, code, msg, headers, safe(newurl, self.allowed))

def get(url, allowed):
    req = Request(safe(url,allowed), headers={"User-Agent":"Mozilla/5.0 (compatible; AIStarterHubIconAudit/1.0)", "Accept":"*/*"})
    with build_opener(Redirect(allowed)).open(req,timeout=7) as resp:
        data = resp.read(MAX+1)
        if len(data)>MAX and resp.headers.get_content_type() not in ("text/html", "application/xhtml+xml"): raise ValueError("response too large")
        # Only the head is needed for large HTML pages; never read an unbounded body.
        if len(data)>MAX: data=data[:MAX]
        return data, resp.geturl(), resp.headers.get_content_type()

class Icons(HTMLParser):
    def __init__(self):
        super().__init__(); self.icons=[]
    def handle_starttag(self, tag, attrs):
        if tag!="link": return
        a=dict(attrs); rel=(a.get("rel") or "").lower().split()
        if not a.get("href") or not ("icon" in rel or "apple-touch-icon" in rel): return
        sizes=[int(x) for x in re.findall(r"(\d+)x\d+",a.get("sizes") or "")]
        rank=1000 if (a.get("type")=="image/svg+xml" or a["href"].split("?")[0].endswith(".svg")) else max(sizes or [32])
        self.icons.append((rank,a["href"]))

def image_kind(data):
    if data.startswith(b"\x89PNG\r\n\x1a\n"): return "png"
    if data.startswith(b"\x00\x00\x01\x00"): return "ico"
    if data.startswith(b"\xff\xd8\xff"): return "jpg"
    if data[:4]==b"RIFF" and data[8:12]==b"WEBP": return "webp"
    if re.search(br"<svg[\s>]",data[:2048],re.I) and not re.search(br"<(?:script|foreignObject)\b|<!DOCTYPE|<!ENTITY",data,re.I): return "svg"
    return None

def audit(tool):
    name, website=tool
    row={"name":name,"website":website}
    if name in local:
        return dict(row,status="local-sourced-asset",source=local[name]["source"])
    p=urlsplit(website); allowed=domain(p.hostname)
    if name in PRODUCT_PATHS or p.hostname=="github.com" or name=="Notion AI":
        return dict(row,status="manual-review",reason="shared product/parent domain; favicon may identify another brand")
    try:
        html, final, mime=get(website,allowed)
        if mime not in ("text/html","application/xhtml+xml"): raise ValueError("not HTML")
        parser=Icons(); parser.feed(html.decode("utf-8","replace"))
        failures=[]
        for _, href in sorted(set(parser.icons),reverse=True)[:4]:
            try:
                icon=urljoin(final,href)
                icon_host=urlsplit(icon).hostname
                icon_domain=domain(icon_host)
                # An explicit rel=icon from the official page is provenance even on its CDN.
                # Fetch only HTTPS public hosts, and keep redirects within the icon domain.
                if not icon_host or icon_domain in {"github.com", "google.com", "facebook.com"} and icon_domain != allowed:
                    raise ValueError("generic/shared external icon host")
                data, image, mime=get(icon,icon_domain)
                kind=image_kind(data)
                if not kind or not (mime.startswith("image/") or mime in ("application/octet-stream","application/ico")): raise ValueError("not a verified image response")
                if not re.fullmatch(r"https://[^\s\"'<>\\]+",image): raise ValueError("unsafe image URL")
                return dict(row,status="official-website-icon" if icon_domain==allowed else "official-site-declared-cdn-icon",source=final,icon=image,format=kind,sha256=hashlib.sha256(data).hexdigest())
            except Exception as exc:
                failures.append(str(exc)[:110])
        return dict(row,status="manual-review",reason="; ".join(failures)[:240] or "no declared icon")
    except Exception as exc:
        return dict(row,status="manual-review",reason=str(exc)[:240])

source=(ROOT/"app.js").read_text()
block=source.split("const tools=[",1)[1].split("// Tool lifecycle metadata",1)[0]
tools=[]
for line in block.splitlines():
    m=re.match(r'^\["([^"]+)".*?"(https?://[^"]+)"',line)
    if m: tools.append(m.groups())
if len(tools)<100 or len({x[0] for x in tools})!=len(tools): raise SystemExit("tool list parse failed")
catalog=json.loads((ROOT/"assets/brand-logos/catalog.json").read_text())
source_by_asset={}
for filename in catalog["sourceFiles"]:
    source_by_asset.update(json.loads((ROOT/"assets/brand-logos"/filename).read_text()))
local={name:{"source":source_by_asset.get(Path(path).name,path)} for name,path in catalog["toolLogos"].items()}
if len(local)!=catalog["localToolCount"]:
    raise SystemExit("brand logo catalog mapping count mismatch")
with ThreadPoolExecutor(max_workers=16) as pool:
    rows=list(pool.map(audit,tools))
print("BRAND_AUDIT_SUMMARY "+json.dumps({s:sum(r["status"]==s for r in rows) for s in sorted({r["status"] for r in rows})},ensure_ascii=False))
for row in rows:
    print("BRAND_AUDIT_ROW "+json.dumps(row,ensure_ascii=False,separators=(",",":")))
Path("/tmp/brand-logo-audit.json").write_text(json.dumps(rows,ensure_ascii=False,indent=2)+"\n")
