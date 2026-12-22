// Free-tier Gemini proxy. No paid APIs: if the free quota is exhausted,
// returns a friendly error and the UI falls back gracefully.
interface Env { GEMINI_API_KEY?: string }
const MODELS = ['gemini-3.5-flash-lite','gemini-2.5-flash-lite','gemini-2.5-flash'];
export const onRequestPost: PagesFunction<Env> = async (context) => {
  const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type'};
  const json=(o:any,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{'Content-Type':'application/json',...cors}});
  try{
    const key=context.env.GEMINI_API_KEY;
    if(!key) return json({error:'AI is not configured yet. Free offline features still work.',code:'not_configured'},503);
    const body=await context.request.json() as {prompt?:string};
    const prompt=body?.prompt;
    if(!prompt||typeof prompt!=='string') return json({error:'Missing prompt'},400);
    if(prompt.length>12000) return json({error:'Text too long (max 12,000 characters)'},400);
    let lastStatus=0;
    for(const model of MODELS){
      const res=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({contents:[{parts:[{text:prompt}]}],generationConfig:{temperature:0.7,maxOutputTokens:4096}})});
      if(res.ok){const d=await res.json() as any;const text=d?.candidates?.[0]?.content?.parts?.[0]?.text||'';
        if(text) return json({text,model});}
      lastStatus=res.status;
      if(![404,429,500,503].includes(res.status)) break;
    }
    if(lastStatus===429) return json({error:'Free AI quota for today is used up. Please try again tomorrow.',code:'quota'},429);
    return json({error:'AI is temporarily unavailable. Please try again later.',code:'unavailable'},502);
  }catch(e:any){return json({error:'AI is temporarily unavailable.',code:'unavailable'},500);}
};
export const onRequestOptions: PagesFunction = async () => new Response(null,{headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type'}});
