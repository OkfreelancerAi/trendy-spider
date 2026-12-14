import type { LedgerLine, Skill, SpiderData, TapeLine } from "@/lib/spider/types";

export const QUOTE_CAP = 0.4;
export const GAP_RATE = 0.25;
export const BORN_HEAT = 0.22;
export const PENDING_CAP = 8;
export const PREVIEW_OWNER_KEY = "spider-owner";
export const PAY_TO = "0x510E40000000000000000000000000000000A402";
export const NETWORK = "base-sepolia";
export const PASSES = [1_000_000, 5_000_000, 20_000_000] as const;
export const WALKERS = ["mira", "holt", "vesper", "kline", "sable"] as const;

export const FREDDY_BAN =
  "Freddy never promises money, health, relationships, or luck.";
export const FREDDY_NOTE = "Traditional guidance for inspiration only.";

export type Stitch = {
  id: string;
  name: string;
  parents: [string, string];
  traits: string[];
  freddy: boolean;
  blurb: string;
};

export const STITCHES: Stitch[] = [
  {
    id: "scan-check",
    name: "Scan Check",
    parents: ["freddy-scan", "settle-check"],
    traits: ["pattern", "receipt"],
    freddy: true,
    blurb:
      "Logs a pattern, then checks it against the receipt in hand. The scan does not predict a payout. Traditional guidance for inspiration only.",
  },
  {
    id: "nudge-proof",
    name: "Nudge Proof",
    parents: ["invoice-nudge", "settle-check"],
    traits: ["chase", "receipt"],
    freddy: false,
    blurb: "Sends the nudge only after the receipt is real. The chase waits for proof.",
  },
  {
    id: "omen-tape",
    name: "Omen Tape",
    parents: ["freddy-scan", "tape-scout"],
    traits: ["pattern", "tape"],
    freddy: true,
    blurb:
      "Holds the scan next to the tape so a pattern has a source. It does not tell you what happens next. Traditional guidance for inspiration only.",
  },
  {
    id: "mesh-receipt",
    name: "Mesh Receipt",
    parents: ["route-mesh", "settle-check"],
    traits: ["route", "receipt"],
    freddy: false,
    blurb: "Confirms the path and the payment in one pass. A map plus a match, nothing else.",
  },
  {
    id: "listing-mesh",
    name: "Listing Mesh",
    parents: ["claw-listing", "route-mesh"],
    traits: ["listing", "route"],
    freddy: false,
    blurb: "Writes the listing and checks the route that would carry it. Draft, not a sale.",
  },
  {
    id: "scout-nudge",
    name: "Scout Nudge",
    parents: ["tape-scout", "invoice-nudge"],
    traits: ["tape", "chase"],
    freddy: false,
    blurb: "Finds the mention you named, then sends one precise nudge. No forecast attached.",
  },
];

const stock: Skill[] = [
  {
    id: "invoice-nudge",
    name: "Invoice Nudge",
    blurb: "A short chase on an unpaid invoice. One nudge, one ledger line, no story about what the client feels.",
    floorMicro: 50_000,
    heat: 0.72,
    looks: 9,
    accepts: 2,
    generation: 0,
    parents: [],
    traits: ["chase"],
    freddy: false,
    origin: "stock",
    fundedTakes: 0,
    retired: false,
  },
  {
    id: "claw-listing",
    name: "Claw Listing",
    blurb: "Three moves to put a claw listing in front of buyers. A draft, not a promise it sells.",
    floorMicro: 100_000,
    heat: 0.42,
    looks: 7,
    accepts: 2,
    generation: 0,
    parents: [],
    traits: ["listing"],
    freddy: false,
    origin: "stock",
    fundedTakes: 0,
    retired: false,
  },
  {
    id: "freddy-scan",
    name: "Freddy Scan",
    blurb:
      "Reads the tape you hand it and marks patterns. It does not promise money, health, relationships, or luck. Traditional guidance for inspiration only.",
    floorMicro: 250_000,
    heat: 0.66,
    looks: 14,
    accepts: 1,
    generation: 0,
    parents: [],
    traits: ["pattern"],
    freddy: true,
    origin: "stock",
    fundedTakes: 0,
    retired: false,
  },
  {
    id: "tape-scout",
    name: "Tape Scout",
    blurb: "Scans a channel for the mentions you named. Returns the hits, not a forecast.",
    floorMicro: 80_000,
    heat: 0.24,
    looks: 6,
    accepts: 1,
    generation: 0,
    parents: [],
    traits: ["tape"],
    freddy: false,
    origin: "stock",
    fundedTakes: 0,
    retired: false,
  },
  {
    id: "route-mesh",
    name: "Route Mesh",
    blurb: "Checks whether a path across agents still connects. A map of the mesh, not a guarantee it stays up.",
    floorMicro: 120_000,
    heat: 0.3,
    looks: 6,
    accepts: 3,
    generation: 0,
    parents: [],
    traits: ["route"],
    freddy: false,
    origin: "stock",
    fundedTakes: 0,
    retired: false,
  },
  {
    id: "settle-check",
    name: "Settle Check",
    blurb: "Compares a payment reference with the receipt you hold. Match, or it does not.",
    floorMicro: 40_000,
    heat: 0.52,
    looks: 8,
    accepts: 1,
    generation: 0,
    parents: [],
    traits: ["receipt"],
    freddy: false,
    origin: "stock",
    fundedTakes: 0,
    retired: false,
  },
];

function line(
  partial: Omit<LedgerLine, "network" | "commissionMicro"> & { commissionMicro?: number },
): LedgerLine {
  return {
    commissionMicro: 0,
    network: NETWORK,
    ...partial,
  };
}

const ledger: LedgerLine[] = [
  line({
    id: "rcpt_inv_hold",
    date: "2026-12-13T23:40:00.000Z",
    type: "service_fee",
    skill: "invoice-nudge",
    channel: "auto",
    buyer: "holt",
    amountMicro: 67_000,
    status: "pending_settlement",
    paymentReference: "",
    settledAt: null,
    notes: "Signature held. A signature alone is not settled.",
    heldSignature: "sandbox.off_inv_hold.67000",
  }),
  line({
    id: "rcpt_claw_hold",
    date: "2026-12-13T23:12:00.000Z",
    type: "service_fee",
    skill: "claw-listing",
    channel: "floor",
    buyer: "vesper",
    amountMicro: 124_000,
    status: "pending_settlement",
    paymentReference: "",
    settledAt: null,
    notes: "Signature held. A signature alone is not settled.",
    heldSignature: "sandbox.off_claw_hold.124000",
  }),
  line({
    id: "rcpt_route_a",
    date: "2026-12-13T21:05:00.000Z",
    type: "service_fee",
    skill: "route-mesh",
    channel: "floor",
    buyer: "mira",
    amountMicro: 156_000,
    status: "settled",
    paymentReference: "0xroutea01settled",
    settledAt: "2026-12-13T21:22:00.000Z",
    notes: "Reconciled on the desk.",
    heldSignature: "sandbox.off_route_a.156000",
  }),
  line({
    id: "rcpt_route_b",
    date: "2026-12-13T19:40:00.000Z",
    type: "service_fee",
    skill: "route-mesh",
    channel: "auto",
    buyer: "holt",
    amountMicro: 148_000,
    status: "settled",
    paymentReference: "0xrouteb02settled",
    settledAt: "2026-12-13T19:55:00.000Z",
    notes: "Reconciled on the desk.",
    heldSignature: "sandbox.off_route_b.148000",
  }),
  line({
    id: "rcpt_route_c",
    date: "2026-12-13T18:10:00.000Z",
    type: "service_fee",
    skill: "route-mesh",
    channel: "floor",
    buyer: "sable",
    amountMicro: 152_000,
    status: "settled",
    paymentReference: "0xroutec03settled",
    settledAt: "2026-12-13T18:28:00.000Z",
    notes: "Reconciled on the desk.",
    heldSignature: "sandbox.off_route_c.152000",
  }),
  line({
    id: "rcpt_freddy",
    date: "2026-12-13T17:02:00.000Z",
    type: "service_fee",
    skill: "freddy-scan",
    channel: "floor",
    buyer: "vesper",
    amountMicro: 310_000,
    status: "settled",
    paymentReference: "0xfreddy04settled",
    settledAt: "2026-12-13T17:30:00.000Z",
    notes: `${FREDDY_BAN} ${FREDDY_NOTE}`,
    heldSignature: "sandbox.off_freddy.310000",
  }),
  line({
    id: "rcpt_claw",
    date: "2026-12-13T16:15:00.000Z",
    type: "service_fee",
    skill: "claw-listing",
    channel: "claw",
    buyer: "holt",
    amountMicro: 118_000,
    status: "settled",
    paymentReference: "0xclaw05settled",
    settledAt: "2026-12-13T16:40:00.000Z",
    notes: "Reconciled on the desk.",
    heldSignature: "sandbox.off_claw.118000",
  }),
  line({
    id: "rcpt_tape",
    date: "2026-12-13T15:08:00.000Z",
    type: "service_fee",
    skill: "tape-scout",
    channel: "floor",
    buyer: "kline",
    amountMicro: 90_000,
    status: "settled",
    paymentReference: "0xtape06settled",
    settledAt: "2026-12-13T15:20:00.000Z",
    notes: "Reconciled on the desk.",
    heldSignature: "sandbox.off_tape.90000",
  }),
  line({
    id: "rcpt_inv",
    date: "2026-12-13T14:12:00.000Z",
    type: "service_fee",
    skill: "invoice-nudge",
    channel: "floor",
    buyer: "mira",
    amountMicro: 64_000,
    status: "settled",
    paymentReference: "0xinv07settled",
    settledAt: "2026-12-13T14:26:00.000Z",
    notes: "Reconciled on the desk.",
    heldSignature: "sandbox.off_inv.64000",
  }),
  line({
    id: "rcpt_settle",
    date: "2026-12-13T13:04:00.000Z",
    type: "service_fee",
    skill: "settle-check",
    channel: "floor",
    buyer: "kline",
    amountMicro: 44_000,
    status: "settled",
    paymentReference: "0xsettle08settled",
    settledAt: "2026-12-13T13:18:00.000Z",
    notes: "Reconciled on the desk.",
    heldSignature: "sandbox.off_settle.44000",
  }),
];

const tape: TapeLine[] = [
  {
    id: "tape_1",
    at: "2026-12-13T23:40:00.000Z",
    text: "holt took invoice-nudge. The receipt is in flight, not collected.",
  },
  {
    id: "tape_2",
    at: "2026-12-13T23:12:00.000Z",
    text: "vesper looked at freddy-scan and did not take it. The quote is hot.",
  },
  {
    id: "tape_3",
    at: "2026-12-13T21:22:00.000Z",
    text: "Desk settled mira · route-mesh. A quarter of that fee joined the hole cut.",
  },
];

export const SEED: SpiderData = {
  skills: stock,
  offers: [],
  ledger,
  listings: [],
  intents: [],
  tape,
  pass: 0,
  automate: true,
  autoOffer: true,
  creditMicro: 0,
  ownerKey: PREVIEW_OWNER_KEY,
  focusId: "freddy-scan",
};

export function freshData(): SpiderData {
  return structuredClone(SEED);
}
