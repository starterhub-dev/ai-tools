(async()=>{
const TI=window.ASHTutorialI18n,I18N=window.ASHI18n;
const base=window.ASH_TUTORIAL_BASE||"../";const guideHome=base+"tutorials/";
const params=new URLSearchParams(location.search),name=window.ASH_TUTORIAL_TOOL_NAME||params.get("tool");
const internationalNames={"豆包":"Doubao","通义千问":"Qwen","文心助手":"ERNIE Assistant","腾讯元宝":"Yuanbao","智谱清言":"ChatGLM","秘塔AI搜索":"Metaso","即梦AI":"Jimeng AI","通义灵码":"Qoder CN"};
const slugify=name=>{const seed=internationalNames[name]||name;let slug=String(seed).toLowerCase().replace(/&/g," and ").replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"");return slug||"tool-"+encodeURIComponent(name).replace(/%/g,"").toLowerCase()};
const appText=await fetch(base+"app.js?v=20261226-b3-1").then(r=>r.text());
const body=appText.match(/const tools=\[(.*?)\n\];/s)?.[1];
const tools=body?Function("return ["+body+"]")():[];
const tool=tools.find(x=>x[0]===name);
// Use the same canonical lifecycle data as the homepage and static detail pages.
const recordsBody=appText.match(/const lifecycleRecords=\{([\s\S]*?)\n\};/)?.[1];
const lifecycle=recordsBody?(Function('"use strict";return ({'+recordsBody+'})')()[name]||{}):{};
const esc=s=>String(s??"").replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m]));
if(!tool){
 document.title=TI.t("detailNotFound");
 document.querySelector("#app").innerHTML='<section class="section"><h2>'+esc(TI.t("detailNotFound"))+'</h2><p class="lead">'+esc(TI.t("detailNotFoundLead"))+'</p><div class="actions"><a class="btn primary" href="'+guideHome+'">'+esc(TI.t("backGuides"))+'</a></div></section>';
 TI.bindPicker(); TI.bindSync(()=>location.reload()); return;
}
const [originalTitle,icon,originalCat,originalDesc,originalFree,url,publisher]=tool;
const ashEvents=window.ASHEvents;
ashEvents?.configurePage("tool_detail",tools);
function ashDetailSource(){
  try{
    const ref=new URL(document.referrer);
    if(ref.origin!==location.origin)return "direct";
    return /^(?:\/ai-tools)?\/(?:index\.html)?$/.test(ref.pathname)?"directory":"other";
  }catch(_){return "direct";}
}
function ashRecordDetail(){
  try{
    if(!ashEvents?.isActive())return;
    const tool_id=window.ASHToolId?.fromUrl(url),entry_source=ashDetailSource();
    ashEvents.trackEvent("tool_detail_viewed",{tool_id,category_id:ashEvents.categoryId(originalCat),entry_source});
    ashEvents.trackEvent("tutorial_viewed",{tool_id,tutorial_type:p.videos?.length?"mixed":"text",entry_source});
  }catch(_){}
}
const fallback={
"聊天 / 综合":{mode:"chat",learn:"先提出一个具体问题，再继续追问。",learnEn:"Start with one concrete question, then refine it.",task:"完成一次真实的小任务。",taskEn:"Complete one small real task.",prompt:"请用零基础能看懂的方式解释这个问题，并给出可执行步骤。",promptEn:"Explain this for a beginner and give actionable steps.",tip:"具体描述目标、对象和限制条件。",tipEn:"State the goal, audience, and constraints.",avoid:"不要一次塞进太多互不相关的要求。",avoidEn:"Do not mix many unrelated tasks in one prompt."},
"聊天 / 办公":{mode:"office",learn:"从总结、改写或整理开始。",learnEn:"Start with summarizing, rewriting, or organizing.",task:"把一段杂乱内容整理成清晰结果。",taskEn:"Turn messy content into a clear result.",prompt:"把下面内容整理成要点、待办和缺失信息。",promptEn:"Turn the text below into key points, actions, and missing information."},
"搜索 / 研究":{mode:"search",learn:"搜索一个明确主题，并打开来源核对。",learnEn:"Search one focused topic and inspect the sources.",task:"完成一次小型资料检索。",taskEn:"Complete a small research task.",prompt:"研究这个主题，先给结论，再给来源，并标记需要核实的地方。",promptEn:"Research this topic, give the conclusion first, cite sources, and flag items to verify."},
"学习 / 研究":{mode:"upload",learn:"先给资料或问题，再要求按你的水平解释。",learnEn:"Provide material or a question, then ask for an explanation at your level.",task:"把一个不会的知识点学到能复述。",taskEn:"Learn one concept well enough to explain it yourself.",prompt:"请像给零基础的人上课一样解释，并给我 3 个例子和 2 道练习。",promptEn:"Explain this like a beginner lesson, with 3 examples and 2 practice questions."},
"图片":{mode:"image",learn:"先写清主体、风格、画面和用途。",learnEn:"Define the subject, style, composition, and use.",task:"生成第一张简单图片。",taskEn:"Generate a first simple image.",prompt:"生成一张主体明确、背景干净、适合手机屏幕的图片。",promptEn:"Generate a mobile-friendly image with a clear subject and a clean background.",tip:"一次只改一个变量。",tipEn:"Change one variable at a time.",avoid:"不要把十种风格和二十个主体塞进一句话。",avoidEn:"Do not combine too many styles and subjects in one prompt."},
"图片 / 设计":{mode:"design",learn:"先确定尺寸、用途和文字内容，再排版。",learnEn:"Choose the size, purpose, and copy before designing.",task:"制作一张手机竖版宣传图。",taskEn:"Create one vertical mobile promo graphic.",prompt:"做一张手机竖版宣传图，标题醒目，信息分成 3 块，底部留二维码区域。",promptEn:"Create a vertical mobile promo graphic with a bold title, 3 information blocks, and a QR-code area at the bottom.",tip:"文字内容先整理，再做视觉设计。",tipEn:"Prepare the copy before the visual layout.",avoid:"不要边改文案边大改版式，容易来回返工。",avoidEn:"Avoid changing the copy and layout at the same time."},
"图片 / 抠图":{mode:"image",learn:"上传主体清晰的图片，再处理背景。",learnEn:"Upload a clear subject image, then work on the background.",task:"完成一次抠图并导出。",taskEn:"Remove the background and export the result.",prompt:"保留主体完整边缘，移除背景，边缘自然。",promptEn:"Keep the subject edges clean, remove the background, and keep the edges natural.",tip:"主体和背景反差明显时更容易处理。",tipEn:"Clear subject/background contrast usually helps."},
"设计 / 图片":{mode:"design",learn:"先确定尺寸、用途和文字内容，再排版。",learnEn:"Choose the size, purpose, and copy before designing.",task:"制作一张手机竖版宣传图。",taskEn:"Create one vertical mobile promo graphic.",prompt:"做一张手机竖版宣传图，标题醒目，信息分成 3 块，底部留二维码区域。",promptEn:"Create a vertical mobile promo graphic with a bold title, 3 information blocks, and a QR-code area at the bottom."},
"设计":{mode:"design",learn:"先确定尺寸、用途和文字内容，再排版。",learnEn:"Choose the size, purpose, and copy before designing.",task:"制作一张手机竖版宣传图。",taskEn:"Create one vertical mobile promo graphic.",prompt:"做一张手机竖版宣传图，标题醒目，信息分成 3 块，底部留二维码区域。",promptEn:"Create a vertical mobile promo graphic with a bold title, 3 information blocks, and a QR-code area at the bottom."},
"视频":{mode:"video",learn:"先做一个 5 秒镜头或导入一小段素材。",learnEn:"Start with a 5-second shot or a short source clip.",task:"完成一次生成、剪辑或字幕。",taskEn:"Complete one generation, edit, or captioning task.",prompt:"做一个 5 秒短视频，主体稳定、动作自然、镜头不要突然变化。",promptEn:"Create a 5-second clip with a stable subject, natural motion, and no sudden camera changes.",tip:"先让画面稳定，再堆特效。",tipEn:"Get stable footage first, then add effects.",avoid:"第一次不要同时追求复杂动作、长镜头和大量元素。",avoidEn:"Do not combine complex motion, long shots, and many elements on the first try."},
"视频 / 数字人":{mode:"video",learn:"先准备 15 到 20 秒口播文案和清晰声音。",learnEn:"Prepare a 15–20 second script and a clean voice sample.",task:"做一段最短的数字人口播。",taskEn:"Create a short avatar video.",prompt:"制作 15 秒中文口播，语气自然、节奏清晰，画面简洁。",promptEn:"Create a 15-second Chinese avatar video with natural delivery, clear pacing, and a simple scene.",tip:"先短后长，方便检查嘴型和语气。",tipEn:"Start short so you can inspect sync and delivery."},
"视频 / 音频":{mode:"video",learn:"先处理一小段视频或音频素材，再完成剪辑。",learnEn:"Start with a short video or audio clip, then make one focused edit.",task:"完成一次剪辑、转写或字幕任务。",taskEn:"Complete one focused edit, transcription, or caption task.",prompt:"把这段素材整理成清晰的成片，保留重点并加上必要字幕。",promptEn:"Turn this clip into a clear edit, keep the important parts, and add necessary captions."},
"音频 / 配音":{mode:"audio",learn:"先输入短文案，试听不同声音。",learnEn:"Enter a short script and preview different voices.",task:"生成一段自然配音。",taskEn:"Generate one natural voice clip.",prompt:"用清晰、自然、略带亲和力的语气朗读，语速适中。",promptEn:"Read this clearly and naturally with a friendly tone and moderate pacing.",tip:"正式发布前确认声音与素材的使用权限。",tipEn:"Before publishing, confirm you have the right to use the voice and material."},
"音乐":{mode:"music",learn:"先确定风格、情绪和用途。",learnEn:"Define genre, mood, and use.",task:"生成第一段背景音乐或歌曲。",taskEn:"Generate your first background track or song.",prompt:"生成一段轻快、温暖、适合学习时播放的音乐，节奏稳定。",promptEn:"Create light, warm music for studying with a steady rhythm.",tip:"先定情绪，再研究高级控制。",tipEn:"Set the mood first, then explore advanced controls."},
"演示 / 文档":{mode:"presentation",learn:"先告诉工具主题、受众和页数。",learnEn:"Start with the topic, audience, and slide count.",task:"生成一份 6 到 8 页入门演示。",taskEn:"Create a 6–8 slide beginner presentation.",prompt:"做一个 8 页的入门演示，每页只讲一个重点，最后给出结论。",promptEn:"Create an 8-slide beginner presentation with one key idea per slide and a final conclusion.",tip:"AI 先帮你出结构，人再检查事实和重点。",tipEn:"Let AI build structure first, then verify facts and emphasis."},
"图表 / 文档":{mode:"presentation",learn:"先提供结构清晰的文字，再让工具视觉化。",learnEn:"Provide structured text, then turn it into a visual.",task:"把文字说明变成流程图。",taskEn:"Turn a text explanation into a flowchart.",prompt:"把这段内容变成“问题→分析→方案→结果”的清晰流程图。",promptEn:"Turn this into a clear problem → analysis → solution → result flowchart."},
"会议 / 音频":{mode:"upload",learn:"先处理一段短会议录音。",learnEn:"Start with one short meeting recording.",task:"整理会议重点、决定和待办。",taskEn:"Extract highlights, decisions, and action items.",prompt:"只根据会议内容整理重点、决定、待办和未解决问题，不要猜测。",promptEn:"Using only the meeting content, extract highlights, decisions, actions, and unresolved issues. Do not guess."},
"本地 AI":{mode:"local",learn:"先看电脑配置，再选择合适的小模型。",learnEn:"Check your hardware before choosing a small local model.",task:"完成第一次本地对话。",taskEn:"Complete your first local chat.",prompt:"这是我的电脑配置：……。请推荐适合本地运行的轻量模型，并说明原因。",promptEn:"My computer specs are: … . Recommend a lightweight local model and explain why.",tip:"模型越大不一定越适合你的电脑。",tipEn:"A larger model is not automatically a better fit for your hardware."},
"编程":{mode:"code",learn:"先解释一个函数，再做局部修改。",learnEn:"Explain one function first, then make a small edit.",task:"完成一次解释→修改→测试。",taskEn:"Complete an explain → edit → test loop.",prompt:"请解释这段代码的作用、输入输出和边界情况，然后只做最小修改。",promptEn:"Explain this code, its inputs/outputs and edge cases, then make only the smallest change.",tip:"AI 生成代码后一定运行测试。",tipEn:"Always run tests after AI-generated code changes.",avoid:"不要未经检查就把整段 AI 代码直接上线。",avoidEn:"Do not ship AI-generated code without review and testing."},
"编程 / 搜索":{mode:"search",learn:"把报错、环境和目标一起写出来。",learnEn:"Include the error, environment, and intended result.",task:"完成一次真实报错排查。",taskEn:"Troubleshoot one real error.",prompt:"我的环境是……，报错是……，我想实现……。请按排查顺序给解决步骤。",promptEn:"My environment is …, the error is …, and I want to … . Give troubleshooting steps in order."},
"模型 / 开源":{mode:"chat",learn:"先在线体验模型，再决定是否深入。",learnEn:"Try the model online before going deeper.",task:"测试一次简单问答并观察模型特点。",taskEn:"Run a simple test and observe the model's behavior.",prompt:"请用通俗语言解释这个概念，并给一个真实例子。",promptEn:"Explain this concept in plain language and give one real example."},
"开发 / 模型":{mode:"code",learn:"先做一个最小模型实验，不急着做完整应用。",learnEn:"Run a minimal model experiment before building a full app.",task:"生成一段结构化输出并检查格式。",taskEn:"Generate a structured response and validate its format.",prompt:"返回合法 JSON，只包含 name、summary、tags 三个字段，不要加 Markdown。",promptEn:"Return valid JSON with only name, summary, and tags. Do not wrap it in Markdown."},
"写作 / 办公":{mode:"office",learn:"先给目标、对象和语气，再让 AI 改写。",learnEn:"Give the goal, audience, and tone before asking for a rewrite.",task:"完成一封简短、清楚的文本。",taskEn:"Create one short, clear piece of writing.",prompt:"帮我写一封礼貌、简短、150 字以内的邮件，告诉对方……。",promptEn:"Write a polite, concise email under 150 words telling the recipient that … ."},
"翻译":{mode:"translate",learn:"先翻译短句，再要求语气和场景适配。",learnEn:"Start with a short sentence, then adjust tone and context.",task:"完成一次自然的中英或中日翻译。",taskEn:"Complete one natural Chinese-English or Chinese-Japanese translation.",prompt:"请自然翻译，不要逐字直译；保留数字、人名和语气。",promptEn:"Translate naturally, not word-for-word. Preserve numbers, names, and tone."},
"学习 / 数学":{mode:"math",learn:"先输入一道简单题，重点看步骤。",learnEn:"Enter a simple problem and focus on the steps.",task:"完成一道带步骤讲解的题。",taskEn:"Solve one problem with step-by-step explanation.",prompt:"请解这道题，并一步一步解释每一步为什么这样做。最后检查答案。",promptEn:"Solve this problem step by step, explain why each step works, and verify the answer."}
};
const p=window.tutorialProfiles?.[originalTitle]||fallback[originalCat]||fallback["聊天 / 综合"];
function makeVisuals(){const visuals={
chat:{title:"对话示意 / Chat workspace",html:'<div class="mock"><div class="browser"><div class="browser-bar">● ● ●　'+esc(originalTitle)+'</div><div class="browser-body"><div class="mock-title">'+ASHIcons.svg("message")+' '+esc(originalTitle)+'</div><div class="message-box">'+esc(p.prompt)+'</div><div class="reply">② AI response / AI 输出<br><span>检查结果 → 继续追问 → 再修改</span></div></div></div></div>'},
search:{title:"搜索与来源 / Search & sources",html:'<div class="mock"><div class="browser"><div class="browser-bar">Search · '+esc(originalTitle)+'</div><div class="browser-body"><div class="search-bar">'+ASHIcons.svg("search")+' '+esc(p.prompt)+'</div><div class="source-row">① Results / 结果　② Sources / 来源　③ Summary / 摘要</div><div class="result-card"><b>先看结论 / Read the takeaway</b><br><span>然后打开来源核对证据。</span></div></div></div></div>'},
upload:{title:"资料与文件 / Sources & files",html:'<div class="mock"><div class="browser"><div class="browser-bar">Workspace · '+esc(originalTitle)+'</div><div class="browser-body"><div class="file-card">'+ASHIcons.svg("info")+' sample.pdf <span>Ready / 已添加</span></div><div class="message-box">'+esc(p.prompt)+'</div><div class="source-row">① Add source / 添加资料 → ② Ask / 提问 → ③ Check / 核对</div></div></div></div>'},
image:{title:"图片生成 / Image workspace",html:'<div class="mock"><div class="browser"><div class="browser-bar">Create · '+esc(originalTitle)+'</div><div class="browser-body"><div class="prompt">'+esc(p.prompt)+'</div><div class="image-placeholder">'+ASHIcons.svg("image")+'<br><b>Generated image / 生成结果</b><br><small>① Prompt → ② Generate → ③ Refine → ④ Export</small></div></div></div></div>'},
design:{title:"设计画布 / Design canvas",html:'<div class="mock"><div class="browser"><div class="browser-bar">Design · '+esc(originalTitle)+'</div><div class="browser-body"><div class="poster"><b>AI 新手入门</b><span>Beginner AI Guide</span><i>QR</i></div><div class="source-row">① Size / 尺寸　② Template / 模板　③ Edit / 编辑　④ Export / 导出</div></div></div></div>'},
translate:{title:"翻译界面 / Translation workspace",html:'<div class="mock"><div class="browser"><div class="browser-bar">Translate · '+esc(originalTitle)+'</div><div class="browser-body"><div class="translate-grid"><div><small>Source / 原文</small><div class="translate-box">これは例です。</div></div><div><small>Target / 译文</small><div class="translate-box">这是一个例子。</div></div></div><div class="source-row">① Choose language / 选择语言 → ② Translate / 翻译 → ③ Compare / 对照</div></div></div></div>'},
video:{title:"视频工作区 / Video workspace",html:'<div class="mock"><div class="browser"><div class="browser-bar">Editor · '+esc(originalTitle)+'</div><div class="browser-body"><div class="video-placeholder">'+ASHIcons.svg("play")+'　Video preview / 视频预览</div><div class="timeline">① Media / 素材　② Timeline / 时间线　③ Captions / 字幕　④ Export / 导出</div></div></div></div>'},
audio:{title:"声音工作区 / Audio workspace",html:'<div class="mock"><div class="browser"><div class="browser-bar">Audio · '+esc(originalTitle)+'</div><div class="browser-body"><div class="prompt">'+esc(p.prompt)+'</div><div class="wave">▁▂▃▅▇▆▄▂▁▃▆▇▅▃▂</div><div class="source-row">① Voice / 声音　② Preview / 试听　③ Export / 导出</div></div></div></div>'},
music:{title:"音乐生成 / Music workspace",html:'<div class="mock"><div class="browser"><div class="browser-bar">Create music · '+esc(originalTitle)+'</div><div class="browser-body"><div class="prompt">'+esc(p.prompt)+'</div><div class="wave">♪ ▂▅▇▆▃▂▅▇ ♪</div><div class="source-row">① Style / 风格　② Generate / 生成　③ Listen / 试听　④ Save / 保存</div></div></div></div>'},
presentation:{title:"演示文稿 / Presentation workspace",html:'<div class="mock"><div class="browser"><div class="browser-bar">Slides · '+esc(originalTitle)+'</div><div class="browser-body"><div class="slides"><div><b>01</b><span>问题 / Problem</span></div><div><b>02</b><span>方案 / Solution</span></div><div><b>03</b><span>结论 / Takeaway</span></div></div><div class="source-row">① Outline / 大纲 → ② Generate / 生成 → ③ Edit / 编辑 → ④ Present / 演示</div></div></div></div>'},
code:{title:"编程工作区 / Coding workspace",html:'<div class="mock"><div class="browser"><div class="browser-bar">Editor · '+esc(originalTitle)+'</div><div class="browser-body"><pre class="codebox">function hello(name) {\\n  return \`Hello, \${name}\`;\\n}</pre><div class="source-row">① Explain / 解释　② Edit / 修改　③ Run / 运行　④ Test / 测试</div></div></div></div>'},
local:{title:"本地模型 / Local AI workspace",html:'<div class="mock"><div class="browser"><div class="browser-bar">Local AI · '+esc(originalTitle)+'</div><div class="browser-body"><div class="source-row">① Hardware / 配置</div><div class="model-card">'+ASHIcons.svg("learn")+' Lightweight model<br><small>先选能跑得动的 / Start with a model your PC can handle</small></div><div class="source-row">② Download / 下载 → ③ Chat / 对话 → ④ Check resources / 查看资源</div></div></div></div>'},
math:{title:"数学步骤 / Math workspace",html:'<div class="mock"><div class="browser"><div class="browser-bar">Solve · '+esc(originalTitle)+'</div><div class="browser-body"><div class="equation">2x + 6 = 14</div><div class="result-card"><b>Step 1 / 第一步</b><br><span>2x = 8 → x = 4</span></div><div class="source-row">不要只看答案 / Focus on why each step works.</div></div></div></div>'},
office:{title:"写作与办公 / Writing workspace",html:'<div class="mock"><div class="browser"><div class="browser-bar">Write · '+esc(originalTitle)+'</div><div class="browser-body"><div class="prompt">'+esc(p.prompt)+'</div><div class="result-card"><b>Draft / 草稿</b><br><span>先生成，再检查事实、语气和格式。</span></div></div></div></div>'}
};
return visuals;}
function pick(key){
 const v=p[key+"En"];
 if(TI.lang()==="en")return v||p[key]||"";
 if(TI.lang()==="zh-TW")return I18N.toTraditional?p[key]!==undefined?I18N.toTraditional(p[key]):"":(p[key]||"");
 return p[key]||"";
}
function visualLabel(value){
 const parts=String(value||"").split(" / ");
 if(TI.lang()==="en")return parts.length>1?parts.slice(1).join(" / "):parts[0];
 if(TI.lang()==="zh-TW")return I18N.toTraditional(parts[0]||value);
 return parts[0]||value;
}
function localizedToolDesc(){return TI.toolDescription(tool)||originalDesc;}
function renderVideos(videos,title){
 if(!videos?.length)return "";
 const L=TI.lang();
 return '<section class="section guide-video-section" id="video"><div class="guide-video-heading"><div><span class="panel-label">WATCH / '+esc(TI.t("videoSearch"))+'</span><h2>'+esc(TI.t("videoHeading"))+' <span>'+esc(TI.t("videoHeadingEn"))+'</span></h2></div><span class="building-tag">'+esc(TI.t("videoTag"))+'</span></div><p class="lead">'+esc(TI.t("videoLead"))+'</p><div class="guide-video-list">'+videos.map(video=>{
   if(video.type==="search"){
     return '<article class="guide-video-card guide-video-search"><div class="guide-video-search-icon">'+ASHIcons.svg("search")+'</div><div class="guide-video-copy"><div class="guide-video-meta"><span>'+esc(TI.t("videoSearch"))+'</span><small>'+esc(video.source||"YouTube")+'</small></div><h3>'+esc(video.title||("Tutorials for "+title))+'</h3><p>'+esc(L==="en"?"Search beginner tutorials for this tool.":L==="zh-TW"?I18N.toTraditional(video.note||TI.t("videoSearchNote")):(video.note||TI.t("videoSearchNote")))+'</p><div class="guide-video-actions"><a class="btn primary" href="'+esc(video.searchUrl)+'" target="_blank" rel="noopener noreferrer">'+esc(TI.t("videoOpenSearch"))+'</a></div></div></article>';
   }
   const isExternal=video.type==="external",id=encodeURIComponent(video.videoId||""),embedUrl=isExternal?video.embedUrl:("https://www.youtube-nocookie.com/embed/"+id+"?rel=0&playsinline=1&modestbranding=1"),watch=video.url||("https://www.youtube.com/watch?v="+id);
   const sourceType=TI.videoSourceType(video.sourceType||(isExternal?"视频教程":"精选教程"));
   const note=L==="en"?"Beginner walkthrough for "+title+".":L==="zh-TW"?I18N.toTraditional(video.note||"圍繞這個工具的入門使用進行講解。"):(video.note||"围绕这个工具的入门使用进行讲解。");
   const media=embedUrl?'<div class="guide-video-media"><iframe class="guide-video-player" src="'+esc(embedUrl)+'" title="'+esc(video.title||TI.t("videoFallback"))+'" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe></div>':'<div class="guide-video-search-icon">'+ASHIcons.svg("play")+'</div>';
   return '<article class="guide-video-card">'+media+'<div class="guide-video-copy"><div class="guide-video-meta"><span>'+esc(sourceType)+'</span><small>'+esc(video.source||"")+'</small></div><h3>'+esc(video.title||TI.t("videoFallback"))+'</h3><p>'+esc(note)+'</p><div class="guide-video-actions"><a class="btn secondary" href="'+esc(watch)+'" target="_blank" rel="noopener noreferrer">'+esc(TI.t("videoSource"))+'</a></div></div></article>';
 }).join("")+'</div><p class="guide-video-footnote">'+esc(TI.t("videoFootnote"))+'</p></section>';
}
function render(){
 const L=TI.lang();
 const brand=document.getElementById("pageBrand");if(brand)brand.textContent=TI.t("brand");
 const pageBack=document.getElementById("pageBack");if(pageBack)pageBack.innerHTML=ASHIcons.svg("arrowLeft")+" "+TI.t("back");
 p.learn=pick("learn");p.task=pick("task");p.prompt=pick("prompt");p.tip=pick("tip");p.avoid=pick("avoid");
 const title=TI.toolName(tool)||originalTitle,cat=TI.category(originalCat),free=TI.status(originalFree),desc=localizedToolDesc();
 const seoTitle=L==="en"?title+" Beginner Guide | How to Use, Prompts & Steps · AI Starter Hub":(L==="zh-TW"?title+" 新手教學｜使用方法、提示詞與步驟 · AI Starter Hub":title+" 新手教程｜怎么用、入门步骤与提示词 · AI Starter Hub");
 const seoDescription=L==="en"?desc+" Beginner guide with visual steps, a first task, prompts, and the official link.":(L==="zh-TW"?desc+" 提供官方入口、圖文步驟、第一次任務、提示詞與教學影片。":desc+" 提供官方入口、图文步骤、第一次任务、提示词与教程视频。");
 document.documentElement.lang=L==="en"?"en":(L==="zh-TW"?"zh-TW":"zh-CN");
 document.title=seoTitle;
 ["meta[name=\"description\"]","meta[property=\"og:title\"]","meta[property=\"og:description\"]","meta[name=\"twitter:title\"]","meta[name=\"twitter:description\"]"].forEach((sel,i)=>{const el=document.querySelector(sel);if(el){if(i===0)el.setAttribute("content",seoDescription);else if(i===2)el.setAttribute("content",seoDescription);else el.setAttribute("content",seoTitle);}});
 const canonicalUrl=new URL(base+"tools/"+slugify(originalTitle)+"/",location.href);
 let canonical=document.querySelector('link[rel="canonical"]');if(!canonical){canonical=document.createElement("link");canonical.rel="canonical";document.head.append(canonical);}canonical.href=canonicalUrl.href;
 const oldLd=document.querySelector("#tool-structured-data");if(oldLd)oldLd.remove();const ld=document.createElement("script");ld.type="application/ld+json";ld.id="tool-structured-data";ld.textContent=JSON.stringify([
   {"@context":"https://schema.org","@type":"WebPage","name":seoTitle,"description":seoDescription,"url":canonicalUrl.href,"inLanguage":[L==="en"?"en":(L==="zh-TW"?"zh-TW":"zh-CN")],"isPartOf":{"@type":"WebSite","name":"AI 新手导航","url":"https://id-share.xyz/"},"about":{"@type":"SoftwareApplication","name":title,"url":url,"applicationCategory":cat,"operatingSystem":"Web"}},
   {"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[{"@type":"ListItem","position":1,"name":L==="en"?"AI Starter Hub":(L==="zh-TW"?"AI 新手導航":"AI 新手导航"),"item":"https://id-share.xyz/"},{"@type":"ListItem","position":2,"name":L==="en"?"Beginner guides":(L==="zh-TW"?"新手教學":"新手教程"),"item":"https://id-share.xyz/tutorials/"},{"@type":"ListItem","position":3,"name":title,"item":canonicalUrl.href}]}
 ]);
 document.head.append(ld);
 const visuals=makeVisuals();const v=visuals[p.mode]||visuals.chat;
 const heroTitle=L==="en"?title+" Beginner Guide":title+" "+TI.t("detailTitleSuffix");
 const heroLead=L==="en"?desc:I18N.toTraditional?((L==="zh-TW"?I18N.toTraditional(desc):desc)):desc;
 const heroSmall=L==="en"?p.learn:(L==="zh-TW"?I18N.toTraditional(p.learn):p.learn);
 const videoHtml=renderVideos(p.videos,title);
 const linkLabel=lifecycle.referenceOnly?"查看状态参考 / Status reference ↗":TI.t("openOfficial");
 const lifecycleHtml=(lifecycle.note||lifecycle.lastVerified)?'<section class="section" id="lifecycle"><h2>使用状态 / Service status</h2>'+(lifecycle.note?'<p class="lead"><strong>'+esc(lifecycle.status||"Active")+'</strong> · '+esc(lifecycle.note)+'</p>':"")+(lifecycle.lastVerified?'<p><strong>最后核验时间 / Link check:</strong> '+esc(lifecycle.lastVerified)+(lifecycle.linkCheck?" · "+esc(lifecycle.linkCheck):"")+"</p>":"")+(lifecycle.referenceOnly?'<div class="actions"><a class="btn primary" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(linkLabel)+'</a><a class="btn secondary" href="'+guideHome+'">'+esc(TI.t("backGuides"))+'</a></div>':"")+"</section>":"";
 const toc=TI.t("toc"), firstTask=TI.t("firstTask");
 if(lifecycle.referenceOnly){document.querySelector("#app").innerHTML='<header class="hero"><div class="wrap"><h1>'+esc(title)+'</h1><p>'+esc(heroLead)+'</p></div></header>'+lifecycleHtml;TI.bindPicker();TI.bindSync(()=>location.reload());return;}
 document.querySelector("#app").innerHTML=
 '<header class="hero"><div class="wrap"><div class="eyebrow">'+esc(originalTitle).toUpperCase()+' · '+esc(TI.t("detailEyebrow"))+'</div><h1>'+ASHIcons.brand(originalTitle,url)+' '+esc(heroTitle)+'</h1><p>'+esc(heroLead)+'</p><small>'+esc(heroSmall)+'</small><div class="tool-badges"><span class="pill">'+esc(cat)+'</span><span class="pill">'+esc(free)+'</span><span class="pill">'+esc(publisher)+'</span></div><div class="hero-task"><b>'+ASHIcons.svg("target")+' '+esc(firstTask)+'</b><span>'+esc(p.task)+'</span><small>'+(L==="en"?esc(p.taskEn||""):L==="zh-TW"?esc(I18N.toTraditional(p.taskEn||"")):esc(p.taskEn||""))+'</small></div></div></header>'+
 lifecycleHtml+
 '<nav class="toc"><strong>'+esc(toc)+'</strong><a href="#start">① '+esc(TI.t("understand"))+'</a>'+(p.videos?.length?'<a href="#video">② '+esc(TI.t("watch"))+'</a>':"")+'<a href="#do">③ '+esc(TI.t("practice"))+'</a><a href="#task">④ '+esc(TI.t("task"))+'</a><a href="#notes">⑤ '+esc(TI.t("notes"))+'</a></nav>'+
 '<section class="section" id="start"><h2>'+esc(TI.t("understandTitle"))+' <span>'+esc(TI.t("understandSpan"))+'</span></h2><p class="lead">'+esc(p.learn)+'</p><div class="step"><h3>'+esc(TI.t("step1"))+' <span>'+esc(TI.t("step1En"))+'</span></h3><p>'+esc(TI.t("officialIntro"))+' '+esc(publisher)+' '+esc(TI.t("officialIntro2"))+'</p><div class="actions"><a class="btn primary" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(TI.t("openOfficial"))+'</a></div></div><div class="visual"><div class="visual-head">'+esc(visualLabel(v.title))+'</div>'+v.html+'</div><div class="visual-note">'+ASHIcons.svg("image")+' '+esc(TI.t("visualNote"))+'</div></section>'+videoHtml+
 '<section class="section" id="do"><h2>'+esc(TI.t("practiceTitle"))+' <span>'+esc(TI.t("practiceSpan"))+'</span></h2><div class="step"><h3>'+esc(TI.t("step2"))+' <span>'+esc(TI.t("step2En"))+'</span></h3><p>'+esc(p.learn)+esc(TI.t("step2Lead"))+'</p><div class="visual"><div class="visual-head">① '+(L==="en"?"Input":L==="zh-TW"?"輸入":"Input / 输入")+'</div><div class="mock"><div class="browser"><div class="browser-body"><div class="message-box">'+esc(p.prompt)+'</div></div></div></div></div></div><div class="step"><h3>'+esc(TI.t("step3"))+' <span>'+esc(TI.t("step3En"))+'</span></h3><p>'+esc(TI.t("step3Lead"))+'</p><div class="tip"><strong>'+esc(TI.t("followupTitle"))+'</strong><br>'+esc(TI.t("followups")).replace(/\n/g,"<br>")+'</div></div></section>'+
 '<section class="section" id="task"><h2>'+esc(TI.t("taskTitle"))+' <span>'+esc(TI.t("taskSpan"))+'</span></h2><p class="lead">'+esc(p.task)+'</p><div class="prompt-wrap"><div class="prompt" id="promptText">'+esc(p.prompt)+'</div><button class="copy-btn" id="copyPrompt" type="button">'+esc(TI.t("copyPrompt"))+'</button></div>'+(L==="en"?"":'<div class="task-en"><b>'+esc(TI.t("englishPrompt"))+'</b><div class="prompt">'+esc(p.promptEn||"")+'</div></div>')+'<div class="done">'+ASHIcons.svg("target")+' <strong>'+esc(TI.t("beginnerRule"))+'</strong><br>'+esc(p.tip)+'</div></section>'+
 '<section class="section" id="notes"><h2>'+esc(TI.t("notesTitle"))+' <span>'+esc(TI.t("notesSpan"))+'</span></h2><div class="warning">'+ASHIcons.svg("alert")+'<b>'+esc(TI.t("pitfall"))+'</b><br>'+esc(p.avoid)+'</div><p class="lead"><strong>'+esc(TI.t("currentLabel"))+'</strong> '+esc(free)+'</p><p>'+esc(TI.t("freeNotice"))+'</p>'+(L!=="en"?'<p>'+esc(TI.t("freeNoticeEn"))+'</p>':'')+'<div class="source">'+(L==="en"?"Official site:":"官方入口 / Official site：")+' <a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(url)+'</a><br>'+esc(TI.t("updated"))+'</div><div class="actions"><a class="btn primary" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(TI.t("try"))+'</a><a class="btn secondary" href="'+guideHome+'">'+esc(TI.t("backGuides"))+'</a></div></section>'+
 '<div class="footer">'+ASHIcons.svg("compass")+' '+esc(TI.t("footerDetail"))+'<br>'+esc(TI.t("footerDetailNote"))+'</div>';
 document.querySelectorAll("[data-icon]").forEach(el=>{el.innerHTML=ASHIcons.svg(el.dataset.icon);});
 const copy=document.querySelector("#copyPrompt");copy?.addEventListener("click",async()=>{try{await navigator.clipboard.writeText(p.prompt);}catch(e){const ta=document.createElement("textarea");ta.value=p.prompt;document.body.appendChild(ta);ta.select();document.execCommand("copy");ta.remove();}copy.textContent=TI.t("copied");setTimeout(()=>copy.textContent=TI.t("copyPrompt"),1500);});
 TI.bindPicker();
 // Bind only the actual official tool links, never tutorial/video or source links.
 document.querySelectorAll("#app a[href]").forEach(link=>{
   if(link.getAttribute("href")!==url)return;
   link.addEventListener("click",event=>{
     try{
       if(!event.defaultPrevented&&ashEvents?.isActive())ashEvents.trackEvent("tool_opened",{
         tool_id:window.ASHToolId?.fromUrl(url),category_id:ashEvents.categoryId(originalCat),
         entry_source:"tutorial",open_target:link.target==="_blank"?"new_tab":"same_tab"
       });
     }catch(_){}
   });
 });
 ashRecordDetail();
}
window.addEventListener("ash:events-consent-changed",ashRecordDetail);
TI.bindSync(render);
render();
})().catch(e=>{console.error(e);document.querySelector("#app").innerHTML='<section class="section"><h2>'+esc?.(TI.t("loadFail"))+'</h2><p class="lead">'+esc?.(TI.t("loadFailLead"))+'</p></section>';});
