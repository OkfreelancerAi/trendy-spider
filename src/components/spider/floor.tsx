import { Eye } from "lucide-react";
import { PASSES } from "@/lib/spider/catalog";
import { formatUsdc, hotRank, premiumPct, quoteMicro } from "@/lib/spider/engine";
import { useSpider } from "@/lib/spider/store";

export function Floor() {
  const skills = useSpider((state) => state.skills);
  const offers = useSpider((state) => state.offers);
  const tape = useSpider((state) => state.tape);
  const focusId = useSpider((state) => state.focusId);
  const creditMicro = useSpider((state) => state.creditMicro);
  const gaze = useSpider((state) => state.gaze);
  const openSkillPay = useSpider((state) => state.openSkillPay);
  const openPass = useSpider((state) => state.openPass);
  const declineOffer = useSpider((state) => state.declineOffer);
  const setFocus = useSpider((state) => state.setFocus);

  const ranked = hotRank(skills);
  const focus = ranked.find((skill) => skill.id === focusId) ?? ranked[0];
  const yours = offers.filter((offer) => offer.status === "open" && offer.buyer === "you");
  const agents = offers.filter((offer) => offer.status === "open" && offer.buyer !== "you");

  return (
    <div className="stack">
      <div className="floor-grid">
        <div className="menu">
          <p className="kicker" style={{ padding: "8px 12px 4px" }}>
            What’s hot
          </p>
          {ranked.map((skill) => {
            const quote = quoteMicro(skill.floorMicro, skill.heat);
            return (
              <button
                key={skill.id}
                type="button"
                className="skill-row"
                aria-current={focus?.id === skill.id}
                onClick={() => setFocus(skill.id)}
              >
                <span>
                  <span style={{ display: "block", fontWeight: 700 }}>{skill.name}</span>
                  <span className="kicker">
                    {skill.origin === "loom" ? `Gen ${skill.generation}` : "Stock"} · {skill.looks} looks
                  </span>
                </span>
                <span className="mono" style={{ color: "var(--color-silk)" }}>
                  {formatUsdc(quote)}
                </span>
              </button>
            );
          })}
        </div>

        {focus ? (
          <article className="panel stack">
            <div className="row-actions" style={{ justifyContent: "space-between" }}>
              <p className="kicker">
                {focus.origin === "loom" ? `Loom · gen ${focus.generation}` : "Stock · gen 0"}
                {focus.traits.length ? ` · ${focus.traits.join(" · ")}` : ""}
              </p>
              <p className="kicker">+{premiumPct(focus.heat)}% gaze · cap 40%</p>
            </div>
            <h2 className="skill-name">{focus.name}</h2>
            <p className="lede" style={{ margin: 0 }}>
              {focus.blurb}
            </p>
            {focus.freddy ? (
              <p className="kicker">No promise of money, health, relationships, or luck.</p>
            ) : null}
            {focus.id === "freddy-scan" ? (
              <p className="lede" style={{ margin: 0 }}>
                0.25 USDC is a starting floor. Compare it with your model cost before you raise it.
              </p>
            ) : null}
            <div>
              <p className="price">{formatUsdc(quoteMicro(focus.floorMicro, focus.heat))}</p>
              <p className="kicker" style={{ marginTop: 8 }}>
                USDC live · floor {formatUsdc(focus.floorMicro)} · eases when the floor goes quiet
              </p>
            </div>
            <div className="meter" aria-hidden="true">
              <span style={{ transform: `scaleX(${Math.min(1, Math.max(0.04, focus.heat))})` }} />
            </div>
            <p className="mono" style={{ margin: 0, color: "var(--color-mist)" }}>
              {focus.looks} looks · {focus.accepts} accepted
              {focus.fundedTakes > 0 ? ` · hole cut may cover ${focus.fundedTakes}` : ""}
            </p>
            {focus.parents.length ? (
              <div className="row-actions">
                {focus.parents.map((parent) => (
                  <button key={parent} type="button" className="btn btn-ghost" onClick={() => setFocus(parent)}>
                    From {parent}
                  </button>
                ))}
              </div>
            ) : null}
            <div className="row-actions">
              <button type="button" className="btn btn-ghost" onClick={() => gaze(focus.id)}>
                <Eye size={16} aria-hidden="true" />
                Watch
              </button>
              <button type="button" className="btn btn-silk" onClick={() => openSkillPay(focus.id)}>
                Take the offer
              </button>
            </div>
            {focus.fundedTakes > 0 ? (
              <p className="lede" style={{ margin: 0 }}>
                This spawn is on the hole cut. If the open cut still clears the quote, you can let the loom pay
                instead of sending a 402.
              </p>
            ) : null}
          </article>
        ) : (
          <article className="panel">
            <p>The floor is empty.</p>
          </article>
        )}
      </div>

      <div className="two">
        <section className="panel stack">
          <h3 style={{ margin: 0 }}>Offers out</h3>
          <p className="lede" style={{ margin: 0 }}>
            A look or a search sends the price. Taking it is the only next step.
          </p>
          {yours.length === 0 && agents.length === 0 ? (
            <p className="lede" style={{ margin: 0 }}>
              No open offer. Watch a skill, or let the subagents walk.
            </p>
          ) : null}
          {yours.map((offer) => (
            <div key={offer.id} className="row-actions" style={{ justifyContent: "space-between" }}>
              <span className="break">
                You · {offer.skillId} · <span className="mono">{formatUsdc(offer.quoteMicro)} USDC</span>
              </span>
              <span className="row-actions">
                <button type="button" className="btn btn-silk" onClick={() => openSkillPay(offer.skillId)}>
                  Take
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => declineOffer(offer.id)}>
                  Decline
                </button>
              </span>
            </div>
          ))}
          {agents.map((offer) => (
            <p key={offer.id} className="mono" style={{ margin: 0 }}>
              {offer.buyer} · {offer.skillId} · {formatUsdc(offer.quoteMicro)}
            </p>
          ))}
        </section>

        <section className="panel stack">
          <h3 style={{ margin: 0 }}>Prepaid passes</h3>
          <p className="lede" style={{ margin: 0 }}>
            1, 5, or 20 USDC. Credit lands only after the desk settles the pass.
            {creditMicro > 0 ? ` Open credit ${formatUsdc(creditMicro)} USDC.` : ""}
          </p>
          <div className="row-actions">
            {PASSES.map((amount) => (
              <button key={amount} type="button" className="btn btn-ghost" onClick={() => openPass(amount)}>
                {formatUsdc(amount, 2)} USDC
              </button>
            ))}
          </div>
        </section>
      </div>

      <section className="panel" aria-live="polite">
        <p className="kicker">Floor tape</p>
        <div className="stack" style={{ marginTop: 8 }}>
          {tape.slice(0, 5).map((line) => (
            <p key={line.id} className="break" style={{ margin: 0 }}>
              <span className="kicker">{line.at.slice(11, 16)} · </span>
              {line.text}
            </p>
          ))}
        </div>
      </section>
    </div>
  );
}
