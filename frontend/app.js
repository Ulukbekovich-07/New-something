const $=s=>document.querySelector(s),dlg=$('dialog'),panel=$('article')
let products=[],stock=[],orders=[],bag=read('bag'),currentUser=null
function fit(){
 const h=$('h1'),r=document.createRange()
 h.style.transform="none";if(!h.offsetWidth)return
 r.selectNodeContents(h)
 h.style.transform='scaleX('+(h.parentElement.clientWidth*1.028/r.getBoundingClientRect().width)+')'
}
fit();onresize=fit
function show(title,html){
 $('.bar strong').textContent=title
 panel.innerHTML=html
 if(!dlg.open)dlg.showModal()
 dlg.scrollTop=0
}
dlg.onclick=e=>{if(e.clientX<dlg.getBoundingClientRect().left)dlg.close()}
const page=$('#page')
let hosted=false,saved=read('saved'),categories=[]
function read(key){try{const data=JSON.parse(localStorage[key]);return Array.isArray(data)?data:[]}catch{return []}}
const slug=p=>p.name.toLowerCase().replaceAll(' ','-')
const href=p=>'#product/'+slug(p)
const img=id=>`<img loading="lazy" src="/images/${id}.webp" alt="${products[id].name} in ${products[id].color}">`
const action=(label,fn)=>`<button class=primary onclick="${fn}">${label}</button>`
const available=(id,size)=>stock.find(s=>s.id===id&&s.size===size)?.n||0
const left=(p,size)=>available(p.id,size)-(bag.find(l=>l.id===p.id&&l.size===size)?.q||0)
async function refresh(){
 const data=await (await fetch('/api/store')).json()
 ;({products,stock,orders,hosted,user:currentUser}=data)
 categories=[...new Set(products.map(p=>p.category))]
 bag=bag.filter(l=>products[l?.id]?.sizes.includes(l.size)&&Number.isInteger(l.q)&&l.q>0&&l.q<=20)
 save()
}
function go(path){dlg.close();if(location.hash==='#'+path)route();else location.hash=path}
function shop(search=false){go(search?'search':'shop')}
function menu(){show('NORVEN',action('Shop all','shop()')+action('Collections',"go('categories')")+action('Our Story','story()')+action('My Orders','historyView()')+action(currentUser?'My account':'Register / log in','accountView()')+(currentUser?.role==='admin'?action('Admin · Customers','adminView()'):''))}
function story(){go('story')}
function historyView(){go('orders')}\nfunction accountView(){go('account')}\nfunction adminView(){go('admin')}
function tiles(){
 return '<section id=collection>'+[0,1,2,3,10,22,40].map(id=>`<a class=tile href="#shop/${products[id].category}">${img(id)}<span>${products[id].category}<i></i></span></a>`).join('')+'</section>'
}
function heart(id){
 return `<button class="heart" aria-label="Save ${products[id].name}" aria-pressed="${saved.includes(id)}" onclick="favorite(${id},this)"><svg><path d="M12 21L3 12C-3 4 7 0 12 7C17 0 27 4 21 12Z"/></svg></button>`
}
function favorite(id,btn){
 saved=saved.includes(id)?saved.filter(i=>i!==id):saved.concat(id)
 localStorage.saved=JSON.stringify(saved)
 btn.setAttribute('aria-pressed',saved.includes(id))
 if(location.hash==='#saved')route()
}
function cards(list){
 return '<div class=grid>'+list.map(p=>`<div class=card><a href="${href(p)}">${img(p.id)}<div>${p.name}</div><small>${p.color} · $${p.price}${p.sizes.some(s=>available(p.id,s))?'':' · Sold out'}</small></a>${heart(p.id)}</div>`).join('')+'</div>'
}
function catalog(kind,cat){
 const title=kind==='saved'?'Saved pieces':kind==='search'?'Search':cat||'All menswear'
 page.innerHTML=`<section class=wrap><h2>${title}</h2><div class=cats>${['All',...categories].map(c=>`<a class="${c===(cat||'All')?'chosen':''}" href="#shop${c==='All'?'':'/'+c}">${c}</a>`).join('')}</div>
 <div class=filter><input id=query type=search placeholder="Search by style or color" aria-label=Search><select id=size aria-label="Size"><option value="">All sizes</option>${[...new Set(products.filter(p=>!cat||p.category===cat).flatMap(p=>p.sizes))].map(s=>'<option>'+s+'</option>').join('')}</select><select id=sort aria-label="Sort by"><option>Featured</option><option>Price low to high</option><option>Price high to low</option></select></div><div id=results></div></section>`
 const query=$('#query'),size=$('#size'),sort=$('#sort')
 function update(){
 const list=products.filter(p=>(kind!=='saved'||saved.includes(p.id))&&(!cat||p.category===cat)&&(!size.value||available(p.id,size.value))&&[p.name,p.category,p.color].join(' ').toLowerCase().includes(query.value.toLowerCase().trim()))
 if(sort.selectedIndex)list.sort((a,b)=>(a.price-b.price)*(sort.selectedIndex===1?1:-1))
 $('#results').innerHTML=list.length?`<p>${list.length} ${list.length===1?'piece':'pieces'}</p>`+cards(list):'<p>No pieces found. <a class=link href="#shop">Browse all menswear</a></p>'
 }
 query.oninput=size.onchange=sort.onchange=update
 update();if(kind==='search')query.focus()
}
function product(p){
 const id=p.id
 const tip={Outerwear:'Layer over a fine knit and straight trousers.',Shirts:'Tuck into pleated trousers or wear open over a plain tee.',Tailoring:'Pair with a crisp poplin shirt and a polished Oxford.',Trousers:'Style with a tucked Oxford shirt and leather loafers.',Accessories:'Pair with tonal layers and neutral tailoring.',Knitwear:'Wear under a softly tailored jacket on cooler days.',Footwear:'Pair with trousers cut just above the shoe.'}
 page.innerHTML=`<section class=wrap><a href="#shop">Shop</a> / <a href="#shop/${p.category}">${p.category}</a><div class=detail><div class=photo>${img(id)}${heart(id)}</div><div><small>NORVEN &nbsp; / &nbsp; ${p.category}</small><h2>${p.name}</h2>$${p.price} USD<p>Color &nbsp; ${p.color}</p>Size ${p.category==='Footwear'?'(EU)':p.sizes[0]==='28'?'(inches)':''}<div class=sizes>${p.sizes.map(s=>`<button ${left(p,s)<=0?'disabled':''}>${s}</button>`).join('')}</div><button class=primary id=add disabled>${p.sizes.some(s=>left(p,s)>0)?'Select a size':'Unavailable'}</button><p>${tip[p.category]}</p><details><summary>Delivery & orders</summary><p>${hosted?'Standard US delivery included. Complete payment on Stripe.':'Preview only. Demo orders are free and will not ship.'} Order history is available on this browser.</p></details></div></div><h2>More ${p.category.toLowerCase()}</h2>${cards(products.filter(x=>x.category===p.category&&x.id!==id).slice(0,4))}</section>`
 const add=$('#add')
 for(const btn of document.querySelectorAll('.sizes button')){
 btn.onclick=()=>{
 $('.active')?.classList.remove('active');btn.classList.add('active')
 add.disabled=false;add.textContent='Add to bag  ·  $'+p.price
 add.onclick=()=>{
 const size=btn.textContent,line=bag.find(l=>l.id===id&&l.size===size)
 if(line)line.q++;else bag.push({id,size,q:1})
 save();product(p);cart()
 }}
 if(p.sizes.length===1)btn.click()
 }
}
let timer

function escapeText(value){return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function accountPage(){
 page.innerHTML='<section class=wrap><h2>'+(currentUser?'My account':'Your NORVEN account')+'</h2>'+(currentUser?'<p>Signed in as <strong>'+escapeText(currentUser.name)+'</strong><br>'+escapeText(currentUser.email)+'</p><button class=primary id=logout>Log out</button>'+(currentUser.role==='admin'?'<button class=primary id=admin>View customers</button>':''):'<div class=detail><form id=registerForm><h3>Create account</h3><label>Full name<input name=name required maxlength=100 autocomplete=name></label><label>Email<input name=email type=email required maxlength=200 autocomplete=email></label><label>Password<input name=password type=password required minlength=10 maxlength=128 autocomplete=new-password></label><button class=primary>Create account</button><p role=alert></p></form><form id=loginForm><h3>Already registered?</h3><label>Email<input name=email type=email required autocomplete=email></label><label>Password<input name=password type=password required autocomplete=current-password></label><button class=primary>Log in</button><p role=alert></p></form></div>')+'</section>'
 $('#logout')?.addEventListener('click',async()=>{await fetch('/api/logout',{method:'POST'});await refresh();route()})
 $('#admin')?.addEventListener('click',adminView)
 for(const [id,url] of [['registerForm','/api/register'],['loginForm','/api/login']]){
 const form=$('#'+id);if(!form)continue
 form.onsubmit=async e=>{
 e.preventDefault();const button=form.querySelector('button'),alert=form.querySelector('[role=alert]');button.disabled=true;alert.textContent=''
 try{const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.fromEntries(new FormData(form)))});const result=await response.json();if(!response.ok)throw Error(result);await refresh();accountPage()}
 catch(error){alert.textContent=String(error.message||error);button.disabled=false}
 }
 }
}
function adminPage(){
 if(currentUser?.role!=='admin'){page.innerHTML='<section class=wrap><h2>Administrator access required</h2><a class=link href="#account">Sign in</a></section>';return}
 page.innerHTML='<section class=wrap><h2>Registered customers</h2><p>Customer accounts visible to the store administrator.</p><div id=customerList>Loading customers…</div></section>'
 fetch('/api/admin/customers').then(async r=>{const data=await r.json();if(!r.ok)throw Error(data);$('#customerList').innerHTML=data.customers.length?'<div class=grid>'+data.customers.map(c=>'<div class=card><div><strong>'+escapeText(c.name)+'</strong></div><p>'+escapeText(c.email)+'</p><small>Joined '+new Date(c.createdAt).toLocaleDateString()+' · '+c.orderCount+' orders</small></div>').join('')+'</div>':'<p>No customers have registered yet.</p>'}).catch(e=>$('#customerList').textContent=e.message)
}

function route(){
 clearTimeout(timer)
 dlg.close()
 const [kind,key]=location.hash.slice(1).split('/')
 const p=products.find(x=>slug(x)===key)
 document.body.classList.toggle('inner',!!kind)
 document.title=(p?.name||key||kind||'Menswear')+' — NORVEN'
 if(!kind){page.innerHTML=tiles()+'<section class=wrap><h2>Seasonal selection</h2>'+cards([4,17,25,40].map(i=>products[i]))+'<a class=link href="#shop">Shop all menswear</a></section>';fit()}
 else if(kind==='categories')page.innerHTML='<h2 class=heading>Collections</h2>'+tiles()
 else if(kind==='account')accountPage()
 else if(kind==='admin')adminPage()
 else if(kind==='story')page.innerHTML='<section class=wrap><h2>Our Story</h2><img width="100%" src="/images/hero.webp" alt="Norven campaign"><p class=story>NORVEN builds a wardrobe around pieces that work together. Our first collection pairs the structure of a wool coat with soft knits, relaxed shirts and the clean lines of pleated trousers.</p><a class=link href="#shop">Explore the collection</a></section>'
 else if(kind==='product'&&p)product(p)
 else if(kind==='orders'||kind==='paid'){
 const paid=orders.find(o=>o.ref===key&&o.status==='paid')
 if(paid&&localStorage.payment===key){bag=[];save();localStorage.removeItem('payment')}
 page.innerHTML='<section class=wrap><h2>My orders</h2><p>Orders on this browser</p>'+orders.map(o=>`<hr>#${o.ref} · ${new Date(o.date).toLocaleDateString()} · $${o.total} · ${o.status}${o.url?'<a class=link href="'+o.url+'">Resume checkout</a>':''}${o.lines.map(l=>`<a class=line href="${href(products[l.id])}">${img(l.id)}${products[l.id].name} · ${l.size} × ${l.q}</a>`).join('')}`).join('')+'<a href="#shop" class=link>Continue shopping</a></section>'
 if(hosted&&orders.some(o=>o.status==='pending'))timer=setTimeout(()=>refresh().then(()=>{if(!dlg.open&&['#orders','#paid'].includes(location.hash.split('/')[0]))route()}),7000)
 }
 else catalog(kind,categories.includes(key)?key:null)
 window.scrollTo({top:0,behavior:'instant'})
}
refresh().then(()=>{onhashchange=route;route()}).catch(()=>show('Store unavailable',action('Try again','location.reload()')))
function save(){
 localStorage.bag=JSON.stringify(bag)
 $('#count').textContent=bag.reduce((n,l)=>n+l.q,0)||''
}
save()
function change(i,d){
 if((bag[i].q+=d)<=0)bag.splice(i,1)
 save();if(location.hash.startsWith("#product"))product(products.find(p=>href(p)===location.hash));cart()
}
const total=()=>bag.reduce((n,l)=>n+products[l.id].price*l.q,0)
function cart(){
 show('Shopping bag',bag.length?bag.map(({id,size,q},i)=>`<div class=line>${img(id)}<div>${products[id].name} · $${products[id].price*q}<br>Size ${size}<br><button aria-label="Decrease quantity" onclick="change(${i},-1)">−</button>${q}<button aria-label="Increase quantity" onclick="change(${i},1)" ${q>=available(id,size)?'disabled':''}>+</button><button onclick="change(${i},-20)">Remove</button></div></div>`).join('')+action('Checkout · $'+total(),'checkout()')+'<button class=link onclick="shop()">Continue shopping</button>':'Your bag is empty.'+action('Explore collection','shop()'))
}
async function checkout(){
 if(bag.some(l=>l.q>available(l.id,l.size)))return show('Stock changed','Please reduce the quantity or remove unavailable items.'+action('Review bag','cart()'))
 if(!hosted)return demo()
 const token=crypto.randomUUID()
 show('Secure checkout','Opening Stripe…')
 try{
 const res=await fetch('/api/orders',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({items:bag,token})})
 const data=await res.json()
 if(!res.ok||!data.url)throw Error()
 localStorage.payment=data.ref
 location.assign(data.url)
 }catch{await refresh();show('Checkout interrupted','Check your orders before retrying.'+action('My orders','historyView()'))}
}
function demo(){
 const token=crypto.randomUUID()
 show('Guest checkout',`<p>Demo checkout. Use fictional details. No payment or shipment will be made.</p><form><label>Full name<input required name=name maxlength=100></label><label>Email<input required type=email name=email maxlength=150></label><label>Delivery address<input required name=address maxlength=200></label>Standard delivery included<p>Total · $${total()} USD</p><button class=primary>Place demo order</button><p role=alert></p></form><button class=link onclick="cart()">Back to bag</button>`)
 $('form').onsubmit=async e=>{
 e.preventDefault()
 const form=e.target,button=form.querySelector('button')
 button.disabled=true
 try{
 const res=await fetch('/api/orders',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...Object.fromEntries(new FormData(form)),items:bag,token})})
 const data=await res.json()
 if(!res.ok){refresh();throw Error(data)}
 bag=[];save();orders.unshift(data);await refresh();route()
 show('Order confirmed','Demo order #'+data.ref+' · $'+data.total+action('View my orders','historyView()'))
 }catch(err){button.disabled=false;form.querySelector('p[role]').textContent=err.message}
 }
}
