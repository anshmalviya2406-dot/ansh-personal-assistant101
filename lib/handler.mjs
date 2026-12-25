import { createService } from './service.mjs';
import { runScheduled } from './assistant.mjs';
const service=createService();
async function readBody(req) {
  if(req.body!==undefined)return typeof req.body==='string'?JSON.parse(req.body||'{}'):req.body;
  let text='';for await(const chunk of req){text+=chunk;if(text.length>2_000_000)throw new Error('Request too large');}
  return text?JSON.parse(text):{};
}
function send(res,status,data) {
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
  res.end(JSON.stringify(data));
}
export default async function handler(req,res) {
  const url=new URL(req.url||'/', 'http://localhost');
  const route=url.pathname.replace(/^\/api\/?/,'').replace(/\/$/,'');
  if(route==='health')return send(res,200,{ok:true});
  // This single-user app must run behind the hosting provider's private access layer.
  if(process.env.VERCEL && process.env.JARVIS_PRIVATE_DEPLOYMENT!=='true')
    return send(res,503,{error:'Private deployment must be enabled before using Ansh Personal Assistant.'});
  try {
    if(route==='cron' && req.method==='GET') {
      if(!process.env.CRON_SECRET || req.headers.authorization!=='Bearer '+process.env.CRON_SECRET)
        return send(res,401,{error:'Unauthorized'});
      const result=await runScheduled();return send(res,200,{completed:result.count||0,skipped:result.skipped||false});
    }
    if(route==='state'&&req.method==='GET')return send(res,200,await service.state());
    if(route==='connect'&&req.method==='POST')return send(res,200,await service.connect((await readBody(req)).toolkit));
    if(route==='sync'&&req.method==='POST')return send(res,200,await service.sync());
    if(route==='linkedin-post'&&req.method==='POST')return send(res,200,await service.linkedinPost(await readBody(req)));
    if(route==='ask'&&req.method==='POST')return send(res,200,await service.ask(await readBody(req)));
    if(route==='drafts'&&req.method==='POST')return send(res,200,await service.draft(await readBody(req)));
    if(route==='delete-draft'&&req.method==='POST')return send(res,200,await service.removeDraft((await readBody(req)).id));
    if(route.startsWith('drafts/')&&req.method==='DELETE')return send(res,200,await service.removeDraft(decodeURIComponent(route.slice(7))));
    if(route==='import'&&req.method==='POST')return send(res,200,await service.importItems(await readBody(req)));
    return send(res,404,{error:'Not found'});
  }catch(e){return send(res,400,{error:e.message||'Request failed'});}
}
