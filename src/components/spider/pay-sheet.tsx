import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { toast } from "sonner";
import { FREDDY_BAN, FREDDY_NOTE, PAY_TO } from "@/lib/spider/catalog";
import { formatUsdc, gapAccounts, paymentRequirements } from "@/lib/spider/engine";
import { useSpider } from "@/lib/spider/store";

export function PaySheet() {
  const pay = useSpider((state) => state.pay);
  const offers = useSpider((state) => state.offers);
  const skills = useSpider((state) => state.skills);
  const ledger = useSpider((state) => state.ledger);
  const creditMicro = useSpider((state) => state.creditMicro);
  const closePay = useSpider((state) => state.closePay);
  const acceptOffer = useSpider((state) => state.acceptOffer);
  const bookPass = useSpider((state) => state.bookPass);
  const [sig, setSig] = useState<string | null>(null);
  const [fault, setFault] = useState<string | null>(null);

  const offer = pay?.kind === "skill" ? offers.find((item) => item.id === pay.offerId) : null;
  const skill = offer ? skills.find((item) => item.id === offer.skillId) : null;
  const amount = pay?.kind === "pass" ? pay.amountMicro : offer?.quoteMicro ?? 0;
  const resource = pay?.kind === "pass" ? "/pass" : `/skill/${skill?.id ?? "unknown"}`;
  const description = pay?.kind === "pass" ? "prepaid-pass" : (skill?.name ?? "skill");
  const payload = paymentRequirements(resource, description, amount);
  const fundOpen = gapAccounts(ledger).open;
  const canFund = !!skill && skill.fundedTakes > 0 && fundOpen >= amount;
  const canCredit = creditMicro >= amount && amount > 0;

  function signatureFor(): string {
    const seed = offer?.id ?? `pass.${amount}`;
    return `sandbox.${seed}.${amount}`;
  }

  function bookSignature() {
    const signature = sig ?? signatureFor();
    if (pay?.kind === "pass") {
      const result = bookPass(amount, signature);
      if (!result.ok) {
        setFault(result.message);
        toast(result.message);
        return;
      }
      setSig(null);
      setFault(null);
      toast("Pass is pending. Settle it before it becomes credit.");
      return;
    }
    if (!offer) return;
    const result = acceptOffer(offer.id, "signature", signature);
    if (!result.ok) {
      setFault(result.message);
      toast(result.message);
      return;
    }
    setSig(null);
    setFault(null);
    toast("Receipt is pending. A signature is not settled.");
  }

  return (
    <Dialog.Root
      open={pay != null && (pay.kind === "pass" || !!offer)}
      onOpenChange={(open) => {
        if (!open) {
          setSig(null);
          setFault(null);
          closePay();
        }
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="sheet-overlay" />
        <Dialog.Content className="sheet" aria-describedby="pay-desc">
          <p className="kicker">402 payment required</p>
          <Dialog.Title className="skill-name" style={{ fontSize: "2rem" }}>
            {description}
          </Dialog.Title>
          <Dialog.Description id="pay-desc" className="lede">
            Base Sepolia USDC. The sandbox facilitator accepts this test payload. A real facilitator URL would settle
            on chain. Either way the desk writes pending_settlement. A signature alone is not settled.
          </Dialog.Description>
          <p className="price" style={{ fontSize: "2.6rem" }}>
            {formatUsdc(amount, amount >= 1_000_000 ? 2 : 4)}
          </p>
          <p className="kicker">USDC · pay to {PAY_TO}</p>
          {skill?.freddy ? (
            <p className="lede">
              {FREDDY_BAN} {FREDDY_NOTE}
            </p>
          ) : null}
          <pre className="pre">{JSON.stringify(payload, null, 2)}</pre>
          {sig ? (
            <p className="mono break" style={{ margin: 0 }}>
              PAYMENT-SIGNATURE: {sig}
            </p>
          ) : null}
          {fault ? (
            <p className="mono" style={{ margin: 0, color: "var(--color-silk)" }}>
              {fault}
            </p>
          ) : null}
          <div className="row-actions">
            {!sig ? (
              <button type="button" className="btn btn-silk" onClick={() => setSig(signatureFor())}>
                Retry with signature
              </button>
            ) : (
              <button type="button" className="btn btn-silk" onClick={bookSignature}>
                Book pending receipt
              </button>
            )}
            {canFund ? (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  if (!offer) return;
                  const result = acceptOffer(offer.id, "fund", "");
                  if (!result.ok) {
                    setFault(result.message);
                    toast(result.message);
                    return;
                  }
                  toast("The hole cut paid this take.");
                }}
              >
                Let the loom pay
              </button>
            ) : null}
            {canCredit && pay?.kind === "skill" ? (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  if (!offer) return;
                  const result = acceptOffer(offer.id, "credit", "");
                  if (!result.ok) {
                    setFault(result.message);
                    toast(result.message);
                    return;
                  }
                  toast("Cleared from prepaid credit.");
                }}
              >
                Use credit {formatUsdc(creditMicro)}
              </button>
            ) : null}
            <Dialog.Close className="btn btn-text" type="button">
              Close
            </Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
