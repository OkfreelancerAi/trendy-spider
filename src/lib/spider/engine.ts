import { BORN_HEAT, FREDDY_NOTE, GAP_RATE, QUOTE_CAP, STITCHES } from "@/lib/spider/catalog";
import type { Advice, Intent, LedgerLine, Proposal, Skill } from "@/lib/spider/types";

export function quoteMicro(floorMicro: number, heat: number): number {
  const h = Math.min(1, Math.max(0, heat));
  return Math.round(floorMicro * (1 + QUOTE_CAP * h));
}

export function premiumPct(heat: number): number {
  return Math.round(Math.min(1, Math.max(0, heat)) * QUOTE_CAP * 100);
}

export function bornQuote(floorMicro: number): number {
  return quoteMicro(floorMicro, BORN_HEAT);
}

export function formatUsdc(micro: number, digits: 2 | 4 = 4): string {
  return (micro / 1_000_000).toFixed(digits);
}

export function formatWhen(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  return `${dd} ${months[d.getUTCMonth()]} ${hh}:${mm} UTC`;
}

export function collectedMicro(ledger: LedgerLine[]): number {
  return ledger.reduce((sum, line) => {
    if (line.status !== "settled") return sum;
    if (line.type === "service_fee") return sum + line.amountMicro;
    if (line.type === "commission") return sum + line.commissionMicro;
    return sum;
  }, 0);
}

export function inFlightMicro(ledger: LedgerLine[]): number {
  return ledger.reduce((sum, line) => {
    if (line.status !== "pending_settlement") return sum;
    if (line.type === "service_fee") return sum + line.amountMicro;
    if (line.type === "commission") return sum + line.commissionMicro;
    return sum;
  }, 0);
}

export function passesInFlight(ledger: LedgerLine[]): number {
  return ledger.reduce((sum, line) => {
    if (line.status === "pending_settlement" && line.type === "prepaid") return sum + line.amountMicro;
    return sum;
  }, 0);
}

export function gapAccounts(ledger: LedgerLine[]): { reserved: number; spent: number; open: number } {
  const service = ledger.reduce((sum, line) => {
    if (line.status === "settled" && line.type === "service_fee") return sum + line.amountMicro;
    return sum;
  }, 0);
  const reserved = Math.round(service * GAP_RATE);
  const spent = ledger.reduce((sum, line) => {
    if (line.type === "subsidy" && line.status === "settled") return sum + line.amountMicro;
    return sum;
  }, 0);
  return { reserved, spent, open: Math.max(0, reserved - spent) };
}

export function coverCount(openFund: number, floorMicro: number): number {
  const quote = bornQuote(floorMicro);
  if (quote <= 0) return 0;
  return Math.min(3, Math.floor(openFund / quote));
}

export function hotRank(skills: Skill[]): Skill[] {
  return skills
    .filter((skill) => !skill.retired)
    .slice()
    .sort((a, b) => b.looks + b.accepts * 3 - (a.looks + a.accepts * 3) || b.heat - a.heat);
}

export function adviceFor(skill: Skill): Advice | null {
  if (skill.retired || skill.looks < 4) return null;
  const rate = skill.accepts / skill.looks;
  if (rate >= 0.5 && skill.heat < 0.4) {
    return {
      skillId: skill.id,
      kind: "raise",
      nextFloor: Math.min(50_000_000, Math.round(skill.floorMicro * 1.12)),
      reason:
        "Takes are holding while the quote sits near the floor. A higher floor can still clear. Not a promise of profit.",
    };
  }
  if (skill.looks >= 8 && rate <= 0.15 && skill.heat > 0.45) {
    return {
      skillId: skill.id,
      kind: "ease",
      nextFloor: Math.max(10_000, Math.round(skill.floorMicro * 0.9)),
      reason:
        "The floor is being watched and rarely taken, and the quote is hot. Easing is a guess about willingness, not a promise.",
    };
  }
  return null;
}

export function matchSkill(skills: Skill[], query: string): Skill | null {
  const q = query.trim().toLowerCase();
  if (!q) return null;
  let best: { skill: Skill; score: number } | null = null;
  for (const skill of skills) {
    if (skill.retired) continue;
    const hay = `${skill.name} ${skill.id} ${skill.blurb} ${skill.traits.join(" ")}`.toLowerCase();
    let score = 0;
    if (hay.includes(q)) score += 3;
    for (const part of q.split(/\s+/)) {
      if (part.length > 1 && hay.includes(part)) score += 1;
    }
    if (score > 0 && (!best || score > best.score)) best = { skill, score };
  }
  return best?.skill ?? null;
}

export function slugify(input: string): string {
  const slug = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 28);
  return slug || "unmet-skill";
}

export function titleCase(input: string): string {
  return input
    .trim()
    .split(/\s+/)
    .slice(0, 6)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

function unmet(skill: Skill): number {
  return Math.max(0, skill.looks - skill.accepts);
}

function byId(skills: Skill[], id: string): Skill | undefined {
  return skills.find((skill) => skill.id === id);
}

function uniqueId(skills: Skill[], base: string): string {
  if (!skills.some((skill) => skill.id === base)) return base;
  for (let n = 2; n < 8; n += 1) {
    const next = `${base}-${n}`;
    if (!skills.some((skill) => skill.id === next)) return next;
  }
  return `${base}-x`;
}

export function proposals(skills: Skill[], intents: Intent[]): Proposal[] {
  const list: Proposal[] = [];
  const liveIds = new Set(skills.map((skill) => skill.id));

  for (const stitch of STITCHES) {
    if (liveIds.has(stitch.id)) continue;
    const parents = stitch.parents.map((id) => byId(skills, id)).filter((skill): skill is Skill => !!skill);
    if (parents.length < 2) continue;
    const score = parents.reduce((sum, skill) => sum + unmet(skill) * (1 + skill.heat), 0);
    const generation = Math.max(...parents.map((skill) => skill.generation)) + 1;
    list.push({
      key: `stitch:${stitch.id}`,
      skillId: stitch.id,
      name: stitch.name,
      blurb: stitch.blurb,
      parents: [...stitch.parents],
      floorMicro: Math.min(...parents.map((skill) => skill.floorMicro)),
      traits: stitch.traits,
      freddy: stitch.freddy,
      generation,
      reason: `${parents.map((skill) => skill.name).join(" and ")} are being watched more than they are taken.`,
      score,
      intentId: null,
    });
  }

  for (const intent of intents) {
    if (intent.spun) continue;
    const parents = skills
      .filter((skill) => !skill.retired)
      .slice()
      .sort((a, b) => unmet(b) - unmet(a))
      .slice(0, 2);
    if (!parents.length) continue;
    const freddy = /freddy|fortune|luck|omen|love|health|money/i.test(intent.query);
    const blurb = freddy
      ? `Filed from an unmet ask: “${intent.query}”. It will not promise money, health, relationships, or luck. ${FREDDY_NOTE}`
      : `Filed from an unmet ask: “${intent.query}”. The menu did not have it.`;
    list.push({
      key: `intent:${intent.id}`,
      skillId: uniqueId(skills, slugify(intent.query)),
      name: titleCase(intent.query),
      blurb,
      parents: parents.map((skill) => skill.id),
      floorMicro: Math.min(...parents.map((skill) => skill.floorMicro)),
      traits: ["unmet", "spun"],
      freddy,
      generation: 1,
      reason: `Someone asked for “${intent.query}” and nothing on the floor matched.`,
      score: 24,
      intentId: intent.id,
    });
  }

  for (const skill of skills) {
    if (skill.origin !== "loom" || skill.retired || skill.looks < 4) continue;
    const rate = skill.accepts / skill.looks;
    if (skill.looks >= 6 && rate < 0.15 && !liveIds.has(`${skill.id}-eased`)) {
      list.push({
        key: `mutate:${skill.id}:eased`,
        skillId: `${skill.id}-eased`,
        name: `${skill.name} Eased`,
        blurb: skill.freddy
          ? `A quieter floor on ${skill.name}. Same note, lower price, because the spawn was watched and not taken. ${FREDDY_NOTE}`
          : `A quieter floor on ${skill.name}. Same work, lower price, because the spawn was watched and not taken.`,
        parents: [skill.id],
        floorMicro: Math.max(10_000, Math.round(skill.floorMicro * 0.85)),
        traits: [...skill.traits, "eased"],
        freddy: skill.freddy,
        generation: skill.generation + 1,
        reason: `${skill.name} is watched and rarely taken. Ease it and try the hole again.`,
        score: 14,
        intentId: null,
      });
    }
    if (rate >= 0.5 && skill.generation < 4 && !liveIds.has(`${skill.id}-proofed`)) {
      list.push({
        key: `mutate:${skill.id}:proofed`,
        skillId: `${skill.id}-proofed`,
        name: `${skill.name} Proofed`,
        blurb: skill.freddy
          ? `${skill.name} is being taken, so a tighter spawn can stand a higher floor. ${FREDDY_NOTE}`
          : `${skill.name} is being taken, so a tighter spawn can stand a higher floor. Not a promise of profit.`,
        parents: [skill.id],
        floorMicro: Math.min(50_000_000, Math.round(skill.floorMicro * 1.1)),
        traits: [...skill.traits, "proofed"],
        freddy: skill.freddy,
        generation: skill.generation + 1,
        reason: `${skill.name} clears often enough to try a higher floor. Still not a promise of profit.`,
        score: 9,
        intentId: null,
      });
    }
  }

  return list.sort((a, b) => b.score - a.score);
}

export function paymentRequirements(resource: string, description: string, amountMicro: number) {
  return {
    x402Version: 1,
    accepts: [
      {
        scheme: "exact",
        network: "base-sepolia",
        asset: "USDC",
        maxAmountRequired: String(amountMicro),
        payTo: "0x510E40000000000000000000000000000000A402",
        resource,
        description,
        mimeType: "application/json",
        maxTimeoutSeconds: 60,
        extra: { facilitator: "sandbox" },
      },
    ],
  };
}

function csvCell(value: string | number | null): string {
  const text = value == null ? "" : String(value);
  if (/[",\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function ledgerCsv(ledger: LedgerLine[]): string {
  const header = [
    "date",
    "type",
    "skill",
    "channel",
    "buyer",
    "amount_micro_usdc",
    "commission_micro_usdc",
    "status",
    "payment_reference",
    "network",
    "settled_at",
    "notes",
  ];
  const rows = ledger.map((line) =>
    [
      line.date,
      line.type,
      line.skill,
      line.channel,
      line.buyer,
      line.amountMicro,
      line.commissionMicro,
      line.status,
      line.paymentReference,
      line.network,
      line.settledAt,
      line.notes,
    ]
      .map(csvCell)
      .join(","),
  );
  return [header.join(","), ...rows].join("\n");
}

export function draftCopy(skill: Skill): string {
  return [
    `${skill.name} — floor ${formatUsdc(skill.floorMicro, skill.floorMicro >= 1_000_000 ? 2 : 4)} USDC.`,
    skill.blurb,
    "The live quote can rise up to 40% over the floor while the skill is being watched, and eases back when it is not.",
    "The fee stays pending until a settlement is reconciled. A signature is not collected money.",
  ].join("\n\n");
}

export function parseUsdc(input: string): number | null {
  const value = Number(input.trim());
  if (!Number.isFinite(value) || value <= 0) return null;
  return Math.round(value * 1_000_000);
}
