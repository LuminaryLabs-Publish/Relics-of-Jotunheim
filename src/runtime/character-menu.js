export function mountCharacterMenu({host,recipe,apply,pause}){
 const trigger=document.createElement('button');trigger.id='character-creator';trigger.type='button';
 trigger.textContent='Character Creator';trigger.style.cssText='margin-top:8px;padding:6px 10px;border:1px solid #8fafa5;border-radius:5px;background:#243b3a;color:#e9f4ef;font:inherit;pointer-events:auto;cursor:pointer';
 const modal=document.createElement('dialog');modal.id='character-menu';modal.setAttribute('aria-label','Character Creator');
 modal.style.cssText='width:min(1280px,96vw);height:94dvh;max-width:none;max-height:none;padding:0;border:1px solid #6f9e97;border-radius:9px;background:#121b22;color:#e6f2ef;';
 modal.innerHTML='<header style="display:flex;justify-content:space-between;align-items:center;padding:8px 14px;background:#263b43"><b>Character Creator</b><button id="close-character-menu" type="button" autofocus style="font:inherit;padding:4px 12px">Back to game</button></header><iframe title="Character design and generated motion" style="display:block;width:100%;height:calc(100% - 48px);border:0"></iframe>';
 const frame=modal.querySelector('iframe');
 let previousFocus;
 const close=()=>{if(modal.open)modal.close();};
 modal.querySelector('button').onclick=close;
 modal.addEventListener('close',()=>{frame.removeAttribute('src');pause(false);if(previousFocus&&previousFocus!==document.body)previousFocus.focus();else trigger.focus();});
 trigger.onclick=()=>{
  if(modal.open)return;
  previousFocus=document.activeElement;pause(true);modal.showModal();
  const url=new URL('./character-foundry.html',location.href);
  url.searchParams.set('embedded','1');url.searchParams.set('character',JSON.stringify(recipe()));frame.src=url.href;
 };
 window.addEventListener('message',event=>{
  if(event.origin!==location.origin||event.source!==frame.contentWindow||!modal.open)return;
  if(event.data?.type==='roj-character-cancel')close();
  if(event.data?.type==='roj-character-apply'){
   try{apply(event.data.recipe);close();}catch(e){frame.contentWindow.postMessage({type:'roj-character-error',error:e.message},location.origin);}
  }
 });
 host.append(trigger);document.body.append(modal);
 return {get open(){return modal.open;},show:()=>trigger.click()};
}
