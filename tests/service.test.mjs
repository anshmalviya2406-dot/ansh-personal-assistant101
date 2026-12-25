import test from 'node:test';
import assert from 'node:assert/strict';
import { createService, gmailRecords } from '../lib/service.mjs';

function fixture() {
  const kv=new Map(), hashes=new Map(), calls=[];
  const accts=[
    {id:'ca_g1',user_id:'personal-jarvis',toolkit:{slug:'gmail'},status:'ACTIVE',alias:'Work'},
    {id:'ca_g2',user_id:'personal-jarvis',toolkit:{slug:'gmail'},status:'ACTIVE',alias:'Personal'},
    {id:'ca_li',user_id:'personal-jarvis',toolkit:{slug:'linkedin'},status:'ACTIVE',alias:'LinkedIn'},
    {id:'ca_ig',user_id:'personal-jarvis',toolkit:{slug:'instagram'},status:'ACTIVE',alias:'Instagram'},
    {id:'ca_other',user_id:'other',toolkit:{slug:'gmail'},status:'ACTIVE'}
  ];
  const response=x=>new Response(JSON.stringify(x),{status:200,headers:{'content-type':'application/json'}});
  const fetcher=async(url,opt={})=>{
    calls.push([url,opt]);
    if(url.startsWith('https://redis.example')) {
      const [cmd,key,...args]=JSON.parse(opt.body);let result;
      const h=hashes.get(key)||new Map();hashes.set(key,h);
      if(cmd==='HSET'){for(let i=0;i<args.length;i+=2)h.set(args[i],args[i+1]);result=1;}
      else if(cmd==='HVALS')result=[...h.values()];
      else if(cmd==='HGETALL')result=[...h].flat();
      else if(cmd==='HGET')result=h.get(args[0])||null;
      else if(cmd==='HDEL')result=Number(h.delete(args[0]));
      else if(cmd==='SET'){kv.set(key,args[0]);result='OK';}
      else if(cmd==='GET')result=kv.get(key)||null;
      return response({result});
    }
    if(url.includes('/connected_accounts/link'))return response({redirect_url:'https://connect.composio.dev/link/example'});
    if(url.includes('/connected_accounts?'))return response({items:accts});
    if(url.includes('/tools/execute/')) {
      const slug=url.split('/tools/execute/')[1].split('?')[0], b=JSON.parse(opt.body);
      let data;
      if(slug==='GMAIL_FETCH_EMAILS')data={messages:[{messageId:b.connected_account_id,subject:'Hello',sender:'A',labelIds:['UNREAD'],messageTimestamp:'2026-12-01T10:00:00Z'}]};
      else if(slug==='LINKEDIN_GET_MY_INFO')data={localizedFirstName:'Alex'};
      else if(slug==='LINKEDIN_GET_POST_CONTENT')data={commentary:'Post text'};
      else if(slug==='INSTAGRAM_GET_IG_USER_MEDIA')data={data:[{id:'media1',caption:'Photo',timestamp:'2026-12-01T10:00:00Z'}]};
      else if(slug==='INSTAGRAM_LIST_ALL_CONVERSATIONS')data={data:[{id:'conv1'}]};
      else if(slug==='INSTAGRAM_LIST_ALL_MESSAGES')data={data:[{id:'msg1',message:'Hi',created_time:'2026-12-01T10:00:00Z'}]};
      else throw new Error('Unexpected tool '+slug);
      return response({successful:true,data:{response_data:data}});
    }
    throw new Error('Unexpected request '+url);
  };
  const env={COMPOSIO_API_KEY:'test',COMPOSIO_AUTH_GMAIL:'ac_g',COMPOSIO_AUTH_LINKEDIN:'ac_l',COMPOSIO_AUTH_INSTAGRAM:'ac_i',UPSTASH_REDIS_REST_URL:'https://redis.example',UPSTASH_REDIS_REST_TOKEN:'test'};
  return {svc:createService(env,fetcher),calls};
}
test('normalizes Gmail metadata',()=>{
  const rows=gmailRecords({response_data:{messages:[{id:'1',subject:'Test',labelIds:['SENT'],internalDate:'1760000000000'}]}},{id:'ca',alias:'Work'});
  assert.equal(rows[0].direction,'outgoing');assert.equal(rows[0].account,'Work');
});
test('links, syncs, isolates accounts and stores drafts and imports',async()=>{
  const {svc,calls}=fixture();
  assert.match((await svc.connect('linkedin')).url,/^https:/);
  const sync=await svc.sync();assert.ok(sync.results.every(x=>x.ok));
  let state=await svc.state();assert.equal(state.connections.accounts.length,2);
  assert.ok(state.items.some(x=>x.source==='LinkedIn'));
  assert.ok(state.items.some(x=>x.source==='Instagram'&&x.body==='Hi'));
  assert.ok(!state.items.some(x=>x.id.includes('ca_other')));
  assert.ok(calls.filter(([u])=>u.includes('/tools/execute/')).every(([,o])=>JSON.parse(o.body).user_id==='personal-jarvis'));
  await svc.linkedinPost({urn:'urn:li:share:123'});
  await svc.draft({body:'Hello',source:'LinkedIn'});
  await svc.importItems({source:'WhatsApp',items:[{title:'Client',body:'Hi'}]});
  state=await svc.state();assert.equal(state.drafts.length,1);assert.ok(state.items.some(x=>x.source==='WhatsApp'));
  assert.ok((await svc.ask({question:'Show Gmail'})).refs.length);
  await assert.rejects(()=>svc.connect('unknown'));
  await assert.rejects(()=>svc.linkedinPost({urn:'bad'}));
});

test('shared HTTP handler responds to health and sample questions',async()=>{
  const {default:handler}=await import('../lib/handler.mjs');
  async function call(url,method='GET',body) {
    let result;
    const res={writeHead(status){this.status=status;},end(text){result={status:this.status,data:JSON.parse(text)};}};
    await handler({url,method,body,headers:{}},res);return result;
  }
  assert.equal((await call('/api/health')).status,200);
  if(!process.env.VERCEL) {
    assert.equal((await call('/api/state')).status,200);
    const answer=await call('/api/ask','POST',{question:'Show unread messages',demo:true});
    assert.equal(answer.status,200);assert.ok(answer.data.refs.length);
  }
});
