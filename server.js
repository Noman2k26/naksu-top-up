const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { URL } = require('node:url');

const ROOT = __dirname;
const PUBLIC = path.join(ROOT, 'public');
const DB_FILE = path.join(ROOT, 'data.json');
const PORT = Number(process.env.PORT || 3000);
const ADMIN_USER = process.env.ADMIN_USERNAME || 'admin';
const ADMIN_PASS = process.env.ADMIN_PASSWORD || 'change-this-password-now';
const SESSION_SECRET = process.env.SESSION_SECRET || 'development-secret-change-before-deploy';
const sessions = new Map();

const seed = {
  products: [
    {id:'ff-100',game:'Free Fire',category:'Popular',title:'100 Diamonds',price:85,description:'Free Fire diamond top-up',active:true},
    {id:'ff-210',game:'Free Fire',category:'Popular',title:'210 Diamonds',price:165,description:'Free Fire diamond top-up',active:true},
    {id:'ff-530',game:'Free Fire',category:'Popular',title:'530 Diamonds',price:405,description:'Free Fire diamond top-up',active:true},
    {id:'ff-1080',game:'Free Fire',category:'Popular',title:'1080 Diamonds',price:805,description:'Free Fire diamond top-up',active:true},
    {id:'pubg-60',game:'PUBG Mobile',category:'Popular',title:'60 UC',price:125,description:'PUBG Mobile UC top-up',active:true},
    {id:'pubg-325',game:'PUBG Mobile',category:'Popular',title:'325 UC',price:625,description:'PUBG Mobile UC top-up',active:true},
    {id:'ml-86',game:'Mobile Legends',category:'More Games',title:'86 Diamonds',price:145,description:'Mobile Legends diamonds',active:true},
    {id:'ml-172',game:'Mobile Legends',category:'More Games',title:'172 Diamonds',price:285,description:'Mobile Legends diamonds',active:true}
  ], orders: []
};
function loadDB(){ try { return JSON.parse(fs.readFileSync(DB_FILE,'utf8')); } catch { saveDB(seed); return structuredClone(seed); } }
let db = loadDB();
function saveDB(data=db){ fs.writeFileSync(DB_FILE, JSON.stringify(data,null,2)); }
function send(res,status,data,headers={}){ res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',...headers}); res.end(JSON.stringify(data)); }
function readBody(req){ return new Promise((resolve,reject)=>{let s='';req.on('data',c=>{s+=c;if(s.length>1e6) reject(new Error('Request too large'));});req.on('end',()=>{try{resolve(s?JSON.parse(s):{});}catch{reject(new Error('Invalid JSON'));}});}); }
function safeEqual(a,b){const x=Buffer.from(String(a)),y=Buffer.from(String(b));return x.length===y.length&&crypto.timingSafeEqual(x,y);}
function tokenFor(user){const token=crypto.randomBytes(32).toString('hex');const sig=crypto.createHmac('sha256',SESSION_SECRET).update(token).digest('hex');sessions.set(token,{user,expires:Date.now()+8*60*60*1000});return `${token}.${sig}`;}
function getAdmin(req){const c=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('naksu_session='));if(!c)return false;const raw=decodeURIComponent(c.slice('naksu_session='.length));const [token,sig]=raw.split('.');if(!token||!sig)return false;const expected=crypto.createHmac('sha256',SESSION_SECRET).update(token).digest('hex');const s=sessions.get(token);return safeEqual(sig,expected)&&s&&s.expires>Date.now();}
function clean(s,max=120){return String(s??'').trim().slice(0,max);}
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'};
async function route(req,res){
 const url=new URL(req.url,'http://localhost'); const p=url.pathname;
 if(req.method==='GET'&&p==='/api/products') return send(res,200,db.products.filter(x=>x.active));
 if(req.method==='POST'&&p==='/api/orders'){
  const b=await readBody(req);const product=db.products.find(x=>x.id===b.productId&&x.active);
  const uid=clean(b.playerId,40),phone=clean(b.phone,20),name=clean(b.name,80),method=clean(b.paymentMethod,30);
  if(!product||uid.length<4||phone.length<8||!name||!['bKash','Nagad','Rocket','Cash on Delivery'].includes(method)) return send(res,400,{error:'Please check your details and try again.'});
  const order={id:'NK'+Date.now().toString().slice(-8)+crypto.randomBytes(2).toString('hex').toUpperCase(),name,phone,playerId:uid,serverId:clean(b.serverId,30),productId:product.id,game:product.game,package:product.title,amount:product.price,paymentMethod:method,paymentStatus:'Unverified',status:'Pending',createdAt:new Date().toISOString()};
  db.orders.unshift(order);saveDB();return send(res,201,{orderId:order.id,message:'Order received. Payment will be verified by the store team.'});
 }
 if(req.method==='GET'&&p==='/api/orders/track'){
  const id=clean(url.searchParams.get('id'),40),phone=clean(url.searchParams.get('phone'),20);const o=db.orders.find(x=>x.id===id&&x.phone===phone);
  return o?send(res,200,{id:o.id,game:o.game,package:o.package,amount:o.amount,status:o.status,paymentStatus:o.paymentStatus,createdAt:o.createdAt}):send(res,404,{error:'No matching order found. Check the order ID and phone number.'});
 }
 if(p.startsWith('/api/admin/')){
  if(req.method==='POST'&&p==='/api/admin/login') {const b=await readBody(req);if(!safeEqual(b.username,ADMIN_USER)||!safeEqual(b.password,ADMIN_PASS))return send(res,401,{error:'Incorrect username or password'});const cookie=tokenFor(ADMIN_USER);return send(res,200,{ok:true},{'Set-Cookie':`naksu_session=${encodeURIComponent(cookie)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800`});}
  if(!getAdmin(req))return send(res,401,{error:'Admin login required'});
  if(req.method==='POST'&&p==='/api/admin/logout'){return send(res,200,{ok:true},{'Set-Cookie':'naksu_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'});}
  if(req.method==='GET'&&p==='/api/admin/orders')return send(res,200,db.orders);
  if(req.method==='PATCH'&&p.startsWith('/api/admin/orders/')){const id=decodeURIComponent(p.split('/').pop());const o=db.orders.find(x=>x.id===id);if(!o)return send(res,404,{error:'Order not found'});const b=await readBody(req);if(['Pending','Processing','Completed','Cancelled'].includes(b.status))o.status=b.status;if(['Unverified','Paid','Failed','Refunded'].includes(b.paymentStatus))o.paymentStatus=b.paymentStatus;saveDB();return send(res,200,o);}
  if(req.method==='PATCH'&&p.startsWith('/api/admin/products/')){const id=decodeURIComponent(p.split('/').pop());const product=db.products.find(x=>x.id===id);if(!product)return send(res,404,{error:'Product not found'});const b=await readBody(req);if(Number.isFinite(Number(b.price))&&Number(b.price)>0&&Number(b.price)<1000000)product.price=Math.round(Number(b.price));if(typeof b.active==='boolean')product.active=b.active;saveDB();return send(res,200,product);}
  if(req.method==='GET'&&p==='/api/admin/summary')return send(res,200,{orders:db.orders.length,pending:db.orders.filter(x=>x.status==='Pending').length,revenue:db.orders.filter(x=>x.paymentStatus==='Paid').reduce((a,x)=>a+x.amount,0)});
 }
 const file=p==='/'?'index.html':p==='/admin'?'admin.html':p.replace(/^\//,'');const full=path.resolve(PUBLIC,file);if(!full.startsWith(PUBLIC+path.sep)&&full!==path.join(PUBLIC,'index.html'))return send(res,403,{error:'Forbidden'});
 fs.readFile(full,(err,data)=>{if(err){res.writeHead(404,{'Content-Type':'text/plain'});return res.end('Not found');}res.writeHead(200,{'Content-Type':mime[path.extname(full)]||'application/octet-stream','X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin'});res.end(data);});
}
http.createServer((req,res)=>{route(req,res).catch(e=>send(res,400,{error:e.message||'Request failed'}));}).listen(PORT,()=>console.log(`NAKSU TOP UP running at http://localhost:${PORT}`));
