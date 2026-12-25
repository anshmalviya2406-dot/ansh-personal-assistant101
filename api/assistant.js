import { dispatch } from '../lib/assistant.mjs';
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(process.env.VERCEL&&process.env.JARVIS_PRIVATE_DEPLOYMENT!=='true')return res.status(503).json({error:'Private deployment is required.'});
 if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
 try{const b=typeof req.body==='string'?JSON.parse(req.body):req.body;return res.status(200).json(await dispatch(b?.op,b||{}));}
 catch(e){return res.status(400).json({error:e.message||'Request failed'});}
}
