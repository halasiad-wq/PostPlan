import { useState } from "react";
import { Check, Receipt, Printer } from "lucide-react";
import { api } from "../api";
import { useAuth } from "../App";
import { useLanguage } from "../i18n";
import { useData } from "../hooks";
import {
  Btn,
  Card,
  Confirm,
  Empty,
  ErrorState,
  Modal,
  PageTitle,
  Spinner,
  StatusBadge,
  fmtDate,
  message,
  money,
  useToast,
} from "../ui";
export default function PlanPage() {
  const { t, language } = useLanguage();
  const { refresh, canWrite } = useAuth();
  const toast = useToast();
  const { data, error, loading, reload } = useData("/billing");
  const [checkout, setCheckout] = useState<any>(null),
    [invoice, setInvoice] = useState<any>(null),
    [busy, setBusy] = useState(false),
    [action, setAction] = useState("");
  const update = async (path: string) => {
    setBusy(true);
    try {
      const r = await api("/billing/" + path, { method: "POST" });
      toast("ok", r.message);
      await refresh();
      reload();
      setAction("");
    } catch (e) {
      toast("err", message(e));
    } finally {
      setBusy(false);
    }
  };
  const startCheckout = async (plan: string) => {
    setBusy(true);
    try {
      setCheckout(
        await api("/billing/checkouts", { method: "POST", body: { plan } }),
      );
    } catch (e) {
      toast("err", message(e));
    } finally {
      setBusy(false);
    }
  };
  const pay = async (result: string) => {
    setBusy(true);
    try {
      const r = await api("/billing/checkouts/" + checkout.id + "/complete", {
        method: "POST",
        body: { result },
      });
      toast(
        r.status === "paid" ? "ok" : "err",
        t(
          r.status === "paid"
            ? "Payment completed. Your plan is active."
            : "Payment declined. Your plan was not changed.",
        ),
      );
      setCheckout(null);
      if (r.invoice) setInvoice(r.invoice);
      await refresh();
      reload();
    } catch (e) {
      toast("err", message(e));
    } finally {
      setBusy(false);
    }
  };
  if (loading) return <Spinner />;
  if (error) return <ErrorState error={error} retry={reload} />;
  return (
    <>
      <PageTitle
        title={t("Subscription")}
        sub={t("Simple plans. Room to grow.")}
      />
      <div className="notice neutral">
        {t("Local payment simulator. No real charges.")}
      </div>
      <Card className="section-head">
        <div>
          <h2>
            {t("Current plan")}: {data.subscription.name}
          </h2>
          <small>
            {data.usage.used} / {data.usage.limit} {t("posts / month")} ·{" "}
            {data.counts.brands} {t("brands")} · {data.counts.members}{" "}
            {t("team members")}
          </small>
        </div>
        <div className="actions">
          <StatusBadge status={data.subscription.subscriptionStatus} />
          {data.subscription.periodEnd && (
            <small>
              {t("Ends")}: {fmtDate(data.subscription.periodEnd, language)}
            </small>
          )}
        </div>
      </Card>
      <div className="plan-grid" style={{ marginTop: 24 }}>
        {data.plans.map((p: any) => (
          <Card
            className={"plan-card " + (p.id === "pro" ? "featured" : "")}
            key={p.id}
          >
            <div className="section-head">
              <h2>{t(p.name)}</h2>
              {data.subscription.id === p.id && (
                <span className="badge">{t("Your plan")}</span>
              )}
            </div>
            <div className="plan-price">
              {money(p.amount, language)} <small>/ {t("per month")}</small>
            </div>
            <ul className="plan-list">
              <li>
                <Check size={18} />
                {p.post_limit} {t("posts / month")}
              </li>
              <li>
                <Check size={18} />
                {p.business_limit} {t("brands")}
              </li>
              <li>
                <Check size={18} />
                {p.member_limit} {t("team members")}
              </li>
              {p.analytics && (
                <li>
                  <Check size={18} />
                  {t("Performance tracking")}
                </li>
              )}
            </ul>
            {p.id === "free" ? (
              <Btn
                variant="ghost"
                disabled={busy || !canWrite || data.subscription.id === "free"}
                onClick={() => setAction("downgrade")}
              >
                {t("Switch to Free")}
              </Btn>
            ) : (
              <Btn
                disabled={busy || !canWrite}
                variant={p.id === "pro" ? "primary" : "ghost"}
                onClick={() => startCheckout(p.id)}
              >
                {t(
                  data.subscription.id === p.id
                    ? "Simulate payment"
                    : "Choose a plan",
                )}
              </Btn>
            )}
          </Card>
        ))}
      </div>
      <Card>
        <p className="muted" style={{ fontSize: 14 }}>
          {t(
            "A paid period lasts 30 days. Renewing the same plan adds 30 days. There are no automatic charges.",
          )}
        </p>
        <div className="actions">
          {data.subscription.id === "free" && !data.counts.trialUsed && (
            <Btn
              variant="ghost"
              disabled={busy || !canWrite}
              onClick={() => update("trial")}
            >
              {t("Start 14-day Pro trial")}
            </Btn>
          )}
          {data.counts.trialUsed && (
            <span className="badge">{t("Trial used")}</span>
          )}
          {data.subscription.id !== "free" &&
            !data.subscription.cancelAtPeriodEnd && (
              <Btn
                variant="ghost"
                disabled={busy || !canWrite}
                onClick={() => setAction("cancel")}
              >
                {t("Cancel renewal")}
              </Btn>
            )}
        </div>
      </Card>
      <Card className="invoice-list spaced">
        <div className="section-head">
          <h2>{t("Invoices")}</h2>
          <Receipt size={21} />
        </div>
        {data.invoices.length ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{t("Invoice")}</th>
                  <th>{t("Date")}</th>
                  <th>{t("Your plan")}</th>
                  <th>{t("Amount")}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.invoices.map((i: any) => (
                  <tr key={i.id}>
                    <td>{i.number}</td>
                    <td>{fmtDate(i.created_at, language)}</td>
                    <td>{i.plan_name}</td>
                    <td>{money(i.amount, language)}</td>
                    <td>
                      <Btn variant="ghost" onClick={() => setInvoice(i)}>
                        {t("Details")}
                      </Btn>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty>{t("No invoices yet.")}</Empty>
        )}
      </Card>
      {checkout && (
        <Modal
          title={t("Checkout")}
          onClose={() => {
            if (!busy) setCheckout(null);
          }}
        >
          <p className="notice neutral">
            {t(
              "This is a local payment simulator. Do not enter card details. No real money is collected and no payment provider is contacted.",
            )}
          </p>
          <h2>
            {data.plans.find((p: any) => p.id === checkout.plan_id)?.name} ·{" "}
            {money(checkout.amount, language)}
          </h2>
          <div className="modal-actions">
            <Btn variant="ghost" disabled={busy} onClick={() => pay("decline")}>
              {t("Simulate decline")}
            </Btn>
            <Btn disabled={busy} onClick={() => pay("success")}>
              {t("Simulate payment")}
            </Btn>
          </div>
        </Modal>
      )}
      {invoice && (
        <Modal title={t("Invoice")} onClose={() => setInvoice(null)}>
          <div className="invoice-paper">
            <span className="badge">{t("Simulated payment receipt")}</span>
            <h2>PostPlan · {invoice.number}</h2>
            <p className="muted">
              {t("Local payment simulator. No real charges.")}
            </p>
            <dl>
              <div>
                <dt>{t("Your plan")}</dt>
                <dd>{invoice.plan_name}</dd>
              </div>
              <div>
                <dt>{t("Amount")}</dt>
                <dd>{money(invoice.amount, language)}</dd>
              </div>
              <div>
                <dt>{t("Date")}</dt>
                <dd>{fmtDate(invoice.created_at, language)}</dd>
              </div>
              <div>
                <dt>{t("Period")}</dt>
                <dd>
                  {fmtDate(invoice.period_start, language)} –{" "}
                  {fmtDate(invoice.period_end, language)}
                </dd>
              </div>
            </dl>
          </div>
          <div className="modal-actions">
            <Btn variant="ghost" onClick={() => window.print()}>
              <Printer size={17} />
              {t("Print")}
            </Btn>
          </div>
        </Modal>
      )}
      {action && (
        <Confirm
          title={t("Confirm change?")}
          text={t(
            "Existing content stays. New actions follow the selected plan limits.",
          )}
          confirmLabel={t("Change plan")}
          onClose={() => setAction("")}
          onConfirm={() => update(action)}
        />
      )}
    </>
  );
}
