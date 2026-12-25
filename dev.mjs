import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import handler from './lib/handler.mjs';
import { dispatch } from './lib/assistant.mjs';
const files={'/':['index.html','text/html'],'/ansh.js':['ansh.js','text/javascript'],'/ansh.css':['ansh.css','text/css']};
const port=Number(process.env.PORT||3000);
http.createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost');
  if(url.pathname==='/api/assistant'){
    try{let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>2000000)throw new Error('Request too large');}const b=JSON.parse(raw||'{}');const result=await dispatch(b.op,b);res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify(result));}
    catch(e){res.writeHead(400,{'Content-Type':'application/json'});return res.end(JSON.stringify({error:e.message}));}
  }
  if(url.pathname.startsWith('/api/'))return handler(req,res);
  const file=files[url.pathname];if(!file){res.writeHead(404);return res.end();}
  res.writeHead(200,{'Content-Type':file[1]+'; charset=utf-8'});res.end(await readFile(path.join(import.meta.dirname,'public',file[0])));
}).listen(port,'127.0.0.1',()=>console.log('Ansh Personal Assistant at http://localhost:'+port));
