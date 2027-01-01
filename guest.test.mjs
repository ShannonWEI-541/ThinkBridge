import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import http from 'node:http';

process.env.NODE_ENV='test';
const {createServer}=await import('./server.mjs');
test('guest entry point, session and read-only boundary',async t=>{
 const server=createServer().listen(0,'127.0.0.1');
 await once(server,'listening');
 t.after(()=>server.close());
 const send=(path,body,cookie='',origin='https://guest.example')=>new Promise((resolve,reject)=>{
   const r=http.request({host:'127.0.0.1',port:server.address().port,path,method:body?'POST':'GET',headers:{host:'guest.example',cookie,origin,'content-type':'application/json'}},res=>{
     let data='';res.on('data',c=>data+=c);res.on('end',()=>resolve({status:res.statusCode,data,headers:res.headers}));
   });
   r.on('error',reject);r.end(body?JSON.stringify(body):undefined);
 });
 let calls=0;
 const session='__Host-tbg='+'a'.repeat(64);
 const original=globalThis.fetch;
 t.after(()=>{globalThis.fetch=original});
 globalThis.fetch=async (url,init)=>{
   calls++;
   const target=new URL(url);
   assert.equal(target.protocol,'https:');
   assert.equal(init.redirect,'error');
   if(init.method==='POST')assert.equal(init.headers.Origin,target.origin);
   switch(target.pathname){
     case '/board':
       return init.headers.Cookie===session?Response.json({rows:[{title:'fixture'}]}):Response.json({ready:true},{status:401});
     case '/send':
       assert.deepEqual(Object.keys(JSON.parse(init.body)),['email']);
       return Response.json({challenge:'fixture'});
     case '/verify':
       assert.deepEqual(JSON.parse(init.body),{challenge:'fixture',email:'guest@example.org',code:'fixture'});
       return Response.json({ok:true},{headers:{'Set-Cookie':session+'; Secure; HttpOnly; Path=/'}});
     case '/logout':
       assert.equal(init.headers.Cookie,session);return Response.json({ok:true});
     default:throw Error('unexpected route');
   }
 };
 assert.match((await send('/')).data,/ThinkBridge/);
 const front=(await send('/app.js')).data;assert.match(front,/获取验证码/);assert.match(front,/Descope/);assert.match(front,/challenge,email:email.value.trim\(\),code/);
 assert.equal((await send('/healthz')).status,200);
 for(const path of ['/setup','/config.js','/shared.json','/server.mjs','/api/account','//example.org/','/../setup'])assert.equal((await send(path)).status,404);
 assert.equal((await send('/board',{})).status,404);
 assert.equal((await send('/send',{},'','https://unknown.example')).status,403);
 assert.equal((await send('/send',{a:'x'.repeat(2048)})).status,413);
 assert.equal(calls,0);
 assert.equal((await send('/board')).status,401);
 assert.equal((await send('/send',{email:'guest@example.org',role:'owner'})).status,200);
 const login=await send('/verify',{challenge:'fixture',email:'guest@example.org',code:'fixture',role:'owner'});
 assert.equal(login.status,200);
 assert.match(login.headers['set-cookie'][0],/Secure; HttpOnly; SameSite=Lax/);
 const board=await send('/board',null,'other=ignore; '+session);
 assert.equal(board.status,200);
 assert.match(board.data,/fixture/);
 assert.match(board.headers['cache-control'],/no-store/);
 assert.match((await send('/logout',{},session)).headers['set-cookie'][0],/Max-Age=0/);
 assert.equal(calls,5);
});
