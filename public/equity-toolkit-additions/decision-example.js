// Use only the example supplied with the worksheet. No field values are read.
(() => {
  const data = document.getElementById("kit-example");
  const view = document.getElementById("view");
  if (!view) return;
  const example = data && JSON.parse(data.textContent);
  const optionKey=example && "kit-choice-"+example.id;
  let pick=-1;
  if(optionKey)try{const saved=sessionStorage.getItem(optionKey); if(saved==="0"||saved==="1")pick=Number(saved)}catch{}
  function paint(){
    const current = view.querySelector('.stepnav [aria-current="step"]');
    const panel = view.querySelector('.worksheet section');
    if (!current || !panel || panel.querySelector('.case-note')) return;
    const n = Number(current.hash.split("-").pop());
    const card=document.createElement(example ? "section" : "div");
    card.className="case-note";
    const el=(tag,text,parent=card)=>{const item=document.createElement(tag);item.textContent=text;parent.append(item);return item};
    if (example) {
      card.setAttribute("aria-label","Practice example");
      el("small","Fictional example · "+example.setting);
      el("h2",example.question);
      if(n===1)el("p",example.evidence);
      else {const context=el("details","");el("summary","Review the situation",context);el("p",example.evidence,context)}
      el("p",example.prompts[n-1]).className="case-question";
      if (n===4) {
        const group=el("div","");
        group.setAttribute("role","group");
        group.setAttribute("aria-label","Try either approach");
        const result=el("p","");
        result.setAttribute("role","status");
        const buttons=example.paths.map(([choice],i)=>{
          const button=el("button",choice,group);
          button.type="button";
          button.setAttribute("aria-pressed",String(pick===i));
          button.style.cssText="white-space:normal;text-align:left;margin:.35rem 0;padding:.75rem;width:100%;height:auto;line-height:1.4;";
          button.onclick=()=>{
            pick=pick===i?-1:i;
            try{if(pick<0)sessionStorage.removeItem(optionKey);else sessionStorage.setItem(optionKey,String(pick))}catch{}
            update();
          };
          return button;
        });
        function update(){
          buttons.forEach((b,i)=>{
            b.setAttribute("aria-pressed",String(pick===i));
            b.style.background=pick===i?"#0e4169":"#fff";
            b.style.color=pick===i?"#fff":"#123d60";
            b.style.border=pick===i?"2px solid #0e4169":"2px solid #7891a0";
          });
          result.textContent=pick<0?"Try either approach, then compare what could happen.":"Possible effect · "+example.paths[pick][1];
        }
        update();
      }
      if(n>4 && pick>=0){
        el("strong","The approach you’re exploring");
        el("p",example.paths[pick][0]);
        el("p","Possible effect · "+example.paths[pick][1]);
        el("p", n===5?"Who could address this tradeoff before the change takes effect?":"What would tell you that this effect occurred? Whose experience would you check?");
        el("a","Try another approach").href="#analysis-4";
      }
      if (n===6) {
        if(!example.prompts[5].includes(example.review))el("p",example.review);
        el("a","Bring this example to a team discussion").href=example.href+"#toolkit-downloads";
        el("p","Suggested learning").className="case-question";
        el("a",example.course.title).href="/r/"+example.course.slug;
        el("p",example.course.reason);
      }
      const link=el("p","");
      el("a","Compare approaches or choose another example",link).href=example.href+"#situations";
    } else {
      el("a","Choose a practice example for this worksheet").href="/learn/equity-toolkit/resources#situations";
    }
    panel.prepend(card);
  }
  new MutationObserver(paint).observe(view,{childList:true});
  paint();
})();
