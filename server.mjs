import http from 'node:http';
import { readFileSync } from 'node:fs';

const files = new Map([
  ['/', ['text/html', readFileSync(new URL('./index.html',import.meta.url))]],
  ['/app.js', ['text/javascript', readFileSync(new URL('./app.js',import.meta.url))]]
]);
const api = new Set(['POST /send','POST /verify','POST /logout','GET /board']);
const source = 'https://thinkbridge-guest.cosmiccocoa1026.chatgpt.site';
const defaults = {
  'Cache-Control':'private, no-store',
  'Referrer-Policy':'no-referrer',
  'X-Content-Type-Options':'nosniff',
  'X-Robots-Tag':'noindex, nofollow',
  'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
};

export function createServer() {
  return http.createServer(async (req,res)=>{
    const reply=(status,body,type='application/json',extra={})=>{
      res.writeHead(status,{...defaults,'Content-Type':type+'; charset=utf-8',...extra});
      res.end(body);
    };
    const fail=(status,message)=>reply(status,JSON.stringify({message}));
    try {
      const path=req.url.split('?')[0];
      const read=req.method==='GET'||req.method==='HEAD';
      if(read&&path==='/healthz')return reply(200,'{"ok":true}');
      if(read&&files.has(path)){
        const [type,data]=files.get(path);
        return reply(200,data,type);
      }
      if(!api.has(req.method+' '+path))return fail(404,'无此入口');
      const headers={Accept:'application/json'};
      const session=req.headers.cookie?.match(/(?:^|;\s*)__Host-tbg=([a-f0-9]{64})(?:;|$)/)?.[1];
      if(session&&(path==='/board'||path==='/logout'))headers.Cookie='__Host-tbg='+session;
      let body;
      if(!read){
        if(!req.headers.host||req.headers.origin!=='https://'+req.headers.host||
           req.headers['content-type']?.split(';')[0]!=='application/json'||
           (req.headers['sec-fetch-site']&&req.headers['sec-fetch-site']!=='same-origin'))
          return fail(403,'请从本站登录。');
        const parts=[];
        let size=0;
        for await (const part of req) {
          size+=part.length;
          if(size>1024)return fail(413,'请检查输入长度。');
          parts.push(part);
        }
        let input;
        try{input=JSON.parse(Buffer.concat(parts).toString('utf8'))}catch{return fail(400,'请检查输入。')}
        if(!input||typeof input!=='object')return fail(400,'请检查输入。');
        body=JSON.stringify(path==='/send'?{email:input.email}:path==='/verify'?{challenge:input.challenge,email:input.email,code:input.code}:{});
        headers['Content-Type']='application/json';
        headers.Origin=source;
      }
      const upstream=await fetch(source+path,{method:req.method,headers,body,redirect:'error',signal:AbortSignal.timeout(20000)});
      if(!upstream.headers.get('content-type')?.includes('application/json'))return fail(502,'暂时无法连接访客服务，请稍后重试。');
      const data=await upstream.json();
      const extra={};
      if(upstream.ok&&path==='/verify'){
        const token=upstream.headers.getSetCookie().map(s=>s.match(/^__Host-tbg=([a-f0-9]{64});/)?.[1]).find(Boolean);
        if(!token||data.ok!==true)return fail(502,'登录未完成，请重试。');
        extra['Set-Cookie']='__Host-tbg='+token+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=86400';
      }
      if(path==='/logout')extra['Set-Cookie']='__Host-tbg=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0';
      if(path==='/board'&&upstream.ok&&(!session||!Array.isArray(data.rows)))return fail(401,'请验证邮箱。');
      return reply(upstream.status,JSON.stringify(data),'application/json',extra);
    } catch {
      return fail(503,'暂时无法连接访客服务，请稍后重试。');
    }
  });
}

if (process.env.NODE_ENV!=='test') {
 const server=createServer();
 server.on('error',e=>console.error('ThinkBridge listener error',e.code||e.name));
 server.listen(Number(process.env.PORT||10000),'0.0.0.0',()=>console.log('ThinkBridge guest relay listening',server.address().port));
}
