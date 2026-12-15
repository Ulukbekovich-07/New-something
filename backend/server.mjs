import {createServer} from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
const db=new DatabaseSync(process.env.DB||new URL('store.sqlite',import.meta.url))
db.exec(`CREATE TABLE IF NOT EXISTS stock(id INTEGER,size TEXT,n INTEGER,PRIMARY KEY(id,size));
CREATE TABLE IF NOT EXISTS orders(ref TEXT PRIMARY KEY,guest TEXT,token TEXT,data TEXT, UNIQUE(guest,token))`)
import {products} from './catalog.mjs'
import {hosted,create,reconcile} from './stripe.mjs'
for(const p of products)for(const size of p.sizes)db.prepare('INSERT OR IGNORE INTO stock VALUES(?,?,20)').run(p.id,size)
if(hosted){
 async function poll(){try{await reconcile(db)}finally{setTimeout(poll,10000)}}
 poll()
}
function publicOrder({ref,total,lines,date,status='demo',url}){
 return {ref,total,lines,date,status,url:status==='pending'?url:undefined}
}
const files={'/':'frontend/index.html','/style.css':'frontend/style.css','/app.js':'frontend/app.js'}
for(const i of ['hero',...products.map(p=>p.id)])files['/images/'+i+'.webp']='images/'+i+'.webp'
createServer(async(req,res)=>{
 const path=req.url.split('?')[0]
 const send=(data,status=200)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data))}
 try{
 if(Object.hasOwn(files,path)){
 const file=files[path]
 res.setHeader('Content-Type',({html:'text/html; charset=utf-8',css:'text/css',js:'text/javascript',webp:'image/webp'})[file.split('.').pop()])
 return res.end(readFileSync(new URL('../'+file,import.meta.url)))
 }
 let guest=req.headers.cookie?.match(/(?:^|; )norven=([a-f0-9-]{36})/)?.[1]
 if(!guest){guest=randomUUID();res.setHeader('Set-Cookie','norven='+guest+'; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000')}
 if(path==='/api/store')return send({hosted,products,stock:db.prepare('SELECT * FROM stock').all(),orders:db.prepare('SELECT data FROM orders WHERE guest=? ORDER BY rowid DESC').all(guest).map(x=>publicOrder(JSON.parse(x.data)))})
 if(path!='/api/orders'||req.method!=='POST')return send('Missing route',404)
 if(req.headers['content-type']!=='application/json')return send('Expected JSON',415)
 let body=''
 for await(const chunk of req){body+=chunk;if(body.length>8192)return send('Too large',413)}
 const {token,items,email,address,name}=JSON.parse(body)
 if(typeof token!=='string'||!token.trim()||token.length>200||(!hosted&&(![email,address,name].every(x=>typeof x==='string'&&x.trim()&&x.length<=200)||!/^\S+@\S+\.\S+$/.test(email)))||!Array.isArray(items)||!items.length||items.length>100)return send('Check your details.',400)
 const old=db.prepare('SELECT data FROM orders WHERE guest=? AND token=?').get(guest,token)
 if(old)return send(publicOrder(JSON.parse(old.data)))
 if(!req.headers.cookie?.includes('norven='+guest))return send('Enable cookies and reload.',400)
 db.exec('BEGIN IMMEDIATE')
 let total=0
 const lines=items.map(({id,size,q})=>{
 const p=products[id]
 if(!Number.isInteger(id)||!p?.sizes.includes(size)||!Number.isInteger(q)||q<1||q>20)throw Error()
 if(!db.prepare('UPDATE stock SET n=n-? WHERE id=? AND size=? AND n>=?').run(q,id,size,q).changes)throw Error('stock')
 total+=q*p.price
 return {id,size,q}
 })
 const order={ref:randomUUID().slice(0,18),status:hosted?'pending':'demo',total,lines,date:new Date().toISOString()}
 db.prepare('INSERT INTO orders VALUES(?,?,?,?)').run(order.ref,guest,token,JSON.stringify(order))
 db.exec('COMMIT')
 if(hosted){
 try{
 const session=await create(order)
 order.session=session.id
 order.url=session.url
 db.prepare("UPDATE orders SET data=? WHERE ref=? AND json_extract(data,'$.status')='pending'").run(JSON.stringify(order),order.ref)
 }catch{return send('Checkout pending. Check My Orders before retrying.',503)}
 }
 send(publicOrder(order),201)
 }catch(e){if(db.isTransaction)db.exec('ROLLBACK');send(e.message==='stock'?'Stock changed. Review your bag.':'Unable to process request.',400)}
}).listen(Number(process.env.PORT||3000),'0.0.0.0')
