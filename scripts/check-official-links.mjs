#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
const ROOT=process.cwd();
const app=fs.readFileSync(path.join(ROOT,"app.js"),"utf8");
const match=app.match(/const tools=\\[(.*?)\\n\\];/s);
if(!match) throw new Error("Cannot parse tools array");
const tools=Function('"use strict";return ['+match[1]+']')();
const timeoutMs=10000;
const concurrency=8;
const results=new Array(tools.length);
async function request(url,method){
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),timeoutMs);
 try{return await fetch(url,{method,redirect:"manual",signal:controller.signal,headers:{"User-Agent":"AI-Starter-Hub-Link-Health/1.0","Accept":"text/html,*/*"}});}
 finally{clearTimeout(timer);}
}
async function inspect(tool,index){
 const [name,,,,,url]=tool;
 let method="HEAD",status=null,error="";
 try{
  let response=await request(url,"HEAD");status=response.status;
  if(status===405||status===501||status===0){method="GET";response=await request(url,"GET");status=response.status;}
 }catch(e){method="GET";try{const response=await request(url,"GET");status=response.status;}catch(e2){error=e2.name==="AbortError"?"timeout":String(e2.message||e2);}}
 let category;
 if(status===403)category="403";
 else if(status===404)category="404";
 else if(status>=500&&status<=599)category="5xx";
 else if(status>=300&&status<=399)category="redirect";
 else if(status>=200&&status<=299)category="normal";
 else category="other";
 results[index]={name,url,method,status:status??"ERR",category,error};
}
let cursor=0;
async function worker(){while(true){const i=cursor++;if(i>=tools.length)return;await inspect(tools[i],i);}}
await Promise.all(Array.from({length:concurrency},worker));
const counts=Object.fromEntries(["normal","redirect","403","404","5xx","other"].map(k=>[k,results.filter(r=>r.category===k).length]));
const now=new Date().toISOString();
const lines=["# 官方入口链接巡检报告","", "- 检查时间："+now,"- 目录记录："+tools.length,"- 方法：HEAD 优先；遇到 405/501 或 HEAD 请求异常时 GET 兜底","- 单次请求超时：10 秒；并发："+concurrency,"","## 分类汇总","",...Object.entries(counts).map(([k,v])=>"- "+k+"："+v),"","## 逐项结果","","| 工具 | 官方入口 | 方法 | HTTP | 分类 | 备注 |","|---|---|---:|---:|---|---|",...results.map(r=>"| "+r.name.replace(/\\|/g,"\\\\|")+" | "+r.url+" | "+r.method+" | "+r.status+" | "+r.category+" | "+(r.error||"")+" |"),"","> 403 仅列为人工复核，不直接判定链接失效；本报告为只读检查，不修改目录数据。",""];
const report=lines.join("\n");
const date=now.slice(0,10);
const outDir=path.join(ROOT,"reports","official-link-check");
fs.mkdirSync(outDir,{recursive:true});
const out=path.join(outDir,"latest.md");
fs.writeFileSync(out,report);
if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,report);
console.log(JSON.stringify({total:tools.length,counts,report:out},null,2));
