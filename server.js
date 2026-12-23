const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
try{for(const l of fs.readFileSync(path.join(__dirname,'.env'),'utf8').split('\n')){const m=l.match(/^\s*(\w+)\s*=\s*(.*?)\s*$/);if(m&&!process.env[m[1]])process.env[m[1]]=m[2]}}catch{}
const {PORT=3000,ADMIN_KEY,FB_PAGE_ID,FB_TOKEN,FB_VERSION}=process.env;
const DB=path.join(__dirname,'data/db.json'),PUB=path.join(__dirname,'public'),UP=path.join(PUB,'uploads');
fs.mkdirSync(UP,{recursive:true});
const load=()=>{try{return JSON.parse(fs.readFileSync(DB))}catch(e){if(e.code!=='ENOENT')throw e;return{company:{name:'Standex Ltd',tagline:'',about:'',phone:'',email:'',address:''},products:[],posts:[],gallery:[],messages:[]}}};
const save=d=>{fs.writeFileSync(DB+'.tmp',JSON.stringify(d,null,2));fs.renameSync(DB+'.tmp',DB)};
const send=(res,code,body)=>{res.writeHead(code,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(body))};
const fail=(code,msg)=>Object.assign(new Error(msg),{code});
const body=req=>new Promise((ok,no)=>{let n=0,c=[],big=false;req.on('data',x=>{n+=x.length;if(n>8e6){big=true;c=[]}else c.push(x)});req.on('end',()=>{if(big)return no(fail(413,'ফাইলটি খুব বড়'));try{const v=JSON.parse(Buffer.concat(c)||'{}');v&&typeof v==='object'?ok(v):no(fail(400,'ভুল JSON'))}catch{no(fail(400,'ভুল JSON'))}})});
const admin=req=>{const h=s=>crypto.createHash('sha256').update(s).digest();return !!ADMIN_KEY&&crypto.timingSafeEqual(h(req.headers.authorization||''),h('Bearer '+ADMIN_KEY))};
const text=(v,max=5000)=>String(v??'').slice(0,max);
const image=v=>/^(https:\/\/|\/uploads\/)/.test(v||'')?v:'';
const item=b=>({title:text(b.title,200),text:text(b.text),image:image(b.image)});
function store(buf,type){const ext={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[type];if(!ext)throw fail(400,'শুধু JPG, PNG বা WEBP ছবি দিন');const f=crypto.randomUUID()+'.'+ext;fs.writeFileSync(path.join(UP,f),buf);return'/uploads/'+f}
async function graph(edge,fields){const r=await fetch(`https://graph.facebook.com/${FB_VERSION?FB_VERSION+'/':''}${FB_PAGE_ID}${edge}?fields=${fields}&limit=50`,{headers:{Authorization:'Bearer '+FB_TOKEN}});const j=await r.json();if(j.error)throw fail(502,'Facebook: '+j.error.message);return j}
async function copy(url){const r=await fetch(url);if(!r.ok)return'';return store(Buffer.from(await r.arrayBuffer()),(r.headers.get('content-type')||'').split(';')[0])}
async function sync(){
 if(!FB_PAGE_ID||!FB_TOKEN)throw fail(400,'.env ফাইলে FB_PAGE_ID ও FB_TOKEN দিন');
 const info=await graph('','name,about,phone,emails,single_line_address');
 const posts=(await graph('/posts','id,message,created_time,full_picture')).data;
 const photos=(await graph('/photos/uploaded','id,name,images')).data;
 const newPosts=[],newPhotos=[];let d=load();
 for(const p of posts)if(!d.posts.some(x=>x.fbId===p.id))newPosts.push({id:crypto.randomUUID(),fbId:p.id,title:(p.created_time||'').slice(0,10),text:text(p.message),image:p.full_picture?await copy(p.full_picture):''});
 for(const p of photos)if(!d.gallery.some(x=>x.fbId===p.id))newPhotos.push({id:crypto.randomUUID(),fbId:p.id,title:text(p.name,200),text:'',image:await copy(p.images[0].source)});
 d=load();
 for(const[k,v]of Object.entries({name:info.name,about:info.about,phone:info.phone,email:info.emails?.[0],address:info.single_line_address}))if(v&&(!d.company[k]||k==='name'))d.company[k]=v;
 d.posts.unshift(...newPosts);d.gallery.unshift(...newPhotos);save(d);
 return{posts:newPosts.length,photos:newPhotos.length};
}
async function api(req,res,url){
 const[,,name,id]=url.pathname.split('/'),m=req.method;
 if(name==='content'&&m==='GET'){const{messages,...pub}=load();return send(res,200,pub)}
 if(name==='messages'&&m==='POST'){const b=await body(req);if(!text(b.name).trim()||!text(b.contact).trim()||!text(b.message).trim())throw fail(400,'নাম, ফোন বা ইমেইল, আর বার্তা লিখুন');const d=load();if(d.messages.length>=2000)throw fail(429,'বার্তার বাক্স ভরে গেছে');d.messages.unshift({id:crypto.randomUUID(),name:text(b.name,100),contact:text(b.contact,100),message:text(b.message,2000),at:new Date().toISOString()});save(d);return send(res,201,{ok:true})}
 if(!admin(req))throw fail(401,'অ্যাডমিন কী সঠিক নয়');
 if(name==='messages'&&m==='GET')return send(res,200,load().messages);
 if(name==='sync'&&m==='POST')return send(res,200,await sync());
 const b=m==='POST'||m==='PUT'?await body(req):{},d=load();
 if(name==='company'&&m==='PUT'){for(const k in d.company)if(k in b)d.company[k]=text(b[k]);save(d);return send(res,200,d.company)}
 if(name==='upload'&&m==='POST')return send(res,201,{url:store(Buffer.from(text(b.data,8e6),'base64'),b.type)});
 if(['products','posts','gallery','messages'].includes(name)){
  if(m==='POST'&&name!=='messages'){const x={id:crypto.randomUUID(),...item(b)};d[name].unshift(x);save(d);return send(res,201,x)}
  const i=d[name].findIndex(x=>x.id===id);if(i<0)throw fail(404,'পাওয়া যায়নি');
  if(m==='PUT'&&name!=='messages'){d[name][i]={...d[name][i],...item({...d[name][i],...b})};save(d);return send(res,200,d[name][i])}
  if(m==='DELETE'){d[name].splice(i,1);save(d);return send(res,200,{ok:true})}
 }
 throw fail(404,'পাওয়া যায়নি');
}
http.createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://x');
  if(url.pathname.startsWith('/api/'))return await api(req,res,url);
  let p=decodeURIComponent(url.pathname);if(p==='/')p='/index.html';if(p==='/admin')p='/admin.html';
  const f=path.join(PUB,p);if(!f.startsWith(PUB+path.sep))throw fail(404,'নেই');
  const data=await fs.promises.readFile(f).catch(()=>{throw fail(404,'নেই')});
  res.writeHead(200,{'Content-Type':{'.html':'text/html; charset=utf-8','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.css':'text/css'}[path.extname(f)]||'application/octet-stream','X-Content-Type-Options':'nosniff'});res.end(data);
 }catch(e){send(res,e.code>=400&&e.code<600?e.code:500,{error:e.message})}
}).listen(PORT,()=>console.log('http://localhost:'+PORT));
