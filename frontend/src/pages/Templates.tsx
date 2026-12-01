import { useState } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { api } from "../api";
import { useAuth } from "../App";
import { useLanguage } from "../i18n";
import { useData } from "../hooks";
import { PLATFORMS, type Business, type Post } from "../types";
import { IMAGES } from "../brand";
import {
  Btn,
  Card,
  Confirm,
  Empty,
  ErrorState,
  Field,
  Modal,
  PageTitle,
  Spinner,
  inputCls,
  message,
  useToast,
} from "../ui";
import PostModal from "./PostModal";
export default function TemplatesPage() {
  const { t } = useLanguage();
  const { canWrite } = useAuth();
  const { data, error, loading, reload } = useData<any[]>("/templates");
  const { data: brands } = useData<Business[]>("/businesses");
  const [q, setQ] = useState(""),
    [editing, setEditing] = useState<any>(undefined),
    [deleting, setDeleting] = useState<any>(null),
    [applying, setApplying] = useState<any>(null),
    [brand, setBrand] = useState(""),
    [initial, setInitial] = useState<Partial<Post> | null>(null);
  const items = data?.filter((x) =>
    (x.name + " " + x.category + " " + x.caption)
      .toLowerCase()
      .includes(q.toLowerCase()),
  );
  return (
    <>
      <PageTitle title={t("Templates")} sub={t("Ideas with a head start.")}>
        {canWrite && (
          <Btn onClick={() => setEditing(null)}>
            <Plus size={17} />
            {t("New template")}
          </Btn>
        )}
      </PageTitle>
      <div className="filterbar">
        <input
          className={inputCls + " search-input"}
          placeholder={t("Search templates")}
          aria-label={t("Search templates")}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>
      {loading ? (
        <Spinner />
      ) : error ? (
        <ErrorState error={error} retry={reload} />
      ) : !items?.length ? (
        <Empty>{t("No templates found.")}</Empty>
      ) : (
        <div className="template-grid">
          {items.map((x) => (
            <Card className="template-card" key={x.id}>
              <img alt="" src={x.image} className="post-image" loading="lazy" />
              <div className="post-card-body">
                <div className="post-meta">
                  <span className="badge">
                    {t(x.shared ? "Shared" : "Custom")}
                  </span>
                  <small>
                    {x.language === "ar" ? t("Arabic") : t("English")}
                  </small>
                </div>
                <h3 style={{ marginTop: 14 }}>{x.name}</h3>
                <p>{x.caption}</p>
                <small>
                  {x.category} · {x.platform}
                </small>
              </div>
              <div className="post-foot">
                {canWrite && (
                  <Btn
                    variant="ghost"
                    disabled={!brands?.length}
                    onClick={() => {
                      setApplying(x);
                      setBrand(brands?.[0]?.id || "");
                    }}
                  >
                    {t("Use template")}
                  </Btn>
                )}
                {!x.shared && canWrite && (
                  <div className="actions">
                    <button
                      className="icon-button"
                      aria-label={t("Edit") + " " + x.name}
                      onClick={() => setEditing(x)}
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      className="icon-button"
                      aria-label={t("Delete") + " " + x.name}
                      onClick={() => setDeleting(x)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
      {editing !== undefined && (
        <TemplateForm
          value={editing}
          onClose={() => setEditing(undefined)}
          onSaved={reload}
        />
      )}{" "}
      {deleting && (
        <Confirm
          title={t("Delete template?")}
          text={t(
            "This removes your custom template. Existing posts are kept.",
          )}
          confirmLabel={t("Delete")}
          onClose={() => setDeleting(null)}
          onConfirm={async () => {
            await api("/templates/" + deleting.id, { method: "DELETE" });
            setDeleting(null);
            reload();
          }}
        />
      )}
      {applying && (
        <Modal title={t("Use template")} onClose={() => setApplying(null)}>
          <div className="form">
            <Field label={t("Brand")}>
              <select
                className={inputCls}
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
              >
                {brands?.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </Field>
            <Btn
              disabled={!brand}
              onClick={() => {
                const b = brands!.find((b) => b.id === brand)!;
                const fill = (s: string) =>
                  s
                    .replaceAll("{brand}", b.name)
                    .replaceAll("{audience}", b.audience);
                setInitial({
                  businessId: brand,
                  title: fill(applying.title),
                  caption: fill(applying.caption),
                  platform: applying.platform,
                  language: applying.language,
                });
                setApplying(null);
              }}
            >
              {t("New post")}
            </Btn>
          </div>
        </Modal>
      )}
      {initial && (
        <PostModal
          initial={initial}
          onClose={() => setInitial(null)}
          onSaved={() => {}}
        />
      )}
    </>
  );
}
function TemplateForm({
  value,
  onClose,
  onSaved,
}: {
  value: any;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useLanguage();
  const toast = useToast();
  const [form, setForm] = useState({
      name: value?.name || "",
      category: value?.category || "Brand story",
      title: value?.title || "",
      caption: value?.caption || "",
      platform: value?.platform || "Instagram",
      language: value?.language || "en",
      image: value?.image || "/images/creative-workspace.webp",
    }),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));
  return (
    <Modal
      title={t(value ? "Edit template" : "New template")}
      onClose={onClose}
    >
      <form
        className="form"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            await api(value ? "/templates/" + value.id : "/templates", {
              method: value ? "PUT" : "POST",
              body: form,
            });
            toast("ok", t("Saved successfully."));
            onSaved();
            onClose();
          } catch (e) {
            setError(message(e));
          } finally {
            setBusy(false);
          }
        }}
      >
        {[
          ["name", "Name", 80],
          ["category", "Category", 40],
          ["title", "Title", 120],
        ].map(([k, l, max]) => (
          <Field key={k} label={t(String(l))}>
            <input
              className={inputCls}
              required
              minLength={k === "name" ? 2 : 1}
              maxLength={Number(max)}
              value={(form as any)[k]}
              onChange={(e) => set(String(k), e.target.value)}
            />
          </Field>
        ))}
        <Field label={t("Caption")}>
          <textarea
            className={inputCls}
            required
            maxLength={2200}
            rows={5}
            value={form.caption}
            dir="auto"
            onChange={(e) => set("caption", e.target.value)}
          />
          <small>
            {t(
              "Use {brand} and {audience} as placeholders. They are filled when you choose a brand.",
            )}
          </small>
        </Field>
        <div className="form-grid">
          <Field label={t("Platform")}>
            <select
              className={inputCls}
              value={form.platform}
              onChange={(e) => set("platform", e.target.value)}
            >
              {PLATFORMS.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </Field>
          <Field label={t("Language")}>
            <select
              className={inputCls}
              value={form.language}
              onChange={(e) => set("language", e.target.value)}
            >
              <option value="en">{t("English")}</option>
              <option value="ar">{t("Arabic")}</option>
            </select>
          </Field>
        </div>
        <Field label={t("Cover image")}>
          <div className="image-choices">
            {IMAGES.map((img) => (
              <button
                type="button"
                className={
                  "image-choice " +
                  (form.image.includes(img + ".") ? "selected" : "")
                }
                aria-label={img.replace(/-/g, " ")}
                key={img}
                onClick={() => set("image", "/images/" + img + ".webp")}
              >
                <img alt="" src={"/images/" + img + ".webp"} />
              </button>
            ))}
          </div>
        </Field>
        {error && (
          <p className="error-text" role="alert">
            {t(error)}
          </p>
        )}
        <Btn disabled={busy}>{t("Save template")}</Btn>
      </form>
    </Modal>
  );
}
