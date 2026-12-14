export type Channel = "floor" | "loom" | "claw" | "auto" | "pass";

export type LedgerType = "service_fee" | "commission" | "subsidy" | "prepaid";

export type LedgerStatus = "pending_settlement" | "settled";

export type Skill = {
  id: string;
  name: string;
  blurb: string;
  floorMicro: number;
  heat: number;
  looks: number;
  accepts: number;
  generation: number;
  parents: string[];
  traits: string[];
  freddy: boolean;
  origin: "stock" | "loom";
  fundedTakes: number;
  retired: boolean;
};

export type Offer = {
  id: string;
  skillId: string;
  quoteMicro: number;
  buyer: string;
  source: "gaze" | "search" | "auto" | "loom";
  status: "open" | "taken" | "expired" | "declined";
  createdAt: string;
};

export type LedgerLine = {
  id: string;
  date: string;
  type: LedgerType;
  skill: string;
  channel: Channel;
  buyer: string;
  amountMicro: number;
  commissionMicro: number;
  status: LedgerStatus;
  paymentReference: string;
  network: string;
  settledAt: string | null;
  notes: string;
  heldSignature: string | null;
};

export type Listing = {
  id: string;
  skillId: string;
  title: string;
  body: string;
  status: "draft" | "sold";
  saleMicro: number | null;
  commissionPct: number | null;
  createdAt: string;
};

export type Intent = {
  id: string;
  query: string;
  at: string;
  spun: boolean;
};

export type TapeLine = {
  id: string;
  at: string;
  text: string;
};

export type PayState =
  | null
  | { kind: "skill"; offerId: string }
  | { kind: "pass"; amountMicro: number };

export type View = "floor" | "loom" | "desk";

export type Advice = {
  skillId: string;
  kind: "raise" | "ease";
  nextFloor: number;
  reason: string;
};

export type Proposal = {
  key: string;
  skillId: string;
  name: string;
  blurb: string;
  parents: string[];
  floorMicro: number;
  traits: string[];
  freddy: boolean;
  generation: number;
  reason: string;
  score: number;
  intentId: string | null;
};

export type SpiderData = {
  skills: Skill[];
  offers: Offer[];
  ledger: LedgerLine[];
  listings: Listing[];
  intents: Intent[];
  tape: TapeLine[];
  pass: number;
  automate: boolean;
  autoOffer: boolean;
  creditMicro: number;
  ownerKey: string;
  focusId: string;
};
