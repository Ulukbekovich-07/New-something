const rows=`Outerwear
Chester Wool Coat|Charcoal|590
Shirts
Riviera Linen Shirt|Ivory|160
Trousers
Pleated Wool Trousers|Graphite|245
Accessories
Leather Weekender|Chestnut|480
Outerwear
Milano Long Coat|Camel|645
Admiral Peacoat|Navy|485
Windsor Field Jacket|Olive|335
Como Suede Bomber|Espresso|525
Kensington Trench|Sand|540
Huntington Quilted Jacket|Walnut|315
Tailoring
Club Blazer|Midnight|425
Ascot Tweed Blazer|Tobacco|465
Double Breasted Blazer|Slate|490
Opera Dinner Jacket|Ivory|575
Estate Check Blazer|Chestnut|435
Satin Lapel Tuxedo Jacket|Black|620
Shirts
Mayfair Oxford Shirt|Sky|135
Portofino Stripe Shirt|Blue Stripe|145
Capri Linen Shirt|Navy|155
Verona Resort Shirt|Sage|140
Palma Short Sleeve Shirt|Sand|125
Poplin Dress Shirt|White|160
Knitwear
Cable Crewneck|Cream|245
Alpine Rollneck|Midnight|235
Merino Cardigan|Grey|195
Cortina Half Zip|Camel|260
Ribbed Knit Polo|Mocha|165
Highland Sweater|Forest|185
Trousers
Amalfi Pleated Trousers|Cream|215
Regent Dress Trousers|Navy|225
Weekend Chinos|Sand|155
Corduroy Trousers|Chocolate|185
Opera Dress Trousers|Black|235
Country Chinos|Olive|165
Straight Denim|Indigo|175
Relaxed Denim|Light Wash|165
Riviera Denim|White|185
Vintage Denim|Charcoal|195
Linen Shorts|Oat|115
Harbour Shorts|Navy|120
Footwear
Penny Loafers|Cognac|295
Tassel Loafers|Black|315
Suede Loafers|Sand|285
Oxford Shoes|Black|335
Lace Up Boots|Walnut|375
Court Sneakers|White|210
Accessories
Silk Tie|Midnight|85
Brass Buckle Belt|Chestnut|135
Riviera Sunglasses|Tortoise|195
Fringed Scarf|Ivory|145
Executive Briefcase|Black|595
Slim Bifold Wallet|Cognac|115`
let category
export const products=[]
for(const row of rows.split('\n')){
 if(!row.includes('|')){category=row;continue}
 const [name,color,price]=row.split('|')
 const sizes=category==='Footwear'?['39','40','41','42','43','44','45']:category==='Trousers'||name.includes('Belt')?['28','30','32','34','36']:category==='Accessories'?['One size']:['S','M','L','XL']
 products.push({id:products.length,category,name,color,price:+price,sizes})
}
