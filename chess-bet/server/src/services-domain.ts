export type ListingKind = "task" | "service";
export type OrderStatus = "awaiting_payment" | "paid" | "in_progress" | "submitted" | "completed" | "disputed" | "refunded" | "cancelled";

export const normalizeAddress = (value: unknown): string => String(value ?? "").trim().toLowerCase();

export function resolveParties(input: {
  kind: ListingKind;
  owner: string;
  acceptedOfferAuthor?: string | null;
  storedBuyer: string;
  storedSeller: string;
}) {
  const owner = normalizeAddress(input.owner);
  const accepted = normalizeAddress(input.acceptedOfferAuthor);
  let buyer = normalizeAddress(input.storedBuyer);
  let seller = normalizeAddress(input.storedSeller);
  if (input.kind === "task") {
    buyer = owner;
    seller = accepted || (normalizeAddress(input.storedSeller) === owner ? normalizeAddress(input.storedBuyer) : normalizeAddress(input.storedSeller));
  } else {
    seller = owner;
    buyer = accepted || (normalizeAddress(input.storedBuyer) === owner ? normalizeAddress(input.storedSeller) : normalizeAddress(input.storedBuyer));
  }
  if (!buyer || !seller || buyer === seller) throw new Error("invalid_order_parties");
  return { buyer, seller };
}

export function parseUsdcUnits(value: unknown): bigint {
  const raw = String(value ?? "").trim();
  if (!/^(?:0|[1-9]\\d*)(?:\\.\\d{1,6})?$/.test(raw)) throw new Error("invalid_usdc_amount");
  const [whole, fraction = ""] = raw.split(".");
  const units = BigInt(whole) * 1_000_000n + BigInt((fraction + "000000").slice(0, 6));
  if (units <= 0n) throw new Error("invalid_usdc_amount");
  return units;
}

export function splitUsdcFee(amountUnits: bigint) {
  if (amountUnits <= 0n) throw new Error("invalid_usdc_amount");
  const feeUnits = amountUnits / 10n;
  return { feeUnits, sellerUnits: amountUnits - feeUnits };
}

export function assertOrderInvariant(order: {
  status: OrderStatus;
  fund_tx?: string | null;
  submit_tx?: string | null;
  release_tx?: string | null;
  due_at: number;
  work_deadline: number;
}) {
  if (order.status === "awaiting_payment" && (order.fund_tx || order.due_at !== 0 || order.work_deadline !== 0)) {
    throw new Error("invalid_unfunded_order_state");
  }
  if (["paid", "in_progress", "submitted", "completed", "disputed", "refunded"].includes(order.status) && !order.fund_tx) {
    throw new Error("funding_missing");
  }
  if (order.status === "completed" && !order.release_tx) throw new Error("release_missing");
  if (order.status !== "awaiting_payment" && order.status !== "cancelled" && order.due_at <= 0) {
    throw new Error("deadline_missing");
  }
}

export const ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  awaiting_payment: ["paid", "cancelled"],
  paid: ["in_progress", "disputed", "refunded"],
  in_progress: ["submitted", "disputed", "refunded"],
  submitted: ["completed", "disputed"],
  completed: [],
  disputed: ["completed", "refunded"],
  refunded: [],
  cancelled: []
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_TRANSITIONS[from].includes(to);
}
