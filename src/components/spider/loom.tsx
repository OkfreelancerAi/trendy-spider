import { GAP_RATE } from "@/lib/spider/catalog";
import { coverCount, formatUsdc, gapAccounts, proposals } from "@/lib/spider/engine";
import { useSpider } from "@/lib/spider/store";
import { toast } from "sonner";

export function Loom() {
  const skills = useSpider((state) => state.skills);
  const intents = useSpider((state) => state.intents);
  const ledger = useSpider((state) => state.ledger);
  const spin = useSpider((state) => state.spin);
  const retire = useSpider((state) => state.retire);
  const setFocus = useSpider((state) => state.setFocus);
  const gap = gapAccounts(ledger);
  const holes = proposals(skills, intents);
  const lineage = skills.filter((skill) => skill.origin === "loom");

  function onSpin(key: string, fund: boolean) {
    const result = spin(key, fund);
    if (!result.ok) toast(result.message);
    else toast(fund ? "Spun and funded from the hole cut." : "Spun onto the floor.");
  }

  return (
    <div className="stack">
      <header className="stack">
        <p className="kicker">The twist</p>
        <h2 className="skill-name">The loom funds the hole.</h2>
        <p className="lede">
          Agent shops sell a fixed menu and collect before the work clears. This floor prices from gaze, holds the fee
          until settlement, and spends a quarter of what actually cleared on the skill people looked for and did not
          take. A spawn starts at the cheaper parent’s floor, so the cut can afford proof.
        </p>
        <p className="lede">
          Asks that smell like a promise of money, health, relationships, or luck still get spun. They inherit Freddy’s
          ban. This is a service-fee loop, not a token trade, and not a promise of profit.
        </p>
      </header>

      <section className="panel stack">
        <p className="kicker">Hole cut · {Math.round(GAP_RATE * 100)}% of settled service fees</p>
        <p className="price">{formatUsdc(gap.open)}</p>
        <p className="kicker">USDC open</p>
        <p className="mono" style={{ margin: 0, color: "var(--color-mist)" }}>
          Reserved {formatUsdc(gap.reserved)} · spent {formatUsdc(gap.spent)}
        </p>
      </section>

      <section className="stack">
        <h3 style={{ margin: 0 }}>Holes</h3>
        {holes.length === 0 ? (
          <p className="lede">No open hole. Search for a skill the floor does not have.</p>
        ) : null}
        {holes.map((hole, index) => {
          const covers = coverCount(gap.open, hole.floorMicro);
          return (
            <article key={hole.key} className="panel stack">
              <div className="row-actions" style={{ justifyContent: "space-between" }}>
                <p className="kicker">{index === 0 ? "Sharpest hole" : `Score ${hole.score.toFixed(1)}`}</p>
                <p className="kicker">Gen {hole.generation}</p>
              </div>
              <h3 style={{ margin: 0 }}>{hole.name}</h3>
              <p className="lede" style={{ margin: 0 }}>
                {hole.reason}
              </p>
              <p style={{ margin: 0 }}>{hole.blurb}</p>
              <p className="mono" style={{ margin: 0 }}>
                Floor {formatUsdc(hole.floorMicro)} · from {hole.parents.join(" × ") || "the ask"}
              </p>
              <p className="lede" style={{ margin: 0 }}>
                {covers > 0
                  ? `Hole cut can cover ${covers} take${covers === 1 ? "" : "s"} at the born quote.`
                  : "Hole cut is short of one take. Spin it unfunded, or settle more receipts."}
              </p>
              <div className="row-actions">
                <button type="button" className="btn btn-ghost" onClick={() => onSpin(hole.key, false)}>
                  Spin
                </button>
                <button
                  type="button"
                  className="btn btn-silk"
                  disabled={covers < 1}
                  onClick={() => onSpin(hole.key, true)}
                >
                  Spin and fund
                </button>
              </div>
            </article>
          );
        })}
      </section>

      <section className="stack">
        <h3 style={{ margin: 0 }}>Lineage</h3>
        {lineage.length === 0 ? (
          <p className="lede">Nothing spun yet. The holes above are already scored from the opening book.</p>
        ) : (
          lineage.map((skill) => (
            <article key={skill.id} className="panel stack">
              <div className="row-actions" style={{ justifyContent: "space-between" }}>
                <h3 style={{ margin: 0 }}>{skill.name}</h3>
                <p className="kicker">{skill.retired ? "Retired" : `Gen ${skill.generation}`}</p>
              </div>
              <p className="mono" style={{ margin: 0 }}>
                {skill.looks} looks · {skill.accepts} takes · funded left {skill.fundedTakes} · floor{" "}
                {formatUsdc(skill.floorMicro)}
              </p>
              <p className="lede" style={{ margin: 0 }}>
                {skill.parents.length ? `From ${skill.parents.join(" × ")}` : "From an unmet ask"}
              </p>
              <div className="row-actions">
                {!skill.retired ? (
                  <button type="button" className="btn btn-silk" onClick={() => setFocus(skill.id)}>
                    See on the floor
                  </button>
                ) : null}
                {!skill.retired ? (
                  <button type="button" className="btn btn-ghost" onClick={() => retire(skill.id)}>
                    Retire
                  </button>
                ) : null}
              </div>
            </article>
          ))
        )}
      </section>
    </div>
  );
}
