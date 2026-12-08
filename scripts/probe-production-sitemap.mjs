#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
const sitemapEndpoints = ["sitemap.xml", "sitemap-tools.xml", "sitemap-base.xml"];
const endpoints = [...sitemapEndpoints, "robots.txt"];
const expectedSitemapCounts = {"sitemap.xml":153,"sitemap-tools.xml":150,"sitemap-base.xml":3};
const agents = {
  browser: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  googlebot: "Googlebot"
};
const report = [];
const outDir = path.join(process.cwd(), "reports");
fs.mkdirSync(outDir, { recursive: true });
async function probe(endpoint, agentName, userAgent) {
  const url = "https://id-share.xyz/" + endpoint;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(url, { method: "GET", redirect: "manual", signal: controller.signal, headers: { "User-Agent": userAgent, "Accept": endpoint.endsWith(".xml") ? "application/xml,text/xml,*/*" : "text/plain,*/*" } });
    const bytes = Buffer.from(await response.arrayBuffer());
    const headers = Object.fromEntries(["content-type","content-length","content-encoding","location","server","cf-ray","cf-cache-status","cache-control","etag","last-modified","x-served-by"].map(k => [k, response.headers.get(k)]).filter(([,v]) => v !== null));
    const row = { endpoint, agent: agentName, status: response.status, statusText: response.statusText, finalUrl: response.url, redirected: response.redirected, headers, bytes: bytes.length, prefix: bytes.subarray(0,100).toString("utf8").replace(/\n/g,"\\n") };
    if (endpoint.endsWith(".xml")) {
      const body = bytes.toString("utf8");
      row.xmlDeclaration = /^<\?xml\s+version=["']1\.0["']\s+encoding=["']UTF-8["']\s*\?>/i.test(body);
      row.rootUrlset = /<urlset\b[^>]*xmlns=["']http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9["']/.test(body);
      row.urlCount = (body.match(/<loc>/g) || []).length;
      row.oldDomainCount = (body.match(/starterhub-dev\.github\.io/g) || []).length;
      row.productionDomainCount = (body.match(/https:\/\/id-share\.xyz\//g) || []).length;
    } else {
      const body = bytes.toString("utf8");
      row.sitemapDirectives = body.split(/\r?\n/).map(line => line.trim()).filter(line => /^Sitemap:/i.test(line));
      row.allowAll = /User-agent:\s*\*\s*[\s\S]*?Allow:\s*\//i.test(body);
    }
    return row;
  } catch (error) {
    return { endpoint, agent: agentName, error: error.name === "AbortError" ? "timeout" : String(error.message || error) };
  } finally { clearTimeout(timer); }
}
for (const endpoint of endpoints) for (const [agentName,userAgent] of Object.entries(agents)) {
  const row = await probe(endpoint, agentName, userAgent);
  report.push(row);
  console.log(JSON.stringify(row));
}

for (const agentName of Object.keys(agents)) {
  for (const endpoint of sitemapEndpoints) {
    const sitemap = report.find(row => row.endpoint === endpoint && row.agent === agentName);
    const expectedCount = expectedSitemapCounts[endpoint];
    assert(sitemap && !sitemap.error, endpoint + " probe failed for " + agentName + ": " + JSON.stringify(sitemap));
    assert.equal(sitemap.status, 200, endpoint + " must return HTTP 200 for " + agentName);
    assert.equal(sitemap.redirected, false, endpoint + " must not redirect for " + agentName);
    assert(["application/xml", "text/xml"].includes((sitemap.headers?.["content-type"] || "").split(";")[0].toLowerCase()), endpoint + " Content-Type must be XML for " + agentName);
    assert.equal(sitemap.xmlDeclaration, true, endpoint + " XML declaration/UTF-8 check failed for " + agentName);
    assert.equal(sitemap.rootUrlset, true, endpoint + " root/namespace check failed for " + agentName);
    assert.equal(sitemap.urlCount, expectedCount, endpoint + " URL count mismatch for " + agentName);
    assert.equal(sitemap.oldDomainCount, 0, endpoint + " contains old GitHub Pages URLs for " + agentName);
    assert.equal(sitemap.productionDomainCount, expectedCount, endpoint + " canonical URL count mismatch for " + agentName);
  }
  const robots = report.find(row => row.endpoint === "robots.txt" && row.agent === agentName);
  assert(robots && !robots.error, "robots.txt probe failed for " + agentName + ": " + JSON.stringify(robots));
  assert.equal(robots.status, 200, "robots.txt must return HTTP 200 for " + agentName);
  assert.equal(robots.redirected, false, "robots.txt must not redirect for " + agentName);
  assert((robots.headers?.["content-type"] || "").toLowerCase().startsWith("text/plain"), "robots.txt Content-Type must be text/plain for " + agentName);
  assert.equal(robots.allowAll, true, "robots.txt must allow crawling for " + agentName);
  assert.deepEqual([...(robots.sitemapDirectives || [])].sort(), [
    "Sitemap: https://id-share.xyz/sitemap-tools.xml",
    "Sitemap: https://id-share.xyz/sitemap-base.xml"
  ].sort(), "robots.txt must advertise exactly the two active split sitemaps for " + agentName);
  assert(!(robots.sitemapDirectives || []).includes("Sitemap: https://id-share.xyz/sitemap.xml"), "robots.txt must not advertise retired sitemap.xml for " + agentName);
}
console.log("Production active split sitemaps, retained legacy archive, and robots HTTP checks passed for browser and Googlebot User-Agent simulations.");
const lines = ["# Production sitemap / robots HTTP diagnostic","", "- Timestamp: " + new Date().toISOString(),"- Origin: GitHub Actions runner outside the user's browser/network","- User-Agent tests: desktop Chrome and Googlebot UA string (UA simulation, not a verified Googlebot IP)","",...report.map(row => "## " + row.endpoint + " / " + row.agent + "\n\n`" + JSON.stringify(row, null, 2) + "`"),"","## Interpretation","- A 301/302 response is recorded rather than followed; this reveals redirect behavior at the requested URL.","- Googlebot UA simulation tests user-agent-based rules, but cannot prove how Google-origin IP traffic is treated.","- GitHub Pages and CDN response headers are recorded where exposed.",""];
const out = path.join(outDir, "sitemap-http-diagnostic.md");
fs.writeFileSync(out, lines.join("\n"));
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join("\n"));
