import test from 'node:test';
import assert from 'node:assert/strict';

process.env.COMPOSIO_API_KEY='';
process.env.OPENAI_API_KEY='';
process.env.AI_GATEWAY_API_KEY='';
process.env.TELEGRAM_BOT_TOKEN='';
process.env.KITE_API_KEY='';
process.env.MUDREX_API_SECRET='';
process.env.UPSTASH_REDIS_REST_URL='https://storage.example';
process.env.UPSTASH_REDIS_REST_TOKEN='example';
const hashes=new Map(), values=new Map();
globalThis.fetch=async(url,options)=>{
 assert.equal(url,'https://storage.example/');
 const [op,key,...args]=JSON.parse(options.body);
 const h=hashes.get(key)||new Map();hashes.set(key,h);
 let result;
 if(op==='HSET'){for(let i=0;i<args.length;i+=2)h.set(args[i],args[i+1]);result=1;}
 else if(op==='HGET')result=h.get(args[0])||null;
 else if(op==='HVALS')result=[...h.values()];
 else if(op==='HGETALL')result=[...h].flat();
 else if(op==='HDEL')result=Number(h.delete(args[0]));
 else if(op==='GET')result=values.get(key)||null;
 else if(op==='SET'){if(args.includes('NX')&&values.has(key))result=null;else{values.set(key,args[0]);result='OK';}}
 else if(op==='DEL')result=Number(values.delete(key));
 else throw new Error('Unexpected storage operation '+op);
 return new Response(JSON.stringify({result}),{status:200});
};
const {dispatch,runScheduled}=await import('../lib/assistant.mjs');

test('workspace and local schedule proposals',async()=>{
 const w=await dispatch('workspace');
 assert.equal(w.modelReady,false);assert.equal(w.storageReady,true);
 const reply=await dispatch('chat',{question:'Schedule a daily report'});
 assert.equal(reply.proposal.repeat,'daily');
 assert.equal((await dispatch('workspace')).tasks.length,0);
 await assert.rejects(()=>dispatch('task',{title:'Past',prompt:'Report',runAt:'2000-01-01',repeat:'daily'}));
 await assert.rejects(()=>dispatch('unknown'));
});

test('tasks can be paused, resumed and executed into reports',async()=>{
 const t=await dispatch('task',{title:'Briefing',prompt:'Summarize activity',runAt:new Date(Date.now()+60000).toISOString(),repeat:'once'});
 assert.equal((await dispatch('toggle-task',{id:t.id})).enabled,false);
 assert.equal((await dispatch('toggle-task',{id:t.id})).enabled,true);
 const key='jarvis:v1:'+(process.env.COMPOSIO_USER_ID||'personal-jarvis')+':tasks';
 hashes.get(key).set(t.id,JSON.stringify({...t,runAt:new Date(Date.now()-1000).toISOString()}));
 assert.equal((await runScheduled()).count,1);
 const w=await dispatch('workspace');
 assert.equal(w.tasks[0].enabled,false);assert.equal(w.drafts[0].subject,'Briefing');
 assert.equal((await runScheduled()).count,0);
});
