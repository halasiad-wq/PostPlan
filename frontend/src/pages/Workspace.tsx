import { useState } from "react";
import { Users, History, Copy, Trash2 } from "lucide-react";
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
  Field,
  PageTitle,
  Spinner,
  StatusBadge,
  fmtDate,
  inputCls,
  message,
  copyText,
  useToast,
} from "../ui";
export function TeamPage() {
  const { t, language } = useLanguage();
  const { canWrite } = useAuth();
  const toast = useToast();
  const { data, error, loading, reload } = useData("/workspace/team");
  const [email, setEmail] = useState(""),
    [role, setRole] = useState("editor"),
    [link, setLink] = useState(""),
    [busy, setBusy] = useState(false),
    [remove, setRemove] = useState<any>(null);
  if (loading) return <Spinner />;
  if (error) return <ErrorState error={error} retry={reload} />;
  return (
    <>
      <PageTitle title={t("Team")} sub={t("Your people. One shared plan.")} />
      <Card>
        <h2>{t("Invite a teammate")}</h2>
        <form
          className="form-grid"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            try {
              const r = await api("/workspace/invites", {
                method: "POST",
                body: { email, role },
              });
              setLink(
                location.origin +
                  r.joinPath +
                  "&email=" +
                  encodeURIComponent(email),
              );
              setEmail("");
              reload();
            } catch (e) {
              toast("err", message(e));
            } finally {
              setBusy(false);
            }
          }}
        >
          <Field label={t("Email")}>
            <input
              className={inputCls}
              type="email"
              required
              maxLength={254}
              value={email}
              disabled={!canWrite}
              onChange={(e) => setEmail(e.target.value)}
            />
          </Field>
          <Field label={t("Role")}>
            <select
              className={inputCls}
              value={role}
              disabled={!canWrite}
              onChange={(e) => setRole(e.target.value)}
            >
              <option value="editor">{t("Editor")}</option>
              <option value="viewer">{t("Viewer")}</option>
            </select>
          </Field>
          <div className="full">
            <Btn disabled={busy || !canWrite}>
              <Users size={17} />
              {t("Send invitation")}
            </Btn>
          </div>
        </form>
        {link && (
          <div style={{ marginTop: 20 }}>
            <p className="muted" style={{ fontSize: 13 }}>
              {t(
                "Copy this link and share it with your teammate. No email is sent.",
              )}
            </p>
            <div className="code-link">
              <input
                className={inputCls}
                aria-label={t("Invitation link")}
                readOnly
                value={link}
                dir="ltr"
                onFocus={(e) => e.target.select()}
              />
              <Btn
                variant="ghost"
                onClick={async () => {
                  try {
                    await copyText(link);
                    toast("ok", t("Copied."));
                  } catch (e) {
                    toast("err", message(e));
                  }
                }}
              >
                <Copy size={17} />
                {t("Copy")}
              </Btn>
            </div>
          </div>
        )}
      </Card>
      <Card className="spaced">
        <h2>{t("Members")}</h2>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{t("Name")}</th>
                <th>{t("Role")}</th>
                <th>{t("Status")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.members.map((m: any) => (
                <tr key={m.id}>
                  <td>
                    <strong>{m.name}</strong>
                    <small>{m.email}</small>
                  </td>
                  <td>
                    <StatusBadge status={m.role} />
                  </td>
                  <td>{t(m.active ? "active" : "Suspended")}</td>
                  <td>
                    {m.active && m.role !== "owner" && canWrite && (
                      <Btn
                        variant="ghost"
                        onClick={() => setRemove({ type: "member", ...m })}
                      >
                        {t("Deactivate")}
                      </Btn>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <Card className="spaced">
        <h2>{t("Invitations")}</h2>
        {data.invites.length ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{t("Email")}</th>
                  <th>{t("Role")}</th>
                  <th>{t("Expires")}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.invites.map((i: any) => (
                  <tr key={i.id}>
                    <td>{i.email}</td>
                    <td>{t(i.role)}</td>
                    <td>
                      {i.usedAt ? t("Used") : fmtDate(i.expiresAt, language)}
                    </td>
                    <td>
                      {!i.usedAt && canWrite && (
                        <button
                          className="icon-button"
                          aria-label={t("Revoke")}
                          onClick={() => setRemove({ type: "invite", ...i })}
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty>{t("No results yet.")}</Empty>
        )}
      </Card>
      {remove && (
        <Confirm
          title={t(
            remove.type === "member"
              ? "Deactivate member?"
              : "Delete invitation?",
          )}
          text={t(
            remove.type === "member"
              ? "Their sessions will be revoked. Existing content is kept."
              : "The link will stop working.",
          )}
          confirmLabel={t(remove.type === "member" ? "Deactivate" : "Revoke")}
          onClose={() => setRemove(null)}
          onConfirm={async () => {
            await api(
              "/workspace/" +
                (remove.type === "member" ? "members" : "invites") +
                "/" +
                remove.id,
              { method: "DELETE" },
            );
            setRemove(null);
            reload();
          }}
        />
      )}
    </>
  );
}
export function ActivityPage() {
  const { user } = useAuth();
  const { t, language } = useLanguage();
  const { data, error, loading, reload } = useData<any[]>(
    user.role === "admin" ? "/admin/activity" : "/workspace/activity",
  );
  return (
    <>
      <PageTitle title={t("Activity")} sub={t("Recent activity")} />
      {loading ? (
        <Spinner />
      ) : error ? (
        <ErrorState error={error} retry={reload} />
      ) : (
        <Card>
          {data?.length ? (
            data.map((a) => (
              <div className="timeline-item" key={a.id}>
                <span className="timeline-icon">
                  <History size={15} />
                </span>
                <div>
                  <p>{t(a.action)}</p>
                  <div style={{ fontSize: 13 }}>{a.detail}</div>
                  <small>
                    {a.actor} {a.workspace ? "· " + a.workspace : ""} ·{" "}
                    {fmtDate(a.createdAt || a.created_at, language)}
                  </small>
                </div>
              </div>
            ))
          ) : (
            <Empty>{t("No activity yet.")}</Empty>
          )}
        </Card>
      )}
    </>
  );
}
export function NotificationsPage() {
  const { t, language } = useLanguage();
  const toast = useToast();
  const { data, error, loading, reload } = useData<any[]>("/notifications");
  return (
    <>
      <PageTitle title={t("Notifications")} />
      {loading ? (
        <Spinner />
      ) : error ? (
        <ErrorState error={error} retry={reload} />
      ) : (
        <Card>
          {data?.length ? (
            data.map((n) => (
              <div
                className={"notification " + (n.readAt ? "" : "unread")}
                key={n.id}
              >
                <div>
                  <h3>{t(n.title)}</h3>
                  <p>{n.body}</p>
                  <small>{fmtDate(n.createdAt, language)}</small>
                </div>
                {n.readAt ? (
                  <span className="badge">{t("Read")}</span>
                ) : (
                  <Btn
                    variant="ghost"
                    onClick={async () => {
                      try {
                        await api("/notifications/" + n.id + "/read", {
                          method: "PATCH",
                        });
                        reload();
                      } catch (e) {
                        toast("err", message(e));
                      }
                    }}
                  >
                    {t("Mark read")}
                  </Btn>
                )}
              </div>
            ))
          ) : (
            <Empty>{t("No notifications. You are all caught up.")}</Empty>
          )}
        </Card>
      )}
    </>
  );
}
