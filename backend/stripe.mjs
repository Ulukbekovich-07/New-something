import {products} from './catalog.mjs'
const key=process.env.STRIPE_SECRET_KEY
const origin=process.env.STORE_URL
export const hosted=!!key
if(hosted&&(!origin||new URL(origin).origin!==origin||!origin.startsWith('https://')))throw Error('Set STORE_URL to your HTTPS origin without a trailing slash')
async function stripe(path,body,token){
 const headers={Authorization:'Bearer '+key}
 if(token)headers['Idempotency-Key']=token
 const response=await fetch('https://api.stripe.com/v1/checkout/sessions'+path,{method:body?'POST':'GET',headers,body,signal:AbortSignal.timeout(12000)})
 if(!response.ok)throw Error('Stripe unavailable')
 return response.json()
}
export function create(order){
 const form=new URLSearchParams({mode:'payment',client_reference_id:order.ref,
 success_url:origin+'/#paid/'+order.ref,cancel_url:origin+'/#orders',
 'payment_method_types[0]':'card','shipping_address_collection[allowed_countries][0]':'US',
 expires_at:Math.floor(Date.parse(order.date)/1000)+2400})
 order.lines.forEach(({id,size,q},i)=>{
 const base='line_items['+i+']',p=products[id]
 form.set(base+'[quantity]',q)
 form.set(base+'[price_data][currency]','usd')
 form.set(base+'[price_data][unit_amount]',100*p.price)
 form.set(base+'[price_data][product_data][name]',p.name+' / '+p.color+' / '+size)
 })
 return stripe('',form,order.ref)
}
export async function reconcile(db){
 for(const row of db.prepare("SELECT * FROM orders WHERE json_extract(data,'$.status')='pending'").all()){
 const o=JSON.parse(row.data)
 try{
 const session=o.session?await stripe('/'+o.session):await create(o)
 if(session.client_reference_id!==o.ref||session.amount_total!==o.total*100||session.currency!=='usd')continue
 o.session=session.id
 o.url=session.url
 if(session.payment_status==='paid')o.status='paid'
 else if(session.status==='expired')o.status='expired'
 db.exec('BEGIN IMMEDIATE')
 if(db.prepare("UPDATE orders SET data=? WHERE ref=? AND json_extract(data,'$.status')='pending'").run(JSON.stringify(o),o.ref).changes&&o.status==='expired'){
 for(const l of o.lines)db.prepare('UPDATE stock SET n=n+? WHERE id=? AND size=?').run(l.q,l.id,l.size)
 }
 db.exec('COMMIT')
 }catch{if(db.isTransaction)db.exec('ROLLBACK');console.error('Check payment session',o.ref)}
 }
}
