import {createServer} from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync,mkdirSync} from 'node:fs'
import {dirname,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {randomUUID,scryptSync,timingSafeEqual,randomBytes} from 'node:crypto'

const dbPath=process.env.DB||fileURLToPath(new URL('store.sqlite',import.meta.url))
mkdirSync(dirname(resolve(dbPath)),{recursive:true})
const db=new DatabaseSync(dbPath)
db.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'))
import {products} from './catalog.mjs'
import {hosted,create,reconcile} from './stripe.mjs'

db.exec("CREATE TABLE IF NOT EXISTS customers (id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT NOT NULL,email TEXT NOT NULL UNIQUE COLLATE NOCASE,password_hash TEXT NOT NULL,role TEXT NOT NULL DEFAULT 'customer',created_at TEXT NOT NULL); CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY,customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,expires_at TEXT NOT NULL);")
const orderColumns=db.prepare('PRAGMA table_info(orders)').all().map(x=>x.name)
if(!orderColumns.includes('user_id'))db.exec('ALTER TABLE orders ADD COLUMN user_id INTEGER REFERENCES customers(id)')
db.exec('CREATE INDEX IF NOT EXISTS sessions_customer_id ON sessions(customer_id); CREATE INDEX IF NOT EXISTS orders_user_id ON orders(user_id);')

function hashPassword(password,salt=randomBytes(16).toString('hex')){return salt+':'+scryptSync(password,salt,64).toString('hex')}
function verifyPassword(password,stored){
 try{const [salt,hash]=stored.split(':');const actual=scryptSync(password,salt,64);const expected=Buffer.from(hash,'hex');return actual.length===expected.length&&timingSafeEqual(actual,expected)}catch{return false}
}
const adminEmail=process.env.ADMIN_EMAIL?.trim().toLowerCase(),adminPassword=process.env.ADMIN_PASSWORD
if(adminEmail&&adminPassword){
 const existing=db.prepare('SELECT id FROM customers WHERE email=?').get(adminEmail)
 const name=process.env.ADMIN_NAME?.trim()||'Store Administrator'
 if(existing)db.prepare("UPDATE customers SET name=?,password_hash=?,role='admin' WHERE id=?").run(name,hashPassword(adminPassword),existing.id)
 else db.prepare("INSERT INTO customers(name,email,password_hash,role,created_at) VALUES(?,?,?,'admin',?)").run(name,adminEmail,hashPassword(adminPassword),new Date().toISOString())
}
for(const p of products)for(const size of p.sizes)db.prepare('INSERT OR IGNORE INTO stock VALUES(?,?,20)').run(p.id,size)
if(hosted){async function poll(){try{await reconcile(db)}finally{setTimeout(poll,10000)}}poll()}
function publicOrder({ref,total,lines,date,status='demo',url}){return {ref,total,lines,date,status,url:status==='pending'?url:undefined}}
const files={'/':'frontend/index.html','/style.css':'frontend/style.css','/app.js':'frontend/app.js'}
for(const i of ['hero',...products.map(p=>p.id)])files['/images/'+i+'.webp']='images/'+i+'.webp'
const secure=process.env.NODE_ENV==='production'||!!process.env.RENDER
const makeCookie=(name,value,age)=>name+'='+value+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+age+(secure?'; Secure':'')
function cookieValue(req,name){return req.headers.cookie?.match(new RegExp('(?:^|; )'+name+'=([^;]+)'))?.[1]}
function customerFor(req){
 const token=cookieValue(req,'norven_session')
 if(!token)return null
 return db.prepare('SELECT c.id,c.name,c.email,c.role FROM sessions s JOIN customers c ON c.id=s.customer_id WHERE s.token=? AND s.expires_at>?').get(token,new Date().toISOString())||null
}
function startSession(res,id){
 const token=randomBytes(32).toString('hex'),expires=new Date(Date.now()+30*86400000).toISOString()
 db.prepare('INSERT INTO sessions(token,customer_id,expires_at) VALUES(?,?,?)').run(token,id,expires)
 res.setHeader('Set-Cookie',makeCookie('norven_session',token,2592000))
}
async function readJson(req){
 if(req.headers['content-type']?.split(';')[0]!=='application/json')throw Error('Expected JSON')
 let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>8192)throw Error('Request too large')}
 return JSON.parse(raw)
}
function publicCustomer(c){return {id:c.id,name:c.name,email:c.email,role:c.role,createdAt:c.created_at}}
createServer(async(req,res)=>{
 const path=req.url.split('?')[0]
 const send=(data,status=200)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data))}
 try{
 if(Object.hasOwn(files,path)){
 const file=files[path];res.setHeader('Content-Type',({html:'text/html; charset=utf-8',css:'text/css',js:'text/javascript',webp:'image/webp'})[file.split('.').pop()])
 return res.end(readFileSync(new URL('../'+file,import.meta.url)))
 }
 let guest=cookieValue(req,'norven')
 if(!guest){guest=randomUUID();res.setHeader('Set-Cookie',makeCookie('norven',guest,2592000))}
 const user=customerFor(req)
 if(path==='/api/register'&&req.method==='POST'){
 const {name,email,password}=await readJson(req),cleanEmail=typeof email==='string'?email.trim().toLowerCase():''
 if(typeof name!=='string'||!name.trim()||name.trim().length>100||!/^\S+@\S+\.\S+$/.test(cleanEmail)||cleanEmail.length>200||typeof password!=='string'||password.length<10||password.length>128)return send('Enter a valid name and email. Password must be 10–128 characters.',400)
 if(db.prepare('SELECT id FROM customers WHERE email=?').get(cleanEmail))return send('An account with this email already exists.',409)
 const result=db.prepare("INSERT INTO customers(name,email,password_hash,role,created_at) VALUES(?,?,?,'customer',?)").run(name.trim(),cleanEmail,hashPassword(password),new Date().toISOString())
 startSession(res,Number(result.lastInsertRowid))
 return send({customer:publicCustomer(db.prepare('SELECT * FROM customers WHERE id=?').get(Number(result.lastInsertRowid)))},201)
 }
 if(path==='/api/login'&&req.method==='POST'){
 const {email,password}=await readJson(req),account=db.prepare('SELECT * FROM customers WHERE email=?').get(typeof email==='string'?email.trim().toLowerCase():'')
 if(!account||typeof password!=='string'||!verifyPassword(password,account.password_hash))return send('Incorrect email or password.',401)
 startSession(res,account.id);return send({customer:publicCustomer(account)})
 }
 if(path==='/api/logout'&&req.method==='POST'){
 const token=cookieValue(req,'norven_session');if(token)db.prepare('DELETE FROM sessions WHERE token=?').run(token)
 res.setHeader('Set-Cookie',makeCookie('norven_session','',0));return send({ok:true})
 }
 if(path==='/api/me'&&req.method==='GET')return send({customer:user})
 if(path==='/api/admin/customers'&&req.method==='GET'){
 if(user?.role!=='admin')return send('Administrator access required.',403)
 const rows=db.prepare("SELECT c.id,c.name,c.email,c.role,c.created_at,(SELECT COUNT(*) FROM orders o WHERE o.user_id=c.id) AS order_count FROM customers c WHERE c.role='customer' ORDER BY c.created_at DESC").all()
 return send({customers:rows.map(c=>({...publicCustomer(c),orderCount:c.order_count}))})
 }
 if(path==='/api/store')return send({hosted,products,stock:db.prepare('SELECT * FROM stock').all(),user,orders:db.prepare('SELECT data FROM orders WHERE guest=? OR user_id=? ORDER BY rowid DESC').all(guest,user?.id??-1).map(x=>publicOrder(JSON.parse(x.data)))})
 if(path!='/api/orders'||req.method!=='POST')return send('Missing route',404)
 if(req.headers['content-type']?.split(';')[0]!=='application/json')return send('Expected JSON',415)
 let body='';for await(const chunk of req){body+=chunk;if(body.length>8192)return send('Too large',413)}
 const {token,items,email,address,name}=JSON.parse(body)
 if(typeof token!=='string'||!token.trim()||token.length>200||(!hosted&&(![email,address,name].every(x=>typeof x==='string'&&x.trim()&&x.length<=200)||!/^\S+@\S+\.\S+$/.test(email)))||!Array.isArray(items)||!items.length||items.length>100)return send('Check your details.',400)
 const old=db.prepare('SELECT data FROM orders WHERE (guest=? OR user_id=?) AND token=?').get(guest,user?.id??-1,token)
 if(old)return send(publicOrder(JSON.parse(old.data)))
 if(!req.headers.cookie?.includes('norven='+guest))return send('Enable cookies and reload.',400)
 db.exec('BEGIN IMMEDIATE')
 let total=0
 const lines=items.map(({id,size,q})=>{
 const p=products[id]
 if(!Number.isInteger(id)||!p?.sizes.includes(size)||!Number.isInteger(q)||q<1||q>20)throw Error()
 if(!db.prepare('UPDATE stock SET n=n-? WHERE id=? AND size=? AND n>=?').run(q,id,size,q).changes)throw Error('stock')
 total+=q*p.price;return {id,size,q}
 })
 const order={ref:randomUUID().slice(0,18),status:hosted?'pending':'demo',total,lines,date:new Date().toISOString()}
 db.prepare('INSERT INTO orders(ref,guest,token,data,user_id) VALUES(?,?,?,?,?)').run(order.ref,guest,token,JSON.stringify(order),user?.id??null)
 db.exec('COMMIT')
 if(hosted){try{const session=await create(order);order.session=session.id;order.url=session.url;db.prepare("UPDATE orders SET data=? WHERE ref=? AND json_extract(data,'$.status')='pending'").run(JSON.stringify(order),order.ref)}catch{return send('Checkout pending. Check My Orders before retrying.',503)}}
 send(publicOrder(order),201)
 }catch(e){if(db.isTransaction)db.exec('ROLLBACK');send(e.message==='stock'?'Stock changed. Review your bag.':e.message==='Request too large'?'Request too large.':'Unable to process request.',400)}
}).listen(Number(process.env.PORT||3000),'0.0.0.0')
