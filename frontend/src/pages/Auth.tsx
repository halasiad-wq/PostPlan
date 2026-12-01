import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { Logo } from "../brand";
import { LanguageSwitch, useLanguage } from "../i18n";
import { Btn, Field, inputCls, message, useToast, copyText } from "../ui";
export default function AuthPage({
  mode,
  onAuth,
}: {
  mode: "login" | "register" | "join" | "recover";
  onAuth: () => Promise<void>;
}) {
  const { t } = useLanguage();
  const toast = useToast();
  const [params] = useSearchParams();
  const [name, setName] = useState(""),
    [email, setEmail] = useState(params.get("email") || ""),
    [password, setPassword] = useState(""),
    [workspace, setWorkspace] = useState(""),
    [key, setKey] = useState(""),
    [recovery, setRecovery] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const registering = mode === "register" || mode === "join";
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (mode === "recover") {
        await api("/auth/recover", {
          method: "POST",
          body: { email, key, password },
        });
        toast("ok", t("Password reset. Sign in with your new password."));
        window.location.assign("/login");
        return;
      }
      if (registering) {
        const r = await api("/auth/register", {
          method: "POST",
          body: {
            name,
            email,
            password,
            ...(mode === "join"
              ? { inviteToken: params.get("token") || "" }
              : { workspaceName: workspace }),
          },
        });
        setRecovery(r.recoveryKey);
      } else {
        await api("/auth/login", { method: "POST", body: { email, password } });
        await onAuth();
      }
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="auth-page">
      <aside className="auth-visual">
        <Link to="/welcome">
          <Logo />
        </Link>
        <h1>{t("A little planning. A lot more possibility.")}</h1>
        <p>{t("A workspace that keeps your content moving.")}</p>
        <div className="auth-photo">
          <img
            src="/images/creative-workspace.webp"
            alt=""
            width="440"
            height="280"
          />
        </div>
      </aside>
      <div className="auth-form-wrap">
        <div className="auth-top">
          <Link to="/welcome">{t("Back to website")}</Link>
          <LanguageSwitch />
        </div>
        <div className="auth-form">
          {recovery ? (
            <>
              <h1>{t("Save your recovery key")}</h1>
              <p className="muted">
                {t(
                  "This key is shown once. Keep it somewhere private. It lets you reset your password without email.",
                )}
              </p>
              <div className="key-box" dir="ltr">
                {recovery}
              </div>
              <div className="form">
                <Btn
                  variant="ghost"
                  onClick={async () => {
                    try {
                      await copyText(recovery);
                      toast("ok", t("Copied."));
                    } catch {
                      toast("err", t("Please copy the key manually."));
                    }
                  }}
                >
                  {t("Copy")}
                </Btn>
                <Btn onClick={onAuth}>{t("Continue to workspace")}</Btn>
              </div>
            </>
          ) : (
            <>
              <h1>
                {t(
                  mode === "login"
                    ? "Welcome back."
                    : mode === "recover"
                      ? "Reset password"
                      : mode === "join"
                        ? "Join your team"
                        : "Make room for your next idea.",
                )}
              </h1>
              <p className="muted">
                {t(
                  mode === "join"
                    ? "Use the email address on your invitation."
                    : "Keep your brands, people and plans together.",
                )}
              </p>
              <form className="form" onSubmit={submit}>
                {registering && (
                  <Field label={t("Name")}>
                    <input
                      className={inputCls}
                      autoComplete="name"
                      required
                      minLength={2}
                      maxLength={60}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </Field>
                )}
                <Field label={t("Email")}>
                  <input
                    className={inputCls}
                    type="email"
                    autoComplete="email"
                    required
                    maxLength={254}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </Field>
                {mode === "register" && (
                  <Field label={t("Workspace name")}>
                    <input
                      className={inputCls}
                      required
                      minLength={2}
                      maxLength={80}
                      value={workspace}
                      onChange={(e) => setWorkspace(e.target.value)}
                    />
                  </Field>
                )}
                {mode === "recover" && (
                  <Field label={t("Recovery key")}>
                    <input
                      className={inputCls}
                      required
                      pattern="[a-f0-9]{64}"
                      value={key}
                      onChange={(e) => setKey(e.target.value.trim())}
                      dir="ltr"
                      autoComplete="off"
                    />
                  </Field>
                )}
                <Field
                  label={t(mode === "recover" ? "New password" : "Password")}
                >
                  <input
                    className={inputCls}
                    type="password"
                    autoComplete={
                      mode === "login" ? "current-password" : "new-password"
                    }
                    minLength={mode === "login" ? 1 : 10}
                    maxLength={72}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  {mode !== "login" && (
                    <small>{t("Use at least 10 characters.")}</small>
                  )}
                </Field>
                {error && (
                  <div className="notice error-text" role="alert">
                    {t(error)}
                  </div>
                )}
                <Btn disabled={busy}>
                  {busy
                    ? t("Loading…")
                    : t(
                        mode === "login"
                          ? "Sign in"
                          : mode === "recover"
                            ? "Reset password"
                            : "Create account",
                      )}
                </Btn>
              </form>
              <div className="auth-switch">
                {mode === "login" ? (
                  <>
                    <Link to="/recover" className="text-link">
                      {t("Forgot your password?")}
                    </Link>
                    <p style={{ marginTop: 20 }}>
                      {t("New to PostPlan?")}{" "}
                      <Link to="/register" className="text-link">
                        {t("Create account")}
                      </Link>
                    </p>
                  </>
                ) : (
                  <>
                    {t("Already have an account?")}{" "}
                    <Link to="/login" className="text-link">
                      {t("Sign in")}
                    </Link>
                  </>
                )}
              </div>
            </>
          )}
        </div>
        <p style={{ fontSize: 12, textAlign: "center", color: "#7a7f94" }}>
          <Link to="/privacy">{t("Privacy")}</Link> ·{" "}
          <Link to="/terms">{t("Terms")}</Link>
        </p>
      </div>
    </div>
  );
}
