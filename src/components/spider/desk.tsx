import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { toast } from "sonner";
import {
  adviceFor,
  collectedMicro,
  formatUsdc,
  formatWhen,
  gapAccounts,
  hotRank,
  inFlightMicro,
  ledgerCsv,
  parseUsdc,
  passesInFlight,
} from "@/lib/spider/engine";
import { useSpider } from "@/lib/spider/store";
import type { LedgerLine, Listing } from "@/lib/spider/types";

function HotTip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number }>;
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="tip">
      <div>{label}</div>
      {payload.map((item) => (
        <div key={String(item.name)}>
          {item.name} {item.value}
        </div>
      ))}
    </div>
  );
}

function PendingCard({ line }: { line: LedgerLine }) {
  const settle = useSpider((state) => state.settle);
  const [reference, setReference] = useState("");
  const [fault, setFault] = useState<string | null>(null);

  function submit(ref: string) {
    const result = settle(line.id, ref);
    if (!result.ok) {
      setFault(`${result.status ?? ""} ${result.message}`.trim());
      toast(result.message);
      return;
    }
    setFault(null);
    toast("Settled.");
  }

  return (
    <article className="panel stack">
      <div className="row-actions" style={{ justifyContent: "space-between" }}>
        <p className="kicker">
          {line.type} · pending · {line.channel}
        </p>
        <p className="kicker">{formatWhen(line.date)}</p>
      </div>
      <p style={{ margin: 0, fontWeight: 700 }}>
        {line.skill} · {line.buyer}
      </p>
      <p className="mono" style={{ margin: 0 }}>
        {line.type === "commission" ? formatUsdc(line.commissionMicro) : formatUsdc(line.amountMicro)} USDC
        {line.type === "commission" ? ` commission on ${formatUsdc(line.amountMicro, 2)} sale` : ""}
      </p>
      <p className="lede break" style={{ margin: 0 }}>
        {line.notes}
      </p>
      {line.heldSignature ? (
        <p className="mono break" style={{ margin: 0, color: "var(--color-mist)" }}>
          Held signature {line.heldSignature}
        </p>
      ) : null}
      <label className="stack">
        <span className="kicker">Tx hash or x402 reference</span>
        <input
          className="field"
          value={reference}
          autoComplete="off"
          placeholder="Paste the reference"
          onChange={(event) => setReference(event.target.value)}
        />
      </label>
      <p className="lede" style={{ margin: 0 }}>
        Posting here is the reconcile. Holding the signature is not. Header x-owner-key is sent with the call.
      </p>
      {fault ? (
        <p className="mono" style={{ margin: 0, color: "var(--color-silk)" }}>
          {fault}
        </p>
      ) : null}
      <div className="row-actions">
        <button type="button" className="btn btn-silk" onClick={() => submit(reference)}>
          Mark settled
        </button>
        {line.heldSignature ? (
          <button type="button" className="btn btn-ghost" onClick={() => setReference(line.heldSignature ?? "")}>
            Use held signature
          </button>
        ) : null}
      </div>
    </article>
  );
}

function ListingCard({ listing }: { listing: Listing }) {
  const markSold = useSpider((state) => state.markSold);
  const reopenListing = useSpider((state) => state.reopenListing);
  const [sale, setSale] = useState("");
  const [pct, setPct] = useState("");
  const [fault, setFault] = useState<string | null>(null);

  function sell() {
    if (!pct.trim()) {
      const message = "Set the commission % before this sale is written.";
      setFault(message);
      toast(message);
      return;
    }
    const saleMicro = parseUsdc(sale);
    const commissionPct = Number(pct);
    if (saleMicro == null) {
      setFault("Enter the sale amount.");
      return;
    }
    const result = markSold(listing.id, saleMicro, commissionPct);
    if (!result.ok) {
      setFault(result.message);
      toast(result.message);
      return;
    }
    setFault(null);
    toast("Sale written. Commission is in flight.");
  }

  return (
    <article className="panel stack">
      <div className="row-actions" style={{ justifyContent: "space-between" }}>
        <h3 style={{ margin: 0 }}>{listing.title}</h3>
        <p className="kicker">{listing.status}</p>
      </div>
      <p className="break" style={{ margin: 0, whiteSpace: "pre-wrap" }}>
        {listing.body}
      </p>
      {listing.status === "draft" ? (
        <>
          <div className="two">
            <label className="stack">
              <span className="kicker">Sale USDC</span>
              <input
                className="field"
                inputMode="decimal"
                value={sale}
                placeholder="12.00"
                onChange={(event) => setSale(event.target.value)}
              />
            </label>
            <label className="stack">
              <span className="kicker">Commission %</span>
              <input
                className="field"
                inputMode="decimal"
                value={pct}
                placeholder="Required"
                onChange={(event) => setPct(event.target.value)}
              />
            </label>
          </div>
          {fault ? (
            <p className="mono" style={{ margin: 0, color: "var(--color-silk)" }}>
              {fault}
            </p>
          ) : null}
          <button type="button" className="btn btn-silk" onClick={sell}>
            Mark sold
          </button>
        </>
      ) : (
        <div className="row-actions">
          <p className="mono" style={{ margin: 0 }}>
            Sale {listing.saleMicro != null ? formatUsdc(listing.saleMicro, 2) : "—"} · {listing.commissionPct}%
          </p>
          <button type="button" className="btn btn-ghost" onClick={() => reopenListing(listing.id)}>
            Reopen draft
          </button>
        </div>
      )}
    </article>
  );
}

function LedgerCard({ line }: { line: LedgerLine }) {
  const settle = useSpider((state) => state.settle);
  const [fault, setFault] = useState<string | null>(null);
  const amount = line.type === "commission" ? line.commissionMicro : line.amountMicro;

  return (
    <article className="stack" style={{ paddingBottom: 12, boxShadow: "0 1px 0 var(--color-rule)" }}>
      <div className="row-actions" style={{ justifyContent: "space-between" }}>
        <p className="kicker">
          {formatWhen(line.date)} · {line.type} · {line.channel}
        </p>
        <p className="kicker" style={{ color: line.status === "settled" ? "var(--color-silk)" : "var(--color-mist)" }}>
          {line.status === "settled" ? "Settled" : "Pending"}
        </p>
      </div>
      <p style={{ margin: 0 }}>
        <strong>{line.skill}</strong> · {line.buyer}
      </p>
      <p className="mono" style={{ margin: 0 }}>
        {formatUsdc(amount)} USDC · {line.amountMicro} µ
        {line.commissionMicro ? ` · commission ${line.commissionMicro} µ` : ""}
      </p>
      <p className="lede break" style={{ margin: 0 }}>
        {line.paymentReference || "No reference yet"} · {line.notes}
      </p>
      {line.status === "settled" ? (
        <button
          type="button"
          className="btn btn-text"
          onClick={() => {
            const result = settle(line.id, line.paymentReference || "again");
            if (!result.ok) {
              setFault(`${result.status} ${result.message}`);
              toast(result.message);
            }
          }}
        >
          Try to settle again
        </button>
      ) : null}
      {fault ? (
        <p className="mono" style={{ margin: 0, color: "var(--color-silk)" }}>
          {fault}
        </p>
      ) : null}
    </article>
  );
}

export function Desk() {
  const skills = useSpider((state) => state.skills);
  const ledger = useSpider((state) => state.ledger);
  const listings = useSpider((state) => state.listings);
  const ownerKey = useSpider((state) => state.ownerKey);
  const creditMicro = useSpider((state) => state.creditMicro);
  const setOwnerKey = useSpider((state) => state.setOwnerKey);
  const setFloor = useSpider((state) => state.setFloor);
  const weave = useSpider((state) => state.weave);
  const reset = useSpider((state) => state.reset);
  const [confirmReset, setConfirmReset] = useState(false);
  const [chartOn, setChartOn] = useState(false);

  useEffect(() => {
    setChartOn(true);
  }, []);

  const collected = collectedMicro(ledger);
  const inFlight = inFlightMicro(ledger);
  const passFlight = passesInFlight(ledger);
  const gap = gapAccounts(ledger);
  const hot = hotRank(skills);
  const maxLook = Math.max(1, ...hot.map((skill) => skill.looks));
  const advice = skills.map(adviceFor).filter((item): item is NonNullable<typeof item> => item != null);
  const pending = ledger.filter((line) => line.status === "pending_settlement");
  const chart = hot.slice(0, 6).map((skill) => ({
    name: skill.name.split(" ")[0],
    looks: skill.looks,
    takes: skill.accepts,
  }));

  function download() {
    const blob = new Blob([ledgerCsv(ledger)], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "trendy-spider-ledger.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="stack">
      <header className="stack">
        <p className="kicker">Owner desk</p>
        <h2 className="skill-name">Only settled counts.</h2>
        <p className="lede">
          A signature is not a settlement. In flight stays in flight until you paste a reference. A second try returns
          409. This is a service-fee loop, not a token trade, and not a promise of profit.
        </p>
      </header>

      <div className="stats">
        <div className="stat">
          <span className="kicker">Collected</span>
          <b>{formatUsdc(collected)}</b>
        </div>
        <div className="stat">
          <span className="kicker">In flight</span>
          <b>{formatUsdc(inFlight)}</b>
        </div>
        <div className="stat">
          <span className="kicker">Hole cut open</span>
          <b>{formatUsdc(gap.open)}</b>
        </div>
        <div className="stat">
          <span className="kicker">Pass credit</span>
          <b>{formatUsdc(creditMicro)}</b>
        </div>
      </div>
      {passFlight > 0 ? <p className="lede">Passes in flight {formatUsdc(passFlight)} USDC. They are not credit yet.</p> : null}

      <section className="stack">
        <h3 style={{ margin: 0 }}>Optimizer</h3>
        <p className="lede" style={{ margin: 0 }}>
          Raise where takes hold near the floor. Ease where gaze does not convert. Settling the pipe grows the hole
          cut, which is how a missing skill gets its first proof.
        </p>
        {advice.length === 0 ? <p className="lede">No floor move is justified right now.</p> : null}
        {advice.map((item) => {
          const skill = skills.find((entry) => entry.id === item.skillId);
          if (!skill) return null;
          return (
            <article key={item.skillId} className="panel stack">
              <p className="kicker">{item.kind === "raise" ? "Raise the floor" : "Ease the floor"}</p>
              <h3 style={{ margin: 0 }}>{skill.name}</h3>
              <p className="lede" style={{ margin: 0 }}>
                {item.reason}
              </p>
              <p className="mono" style={{ margin: 0 }}>
                {formatUsdc(skill.floorMicro)} → {formatUsdc(item.nextFloor)} USDC
              </p>
              <button type="button" className="btn btn-silk" onClick={() => setFloor(item.skillId, item.nextFloor)}>
                Apply {item.kind}
              </button>
            </article>
          );
        })}
      </section>

      <section className="panel stack">
        <h3 style={{ margin: 0 }}>What’s hot</h3>
        <p className="lede" style={{ margin: 0 }}>
          Ranked by looks and accepted offers. Mist is looks. Silk is takes.
        </p>
        <div className="chart-box">
          {chartOn ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chart} barGap={4}>
                <XAxis dataKey="name" tick={{ fill: "var(--color-mist)", fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} width={28} tick={{ fill: "var(--color-mist)", fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip content={<HotTip />} cursor={{ fill: "transparent" }} />
                <Bar dataKey="looks" fill="var(--color-mist)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="takes" fill="var(--color-silk)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : null}
        </div>
        {hot.map((skill) => (
          <div key={skill.id} className="stack">
            <div className="row-actions" style={{ justifyContent: "space-between" }}>
              <span>{skill.name}</span>
              <span className="mono">
                {skill.looks} looks · {skill.accepts} takes
              </span>
            </div>
            <div className="hot-track" aria-hidden="true">
              <span className="hot-looks" style={{ transform: `scaleX(${skill.looks / maxLook})` }} />
              <span className="hot-takes" style={{ transform: `scaleX(${skill.accepts / maxLook})` }} />
            </div>
          </div>
        ))}
      </section>

      <section className="stack">
        <h3 style={{ margin: 0 }}>Pending settlements</h3>
        {pending.length === 0 ? <p className="lede">Nothing in flight.</p> : null}
        {pending.map((line) => (
          <PendingCard key={line.id} line={line} />
        ))}
      </section>

      <section className="stack">
        <div className="row-actions" style={{ justifyContent: "space-between" }}>
          <h3 style={{ margin: 0 }}>ClawMarket</h3>
          <button
            type="button"
            className="btn btn-silk"
            onClick={() => {
              const result = weave();
              toast(result.ok ? "Weaver wrote the drafts." : result.message);
            }}
          >
            Weave drafts
          </button>
        </div>
        <p className="lede" style={{ margin: 0 }}>
          Weaver writes up to three drafts for your stock, free to you. Reopen any draft. Mark sold uses the commission
          % on the form. If it is empty, the desk asks you to set it.
        </p>
        {listings.length === 0 ? <p className="lede">Weaver has not written your stock yet.</p> : null}
        {listings.map((listing) => (
          <ListingCard key={listing.id} listing={listing} />
        ))}
      </section>

      <section className="panel stack">
        <div className="row-actions" style={{ justifyContent: "space-between" }}>
          <h3 style={{ margin: 0 }}>Ledger</h3>
          <button type="button" className="btn btn-ghost" onClick={download}>
            <Download size={16} aria-hidden="true" />
            CSV
          </button>
        </div>
        {ledger.map((line) => (
          <LedgerCard key={line.id} line={line} />
        ))}
      </section>

      <section className="panel stack">
        <label className="stack">
          <span className="kicker">x-owner-key</span>
          <input
            className="field"
            value={ownerKey}
            autoComplete="off"
            onChange={(event) => setOwnerKey(event.target.value)}
          />
        </label>
        <p className="lede" style={{ margin: 0 }}>
          Desk calls send this key. The preview key is spider-owner until you change it.
        </p>
        {confirmReset ? (
          <div className="row-actions">
            <button type="button" className="btn btn-silk" onClick={() => reset()}>
              Confirm reset
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setConfirmReset(false)}>
              Cancel
            </button>
          </div>
        ) : (
          <button type="button" className="btn btn-ghost" onClick={() => setConfirmReset(true)}>
            Reset the floor
          </button>
        )}
      </section>
    </div>
  );
}
