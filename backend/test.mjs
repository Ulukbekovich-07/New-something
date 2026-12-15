import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
process.env.STRIPE_SECRET_KEY='mock'
process.env.STORE_URL='https://example.com'
const {create,reconcile}=await import('./stripe.mjs')
const db=new DatabaseSync(':memory:')
db.exec('CREATE TABLE orders(ref TEXT,data TEXT); CREATE TABLE stock(id INTEGER,size TEXT,n INTEGER); INSERT INTO stock VALUES(0,"S",19)'.replace('"S"',"'S'"))
const order={ref:'sample',status:'pending',lines:[{id:0,size:'S',q:1}],total:590,date:new Date().toISOString()}
let status='open'
global.fetch=async(url,{body})=>{
 if(body)assert.equal(body.get('line_items[0][price_data][unit_amount]'),'59000')
 return Response.json({client_reference_id:'sample',id:'cs_mock',status,payment_status:status==='complete'?'paid':'unpaid',currency:'usd',amount_total:59000})
}
order.session=(await create(order)).id
for(const state of ['complete','expired']){
 db.prepare('INSERT INTO orders VALUES(?,?)').run(order.ref,JSON.stringify(order))
 status=state
 await reconcile(db)
 await reconcile(db)
 assert.equal(JSON.parse(db.prepare('SELECT data FROM orders').get().data).status,state==='complete'?'paid':'expired')
 assert.equal(db.prepare('SELECT n FROM stock').get().n,state==='complete'?19:20)
 db.exec('DELETE FROM orders')
}
console.log('Mock payment tests passed')
