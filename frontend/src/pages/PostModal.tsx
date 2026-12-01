import { useEffect, useState } from "react";
import { Copy, Trash2 } from "lucide-react";
import { api } from "../api";
import { useAuth } from "../App";
import { useLanguage } from "../i18n";
import { useData } from "../hooks";
import type { Business, Post, Status } from "../types";
import { PLATFORMS, STATUSES } from "../types";
import {
  Btn,
  Confirm,
  Field,
  Modal,
  inputCls,
  mondayOf,
  addDays,
  copyText,
  message,
  useToast,
} from "../ui";
export default function PostModal({
  post,
  initial = {},
  onClose,
  onSaved,
}: {
  post?: Post;
  initial?: Partial<Post>;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t, language } = useLanguage();
  const { canWrite, isOwner, user } = useAuth();
  const toast = useToast();
  const { data: brands } = useData<Business[]>("/businesses");
  const { data: media } = useData<any[]>("/media");
  const [form, setForm] = useState({
    businessId: post?.businessId || initial.businessId || "",
    date: post?.date || initial.date || mondayOf(),
    title: post?.title || initial.title || "",
    caption: post?.caption || initial.caption || "",
    platform: post?.platform || initial.platform || "Instagram",
    promotion: post?.promotion || "",
    status: post?.status || ("draft" as Status),
    hashtags: post?.hashtags || initial.hashtags || "",
    language: post?.language || initial.language || language,
    mediaId: post?.mediaId || (null as string | null),
  });
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [confirm, setConfirm] = useState(false);
  const editable = canWrite && !(post?.status === "published" && !isOwner);
  useEffect(() => {
    if (brands?.length && !form.businessId)
      setForm((f) => ({
        ...f,
        businessId: brands[0].id,
        platform: initial.platform || brands[0].platform,
      }));
  }, [brands]);
  const set = (key: string, value: any) =>
    setForm((f) => ({ ...f, [key]: value }));
  const brand = brands?.find((b) => b.id === form.businessId);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const weekStart = mondayOf(new Date(form.date + "T00:00:00Z"));
      const dayOfWeek = Math.round(
        (Date.parse(form.date) - Date.parse(weekStart)) / 86400000,
      );
      const { date, businessId, ...rest } = form;
      await api(post ? "/posts/" + post.id : "/posts", {
        method: post ? "PATCH" : "POST",
        body: {
          ...rest,
          ...(!post ? { businessId } : {}),
          weekStart,
          dayOfWeek,
        },
      });
      toast("ok", t("Saved successfully."));
      onSaved();
      onClose();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Modal
        title={t(post ? (editable ? "Edit post" : "View post") : "New post")}
        onClose={onClose}
      >
        <form className="form" onSubmit={save}>
          <div className="form-grid">
            <Field label={t("Brand")}>
              <select
                className={inputCls}
                required
                value={form.businessId}
                disabled={!!post || !editable}
                onChange={(e) => {
                  set("businessId", e.target.value);
                  set(
                    "platform",
                    brands?.find((b) => b.id === e.target.value)?.platform ||
                      "Instagram",
                  );
                }}
              >
                <option value="">{t("Select brand")}</option>
                {brands?.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t("Date")}>
              <input
                className={inputCls}
                type="date"
                min="2000-01-01"
                max="2100-12-31"
                required
                value={form.date}
                disabled={!editable}
                onChange={(e) => set("date", e.target.value)}
              />
            </Field>
          </div>
          <Field label={t("Title")}>
            <input
              className={inputCls}
              required
              maxLength={120}
              value={form.title}
              disabled={!editable}
              onChange={(e) => set("title", e.target.value)}
            />
          </Field>
          <Field label={t("Caption")}>
            <textarea
              className={inputCls}
              rows={5}
              required
              maxLength={2200}
              value={form.caption}
              disabled={!editable}
              dir="auto"
              onChange={(e) => set("caption", e.target.value)}
            />
            <small>{form.caption.length} / 2200</small>
          </Field>
          <Field label={t("Hashtags")}>
            <input
              className={inputCls}
              maxLength={500}
              value={form.hashtags}
              disabled={!editable}
              onChange={(e) => set("hashtags", e.target.value)}
            />
          </Field>
          <div className="form-grid">
            <Field label={t("Platform")}>
              <select
                className={inputCls}
                disabled={!editable}
                value={form.platform}
                onChange={(e) => set("platform", e.target.value)}
              >
                {PLATFORMS.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </Field>
            <Field label={t("Status")}>
              <select
                className={inputCls}
                disabled={!editable}
                value={form.status}
                onChange={(e) => set("status", e.target.value)}
              >
                {STATUSES.filter(
                  (s) =>
                    isOwner || ["draft", "in_review", post?.status].includes(s),
                ).map((s) => (
                  <option
                    value={s}
                    key={s}
                    disabled={!isOwner && !["draft", "in_review"].includes(s)}
                  >
                    {t(s)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t("Content language")}>
              <select
                className={inputCls}
                disabled={!editable}
                value={form.language}
                onChange={(e) => set("language", e.target.value)}
              >
                <option value="en">{t("English")}</option>
                <option value="ar">{t("Arabic")}</option>
              </select>
            </Field>
            <Field label={t("Media library")}>
              <select
                className={inputCls}
                value={form.mediaId || ""}
                disabled={!editable}
                onChange={(e) => set("mediaId", e.target.value || null)}
              >
                <option value="">{t("No attachment")}</option>
                {media?.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <small>
            {t(
              "Published is manual tracking. Copy your content to your social account; PostPlan does not publish automatically.",
            )}
          </small>
          {!isOwner && (
            <small>
              {t(
                "Changes by an editor return approved content to Draft for another review.",
              )}
            </small>
          )}
          <details>
            <summary className="text-link">{t("Post preview")}</summary>
            <div className="preview">
              <div className="preview-head">
                <span className="avatar">
                  {brand?.name.slice(0, 2) || "PP"}
                </span>
                <strong>{brand?.name}</strong>
              </div>
              <img
                alt=""
                src={
                  form.mediaId
                    ? "/api/media/" + form.mediaId
                    : brand?.image || "/images/coffee-cup.webp"
                }
              />
              <div className="preview-text">
                {form.caption}
                <p className="text-link" style={{ margin: "12px 0 0" }}>
                  {form.hashtags}
                </p>
              </div>
            </div>
          </details>
          {error && (
            <div className="notice error-text" role="alert">
              {t(error)}
            </div>
          )}
          <div className="actions" style={{ justifyContent: "space-between" }}>
            <div className="actions">
              <Btn
                type="button"
                variant="ghost"
                onClick={async () => {
                  try {
                    await copyText(
                      form.caption +
                        (form.hashtags ? "\n\n" + form.hashtags : ""),
                    );
                    toast("ok", t("Content copied."));
                  } catch (e) {
                    toast("err", message(e));
                  }
                }}
              >
                <Copy size={16} />
                {t("Copy caption")}
              </Btn>
              {post && editable && (
                <button
                  type="button"
                  className="icon-button"
                  aria-label={t("Delete")}
                  onClick={() => setConfirm(true)}
                >
                  <Trash2 size={17} />
                </button>
              )}
            </div>
            {editable && (
              <Btn disabled={busy || !form.businessId} type="submit">
                {busy ? t("Loading…") : t("Save post")}
              </Btn>
            )}
          </div>
        </form>
      </Modal>
      {confirm && (
        <Confirm
          title={t("Delete post?")}
          text={t(
            "This removes the post permanently. Its monthly usage remains counted.",
          )}
          confirmLabel={t("Delete")}
          onClose={() => setConfirm(false)}
          onConfirm={async () => {
            await api("/posts/" + post!.id, { method: "DELETE" });
            onSaved();
            onClose();
          }}
        />
      )}
    </>
  );
}
export function GenerateModal({
  onClose,
  onSaved,
  week = mondayOf(),
}: {
  onClose: () => void;
  onSaved: () => void;
  week?: string;
}) {
  const { t, language } = useLanguage();
  const toast = useToast();
  const { data: brands } = useData<Business[]>("/businesses");
  const [businessId, setBusiness] = useState(""),
    [date, setDate] = useState(week),
    [promotion, setPromotion] = useState(""),
    [lang, setLang] = useState(language),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    if (brands?.length && !businessId) setBusiness(brands[0].id);
  }, [brands]);
  return (
    <Modal title={t("Generate a week")} onClose={onClose}>
      <form
        className="form"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          try {
            await api("/plans/generate", {
              method: "POST",
              body: {
                businessId,
                promotion,
                weekStart: date,
                language: lang,
                mode: "local",
              },
            });
            toast("ok", t("Your seven drafts are ready."));
            onSaved();
            onClose();
          } catch (e) {
            setError(message(e));
          } finally {
            setBusy(false);
          }
        }}
      >
        <Field label={t("Brand")}>
          <select
            className={inputCls}
            value={businessId}
            required
            onChange={(e) => setBusiness(e.target.value)}
          >
            <option value="">{t("Select brand")}</option>
            {brands?.map((b) => (
              <option value={b.id} key={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t("Week beginning")}>
          <input
            className={inputCls}
            type="date"
            required
            min="2000-01-01"
            max="2100-12-31"
            value={date}
            onChange={(e) =>
              setDate(
                e.target.value
                  ? mondayOf(new Date(e.target.value + "T00:00:00Z"))
                  : "",
              )
            }
          />
        </Field>
        <Field label={t("Promotion")}>
          <input
            className={inputCls}
            maxLength={120}
            value={promotion}
            onChange={(e) => setPromotion(e.target.value)}
            placeholder={
              language === "ar"
                ? "عرض حقيقي أو اتركه فارغاً"
                : "A genuine offer, or leave blank"
            }
          />
        </Field>
        <Field label={t("Content language")}>
          <select
            className={inputCls}
            value={lang}
            onChange={(e) => setLang(e.target.value as any)}
          >
            <option value="en">{t("English")}</option>
            <option value="ar">{t("Arabic")}</option>
          </select>
        </Field>
        <div className="notice neutral">
          {t(
            "Seven drafts will be saved together. At least seven posts must remain in your allowance.",
          )}
        </div>
        <small>
          {t(
            "Drafts use your brand details and reusable content patterns. Review every draft before using it.",
          )}
        </small>
        {error && (
          <div className="error-text" role="alert">
            {t(error)}
          </div>
        )}
        <Btn disabled={busy || !businessId}>
          {busy ? t("Loading…") : t("Generate drafts")}
        </Btn>
      </form>
    </Modal>
  );
}
export function MetricsModal({
  post,
  onClose,
  onSaved,
}: {
  post: Post;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useLanguage();
  const toast = useToast();
  const [values, setValues] = useState({
      likes: post.likes,
      comments: post.comments,
      reach: post.reach,
    }),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  return (
    <Modal title={t("Record results")} onClose={onClose}>
      <p className="muted">
        {t(
          "No social accounts are connected. Enter the numbers from your social platform.",
        )}
      </p>
      <form
        className="form"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            await api("/posts/" + post.id + "/metrics", {
              method: "PUT",
              body: values,
            });
            toast("ok", t("Results saved."));
            onSaved();
            onClose();
          } catch (e) {
            setError(message(e));
          } finally {
            setBusy(false);
          }
        }}
      >
        {(["likes", "comments", "reach"] as const).map((k) => (
          <Field label={t(k[0].toUpperCase() + k.slice(1))} key={k}>
            <input
              type="number"
              className={inputCls}
              min={0}
              max={1e9}
              required
              value={values[k]}
              onChange={(e) =>
                setValues((v) => ({ ...v, [k]: Number(e.target.value) }))
              }
            />
          </Field>
        ))}
        {error && (
          <p className="error-text" role="alert">
            {t(error)}
          </p>
        )}
        <Btn disabled={busy}>{t("Save results")}</Btn>
      </form>
    </Modal>
  );
}
