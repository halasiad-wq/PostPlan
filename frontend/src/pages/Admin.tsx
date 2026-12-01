import { useState } from "react";
import { Store, Users, FileText, Receipt } from "lucide-react";
import { api } from "../api";
import { useLanguage } from "../i18n";
import { useData } from "../hooks";
import {
  Btn,
  Card,
  Empty,
  ErrorState,
  Field,
  Modal,
  PageTitle,
  Spinner,
  StatusBadge,
  inputCls,
  message,
  money,
  useToast,
} from "../ui";
export default function AdminPage() {
  const { t, language } = useLanguage();
  const toast = useToast();
  const { data, error, loading, reload } = useData("/admin");
  const [filter, setFilter] = useState(""),
    [review, setReview] = useState<any>(null),
    [status, setStatus] = useState("approved"),
    [note, setNote] = useState(""),
    [busy, setBusy] = useState(false);
  if (loading) return <Spinner />;
  if (error) return <ErrorState error={error} retry={reload} />;
  return (
    <>
      <PageTitle
        title={t("Workspace reviews")}
        sub={t("Review applications and keep workspaces accountable.")}
      />
      <div className="stats-grid">
        {[
          [Store, data.counts.workspaces, "Workspaces"],
          [Users, data.counts.users, "Users"],
          [FileText, data.counts.posts, "Posts"],
          [Receipt, money(data.counts.revenue, language), "Simulated revenue"],
        ].map(([Icon, v, l]: any) => (
          <div className="stat" key={l}>
            <div className="stat-icon">
              <Icon size={20} />
            </div>
            <div className="stat-label">{t(l)}</div>
            <div className="stat-value">{v}</div>
          </div>
        ))}
      </div>
      <Card>
        <div className="section-head">
          <h2>{t("Workspaces")}</h2>
          <select
            className={inputCls}
            style={{ width: "auto" }}
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            aria-label={t("Status")}
          >
            <option value="">{t("All workspaces")}</option>
            {["pending", "approved", "rejected", "suspended"].map((s) => (
              <option value={s} key={s}>
                {t(s)}
              </option>
            ))}
          </select>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{t("Workspace")}</th>
                <th>{t("Owner")}</th>
                <th>{t("Your plan")}</th>
                <th>{t("Status")}</th>
                <th>{t("Content")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.workspaces
                .filter((w: any) => !filter || w.status === filter)
                .map((w: any) => (
                  <tr key={w.id}>
                    <td>
                      <strong>{w.name}</strong>
                    </td>
                    <td>
                      {w.ownerName}
                      <small>{w.ownerEmail}</small>
                    </td>
                    <td>{w.plan}</td>
                    <td>
                      <StatusBadge status={w.status} />
                    </td>
                    <td>
                      {w.brands} {t("brands")} · {w.posts} {t("Posts")}
                    </td>
                    <td>
                      <Btn
                        variant="ghost"
                        onClick={() => {
                          setReview(w);
                          setNote(w.review_note || "");
                          setStatus(
                            w.status === "pending" ? "approved" : w.status,
                          );
                        }}
                      >
                        {t("Review workspace")}
                      </Btn>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </Card>
      <Card className="spaced">
        <h2>{t("Users")}</h2>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{t("Name")}</th>
                <th>{t("Email")}</th>
                <th>{t("Role")}</th>
                <th>{t("Status")}</th>
              </tr>
            </thead>
            <tbody>
              {data.users.map((u: any) => (
                <tr key={u.id}>
                  <td>{u.name}</td>
                  <td>{u.email}</td>
                  <td>
                    <StatusBadge status={u.role} />
                  </td>
                  <td>{t(u.active ? "active" : "Suspended")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <Card className="spaced">
        <h2>{t("Invoices")}</h2>
        {data.invoices.length ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{t("Invoice")}</th>
                  <th>{t("Workspace")}</th>
                  <th>{t("Amount")}</th>
                </tr>
              </thead>
              <tbody>
                {data.invoices.map((i: any) => (
                  <tr key={i.id}>
                    <td>{i.number}</td>
                    <td>{i.workspaceName}</td>
                    <td>{money(i.amount, language)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty>{t("No invoices yet.")}</Empty>
        )}
      </Card>
      {review && (
        <Modal title={t("Review workspace")} onClose={() => setReview(null)}>
          <h3>{review.name}</h3>
          <p className="muted">{review.ownerEmail}</p>
          <form
            className="form"
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              try {
                await api("/admin/workspaces/" + review.id + "/review", {
                  method: "POST",
                  body: { status, note },
                });
                setReview(null);
                reload();
                toast("ok", t("Saved successfully."));
              } catch (e) {
                toast("err", message(e));
              } finally {
                setBusy(false);
              }
            }}
          >
            <Field label={t("Decision")}>
              <select
                className={inputCls}
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                {["approved", "rejected", "suspended"].map((s) => (
                  <option value={s} key={s}>
                    {t(s)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t("Review note")}>
              <textarea
                className={inputCls}
                maxLength={500}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </Field>
            <Btn disabled={busy}>{t("Save review")}</Btn>
          </form>
        </Modal>
      )}
    </>
  );
}
