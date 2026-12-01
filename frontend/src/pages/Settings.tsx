import { useState } from "react";
import { api } from "../api";
import { useAuth } from "../App";
import { useLanguage } from "../i18n";
import { useData } from "../hooks";
import {
  Btn,
  Card,
  Field,
  Modal,
  PageTitle,
  StatusBadge,
  fmtDate,
  inputCls,
  message,
  useToast,
  copyText,
} from "../ui";
export default function SettingsPage() {
  const { user, refresh, isOwner, canWrite } = useAuth();
  const { t, language } = useLanguage();
  const toast = useToast();
  const { data: sessions, reload } = useData<any[]>("/auth/sessions");
  const { data: workspace, reload: reloadWorkspace } = useData(
    user.role === "admin" ? "/auth/me" : "/workspace",
  );
  const [name, setName] = useState(user.name),
    [workspaceName, setWorkspaceName] = useState(user.workspaceName || ""),
    [current, setCurrent] = useState(""),
    [password, setPassword] = useState(""),
    [keyPassword, setKeyPassword] = useState(""),
    [key, setKey] = useState(""),
    [busy, setBusy] = useState(false);
  const action = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
      toast("ok", t("Saved successfully."));
    } catch (e) {
      toast("err", message(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <PageTitle title={t("Account & workspace")} />
      <div className="settings-grid">
        <Card>
          <h2>{t("Profile")}</h2>
          <form
            className="form"
            onSubmit={(e) => {
              e.preventDefault();
              void action(async () => {
                await api("/auth/profile", { method: "PATCH", body: { name } });
                await refresh();
              });
            }}
          >
            <Field label={t("Name")}>
              <input
                className={inputCls}
                minLength={2}
                maxLength={60}
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </Field>
            <Field label={t("Email")}>
              <input className={inputCls} readOnly value={user.email} />
            </Field>
            <div>
              <StatusBadge status={user.role} />
            </div>
            <Btn disabled={busy}>{t("Update profile")}</Btn>
          </form>
        </Card>
        {isOwner && (
          <Card>
            <h2>{t("Workspace")}</h2>
            <form
              className="form"
              onSubmit={(e) => {
                e.preventDefault();
                void action(async () => {
                  await api("/workspace", {
                    method: "PATCH",
                    body: { name: workspaceName },
                  });
                  await refresh();
                  reloadWorkspace();
                });
              }}
            >
              <Field label={t("Workspace name")}>
                <input
                  className={inputCls}
                  minLength={2}
                  maxLength={80}
                  required
                  disabled={!canWrite}
                  value={workspaceName}
                  onChange={(e) => setWorkspaceName(e.target.value)}
                />
              </Field>
              <div>
                <StatusBadge
                  status={
                    workspace?.status || user.workspaceStatus || "pending"
                  }
                />
              </div>
              {workspace?.reviewNote && (
                <div className="notice">
                  <strong>{t("Review note")}</strong>
                  <p style={{ margin: 0 }}>{workspace.reviewNote}</p>
                </div>
              )}
              <Btn disabled={busy || !canWrite}>{t("Update workspace")}</Btn>
              {workspace?.status === "rejected" && (
                <Btn
                  type="button"
                  variant="ghost"
                  onClick={() =>
                    action(async () => {
                      await api("/workspace/resubmit", { method: "POST" });
                      reloadWorkspace();
                      await refresh();
                    })
                  }
                >
                  {t("Resubmit for review")}
                </Btn>
              )}
            </form>
          </Card>
        )}
        <Card>
          <h2>{t("Change password")}</h2>
          <form
            className="form"
            onSubmit={(e) => {
              e.preventDefault();
              void action(async () => {
                await api("/auth/password", {
                  method: "POST",
                  body: { currentPassword: current, password },
                });
                setCurrent("");
                setPassword("");
                reload();
              });
            }}
          >
            <Field label={t("Current password")}>
              <input
                className={inputCls}
                required
                type="password"
                autoComplete="current-password"
                value={current}
                onChange={(e) => setCurrent(e.target.value)}
              />
            </Field>
            <Field label={t("New password")}>
              <input
                className={inputCls}
                required
                type="password"
                autoComplete="new-password"
                minLength={10}
                maxLength={72}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <small>{t("Use at least 10 characters.")}</small>
            </Field>
            <small>
              {t("Changing your password signs out your other sessions.")}
            </small>
            <Btn disabled={busy}>{t("Change password")}</Btn>
          </form>
        </Card>
        <Card>
          <h2>{t("Recovery key")}</h2>
          <p className="muted" style={{ fontSize: 14 }}>
            {t(
              "Your previous recovery key stops working. Keep the new key private.",
            )}
          </p>
          <form
            className="form"
            onSubmit={(e) => {
              e.preventDefault();
              void action(async () => {
                const r = await api("/auth/recovery-key", {
                  method: "POST",
                  body: { password: keyPassword },
                });
                setKey(r.recoveryKey);
                setKeyPassword("");
              });
            }}
          >
            <Field label={t("Password")}>
              <input
                className={inputCls}
                type="password"
                required
                autoComplete="current-password"
                value={keyPassword}
                onChange={(e) => setKeyPassword(e.target.value)}
              />
            </Field>
            <Btn variant="ghost" disabled={busy}>
              {t("Create new recovery key")}
            </Btn>
          </form>
        </Card>
        <Card className="wide">
          <div className="section-head">
            <h2>{t("Active sessions")}</h2>
            <Btn
              variant="ghost"
              disabled={busy}
              onClick={() =>
                action(async () => {
                  await api("/auth/sessions/revoke-others", { method: "POST" });
                  reload();
                })
              }
            >
              {t("Sign out other sessions")}
            </Btn>
          </div>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{t("Created")}</th>
                  <th>{t("Expires")}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {sessions?.map((s) => (
                  <tr key={s.id}>
                    <td>{fmtDate(s.createdAt, language)}</td>
                    <td>{fmtDate(s.expiresAt, language)}</td>
                    <td>
                      {s.current ? (
                        <span className="badge">{t("Current session")}</span>
                      ) : (
                        <Btn
                          variant="ghost"
                          onClick={() =>
                            action(async () => {
                              await api("/auth/sessions/" + s.id, {
                                method: "DELETE",
                              });
                              reload();
                            })
                          }
                        >
                          {t("Revoke")}
                        </Btn>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
      {key && (
        <Modal title={t("Save your recovery key")} onClose={() => setKey("")}>
          <p>
            {t(
              "This key is shown once. Keep it somewhere private. It lets you reset your password without email.",
            )}
          </p>
          <div className="key-box" dir="ltr">
            {key}
          </div>
          <Btn
            onClick={async () => {
              try {
                await copyText(key);
                toast("ok", t("Copied."));
              } catch (e) {
                toast("err", message(e));
              }
            }}
          >
            {t("Copy")}
          </Btn>
        </Modal>
      )}
    </>
  );
}
