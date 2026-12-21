// Heartside Stitch — Square PRODUCTION payment Worker.
// Do NOT deploy this with sandbox credentials, and do NOT paste tokens
// into this file, the frontend, or chat. Set SQUARE_ACCESS_TOKEN as a
// Cloudflare Worker secret, and SQUARE_LOCATION_ID as a variable/secret.
// Launch scope: $24.99 tees and $48.99 crewnecks (59 icon/city designs;
// outlines are tee-only), sizes S/M/L/XL, $8.85 flat shipping per order,
// no sales tax, email via Square receipts + seller notifications and an
// optional EMAIL_WEBHOOK_URL order-summary hook. Database order storage
// is deferred; the returned orderRecord is structured so it can be saved
// to Cloudflare D1 later without changing the frontend.
const PRODUCTS = new Set(['North Carolina Cardinal Embroidered Tee','Raleigh Acorn Embroidered Tee','Outer Banks Lighthouse Embroidered Tee','Durham Bull Embroidered Tee','Denver Blucifer Embroidered Tee','San Francisco Golden Gate Embroidered Tee','Hot Dog Embroidered Tee','Charleston Bridge Embroidered Tee','Charlotte Crown Embroidered Tee','Carolina Black Panther Embroidered Tee','Carolina Panther Embroidered Tee','Philadelphia Bald Eagle Embroidered Tee','Philadelphia Eagle Embroidered Tee','Miami Dolphin Embroidered Tee','Chicago Bear Embroidered Tee','Buffalo Bison Embroidered Tee','Buffalo Bill Embroidered Tee','Baltimore Raven Embroidered Tee','Atlanta Falcon Embroidered Tee','Detroit Lion Embroidered Tee','Cincinnati Tiger Embroidered Tee','Cincinnati Bengal Embroidered Tee','Arizona Cardinal Embroidered Tee','Cleveland Bulldog Embroidered Tee','Cleveland Brown Embroidered Tee','Dallas Cowboy Embroidered Tee','Denver Horse Embroidered Tee','Denver Bronco Embroidered Tee','Green Bay Cheese Wedge Embroidered Tee','Green Bay Packer Embroidered Tee','Houston Longhorn Embroidered Tee','Houston Texan Embroidered Tee','Indianapolis Colt Embroidered Tee','Jacksonville Jaguar Embroidered Tee','Kansas City Arrowhead Embroidered Tee','Kansas City Chief Embroidered Tee','Los Angeles Lightning Bolt Embroidered Tee','Los Angeles Charger Embroidered Tee','Los Angeles Ram Embroidered Tee','Las Vegas Pirate Embroidered Tee','Las Vegas Raider Embroidered Tee','Minnesota Viking Ship Embroidered Tee','Minnesota Viking Embroidered Tee','New England Lantern Embroidered Tee','New England Patriot Embroidered Tee','New Orleans Fleur-de-Lis Embroidered Tee','New Orleans Saint Embroidered Tee','New York Skyline Embroidered Tee','New York Giant Embroidered Tee','New York Jet Plane Embroidered Tee','New York Jet Embroidered Tee','Pittsburgh Steel Beam Embroidered Tee','Pittsburgh Steeler Embroidered Tee','San Francisco Gold Pan Embroidered Tee','San Francisco 49er Embroidered Tee','Seattle Osprey Embroidered Tee','Seattle Seahawk Embroidered Tee','Tampa Bay Pirate Ship Embroidered Tee','Tampa Bay Buccaneer Embroidered Tee','Tennessee Three Stars Embroidered Tee','Tennessee Titan Embroidered Tee','Washington Monument Embroidered Tee','Washington Commander Embroidered Tee','Las Vegas Dice Embroidered Tee','New York Statue of Liberty Embroidered Tee','Maryland Blue Crab Embroidered Tee','Georgia Peach Embroidered Tee','Alabama Yellowhammer Tee','Alaska Grizzly Bear Tee','Arizona Saguaro Cactus Tee','Arkansas Diamond Tee','California Golden Poppy Tee','Colorado Rocky Mountain Tee','Connecticut Charter Oak Tee','Delaware Blue Hen Tee','Florida Orange Tee','Hawaii Hibiscus Tee','Idaho Potato Tee','Illinois Bean Tee','Indiana Checkered Flag Tee','Iowa Corn Tee','Kansas Sunflower Tee','Kentucky Racing Horse Tee','Louisiana Fleur-de-lis Tee','Maine Lobster Tee','Massachusetts Lighthouse Tee','Michigan Great Lakes Tee','Minnesota Loon Tee','Mississippi Magnolia Tee','Missouri Gateway Arch Tee','Montana Bison Tee','Nebraska Sandhill Crane Tee','Nevada Silver Star Tee','New Hampshire Old Man Tee','New Jersey Goldfinch Tee','New Mexico Zia Sun Tee','North Dakota Wheat Sheaf Tee','Ohio Buckeye Tee','Oklahoma Oil Rig Tee','Oregon Douglas Fir Tee','Pennsylvania Liberty Bell Tee','Rhode Island Anchor Tee','South Carolina Palmetto Tee','South Dakota Rushmore Tee','Tennessee Guitar Tee','Texas Longhorn Tee','Utah Beehive Tee','Vermont Maple Leaf Tee','Virginia Dogwood Tee','Washington Rainier Tee','West Virginia Ridge Tee','Wisconsin Cheese Tee','Wyoming Bucking Horse Tee','Alabama State Outline Embroidered Tee','Alaska State Outline Embroidered Tee','Arizona State Outline Embroidered Tee','Arkansas State Outline Embroidered Tee','California State Outline Embroidered Tee','Colorado State Outline Embroidered Tee','Connecticut State Outline Embroidered Tee','Delaware State Outline Embroidered Tee','Florida State Outline Embroidered Tee','Georgia State Outline Embroidered Tee','Hawaii State Outline Embroidered Tee','Idaho State Outline Embroidered Tee','Illinois State Outline Embroidered Tee','Indiana State Outline Embroidered Tee','Iowa State Outline Embroidered Tee','Kansas State Outline Embroidered Tee','Kentucky State Outline Embroidered Tee','Louisiana State Outline Embroidered Tee','Maine State Outline Embroidered Tee','Maryland State Outline Embroidered Tee','Massachusetts State Outline Embroidered Tee','Michigan State Outline Embroidered Tee','Minnesota State Outline Embroidered Tee','Mississippi State Outline Embroidered Tee','Missouri State Outline Embroidered Tee','Montana State Outline Embroidered Tee','Nebraska State Outline Embroidered Tee','Nevada State Outline Embroidered Tee','New Hampshire State Outline Embroidered Tee','New Jersey State Outline Embroidered Tee','New Mexico State Outline Embroidered Tee','New York State Outline Embroidered Tee','North Carolina State Outline Embroidered Tee','North Dakota State Outline Embroidered Tee','Ohio State Outline Embroidered Tee','Oklahoma State Outline Embroidered Tee','Oregon State Outline Embroidered Tee','Pennsylvania State Outline Embroidered Tee','Rhode Island State Outline Embroidered Tee','South Carolina State Outline Embroidered Tee','South Dakota State Outline Embroidered Tee','Tennessee State Outline Embroidered Tee','Texas State Outline Embroidered Tee','Utah State Outline Embroidered Tee','Vermont State Outline Embroidered Tee','Virginia State Outline Embroidered Tee','Washington State Outline Embroidered Tee','West Virginia State Outline Embroidered Tee','Wisconsin State Outline Embroidered Tee','Wyoming State Outline Embroidered Tee']);
const CREWNECK_PRODUCTS = new Set([...PRODUCTS].filter(n=>!n.includes('State Outline')));
const SIZES = new Set(['S','M','L','XL']);
const COLORS = new Set(['True Navy','Midnight','Navy','Denim','Sapphire','Royal Caribe','Blue Jean','Mystic Blue','Carolina Blue','Jade Dome','Royal','Emerald','Moss','Island Green','Forest','Crimson','Red','Brick','Wine','Berry','Maroon','Purple','Terracotta','Yam','Burnt Orange','Paprika','Black','Pepper','Graphite','Espresso','Dark Chocolate','Cream','Sand','Cherry Red','Antique Cherry Red','White','Fan Dark Green','Charcoal','Military Green','Indigo Blue','Garnet','Carolina Blue','Jade Dome']);
const UNIT_PRICE_CENTS = 2499;
const CREWNECK_PRICE_CENTS = 4899;
const SHIPPING_CENTS = 885;
const TAX_CENTS = 0;
const ALLOWED_ORIGINS = new Set(['https://heartsidestitch.com','https://www.heartsidestitch.com']);
const corsHeaders = (origin) => ({'Access-Control-Allow-Origin': ALLOWED_ORIGINS.has(origin) ? origin : 'https://heartsidestitch.com','Access-Control-Allow-Methods':'POST, OPTIONS, GET','Access-Control-Allow-Headers':'Content-Type','Vary':'Origin','Content-Type':'application/json','Cache-Control':'no-store'});
const headers = corsHeaders('https://heartsidestitch.com');
const json = (data,status=200) => new Response(JSON.stringify(data),{status,headers});
const isEmail = (s) => typeof s === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
export default {
 async fetch(request,env){
  const origin=request.headers.get('Origin');
  const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:corsHeaders(origin)});
  if(origin && !ALLOWED_ORIGINS.has(origin)) return json({error:'Origin not allowed'},403);
  const url=new URL(request.url);
  if(request.method==='OPTIONS') return new Response(null,{status:204,headers:corsHeaders(origin)});
  if(url.pathname==='/health' && request.method==='GET') return json({status:'ok',environment:'production'});
  if(url.pathname!=='/api/payment' || request.method!=='POST') return json({error:'Not found'},404);
  if(!env.SQUARE_ACCESS_TOKEN || !env.SQUARE_LOCATION_ID) return json({error:'Production backend not configured'},503);
  let body;
  try {body=await request.json()}catch{return json({error:'Invalid JSON'},400)}
  const items=body.items;
  if(!Array.isArray(items)||items.length===0||items.length>20) return json({error:'Invalid cart'},400);
  let count=0;
  for(const item of items){
   if(!PRODUCTS.has(item.name)||!SIZES.has(item.size)||!Number.isInteger(item.quantity)||item.quantity<1||item.quantity>10) return json({error:'Invalid item'},400);
   if(item.color!==undefined&&(typeof item.color!=='string'||!COLORS.has(item.color))) return json({error:'Invalid item'},400);
   const garment=(item.garment===undefined||item.garment===null)?'tee':item.garment;
   if(garment!=='tee'&&garment!=='crewneck') return json({error:'Invalid item'},400);
   if(garment==='crewneck'&&!CREWNECK_PRODUCTS.has(item.name)) return json({error:'Invalid item'},400);
   count+=item.quantity;
  }
  if(count>20) return json({error:'Cart too large'},400);
  if(typeof body.sourceId!=='string'||body.sourceId.length<5||body.sourceId.length>512) return json({error:'Invalid payment token'},400);
  if(typeof body.idempotencyKey!=='string'||!/^[a-f0-9-]{36}$/.test(body.idempotencyKey)) return json({error:'Invalid request ID'},400);
  const buyer=body.buyer||{};
  if(typeof buyer.fullName!=='string'||buyer.fullName.trim().length<1||buyer.fullName.length>100) return json({error:'Invalid buyer name'},400);
  if(!isEmail(buyer.email)) return json({error:'Invalid buyer email'},400);
  if(typeof buyer.address1!=='string'||buyer.address1.trim().length<1||buyer.address1.length>120) return json({error:'Invalid shipping address'},400);
  if(typeof buyer.city!=='string'||buyer.city.trim().length<1||buyer.city.length>80) return json({error:'Invalid shipping city'},400);
  if(typeof buyer.state!=='string'||!/^[A-Za-z]{2}$/.test(buyer.state)) return json({error:'Invalid shipping state'},400);
  if(typeof buyer.postalCode!=='string'||!/^[0-9]{5}(-[0-9]{4})?$/.test(buyer.postalCode)) return json({error:'Invalid ZIP code'},400);
  const normalizedItems=items.map(i=>({...i,garment:i.garment==='crewneck'?'crewneck':'tee'}));
  const merchandiseCents=normalizedItems.reduce((sum,i)=>sum+i.quantity*(i.garment==='crewneck'?CREWNECK_PRICE_CENTS:UNIT_PRICE_CENTS),0);
  const promoCode=typeof body.promoCode==='string'?body.promoCode.trim().toUpperCase():'';
  const discountCents=promoCode==='HEART10'?Math.round(merchandiseCents*0.10):0;
  const amount=merchandiseCents-discountCents+SHIPPING_CENTS+TAX_CENTS;
  const result=await fetch('https://connect.squareup.com/v2/payments',{
   method:'POST',headers:{'Authorization':'Bearer '+env.SQUARE_ACCESS_TOKEN,'Content-Type':'application/json','Square-Version':'2026-09-16'},
   body:JSON.stringify({source_id:body.sourceId,idempotency_key:body.idempotencyKey,location_id:env.SQUARE_LOCATION_ID,amount_money:{amount,currency:'USD'},autocomplete:true,buyer_email_address:buyer.email,note:'Heartside Stitch: '+normalizedItems.map(i=>i.quantity+'x '+i.name+' '+i.size+(i.color?' '+i.color:'')+(i.garment==='crewneck'?' Crewneck':'')).join('; ').slice(0,400)})
  });
  const response=await result.json().catch(function(){return{}});
  if(!result.ok) return json({error:'Square payment failed',details:(response.errors||[]).map(e=>({code:e.code,category:e.category,field:e.field||null,detail:typeof e.detail==='string'?e.detail.slice(0,300).replace(/(?:Bearer\s+)?(?:EAAA|sq0atp-|cnon:)[^\s,;]+/gi,'[redacted]'):null}))},502);
  const payment=response.payment;
  if(!payment?.id || !payment?.status) return json({error:'Square returned an incomplete payment response'},502);
  const orderRecord={id:crypto.randomUUID(),squarePaymentId:payment.id,environment:'production',paymentStatus:payment.status,fulfillmentStatus:'pending',items:normalizedItems,merchandiseCents,discountCents,promoCode:discountCents?promoCode:null,shippingCents:SHIPPING_CENTS,taxCents:TAX_CENTS,totalCents:amount,buyer:{fullName:buyer.fullName,email:buyer.email,address1:buyer.address1,address2:buyer.address2||'',city:buyer.city,state:buyer.state.toUpperCase(),postalCode:buyer.postalCode},createdAt:new Date().toISOString()};
  let emailStatus='not_configured';
  if(env.EMAIL_WEBHOOK_URL && payment.status==='COMPLETED'){
   try{
    const money=(c)=>'$'+(c/100).toFixed(2);
    const itemLines=orderRecord.items.map(i=>i.quantity+' × '+i.name+' — Size '+i.size+(i.color?', '+i.color:'')+(i.garment==='crewneck'?', Crewneck sweatshirt':', Tee'));
    const summaryText=['New Heartside Stitch order','Order reference: '+payment.id,'Buyer: '+buyer.fullName+' <'+buyer.email+'>','Ship to: '+buyer.address1+(buyer.address2?', '+buyer.address2:'')+', '+buyer.city+', '+buyer.state.toUpperCase()+' '+buyer.postalCode,'','Items:',...itemLines,'','Merchandise: '+money(merchandiseCents)+(discountCents?'  Discount ('+promoCode+'): −'+money(discountCents):''),'Shipping: '+money(SHIPPING_CENTS),'Total charged: '+money(amount)].join('\n');
    const buyerConfirmation={to:buyer.email,subject:'Your Heartside Stitch order is confirmed — '+payment.id,template:'order-confirmation',fields:{firstName:(buyer.fullName||'').split(' ')[0]||'there',orderReference:payment.id,itemLines,merchandise:money(merchandiseCents),discount:discountCents?money(discountCents):null,promoCode:discountCents?promoCode:null,shipping:money(SHIPPING_CENTS),total:money(amount),shipName:buyer.fullName,shipAddress:buyer.address1+(buyer.address2?', '+buyer.address2:'')+', '+buyer.city+', '+buyer.state.toUpperCase()+' '+buyer.postalCode,timeline:'Made to order — please allow 7–10 business days for your order to be made, plus transit time for delivery.',contactEmail:'heartsidestitch@gmail.com',shippingUrl:'https://heartsidestitch.com/shipping.html',returnsUrl:'https://heartsidestitch.com/returns.html'}};
    const r=await fetch(env.EMAIL_WEBHOOK_URL,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({subject:'Heartside Stitch order '+payment.id,summaryText,buyerConfirmation,order:orderRecord})});
    emailStatus=r.ok?'sent':'failed';
   }catch{emailStatus='failed'}
  }
  return json({status:payment.status,paymentId:payment.id,amountCents:amount,merchandiseCents,discountCents,promoCode:discountCents?promoCode:null,shippingCents:SHIPPING_CENTS,taxCents:TAX_CENTS,environment:'production',orderRecord,emailStatus});
 }
};
