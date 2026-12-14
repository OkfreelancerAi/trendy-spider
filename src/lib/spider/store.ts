import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  BORN_HEAT,
  FREDDY_BAN,
  FREDDY_NOTE,
  NETWORK,
  PENDING_CAP,
  WALKERS,
  freshData,
} from "@/lib/spider/catalog";
import { draftCopy, gapAccounts, matchSkill, proposals, quoteMicro } from "@/lib/spider/engine";
import type {
  LedgerLine,
  Offer,
  PayState,
  Skill,
  SpiderData,
  TapeLine,
  View,
} from "@/lib/spider/types";

type Fail = { ok: false; message: string; status?: number };
type Ok = { ok: true; message?: string };

type SpiderState = SpiderData & {
  view: View;
  pay: PayState;
  banner: string | null;
  beat: number;
  setView: (view: View) => void;
  setOwnerKey: (key: string) => void;
  setBanner: (banner: string | null) => void;
  setFocus: (id: string) => void;
  toggleAutomate: () => void;
  toggleAutoOffer: () => void;
  gaze: (skillId: string) => void;
  search: (query: string) => void;
  declineOffer: (offerId: string) => void;
  openSkillPay: (skillId: string) => void;
  openPass: (amountMicro: number) => void;
  closePay: () => void;
  acceptOffer: (offerId: string, mode: "signature" | "fund" | "credit", signature: string) => Fail | Ok;
  bookPass: (amountMicro: number, signature: string) => Fail | Ok;
  settle: (id: string, reference: string) => Fail | Ok;
  setFloor: (skillId: string, nextFloor: number) => void;
  weave: () => Fail | Ok;
  reopenListing: (id: string) => void;
  markSold: (id: string, saleMicro: number, commissionPct: number) => Fail | Ok;
  spin: (key: string, fund: boolean) => Fail | Ok;
  retire: (skillId: string) => void;
  pulse: () => void;
  reset: () => void;
};

function nid(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
}

function pushTape(tape: TapeLine[], text: string): TapeLine[] {
  return [{ id: nid("tape"), at: new Date().toISOString(), text }, ...tape].slice(0, 14);
}

function bump(skill: Skill, heatAdd: number): Skill {
  return { ...skill, looks: skill.looks + 1, heat: Math.min(1, skill.heat + heatAdd) };
}

function upsertOffer(offers: Offer[], draft: Offer): Offer[] {
  const index = offers.findIndex(
    (offer) => offer.skillId === draft.skillId && offer.buyer === draft.buyer && offer.status === "open",
  );
  if (index === -1) return [draft, ...offers].slice(0, 40);
  const next = offers.slice();
  next[index] = {
    ...offers[index],
    quoteMicro: draft.quoteMicro,
    createdAt: draft.createdAt,
    source: draft.source,
  };
  return next;
}

function makeOffer(skill: Skill, buyer: string, source: Offer["source"]): Offer {
  return {
    id: nid("off"),
    skillId: skill.id,
    quoteMicro: quoteMicro(skill.floorMicro, skill.heat),
    buyer,
    source,
    status: "open",
    createdAt: new Date().toISOString(),
  };
}

function freddySuffix(skill: Skill): string {
  return skill.freddy ? ` ${FREDDY_BAN} ${FREDDY_NOTE}` : "";
}

function pendingCount(ledger: LedgerLine[]): number {
  return ledger.filter((line) => line.status === "pending_settlement").length;
}

function pickWeighted(skills: Skill[]): Skill {
  const weights = skills.map((skill) => 0.4 + skill.heat + skill.looks * 0.02);
  let roll = Math.random() * weights.reduce((sum, weight) => sum + weight, 0);
  for (let i = 0; i < skills.length; i += 1) {
    roll -= weights[i];
    if (roll <= 0) return skills[i];
  }
  return skills[skills.length - 1];
}

function bookPending(skill: Skill, offer: Offer, channel: LedgerLine["channel"]): LedgerLine {
  const now = new Date().toISOString();
  return {
    id: nid("rcpt"),
    date: now,
    type: "service_fee",
    skill: skill.id,
    channel,
    buyer: offer.buyer,
    amountMicro: offer.quoteMicro,
    commissionMicro: 0,
    status: "pending_settlement",
    paymentReference: "",
    network: NETWORK,
    settledAt: null,
    notes: `Signature held. A signature alone is not settled.${freddySuffix(skill)}`,
    heldSignature: `sandbox.${offer.id}.${offer.quoteMicro}`,
  };
}

function requireKey(key: string): Fail | null {
  if (!key.trim()) {
    return { ok: false, status: 401, message: "Desk rejected x-owner-key. The preview key is spider-owner." };
  }
  return null;
}

export const useSpider = create<SpiderState>()(
  persist(
    (set, get) => ({
      ...freshData(),
      view: "floor",
      pay: null,
      banner: null,
      beat: 0,
      setView: (view) => set({ view }),
      setOwnerKey: (ownerKey) => set({ ownerKey }),
      setBanner: (banner) => set({ banner }),
      setFocus: (focusId) => set({ focusId, view: "floor" }),
      toggleAutomate: () => {
        const automate = !get().automate;
        set({
          automate,
          tape: pushTape(get().tape, automate ? "Subagents are walking the floor again." : "Subagents paused."),
        });
      },
      toggleAutoOffer: () => {
        const autoOffer = !get().autoOffer;
        set({
          autoOffer,
          banner: autoOffer
            ? "Auto offer is on. A search or a look sends a priced offer."
            : "Auto offer is off. Looks still move the quote.",
        });
      },
      gaze: (skillId) => {
        const state = get();
        const skill = state.skills.find((item) => item.id === skillId && !item.retired);
        if (!skill) return;
        const skills = state.skills.map((item) => (item.id === skill.id ? bump(item, 0.2) : item));
        const warmed = skills.find((item) => item.id === skill.id)!;
        let offers = state.offers;
        let banner = `You looked at ${warmed.name}. Quote is ${quoteMicro(warmed.floorMicro, warmed.heat) / 1_000_000} USDC.`;
        if (state.autoOffer) {
          const offer = makeOffer(warmed, "you", "gaze");
          offers = upsertOffer(offers, offer);
          banner = `Offer sent for ${warmed.name} at ${(offer.quoteMicro / 1_000_000).toFixed(4)} USDC.`;
        }
        set({
          skills,
          offers,
          focusId: skill.id,
          banner,
          tape: pushTape(state.tape, `You looked at ${warmed.name}.`),
        });
      },
      search: (query) => {
        const q = query.trim();
        if (!q) return;
        const state = get();
        const ranked = matchSkill(state.skills, q);
        if (ranked) {
          const skills = state.skills.map((item) => (item.id === ranked.id ? bump(item, 0.18) : item));
          const warmed = skills.find((item) => item.id === ranked.id)!;
          let offers = state.offers;
          let banner = `Search landed on ${warmed.name}. Auto offer is off, so the floor stayed quiet.`;
          if (state.autoOffer) {
            const offer = makeOffer(warmed, "you", "search");
            offers = upsertOffer(offers, offer);
            banner = `Offer sent for ${warmed.name} at ${(offer.quoteMicro / 1_000_000).toFixed(4)} USDC.`;
          }
          set({
            skills,
            offers,
            focusId: ranked.id,
            view: "floor",
            banner,
            tape: pushTape(state.tape, `Search “${q}” landed on ${warmed.name}.`),
          });
          return;
        }
        set({
          intents: [{ id: nid("ask"), query: q, at: new Date().toISOString(), spun: false }, ...state.intents].slice(
            0,
            12,
          ),
          view: "loom",
          banner: `Nothing on the floor covers “${q}”. The loom scored it as a hole.`,
          tape: pushTape(state.tape, `Unmet ask: “${q}”.`),
        });
      },
      declineOffer: (offerId) => {
        set({
          offers: get().offers.map((offer) => (offer.id === offerId ? { ...offer, status: "declined" } : offer)),
          banner: "Offer declined. The quote keeps easing if nobody looks.",
        });
      },
      openSkillPay: (skillId) => {
        const state = get();
        const skill = state.skills.find((item) => item.id === skillId && !item.retired);
        if (!skill) return;
        const quote = quoteMicro(skill.floorMicro, skill.heat);
        const existing = state.offers.find(
          (offer) => offer.skillId === skill.id && offer.buyer === "you" && offer.status === "open",
        );
        const offer: Offer = existing
          ? { ...existing, quoteMicro: quote, createdAt: new Date().toISOString() }
          : { ...makeOffer(skill, "you", "gaze"), quoteMicro: quote };
        const offers = existing
          ? state.offers.map((item) => (item.id === existing.id ? offer : item))
          : [offer, ...state.offers];
        set({ offers, pay: { kind: "skill", offerId: offer.id }, focusId: skill.id });
      },
      openPass: (amountMicro) => set({ pay: { kind: "pass", amountMicro } }),
      closePay: () => set({ pay: null }),
      acceptOffer: (offerId, mode, signature) => {
        const state = get();
        const offer = state.offers.find((item) => item.id === offerId);
        if (!offer || offer.status !== "open") return { ok: false, message: "That offer is no longer open." };
        const skill = state.skills.find((item) => item.id === offer.skillId);
        if (!skill || skill.retired) return { ok: false, message: "That skill has left the floor." };
        const now = new Date().toISOString();
        const id = nid("rcpt");
        if (mode === "fund") {
          const open = gapAccounts(state.ledger).open;
          if (skill.fundedTakes <= 0) return { ok: false, message: "This skill is not on the hole cut." };
          if (open < offer.quoteMicro) {
            return { ok: false, message: "The hole cut is short of this quote. Pay it, or settle more receipts." };
          }
          const line: LedgerLine = {
            id,
            date: now,
            type: "subsidy",
            skill: skill.id,
            channel: "loom",
            buyer: offer.buyer,
            amountMicro: offer.quoteMicro,
            commissionMicro: 0,
            status: "settled",
            paymentReference: `hole-cut:${id}`,
            network: NETWORK,
            settledAt: now,
            notes: `Hole cut funded this take. Not a buyer charge.${freddySuffix(skill)}`,
            heldSignature: null,
          };
          set({
            skills: state.skills.map((item) =>
              item.id === skill.id ? { ...item, accepts: item.accepts + 1, fundedTakes: item.fundedTakes - 1 } : item,
            ),
            offers: state.offers.map((item) => (item.id === offer.id ? { ...item, status: "taken" } : item)),
            ledger: [line, ...state.ledger],
            pay: null,
            banner: `${skill.name} was funded from the hole cut. Collected did not move.`,
            tape: pushTape(state.tape, `${offer.buyer} took ${skill.name}. The hole cut settled it.`),
          });
          return { ok: true };
        }
        if (mode === "credit") {
          if (state.creditMicro < offer.quoteMicro) {
            return { ok: false, message: "Prepaid balance does not cover this quote." };
          }
          const line: LedgerLine = {
            id,
            date: now,
            type: "service_fee",
            skill: skill.id,
            channel: "pass",
            buyer: offer.buyer,
            amountMicro: offer.quoteMicro,
            commissionMicro: 0,
            status: "settled",
            paymentReference: `prepaid-spend:${id}`,
            network: NETWORK,
            settledAt: now,
            notes: `Paid from settled prepaid balance.${freddySuffix(skill)}`,
            heldSignature: null,
          };
          set({
            creditMicro: state.creditMicro - offer.quoteMicro,
            skills: state.skills.map((item) => (item.id === skill.id ? { ...item, accepts: item.accepts + 1 } : item)),
            offers: state.offers.map((item) => (item.id === offer.id ? { ...item, status: "taken" } : item)),
            ledger: [line, ...state.ledger],
            pay: null,
            banner: `${skill.name} booked as settled from prepaid credit.`,
            tape: pushTape(state.tape, `You took ${skill.name} on prepaid. Settled.`),
          });
          return { ok: true };
        }
        const line: LedgerLine = {
          id,
          date: now,
          type: "service_fee",
          skill: skill.id,
          channel: offer.source === "auto" ? "auto" : offer.source === "loom" ? "loom" : "floor",
          buyer: offer.buyer,
          amountMicro: offer.quoteMicro,
          commissionMicro: 0,
          status: "pending_settlement",
          paymentReference: "",
          network: NETWORK,
          settledAt: null,
          notes: `Signature held. A signature alone is not settled.${freddySuffix(skill)}`,
          heldSignature: signature || `sandbox.${offer.id}.${offer.quoteMicro}`,
        };
        set({
          skills: state.skills.map((item) => (item.id === skill.id ? { ...item, accepts: item.accepts + 1 } : item)),
          offers: state.offers.map((item) => (item.id === offer.id ? { ...item, status: "taken" } : item)),
          ledger: [line, ...state.ledger],
          pay: null,
          banner: `${skill.name} is in flight. It is not collected until the desk settles it.`,
          tape: pushTape(state.tape, `You took ${skill.name}. Receipt is in flight.`),
        });
        return { ok: true, message: "Pending, not settled." };
      },
      bookPass: (amountMicro, signature) => {
        const state = get();
        const id = nid("rcpt");
        const now = new Date().toISOString();
        const line: LedgerLine = {
          id,
          date: now,
          type: "prepaid",
          skill: "prepaid-pass",
          channel: "pass",
          buyer: "you",
          amountMicro,
          commissionMicro: 0,
          status: "pending_settlement",
          paymentReference: "",
          network: NETWORK,
          settledAt: null,
          notes: "Prepaid pass. Credit lands only after settlement.",
          heldSignature: signature,
        };
        set({
          ledger: [line, ...state.ledger],
          pay: null,
          view: "desk",
          banner: "Pass is in flight. Settle it on the desk before the credit can be spent.",
          tape: pushTape(state.tape, `You requested a ${(amountMicro / 1_000_000).toFixed(2)} USDC pass. Pending.`),
        });
        return { ok: true };
      },
      settle: (id, reference) => {
        const state = get();
        const blocked = requireKey(state.ownerKey);
        if (blocked) return blocked;
        const ref = reference.trim();
        if (!ref) return { ok: false, status: 400, message: "Paste the tx hash or x402 reference." };
        const line = state.ledger.find((item) => item.id === id);
        if (!line) return { ok: false, status: 404, message: "Receipt not on the desk." };
        if (line.status !== "pending_settlement") {
          return { ok: false, status: 409, message: "Only a pending receipt can be settled." };
        }
        if (state.ledger.some((item) => item.paymentReference && item.paymentReference === ref)) {
          return { ok: false, status: 409, message: "A payment reference can settle only one receipt." };
        }
        const now = new Date().toISOString();
        set({
          ledger: state.ledger.map((item) =>
            item.id === id ? { ...item, status: "settled", paymentReference: ref, settledAt: now } : item,
          ),
          creditMicro: line.type === "prepaid" ? state.creditMicro + line.amountMicro : state.creditMicro,
          banner:
            line.type === "prepaid"
              ? "Pass settled. Credit can clear a skill without another 402."
              : "Settled. This is the only number treated as collected.",
          tape: pushTape(
            state.tape,
            line.type === "prepaid"
              ? `Desk settled a pass. Credit is live.`
              : `Desk settled ${line.skill}. Hole cut reserved a quarter if it was a service fee.`,
          ),
        });
        return { ok: true };
      },
      setFloor: (skillId, nextFloor) => {
        const floorMicro = Math.max(10_000, Math.min(50_000_000, Math.round(nextFloor)));
        set({
          skills: get().skills.map((skill) => (skill.id === skillId ? { ...skill, floorMicro } : skill)),
          banner: "Floor updated. The live quote moves with it. Not a promise of profit.",
        });
      },
      weave: () => {
        const state = get();
        const blocked = requireKey(state.ownerKey);
        if (blocked) return blocked;
        const open = new Set(state.listings.filter((listing) => listing.status === "draft").map((listing) => listing.skillId));
        const pool = state.skills
          .filter((skill) => !skill.retired && skill.origin === "stock" && !open.has(skill.id))
          .slice()
          .sort((a, b) => b.looks + b.accepts * 2 - (a.looks + a.accepts * 2))
          .slice(0, 3);
        if (!pool.length) return { ok: false, message: "Every stock skill already has an open draft." };
        const listings = pool.map((skill) => ({
          id: nid("list"),
          skillId: skill.id,
          title: `${skill.name} on ClawMarket`,
          body: draftCopy(skill),
          status: "draft" as const,
          saleMicro: null,
          commissionPct: null,
          createdAt: new Date().toISOString(),
        }));
        set({
          listings: [...listings, ...state.listings],
          tape: pushTape(state.tape, `Weaver wrote ${listings.length} drafts. Free to you.`),
          banner: "Three drafts, or as many as the stock still had open. Reopen any of them after a sale.",
        });
        return { ok: true };
      },
      reopenListing: (id) => {
        set({
          listings: get().listings.map((listing) =>
            listing.id === id ? { ...listing, status: "draft", saleMicro: null, commissionPct: null } : listing,
          ),
          banner: "Draft reopened.",
        });
      },
      markSold: (id, saleMicro, commissionPct) => {
        const state = get();
        const blocked = requireKey(state.ownerKey);
        if (blocked) return blocked;
        const listing = state.listings.find((item) => item.id === id);
        if (!listing || listing.status !== "draft") return { ok: false, message: "That draft is not open." };
        if (!Number.isFinite(saleMicro) || saleMicro <= 0) return { ok: false, message: "Enter the sale amount." };
        if (!Number.isFinite(commissionPct)) {
          return { ok: false, message: "Set the commission % before this sale is written." };
        }
        if (commissionPct < 0 || commissionPct > 100) {
          return { ok: false, message: "Commission % has to sit between 0 and 100." };
        }
        const commissionMicro = Math.round(saleMicro * (commissionPct / 100));
        const now = new Date().toISOString();
        const line: LedgerLine = {
          id: nid("rcpt"),
          date: now,
          type: "commission",
          skill: listing.skillId,
          channel: "claw",
          buyer: "claw-buyer",
          amountMicro: saleMicro,
          commissionMicro,
          status: "pending_settlement",
          paymentReference: "",
          network: NETWORK,
          settledAt: null,
          notes: `Sale ${(saleMicro / 1_000_000).toFixed(2)} USDC at ${commissionPct}% . Commission is in flight until settled.`,
          heldSignature: null,
        };
        set({
          listings: state.listings.map((item) =>
            item.id === id ? { ...item, status: "sold", saleMicro, commissionPct } : item,
          ),
          ledger: [line, ...state.ledger],
          banner: "Sale and commission are on the ledger. The commission is not collected until you settle it.",
          tape: pushTape(state.tape, `Claw draft sold. Commission ${(commissionMicro / 1_000_000).toFixed(4)} USDC pending.`),
        });
        return { ok: true };
      },
      spin: (key, fund) => {
        const state = get();
        const proposal = proposals(state.skills, state.intents).find((item) => item.key === key);
        if (!proposal) return { ok: false, message: "That hole has already been spun." };
        if (state.skills.some((skill) => skill.id === proposal.skillId)) {
          return { ok: false, message: "That skill is already on the floor." };
        }
        let fundedTakes = 0;
        if (fund) {
          const quote = quoteMicro(proposal.floorMicro, BORN_HEAT);
          fundedTakes = Math.min(3, Math.floor(gapAccounts(state.ledger).open / quote));
          if (fundedTakes < 1) return { ok: false, message: "The hole cut cannot cover one take at this floor." };
        }
        const skill: Skill = {
          id: proposal.skillId,
          name: proposal.name,
          blurb: proposal.blurb,
          floorMicro: proposal.floorMicro,
          heat: BORN_HEAT,
          looks: 0,
          accepts: 0,
          generation: proposal.generation,
          parents: proposal.parents,
          traits: proposal.traits,
          freddy: proposal.freddy,
          origin: "loom",
          fundedTakes,
          retired: false,
        };
        set({
          skills: [...state.skills, skill],
          intents: state.intents.map((intent) => (intent.id === proposal.intentId ? { ...intent, spun: true } : intent)),
          focusId: skill.id,
          banner: fundedTakes
            ? `${skill.name} is on the floor. The hole cut may pay the next ${fundedTakes}.`
            : `${skill.name} is on the floor. Unfunded — the quote stands.`,
          tape: pushTape(
            state.tape,
            fundedTakes
              ? `Loom spun ${skill.name}. Hole cut may cover ${fundedTakes}.`
              : `Loom spun ${skill.name}.`,
          ),
        });
        return { ok: true };
      },
      retire: (skillId) => {
        const skill = get().skills.find((item) => item.id === skillId);
        if (!skill || skill.origin !== "loom") return;
        set({
          skills: get().skills.map((item) => (item.id === skillId ? { ...item, retired: true } : item)),
          offers: get().offers.map((offer) =>
            offer.skillId === skillId && offer.status === "open" ? { ...offer, status: "expired" } : offer,
          ),
          banner: `${skill.name} left the floor.`,
        });
      },
      pulse: () => {
        const state = get();
        const now = Date.now();
        let skills = state.skills.map((skill) => ({ ...skill, heat: Math.max(0, skill.heat * 0.986) }));
        let offers = state.offers.map((offer) => {
          if (offer.status !== "open") return offer;
          const age = now - new Date(offer.createdAt).getTime();
          return age > 180_000 ? { ...offer, status: "expired" as const } : offer;
        });
        let ledger = state.ledger;
        let tape = state.tape;
        let pass = state.pass;
        const beat = state.beat + 1;
        if (state.automate && beat % 3 === 0) {
          pass += 1;
          const live = skills.filter((skill) => !skill.retired);
          if (live.length) {
            const picked = pickWeighted(live);
            skills = skills.map((skill) => (skill.id === picked.id ? bump(skill, 0.14) : skill));
            const warmed = skills.find((skill) => skill.id === picked.id)!;
            const buyer = WALKERS[pass % WALKERS.length];
            let text = `${buyer} looked at ${warmed.name}.`;
            if (state.autoOffer) {
              const offer = makeOffer(warmed, buyer, "auto");
              offers = upsertOffer(offers, offer);
              const open = offers.find(
                (item) => item.skillId === warmed.id && item.buyer === buyer && item.status === "open",
              );
              if (pass % 2 === 0 && open) {
                if (pendingCount(ledger) >= PENDING_CAP) {
                  text = `${buyer} looked at ${warmed.name}. Desk is holding ${PENDING_CAP} unsettled receipts, so nobody took it.`;
                } else {
                  const line = bookPending(warmed, open, "auto");
                  offers = offers.map((item) => (item.id === open.id ? { ...item, status: "taken" } : item));
                  skills = skills.map((skill) =>
                    skill.id === warmed.id ? { ...skill, accepts: skill.accepts + 1 } : skill,
                  );
                  ledger = [line, ...ledger];
                  text = `${buyer} took ${warmed.name}. Pending, not collected.`;
                }
              } else {
                text = `${buyer} looked at ${warmed.name}. Offer sent.`;
              }
            }
            tape = pushTape(tape, text);
          }
        }
        set({ skills, offers, ledger, tape, pass, beat });
      },
      reset: () =>
        set({
          ...freshData(),
          view: "floor",
          pay: null,
          banner: "Floor reset to the opening book.",
          beat: 0,
        }),
    }),
    {
      name: "trendy-spider-v1",
      skipHydration: true,
      partialize: (state) => ({
        skills: state.skills,
        offers: state.offers,
        ledger: state.ledger,
        listings: state.listings,
        intents: state.intents,
        tape: state.tape,
        pass: state.pass,
        automate: state.automate,
        autoOffer: state.autoOffer,
        creditMicro: state.creditMicro,
        ownerKey: state.ownerKey,
        focusId: state.focusId,
      }),
    },
  ),
);
