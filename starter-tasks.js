(() => {
  "use strict";
  const tasks = Object.freeze({
    "聊天": Object.freeze({category:"聊天 / 助手",query:"",titleKey:"chatTitle",descriptionKey:"chatDesc",analyticsId:"starter_chat"}),
    "学习": Object.freeze({category:"搜索 / 研究",query:"",titleKey:"learnTitle",descriptionKey:"learnDesc",analyticsId:"starter_learn"}),
    "写作": Object.freeze({category:"写作 / 办公",query:"",titleKey:"writeTitle",descriptionKey:"writeDesc",analyticsId:"starter_write"}),
    "工作总结润色": Object.freeze({category:"全部",query:"润色工作总结",titleKey:"summaryTitle",descriptionKey:"summaryDesc",analyticsId:"work_summary_polish"}),
    "图片": Object.freeze({category:"图片 / 设计",query:"",titleKey:"imageTitle",descriptionKey:"imageDesc",analyticsId:"starter_image"}),
    "视频": Object.freeze({category:"视频 / 音频",query:"",titleKey:"videoTitle",descriptionKey:"videoDesc",analyticsId:"starter_video"}),
    "编程": Object.freeze({category:"编程 / 开发",query:"",titleKey:"codeTitle",descriptionKey:"codeDesc",analyticsId:"starter_code"})
  });
  function applyCardCopy(translate,cards) {
    if(typeof translate!=="function") return;
    Array.from(cards||[]).forEach(card=>{
      const task=tasks[card.dataset?.task];
      if(!task) return;
      const title=card.querySelector?.("strong");
      const description=card.querySelector?.("small");
      if(title) title.textContent=translate(task.titleKey);
      if(description) description.innerHTML=translate(task.descriptionKey);
    });
  }
  window.ASHStarterTasks=Object.freeze({
    get:task=>tasks[task]||null,
    applyCardCopy
  });
})();
