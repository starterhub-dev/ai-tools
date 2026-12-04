(() => {
  "use strict";
  const uuid = v => typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
  const toolId = v => typeof v === "string" && /^ash-[a-z0-9]{1,10}$/.test(v);
  const oneOf = (...values) => v => values.includes(v);
  const count = v => Number.isSafeInteger(v) && v >= 0 && v <= 10000;
  const categories = Object.freeze({
    "全部":"all","聊天 / 助手":"chat","搜索 / 研究":"research",
    "写作 / 办公":"writing","图片 / 设计":"image","视频 / 音频":"media",
    "编程 / 开发":"coding","模型 / 开源":"models","本地 AI":"local","其他":"other"
  });
  const category = oneOf(...Object.values(categories));
  const intent = oneOf("image","video","audio","write","learn","code","chat","unknown");
  const task = oneOf("starter_chat","starter_learn","starter_write","starter_image","starter_video","starter_code","work_summary_polish");
  const schemas = Object.freeze({
    directory_entered: {entry_type:oneOf("home","direct","internal","unknown")},
    search_used: {search_id:uuid,intent_id:intent,result_count:count,search_method:oneOf("typed","suggestion","submit")},
    category_selected: {category_id:category,previous_category_id:category,result_count:count},
    search_no_results: {search_id:uuid,intent_id:intent,category_id:category},
    tool_detail_viewed: {tool_id:toolId,category_id:category,entry_source:oneOf("search","category","task","favorite","directory","direct","other")},
    tool_opened: {tool_id:toolId,category_id:category,entry_source:oneOf("card","detail","tutorial","favorite","other"),open_target:oneOf("same_tab","new_tab","unknown")},
    tutorial_viewed: {tool_id:toolId,tutorial_type:oneOf("text","video","mixed"),entry_source:oneOf("directory","detail","direct","other")},
    favorite_added: {tool_id:toolId,entry_source:oneOf("card","detail","other")},
    task_selected: {task_id:task,category_id:category,result_count:count}
  });
  const own = (obj,key) => Object.prototype.hasOwnProperty.call(obj,key);
  function validate(name,input,catalog) {
    try {
      if (!own(schemas,name) || !input || typeof input !== "object" || Array.isArray(input)) return null;
      const rules = schemas[name], keys = Reflect.ownKeys(input);
      if (keys.length !== Object.keys(rules).length || keys.some(k => typeof k !== "string" || !own(rules,k))) return null;
      const result = {};
      for (const key of Object.keys(rules)) {
        const d = Object.getOwnPropertyDescriptor(input,key);
        if (!d || !own(d,"value") || !rules[key](d.value)) return null;
        if (key === "tool_id" && !catalog?.has(d.value)) return null;
        result[key] = d.value;
      }
      if (name === "category_selected" && result.category_id === result.previous_category_id) return null;
      return Object.freeze(result);
    } catch (_) { return null; }
  }
  function categoryId(value) {
    try {
      const raw = window.ASHCategories?.main(value) || value;
      return own(categories,raw) ? categories[raw] : "other";
    } catch (_) { return "other"; }
  }
  window.ASHEventsSchema = Object.freeze({validate,uuid,toolId,categoryId});
})();
