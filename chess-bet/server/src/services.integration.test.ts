import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import Database from "better-sqlite3";

test("service offer acceptance retry returns the exact buyer/seller order", async () => {
  const dir = mkdtempSync(path.join(tmpdir(), "himeet-services-"));
  const file = path.join(dir, "social.db");
  process.env.SOCIAL_DB = file;
  process.env.SOCIAL_KEY_FILE = path.join(dir, "keys", "social.key");
  mkdirSync(path.dirname(process.env.SOCIAL_KEY_FILE), { recursive: true });
  const { handleServices, setServiceOrderAuthorizer, setServiceEscrowVerifier } = await import("./services.js");
  setServiceOrderAuthorizer(async () => "0x" + "1".repeat(130));
  const db = new Database(file);
  const owner = "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
  const buyer = "0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";
  const otherBuyer = "0xcccccccccccccccccccccccccccccccccccccccc";
  for (const [addr, name] of [[owner, "owner-test"], [buyer, "buyer-test"], [otherBuyer, "other-test"]]) {
    db.prepare("INSERT INTO users(addr,name,created) VALUES(?,?,?)").run(addr, name, Date.now());
  }
  // Test actors represent profiles that completed wallet-signature verification.
  for (const addr of [owner, buyer, otherBuyer]) {
    db.prepare("INSERT INTO crypto_profiles(addr,verified_at) VALUES(?,?)").run(addr, Date.now());
  }

  async function post(url: string, actor: string, body: Record<string, unknown>) {
    const req = Readable.from([Buffer.from(JSON.stringify(body))]) as any;
    req.method = "POST";
    const response: any = {
      statusCode: 0,
      payload: undefined,
      writeHead(code: number) { this.statusCode = code; },
      end(value: string) { this.payload = JSON.parse(value); }
    };
    await handleServices(req, response, new URL("https://api.himeet.online" + url), actor);
    return { status: response.statusCode, body: response.payload };
  }

  const listing = await post("/api/services/save", owner, {
    kind: "service", category: "Development", title: "Integration test service",
    body: "A sufficiently long service description for integration testing.",
    price: 5, currency: "USDC", deadline_hours: 24
  });
  assert.equal(listing.status, 200);
  const listingId = listing.body.id;

  const offer = await post("/api/services/offer", buyer, {
    listingId, message: "I would like to purchase this service.", price: 5
  });
  assert.equal(offer.status, 200);
  const offerRow = db.prepare("SELECT id FROM service_offers WHERE listing_id=? AND from_addr=?").get(listingId, buyer) as { id: number } | undefined;
  assert.ok(offerRow);
  const offerId = Number(offerRow.id);

  const accepted = await post("/api/services/order", owner, { offerId });
  assert.equal(accepted.status, 200);
  assert.equal(accepted.body.buyer, buyer);
  assert.equal(accepted.body.seller, owner);
  const firstOrderId = accepted.body.orderId;

  // A native verified crypto profile must be usable as its own payment wallet.
  const authorization = await post("/api/services/order/authorization", buyer, { orderId: firstOrderId });
  assert.equal(authorization.status, 200);
  assert.equal(authorization.body.buyerWallet, buyer);
  assert.equal(authorization.body.sellerWallet, owner);
  assert.equal(typeof authorization.body.workDeadline, "number");
  assert.match(authorization.body.authorization, /^0x[0-9a-f]{130}$/);

  // Google/Telegram-style profiles must resolve the separately signed payment wallets.
  const linkedBuyerWallet = "0xdddddddddddddddddddddddddddddddddddddddd";
  const linkedSellerWallet = "0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee";
  db.exec("CREATE TABLE IF NOT EXISTS profile_payment_wallets(main TEXT PRIMARY KEY,wallet TEXT NOT NULL,updated INTEGER NOT NULL)");
  // Keep the social profiles verified; linked wallets are an additional signed payment method.
  // Legacy login alias: the payment wallet was signed before this login
  // address was linked to the primary profile. Resolution must still find it.
  const buyerAlias = "0xffffffffffffffffffffffffffffffffffffffff";
  const sellerAlias = "0x9999999999999999999999999999999999999999";
  db.prepare("INSERT INTO login_links(alt,main,created) VALUES(?,?,?)").run(buyerAlias, buyer, Date.now());
  db.prepare("INSERT INTO login_links(alt,main,created) VALUES(?,?,?)").run(sellerAlias, owner, Date.now());
  db.prepare("INSERT INTO profile_payment_wallets(main,wallet,updated) VALUES(?,?,?)").run(buyerAlias, linkedBuyerWallet, Date.now());
  db.prepare("INSERT INTO profile_payment_wallets(main,wallet,updated) VALUES(?,?,?)").run(sellerAlias, linkedSellerWallet, Date.now());
  const linkedAuthorization = await post("/api/services/order/authorization", buyer, { orderId: firstOrderId });
  assert.equal(linkedAuthorization.status, 200);
  assert.equal(linkedAuthorization.body.buyerWallet, linkedBuyerWallet);
  assert.equal(linkedAuthorization.body.sellerWallet, linkedSellerWallet);

  // Simulate the chain receipt/event verifier and exercise the server's final
  // payment-confirmation transition without sending real USDC.
  const fakeFundTx = "0x" + "a".repeat(64);
  let verifiedFunding: any = null;
  setServiceEscrowVerifier(async (input: any) => {
    verifiedFunding = input;
    return input.action === "fund"
      && input.tx === fakeFundTx
      && input.chainOrderId === String((db.prepare("SELECT chain_order_id FROM service_orders WHERE id=?").get(firstOrderId) as { chain_order_id: string }).chain_order_id)
      && input.buyer === linkedBuyerWallet
      && input.seller === linkedSellerWallet
      && input.amountUnits === "5000000"
      && input.deadline === linkedAuthorization.body.workDeadline;
  });
  const paid = await post("/api/services/order/pay-usdc", buyer, {
    orderId: firstOrderId, tx: fakeFundTx,
    workDeadline: linkedAuthorization.body.workDeadline
  });
  assert.equal(paid.status, 200);
  assert.equal(paid.body.status, "paid");
  assert.equal(verifiedFunding.buyer, linkedBuyerWallet);
  assert.equal(verifiedFunding.seller, linkedSellerWallet);
  const persistedPayment = db.prepare("SELECT status,buyer_wallet,seller_wallet,fund_tx FROM service_orders WHERE id=?").get(firstOrderId) as any;
  assert.equal(persistedPayment.status, "paid");
  assert.equal(persistedPayment.buyer_wallet, linkedBuyerWallet);
  assert.equal(persistedPayment.seller_wallet, linkedSellerWallet);
  assert.equal(persistedPayment.fund_tx, fakeFundTx);

  // A later order for another buyer must not be returned by a retry of the first accepted offer.
  const second = db.prepare(`INSERT INTO service_orders
    (listing_id,buyer,seller,amount,platform_fee,currency,status,created,deadline_days,deadline_hours,due_at,chain_order_id)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`).run(
      listingId, otherBuyer, owner, 7, 0.7, "USDC", "awaiting_payment",
      Date.now() + 1, 1, 24, 0, "0x" + "2".repeat(64)
    );
  assert.ok(Number(second.lastInsertRowid) > firstOrderId);

  const retry = await post("/api/services/order", owner, { offerId });
  assert.equal(retry.status, 200);
  assert.equal(retry.body.idempotent, true);
  assert.equal(retry.body.orderId, firstOrderId);
  assert.equal(retry.body.buyer, buyer);
  assert.equal(retry.body.seller, owner);
  assert.equal(retry.body.paymentStatus, "already_paid");

  const wrongActor = await post("/api/services/order", buyer, { offerId });
  assert.equal(wrongActor.status, 404);
  db.close();
});
