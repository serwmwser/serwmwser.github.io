import fs from "node:fs";
import path from "node:path";
import type http from "node:http";
import Database from "better-sqlite3";
import { createHash } from "node:crypto";
import { mainOf } from "./social.js";

const FILE = process.env.SOCIAL_DB || "./data/social.db";
fs.mkdirSync(path.dirname(FILE), { recursive: true });
const db = new Database(FILE);
db.pragma("journal_mode = WAL");
db.pragma("busy_timeout = 3000");
db.exec(`
CREATE TABLE IF NOT EXISTS service_listings (
 id INTEGER PRIMARY KEY AUTOINCREMENT, owner TEXT NOT NULL, kind TEXT NOT NULL,
 category TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL, price REAL,
 currency TEXT NOT NULL DEFAULT 'USD', created INTEGER NOT NULL, updated INTEGER NOT NULL,
 status TEXT NOT NULL DEFAULT 'active'
);
CREATE INDEX IF NOT EXISTS service_listings_feed ON service_listings(status,kind,created);
CREATE INDEX IF NOT EXISTS service_listings_owner ON service_listings(owner,status);
CREATE TABLE IF NOT EXISTS service_offers (
 id INTEGER PRIMARY KEY AUTOINCREMENT, listing_id INTEGER NOT NULL, from_addr TEXT NOT NULL,
 message TEXT NOT NULL, price REAL, created INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'sent',
 UNIQUE(listing_id,from_addr)
);
CREATE TABLE IF NOT EXISTS service_orders (
 id INTEGER PRIMARY KEY AUTOINCREMENT, listing_id INTEGER NOT NULL, buyer TEXT NOT NULL,
 seller TEXT NOT NULL, buyer_wallet TEXT NOT NULL DEFAULT '', seller_wallet TEXT NOT NULL DEFAULT '', amount REAL NOT NULL, platform_fee REAL NOT NULL,
 currency TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'awaiting_payment', created INTEGER NOT NULL,
 deadline_days INTEGER NOT NULL DEFAULT 7, due_at INTEGER NOT NULL DEFAULT 0, work_deadline INTEGER NOT NULL DEFAULT 0,
 chain_order_id TEXT, fund_tx TEXT, submit_tx TEXT, dispute_tx TEXT, release_tx TEXT
);
CREATE TABLE IF NOT EXISTS service_messages (
 id INTEGER PRIMARY KEY AUTOINCREMENT, order_id INTEGER NOT NULL, sender TEXT NOT NULL,
 body TEXT NOT NULL, created INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS service_messages_order ON service_messages(order_id,id);
CREATE INDEX IF NOT EXISTS service_orders_listing ON service_orders(listing_id,created);
CREATE TABLE IF NOT EXISTS service_order_payments (tx TEXT PRIMARY KEY, order_id INTEGER NOT NULL UNIQUE, currency TEXT NOT NULL, amount REAL NOT NULL, created INTEGER NOT NULL);
`);
const listingColumns = db.prepare("PRAGMA table_info(service_listings)").all() as Array<{name:string}>;
for (const [name, def] of [["photos", "TEXT NOT NULL DEFAULT '[]'"], ["attachment", "TEXT NOT NULL DEFAULT ''"], ["resource_url", "TEXT NOT NULL DEFAULT ''"], ["video_url", "TEXT NOT NULL DEFAULT ''"], ["deadline_hours", "INTEGER NOT NULL DEFAULT 24"]] as const) {
 if (!listingColumns.some(x=>x.name===name)) db.exec("ALTER TABLE service_listings ADD COLUMN "+name+" "+def);
}
// Do not rewrite existing listings during module startup; validate USDC on new writes.
const orderColumns = db.prepare("PRAGMA table_info(service_orders)").all() as Array<{name:string}>;
if (!orderColumns.some(x=>x.name==="buyer_wallet")) db.exec("ALTER TABLE service_orders ADD COLUMN buyer_wallet TEXT NOT NULL DEFAULT ''");
if (!orderColumns.some(x=>x.name==="seller_wallet")) db.exec("ALTER TABLE service_orders ADD COLUMN seller_wallet TEXT NOT NULL DEFAULT ''");

if (!orderColumns.some(x=>x.name==="deadline_days")) db.exec("ALTER TABLE service_orders ADD COLUMN deadline_days INTEGER NOT NULL DEFAULT 7");
if (!orderColumns.some(x=>x.name==="deadline_hours")) db.exec("ALTER TABLE service_orders ADD COLUMN deadline_hours INTEGER NOT NULL DEFAULT 1");
if (!orderColumns.some(x=>x.name==="due_at")) db.exec("ALTER TABLE service_orders ADD COLUMN due_at INTEGER NOT NULL DEFAULT 0");
if (!orderColumns.some(x=>x.name==="work_deadline")) db.exec("ALTER TABLE service_orders ADD COLUMN work_deadline INTEGER NOT NULL DEFAULT 0");
for (const name of ["chain_order_id","fund_tx","submit_tx","dispute_tx","release_tx"]) if (!orderColumns.some(x=>x.name===name)) db.exec("ALTER TABLE service_orders ADD COLUMN "+name+" TEXT");

// Marketplace role resolution is read-only.
db.exec("CREATE UNIQUE INDEX IF NOT EXISTS service_orders_chain_id ON service_orders(chain_order_id) WHERE chain_order_id IS NOT NULL");
db.exec("CREATE UNIQUE INDEX IF NOT EXISTS service_orders_fund_tx ON service_orders(fund_tx) WHERE fund_tx IS NOT NULL");
db.exec("CREATE UNIQUE INDEX IF NOT EXISTS service_orders_submit_tx ON service_orders(submit_tx) WHERE submit_tx IS NOT NULL");
db.exec("CREATE UNIQUE INDEX IF NOT EXISTS service_orders_dispute_tx ON service_orders(dispute_tx) WHERE dispute_tx IS NOT NULL");
db.exec("CREATE UNIQUE INDEX IF NOT EXISTS service_orders_release_tx ON service_orders(release_tx) WHERE release_tx IS NOT NULL");


const clean = (v: unknown, n: number) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0,n);
const kinds = ["service","task"];
const mediaPath = (v:unknown, ext:string) => { const s=clean(v,100); return new RegExp("^/media/[a-f0-9]{20}\\.("+ext+")$").test(s) ? s : ""; };
const safeUrl = (v:unknown) => { const s=clean(v,500); try { const u=new URL(s); return u.protocol==="https:" ? u.toString() : ""; } catch { return ""; } };
type ServiceOrderAuthorize = (input:{chainOrderId:string;buyer:string;seller:string;amountUnits:string;deadline:number})=>Promise<string>;
let serviceOrderAuthorize:ServiceOrderAuthorize=async()=>{throw new Error("services_authorizer_unavailable");};
export function setServiceOrderAuthorizer(fn:ServiceOrderAuthorize){serviceOrderAuthorize=fn;}
type ServiceEscrowAction = "fund" | "submit" | "release" | "dispute";
type ServiceEscrowCheck = (input:{action:ServiceEscrowAction;tx:string;chainOrderId:string;buyer:string;seller:string;amountUnits:string;deadline:number})=>Promise<boolean>;
let serviceEscrowCheck:ServiceEscrowCheck=async()=>false;
export function setServiceEscrowVerifier(fn:ServiceEscrowCheck){serviceEscrowCheck=fn;}
type ServiceDisputeLookup=(input:{chainOrderId:string;deadline:number})=>Promise<string|null>;
let serviceDisputeLookup:ServiceDisputeLookup=async()=>null;
export function setServiceDisputeLookup(fn:ServiceDisputeLookup){serviceDisputeLookup=fn;}
type ServiceDisputeResolver = (input:{chainOrderId:string;amountUnits:string;buyer:string;seller:string;disputeTx:string})=>Promise<string>;
let serviceDisputeResolver:ServiceDisputeResolver=async()=>{throw new Error("services_dispute_resolver_unavailable");};
export function setServiceDisputeResolver(fn:ServiceDisputeResolver){serviceDisputeResolver=fn;}
const disputePayoutLocks=new Set<number>();
const chainIdForOrder=(id:number)=>"0x"+createHash("sha256").update("himeet-services-order:"+id).digest("hex");
const usdcUnits=(amount:number)=>BigInt(Math.round(amount*1_000_000)).toString();
const currencies = ["USDC"];
// Profile IDs are social identities; payment addresses come only from the verified wallet-link table.
const canonicalProfile = (profile:string):string => { const addr=String(profile||"").toLowerCase(); const row=db.prepare("SELECT main FROM login_links WHERE lower(alt)=?").get(addr) as {main:string}|undefined; return String(row?.main||addr).toLowerCase(); };
const paymentWalletOf = (profile:string):string => {
 const main=canonicalProfile(profile);
 const row=db.prepare("SELECT wallet FROM profile_payment_wallets WHERE lower(main)=?").get(main) as {wallet:string}|undefined;
 return row?.wallet?.toLowerCase() || "";
};
/** Исполнитель не платит: если отдельный кошелёк выплат не привязан, получателем escrow служит его основной адрес HiMeet. */
const payoutWalletOf = (profile:string):string => {
 const linked=paymentWalletOf(profile);
 if(linked)return linked;
 const main=canonicalProfile(profile);
 return /^0x[0-9a-f]{40}$/i.test(main)?main:"";
};
/** Derive effective buyer/seller roles without rewriting stored orders. */
const resolveOrderParties = (listingId:number, storedBuyer:string, storedSeller:string) => {
 const listing=db.prepare("SELECT l.kind,l.owner,(SELECT o.from_addr FROM service_offers o WHERE o.listing_id=l.id AND o.status='accepted' ORDER BY o.created DESC LIMIT 1) AS accepted_from FROM service_listings l WHERE l.id=?").get(listingId) as {kind:string;owner:string;accepted_from:string|null}|undefined;
 let buyer=String(storedBuyer||""), seller=String(storedSeller||"");
 if(listing?.kind==="service"){
  seller=listing.owner;
  buyer=listing.accepted_from || (storedBuyer.toLowerCase()===listing.owner.toLowerCase()?storedSeller:storedBuyer);
 } else if(listing?.kind==="task"){
  buyer=listing.owner;
  seller=listing.accepted_from || (storedSeller.toLowerCase()===listing.owner.toLowerCase()?storedBuyer:storedSeller);
 }
 return {buyer:canonicalProfile(buyer),seller:canonicalProfile(seller)};
};
function read(req: http.IncomingMessage): Promise<Record<string,unknown>> {
 return new Promise((resolve,reject)=>{let s="";req.on("data",(c:Buffer)=>{s+=c.toString();if(s.length>12000){reject(new Error("too_big"));req.destroy();}});req.on("end",()=>{try{resolve(JSON.parse(s||"{}"));}catch{reject(new Error("bad_json"));}});req.on("error",reject);});
}
export async function handleServices(req:http.IncomingMessage,res:http.ServerResponse,url:URL,viewer:string):Promise<boolean>{
 if(!url.pathname.startsWith("/api/services/")) return false;
 const actor=mainOf(String(viewer||"")).toLowerCase();
 const out=(code:number,data:unknown)=>{res.writeHead(code,{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"});res.end(JSON.stringify(data));return true;};
 const fail=(error:string,code=400)=>out(code,{ok:false,error});
 try{
  if(req.method==="GET" && url.pathname==="/api/services/list"){
   const kind=url.searchParams.get("kind")||"", q=clean(url.searchParams.get("q"),80).toLowerCase(), category=clean(url.searchParams.get("category"),50), owner=clean(url.searchParams.get("owner"),64).toLowerCase();
   const rows=db.prepare(`SELECT l.*,u.name,u.avatar FROM service_listings l LEFT JOIN users u ON u.addr=l.owner
    WHERE l.status='active' AND (@kind='' OR l.kind=@kind) AND (@cat='' OR l.category=@cat)
    AND (@q='' OR instr(lower(l.title||' '||l.body),@q)>0) AND (@owner='' OR lower(l.owner)=@owner) ORDER BY l.created DESC LIMIT 60`)
    .all({kind:kinds.includes(kind)?kind:"",cat:category,q,owner}) as any[];
   return out(200,{ok:true,items:rows.map(r=>({id:r.id,kind:r.kind,category:r.category,title:r.title,body:r.body,price:r.price,currency:r.currency,deadline_hours:Number(r.deadline_hours)||24,created:r.created,photos:JSON.parse(r.photos||"[]"),attachment:r.attachment||"",resourceUrl:r.resource_url||"",videoUrl:r.video_url||"",owner:{address:r.owner,name:r.name||"",avatar:r.avatar||""}}))});
  }
  if(req.method==="GET" && url.pathname==="/api/services/mine"){
   if(!actor)return fail("auth",401);
   // Read-only: effective roles are derived for the response only.
   const listings=db.prepare("SELECT * FROM service_listings WHERE lower(COALESCE((SELECT main FROM login_links WHERE lower(alt)=lower(service_listings.owner)),owner))=? ORDER BY created DESC LIMIT 100").all(actor).map((r:any)=>({...r,photos:JSON.parse(r.photos||"[]"),resourceUrl:r.resource_url||"",videoUrl:r.video_url||""}));
   const offers=db.prepare("SELECT o.*,l.title,l.deadline_hours AS listing_deadline_hours,u.name AS from_name,u.avatar AS from_avatar FROM service_offers o JOIN service_listings l ON l.id=o.listing_id LEFT JOIN users u ON lower(u.addr)=lower(o.from_addr) WHERE lower(COALESCE((SELECT main FROM login_links WHERE lower(alt)=lower(l.owner)),l.owner))=? ORDER BY o.created DESC LIMIT 100").all(actor);
   const rawOrders=db.prepare("SELECT o.*,l.title,l.category,l.kind AS listing_kind,l.body AS listing_body,l.price AS listing_price,l.currency AS listing_currency,l.photos AS listing_photos,l.attachment AS listing_attachment,l.resource_url AS listing_resource_url,l.video_url AS listing_video_url FROM service_orders o JOIN service_listings l ON l.id=o.listing_id ORDER BY o.created DESC LIMIT 1000").all() as any[];
   // Recover a dispute already opened on Polygon when the seller's browser lost its follow-up request.
   const candidates=rawOrders.filter((r:any)=>r.status==="in_progress"&&!r.submit_tx&&!r.dispute_tx&&r.chain_order_id&&Number(r.due_at)>0&&Date.now()>Number(r.due_at))
    .filter((r:any)=>{const parties=resolveOrderParties(Number(r.listing_id),r.buyer,r.seller);return parties.buyer===actor||parties.seller===actor;}).slice(0,10);
   for(const candidate of candidates){
    const orderId=Number(candidate.id);
    try{
     const evidence=db.prepare("SELECT id FROM service_messages WHERE order_id=? AND lower(sender)=lower(?) AND body LIKE 'HIMEET_ORDER_SUBMISSION:%' ORDER BY id DESC LIMIT 1").get(orderId,candidate.seller);
     if(!evidence)continue;
     const tx=String(await serviceDisputeLookup({chainOrderId:String(candidate.chain_order_id),deadline:Math.floor(Number(candidate.due_at)/1000)})||"").toLowerCase();
     if(!/^0x[0-9a-f]{64}$/.test(tx))continue;
     const verified=await serviceEscrowCheck({action:"dispute",tx,chainOrderId:String(candidate.chain_order_id),buyer:String(candidate.buyer_wallet),seller:String(candidate.seller_wallet),amountUnits:usdcUnits(Number(candidate.amount)),deadline:Math.floor(Number(candidate.due_at)/1000)});
     if(!verified)continue;
     db.prepare("UPDATE service_orders SET status='disputed',dispute_tx=? WHERE id=? AND status='in_progress' AND dispute_tx IS NULL AND submit_tx IS NULL").run(tx,orderId);
    }catch(error){
     console.warn("services dispute sync retry:",orderId,(error as Error).message);
     // No DB change on transient RPC failure; next /mine request retries.
    }
   }
   const refreshed=db.prepare("SELECT o.*,l.title,l.category,l.kind AS listing_kind,l.body AS listing_body,l.price AS listing_price,l.currency AS listing_currency,l.photos AS listing_photos,l.attachment AS listing_attachment,l.resource_url AS listing_resource_url,l.video_url AS listing_video_url FROM service_orders o JOIN service_listings l ON l.id=o.listing_id ORDER BY o.created DESC LIMIT 1000").all() as any[];
   const orders=refreshed.map((r:any)=>({...r,...resolveOrderParties(Number(r.listing_id),r.buyer,r.seller),listing_photos:JSON.parse(r.listing_photos||"[]")})).filter((r:any)=>r.buyer===actor||r.seller===actor).slice(0,100);
   return out(200,{ok:true,listings,offers,orders});
  }
  if(req.method==="GET" && url.pathname==="/api/services/chat"){
   if(!actor)return fail("auth",401);
   const orderId=Math.floor(Number(url.searchParams.get("orderId")));
   const order=db.prepare("SELECT listing_id,buyer,seller,status,fund_tx FROM service_orders WHERE id=?").get(orderId) as {listing_id:number;buyer:string;seller:string;status:string;fund_tx:string|null}|undefined;
   if(order){const parties=resolveOrderParties(order.listing_id,order.buyer,order.seller);order.buyer=parties.buyer;order.seller=parties.seller;}
   if(!order||(order.buyer!==actor&&order.seller!==actor))return fail("forbidden",403);
   if(!order.fund_tx||order.status==="awaiting_payment")return fail("chat_locked_until_payment",403);
   const messages=db.prepare("SELECT id,sender,body,created FROM service_messages WHERE order_id=? ORDER BY id ASC LIMIT 300").all(orderId);
   return out(200,{ok:true,messages});
  }
  if(req.method!=="POST")return fail("method",405);
  if(!actor)return fail("auth",401);
  const u=db.prepare("SELECT banned FROM users WHERE addr=?").get(actor) as {banned:number}|undefined;
  if(!u||u.banned)return fail("forbidden",403);
  const m=await read(req), now=Date.now();
  if(url.pathname==="/api/services/save"){
   const id=Math.floor(Number(m.id)||0),kind=String(m.kind),category=clean(m.category,50),title=clean(m.title,100),body=clean(m.body,3000),deadlineHours=Math.floor(Number(m.deadline_hours||24));
   const photos=Array.isArray(m.photos)?m.photos.slice(0,5).map((x:unknown)=>mediaPath(x,"jpg|png|webp")):[];
   if(photos.some((x:string)=>!x) || (Array.isArray(m.photos)&&m.photos.length>5))return fail("bad_photos");
   const attachment=m.attachment?mediaPath(m.attachment,"pdf"):"";
   if(m.attachment&&!attachment)return fail("bad_attachment");
   const resourceUrl=m.resourceUrl?safeUrl(m.resourceUrl):"";
   const videoUrl=m.videoUrl?safeUrl(m.videoUrl):"";
   if((m.resourceUrl&&!resourceUrl)||(m.videoUrl&&!videoUrl))return fail("bad_url");
   const price=m.price===null||m.price===""||m.price===undefined?null:Number(m.price),currency=clean(m.currency||"USD",6).toUpperCase();
   if(currency!=="USDC")return fail("currency_usdc_only");
   if(!kinds.includes(kind))return fail("kind");
   if(![1,3,6,12,24,48,72,120,168,336,504,720].includes(deadlineHours))return fail("deadline_hours");
   if(category.length<2||title.length<5||body.length<20)return fail("fields");
   if(price!==null&&(!Number.isFinite(price)||price<=0||price>1e9))return fail("price");
   if(/https?:\/\/|www\.|\+?\d[\d\s().-]{8,}|\w@\w/i.test(title+" "+body))return fail("contacts_not_allowed");
   if(id){
    const r=db.prepare("SELECT owner FROM service_listings WHERE id=?").get(id) as {owner:string}|undefined;
    if(!r||r.owner!==actor)return fail("not_found",404);
    db.prepare("UPDATE service_listings SET kind=?,category=?,title=?,body=?,price=?,currency=?,photos=?,attachment=?,resource_url=?,video_url=?,deadline_hours=?,updated=? WHERE id=?").run(kind,category,title,body,price,currency,JSON.stringify(photos),attachment,resourceUrl,videoUrl,deadlineHours,now,id);
    return out(200,{ok:true,id});
   }
   const r=db.prepare("INSERT INTO service_listings(owner,kind,category,title,body,price,currency,photos,attachment,resource_url,video_url,deadline_hours,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)").run(actor,kind,category,title,body,price,currency,JSON.stringify(photos),attachment,resourceUrl,videoUrl,deadlineHours,now,now);
   return out(200,{ok:true,id:Number(r.lastInsertRowid)});
  }
  if(url.pathname==="/api/services/offer"){
   const id=Math.floor(Number(m.listingId)),message=clean(m.message,1200),price=Number(m.price);
   const listing=db.prepare("SELECT owner,status FROM service_listings WHERE id=?").get(id) as {owner:string,status:string}|undefined;
   if(!listing||listing.status!=="active")return fail("not_found",404);
   if(listing.owner===actor)return fail("self_offer");
   if(message.length<10||!Number.isFinite(price)||price<=0)return fail("fields");
   db.prepare("INSERT INTO service_offers(listing_id,from_addr,message,price,created) VALUES(?,?,?,?,?) ON CONFLICT(listing_id,from_addr) DO UPDATE SET message=excluded.message,price=excluded.price,created=excluded.created,status='sent'").run(id,actor,message,price,now);
   return out(200,{ok:true});
  }
  if(url.pathname==="/api/services/order/authorization"){
   const orderId=Math.floor(Number(m.orderId));
   const o=db.prepare("SELECT listing_id,buyer,seller,amount,status,chain_order_id,deadline_hours,work_deadline,fund_tx FROM service_orders WHERE id=?").get(orderId) as any;
   if(!o)return fail("buyer_only",403);
   ({buyer:o.buyer,seller:o.seller}=resolveOrderParties(Number(o.listing_id),o.buyer,o.seller));
   if(o.buyer!==actor)return fail("buyer_only",403);
   if(o.status!=="awaiting_payment"||o.fund_tx||!o.chain_order_id)return fail("bad_order_state",409);
   const buyerWallet=paymentWalletOf(o.buyer),sellerWallet=payoutWalletOf(o.seller);
   if(!buyerWallet)return fail("buyer_payment_wallet_missing",409);
   if(!sellerWallet)return fail("seller_payment_wallet_missing",409);
   if(buyerWallet===sellerWallet)return fail("same_payment_wallet",409);
   // Deadline is fixed when authorization is first requested. Do not recalculate it
   // after the wallet prompt/transaction: that made a valid payment fail after 10 minutes.
   let workDeadline=Number(o.work_deadline)||0;
   if(!workDeadline||workDeadline<=Math.floor(Date.now()/1000)){
    workDeadline=Math.floor(Date.now()/1000)+Math.max(1,Number(o.deadline_hours)||24)*3600;
   }
   try{
    const authorization=await serviceOrderAuthorize({chainOrderId:o.chain_order_id,buyer:buyerWallet,seller:sellerWallet,amountUnits:usdcUnits(Number(o.amount)),deadline:workDeadline});
    if(!/^0x[0-9a-fA-F]{130}$/.test(authorization))return fail("authorization_unavailable",503);
    return out(200,{ok:true,authorization,workDeadline,buyerWallet,sellerWallet});
   }catch(e){return fail((e as Error).message==="services_admin_signer_mismatch"?"services_admin_signer_mismatch":"authorization_unavailable",503);}
  }
  if(url.pathname==="/api/services/order/pay-usdc"){
   const orderId=Math.floor(Number(m.orderId)),tx=clean(m.tx,100).toLowerCase(),workDeadline=Math.floor(Number(m.workDeadline));
   if(!/^0x[0-9a-f]{64}$/.test(tx))return fail("bad_tx");
   const o=db.prepare("SELECT listing_id,buyer,seller,amount,status,due_at,chain_order_id,work_deadline,fund_tx FROM service_orders WHERE id=?").get(orderId) as any;
   if(!o)return fail("buyer_only",403);
   ({buyer:o.buyer,seller:o.seller}=resolveOrderParties(Number(o.listing_id),o.buyer,o.seller));
   if(o.buyer!==actor)return fail("buyer_only",403);
   if(o.status!=="awaiting_payment"||o.fund_tx||!o.chain_order_id)return fail("bad_order_state",409);
   const buyerWallet=paymentWalletOf(o.buyer),sellerWallet=payoutWalletOf(o.seller);
   if(!buyerWallet)return fail("buyer_payment_wallet_missing",409);
   if(!sellerWallet)return fail("seller_payment_wallet_missing",409);
   let verified=false;
   // Compare with the deadline that was signed for this order, not a new
   // deadline based on the later payment-confirmation time.
   if(!Number.isSafeInteger(workDeadline)||workDeadline<=0)return fail("bad_work_deadline");
   if(Number(o.work_deadline)>0&&workDeadline!==Number(o.work_deadline))return fail("bad_work_deadline");
   try{verified=await serviceEscrowCheck({action:"fund",tx,chainOrderId:o.chain_order_id,buyer:buyerWallet,seller:sellerWallet,amountUnits:usdcUnits(Number(o.amount)),deadline:workDeadline});}catch{}
   if(!verified)return fail("payment_unverified",409);
   try{db.transaction(()=>{
    db.prepare("INSERT INTO service_order_payments(tx,order_id,currency,amount,created) VALUES(?,?,?,?,?)").run(tx,orderId,"USDC",Number(o.amount),now);
    const r=db.prepare("UPDATE service_orders SET status='paid',buyer_wallet=?,seller_wallet=?,fund_tx=?,work_deadline=?,due_at=? WHERE id=? AND status='awaiting_payment' AND fund_tx IS NULL").run(buyerWallet,sellerWallet,tx,workDeadline,workDeadline*1000,orderId);
    if(!r.changes)throw new Error("order_race");
   })();}catch{return fail("tx_used_or_order_changed",409);}
   return out(200,{ok:true,status:"paid",tx});
  }
  if(url.pathname==="/api/services/order/start" || url.pathname==="/api/services/order/submit" || url.pathname==="/api/services/order/complete"){
   const orderId=Math.floor(Number(m.orderId));
   const o=db.prepare("SELECT listing_id,buyer,seller,buyer_wallet,seller_wallet,status,amount,due_at,chain_order_id,submit_tx,release_tx FROM service_orders WHERE id=?").get(orderId) as any;
   if(o){const parties=resolveOrderParties(Number(o.listing_id),o.buyer,o.seller);o.buyer=parties.buyer;o.seller=parties.seller;}
   if(!o || (o.buyer!==actor&&o.seller!==actor))return fail("forbidden",403);
   if(url.pathname==="/api/services/order/start"){
    if(o.seller!==actor)return fail("seller_only",403);
    if(o.status!=="paid")return fail("payment_required",409);
    db.prepare("UPDATE service_orders SET status='in_progress' WHERE id=? AND status='paid'").run(orderId);
   } else if(url.pathname==="/api/services/order/submit"){
    if(o.seller!==actor)return fail("seller_only",403);
    if(o.status!=="in_progress"||o.submit_tx||!o.chain_order_id)return fail("bad_order_state",409);
    const tx=clean(m.tx,100).toLowerCase();if(!/^0x[0-9a-f]{64}$/.test(tx))return fail("bad_tx");
    let verified=false;try{verified=await serviceEscrowCheck({action:"submit",tx,chainOrderId:o.chain_order_id,buyer:o.buyer_wallet,seller:o.seller_wallet,amountUnits:usdcUnits(Number(o.amount)),deadline:Math.floor(Number(o.due_at)/1000)});}catch{}
    if(!verified)return fail("submission_unverified",409);
    const r=db.prepare("UPDATE service_orders SET status='submitted',submit_tx=? WHERE id=? AND status='in_progress' AND submit_tx IS NULL").run(tx,orderId);
    if(!r.changes)return fail("order_race",409);
   } else {
    if(o.buyer!==actor)return fail("buyer_only",403);
    if(o.status!=="submitted"||o.release_tx||!o.chain_order_id)return fail("bad_order_state",409);
    const tx=clean(m.tx,100).toLowerCase();if(!/^0x[0-9a-f]{64}$/.test(tx))return fail("bad_tx");
    let verified=false;try{verified=await serviceEscrowCheck({action:"release",tx,chainOrderId:o.chain_order_id,buyer:o.buyer_wallet,seller:o.seller_wallet,amountUnits:usdcUnits(Number(o.amount)),deadline:Math.floor(Number(o.due_at)/1000)});}catch{}
    if(!verified)return fail("release_unverified",409);
    const r=db.prepare("UPDATE service_orders SET status='completed',release_tx=? WHERE id=? AND status='submitted' AND release_tx IS NULL").run(tx,orderId);
    if(!r.changes)return fail("order_race",409);
    db.prepare("UPDATE service_listings SET status='completed',updated=? WHERE id=(SELECT listing_id FROM service_orders WHERE id=?)").run(now,orderId);
   }
   const updated=db.prepare("SELECT status FROM service_orders WHERE id=?").get(orderId) as {status:string};
   return out(200,{ok:true,status:updated.status});
  }
  if(url.pathname==="/api/services/order/dispute"){
   const orderId=Math.floor(Number(m.orderId));
   let tx=clean(m.tx,100).toLowerCase();
   if(tx&&!/^0x[0-9a-f]{64}$/.test(tx))return fail("bad_tx");
   const o=db.prepare("SELECT listing_id,buyer,seller,buyer_wallet,seller_wallet,amount,status,due_at,chain_order_id,submit_tx,dispute_tx FROM service_orders WHERE id=?").get(orderId) as any;
   if(!o)return fail("not_found",404);
   ({buyer:o.buyer,seller:o.seller}=resolveOrderParties(Number(o.listing_id),o.buyer,o.seller));
   if(o.seller!==actor)return fail("seller_only",403);
   if(o.submit_tx||!o.chain_order_id)return fail("bad_order_state",409);
   if(o.status==="disputed"&&o.dispute_tx){
    if(tx&&tx!==String(o.dispute_tx).toLowerCase())return fail("dispute_tx_conflict",409);
    return out(200,{ok:true,status:"disputed",tx:o.dispute_tx,alreadySynced:true});
   }
   if(o.status!=="in_progress"||o.dispute_tx)return fail("bad_order_state",409);
   if(!Number(o.due_at)||Date.now()<=Number(o.due_at))return fail("work_deadline_not_expired",409);
   const evidence=db.prepare("SELECT id FROM service_messages WHERE order_id=? AND lower(sender)=? AND body LIKE 'HIMEET_ORDER_SUBMISSION:%' ORDER BY id DESC LIMIT 1").get(orderId,actor);
   if(!evidence)return fail("submission_evidence_required",409);
   if(!tx){
    try{tx=String(await serviceDisputeLookup({chainOrderId:o.chain_order_id,deadline:Math.floor(Number(o.due_at)/1000)})||"").toLowerCase();}catch{}
   }
   if(!/^0x[0-9a-f]{64}$/.test(tx))return fail("dispute_tx_not_found",409);
   let verified=false;
   try{verified=await serviceEscrowCheck({action:"dispute",tx,chainOrderId:o.chain_order_id,buyer:o.buyer_wallet,seller:o.seller_wallet,amountUnits:usdcUnits(Number(o.amount)),deadline:Math.floor(Number(o.due_at)/1000)});}catch{}
   if(!verified)return fail("dispute_unverified",409);
   const r=db.prepare("UPDATE service_orders SET status='disputed',dispute_tx=? WHERE id=? AND status='in_progress' AND dispute_tx IS NULL").run(tx,orderId);
   if(!r.changes){
    const current=db.prepare("SELECT status,dispute_tx FROM service_orders WHERE id=?").get(orderId) as any;
    if(current?.status!=="disputed"||String(current.dispute_tx||"").toLowerCase()!==tx)return fail("order_race",409);
   }
   return out(200,{ok:true,status:"disputed",tx,reconciled:!m.tx});
  }
  if(url.pathname==="/api/services/order/dispute/confirm"){
   const orderId=Math.floor(Number(m.orderId));
   const o=db.prepare("SELECT listing_id,buyer,seller,buyer_wallet,seller_wallet,amount,status,chain_order_id,dispute_tx,release_tx FROM service_orders WHERE id=?").get(orderId) as any;
   if(!o)return fail("not_found",404);
   ({buyer:o.buyer,seller:o.seller}=resolveOrderParties(Number(o.listing_id),o.buyer,o.seller));
   if(o.buyer!==actor)return fail("buyer_only",403);
   if(o.status==="completed"&&o.release_tx)return out(200,{ok:true,status:"completed",tx:o.release_tx,alreadyCompleted:true});
   if(!["disputed","dispute_payout_pending"].includes(o.status)||!o.dispute_tx||!o.chain_order_id)return fail("bad_order_state",409);
   const evidence=db.prepare("SELECT id FROM service_messages WHERE order_id=? AND lower(sender)=? AND body LIKE 'HIMEET_ORDER_SUBMISSION:%' ORDER BY id DESC LIMIT 1").get(orderId,o.seller);
   if(!evidence)return fail("submission_evidence_required",409);
   if(disputePayoutLocks.has(orderId))return fail("payout_already_processing",409);
   // First confirmation atomically claims the payout. If a previous request
   // left the order pending after a timeout/restart, allow reconciliation retry.
   if(o.status==="disputed"){
    const claimed=db.prepare("UPDATE service_orders SET status='dispute_payout_pending' WHERE id=? AND status='disputed'").run(orderId);
    if(!claimed.changes)return fail("payout_already_processing",409);
   }
   disputePayoutLocks.add(orderId);
   try{
    const tx=await serviceDisputeResolver({chainOrderId:o.chain_order_id,amountUnits:usdcUnits(Number(o.amount)),buyer:o.buyer_wallet,seller:o.seller_wallet,disputeTx:o.dispute_tx});
    if(!/^0x[0-9a-f]{64}$/.test(tx))throw new Error("dispute_payout_unverified");
    const updated=db.prepare("UPDATE service_orders SET status='completed',release_tx=? WHERE id=? AND status='dispute_payout_pending' AND release_tx IS NULL").run(tx,orderId);
    if(!updated.changes){
     const current=db.prepare("SELECT status,release_tx FROM service_orders WHERE id=?").get(orderId) as any;
     if(current?.status!=="completed"||!current.release_tx)throw new Error("dispute_payout_record_conflict");
    }
    db.prepare("UPDATE service_listings SET status='completed',updated=? WHERE id=(SELECT listing_id FROM service_orders WHERE id=?)").run(now,orderId);
    return out(200,{ok:true,status:"completed",tx});
   }catch(e){
    // Keep the pending state: a transaction may already have reached Polygon.
    // The resolver is idempotent and reconciles an already-completed on-chain payout.
    return fail((e as Error).message==="services_admin_signer_mismatch"?"services_admin_signer_mismatch":"dispute_payout_pending",409);
   }finally{disputePayoutLocks.delete(orderId);}
  }
  if(url.pathname==="/api/services/message"){
   const orderId=Math.floor(Number(m.orderId)),body=clean(m.body,2000);
   const order=db.prepare("SELECT listing_id,buyer,seller,status,fund_tx FROM service_orders WHERE id=?").get(orderId) as {listing_id:number;buyer:string;seller:string;status:string;fund_tx:string|null}|undefined;
   if(order){const parties=resolveOrderParties(order.listing_id,order.buyer,order.seller);order.buyer=parties.buyer;order.seller=parties.seller;}
   if(!order||(order.buyer!==actor&&order.seller!==actor))return fail("forbidden",403);
   if(!order.fund_tx||order.status==="awaiting_payment")return fail("chat_locked_until_payment",403);
   if(order.status==="completed")return fail("chat_archived",409);
   if(body.length<1)return fail("empty_message");
   const r=db.prepare("INSERT INTO service_messages(order_id,sender,body,created) VALUES(?,?,?,?)").run(orderId,actor,body,now);
   return out(200,{ok:true,id:Number(r.lastInsertRowid),created:now});
  }
  if(url.pathname==="/api/services/buy"){
   const listingId=Math.floor(Number(m.listingId));
   const listing=db.prepare("SELECT id,owner,kind,title,price,currency,status,deadline_hours FROM service_listings WHERE id=?").get(listingId) as any;
   const deadlineHours=Number(listing?.deadline_hours)||24;
   if(!listing||listing.status!=="active"||listing.kind!=="service")return fail("service_unavailable",404);
   if(listing.owner===actor)return fail("self_purchase",403);
   const amount=Number(listing.price);
   if(!Number.isFinite(amount)||amount<=0||listing.currency!=="USDC")return fail("service_price_required",409);
   const fee=Math.round(amount*0.10*100)/100;
   const created=db.transaction(()=>{
    const r=db.prepare("INSERT INTO service_orders(listing_id,buyer,seller,amount,platform_fee,currency,status,created,deadline_days,deadline_hours,due_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)")
     .run(listingId,actor,listing.owner,amount,fee,"USDC","awaiting_payment",now,Math.ceil(deadlineHours/24),deadlineHours,0);
    const orderId=Number(r.lastInsertRowid),chainOrderId=chainIdForOrder(orderId);
    db.prepare("UPDATE service_orders SET chain_order_id=? WHERE id=?").run(chainOrderId,orderId);
    return {orderId,chainOrderId};
   })();
   return out(200,{ok:true,...created,amount,platformFee:fee,sellerReceives:Math.round((amount-fee)*100)/100,currency:"USDC",deadlineHours,dueAt:0,paymentStatus:"ready"});
  }
  if(url.pathname==="/api/services/order"){
   const offerId=Math.floor(Number(m.offerId));
   const row=db.prepare("SELECT o.*,l.owner,l.kind AS listing_kind,l.status AS listing_status,l.currency,l.deadline_hours FROM service_offers o JOIN service_listings l ON l.id=o.listing_id WHERE o.id=?").get(offerId) as any;
   const deadlineHours=Number(row?.deadline_hours)||24;
   if(!row||row.owner!==actor||row.listing_status!=="active")return fail("not_found",404);
   if(row.status!=="sent")return fail("offer_state");
   const amount=Number(row.price),fee=Math.round(amount*0.10*100)/100;
   if(!Number.isFinite(amount)||amount<=0||!currencies.includes(row.currency))return fail("bad_amount");
   const create=db.transaction(()=>{
    const current=db.prepare("SELECT status FROM service_listings WHERE id=?").get(row.listing_id) as {status:string}|undefined;
    const pending=db.prepare("SELECT status FROM service_offers WHERE id=?").get(offerId) as {status:string}|undefined;
    if(!current||current.status!=="active"||!pending||pending.status!=="sent")return null;
    const r=db.prepare("INSERT INTO service_orders(listing_id,buyer,seller,amount,platform_fee,currency,status,created,deadline_days,deadline_hours,due_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)").run(row.listing_id,row.listing_kind==="task"?row.owner:row.from_addr,row.listing_kind==="task"?row.from_addr:row.owner,amount,fee,row.currency,"awaiting_payment",now,Math.ceil(deadlineHours/24),deadlineHours,0);
    const orderId=Number(r.lastInsertRowid),chainOrderId=chainIdForOrder(orderId);
    db.prepare("UPDATE service_orders SET chain_order_id=? WHERE id=?").run(chainOrderId,orderId);
    db.prepare("UPDATE service_listings SET status='in_progress',updated=? WHERE id=?").run(now,row.listing_id);
    db.prepare("UPDATE service_offers SET status=CASE WHEN id=? THEN 'accepted' ELSE 'closed' END WHERE listing_id=? AND status='sent'").run(offerId,row.listing_id);
    return {orderId,chainOrderId};
   });
   const created=create();
   if(!created)return fail("already_assigned",409);
   const {orderId,chainOrderId}=created;
   return out(200,{ok:true,orderId,chainOrderId,buyer:row.listing_kind==="task"?row.owner:row.from_addr,seller:row.listing_kind==="task"?row.from_addr:row.owner,amount,platformFee:fee,sellerReceives:Math.round((amount-fee)*100)/100,currency:row.currency,deadlineHours,dueAt:0,paymentStatus:"ready"});
  }
  return fail("not_found",404);
 }catch(e){return fail((e as Error).message==="too_big"?"too_big":"server_error",500);}
}
