import { useState } from "react";
import { Plus, Trash2, Pencil } from "lucide-react";
import { api } from "../api";
import { useAuth } from "../App";
import { useLanguage } from "../i18n";
import { useData } from "../hooks";
import { IMAGES } from "../brand";
import { BUSINESS_TYPES, PLATFORMS, type Business } from "../types";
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
export default function Businesses() {
  const { t } = useLanguage();
  const { isOwner, canWrite } = useAuth();
  const {
    data: brands,
    error,
    loading,
    reload,
  } = useData<Business[]>("/businesses");
  const [editing, setEditing] = useState<Business | null | undefined>(),
    [deleting, setDeleting] = useState<Business>();
  return (
    <>
      <PageTitle title={t("Brands")} sub={t("Give every brand its own voice.")}>
        {isOwner && canWrite && (
          <Btn onClick={() => setEditing(null)}>
            <Plus size={17} />
            {t("New brand")}
          </Btn>
        )}
      </PageTitle>
      {loading ? (
        <Spinner />
      ) : error ? (
        <ErrorState error={error} retry={reload} />
      ) : !brands?.length ? (
        <Empty>
          <h3>{t("No brands yet.")}</h3>
          <p>{t("Add your business details to start planning.")}</p>
        </Empty>
      ) : (
        <div className="brand-grid">
          {brands.map((b) => (
            <Card className="brand-card" key={b.id}>
              <img
                className="brand-cover"
                src={b.image}
                alt=""
                loading="lazy"
                width="350"
                height="160"
              />
              <div className="brand-info">
                <div className="brand-title">
                  <span className="brand-dot" style={{ background: b.color }} />
                  <h2 style={{ margin: 0 }}>{b.name}</h2>
                </div>
                <span className="badge">
                  {t(
                    BUSINESS_TYPES.find((x) => x[0] === b.type)?.[1] || "Other",
                  )}
                </span>
                <p style={{ marginTop: 14 }}>{b.description || b.audience}</p>
                <small>
                  {t("Audience")}: {b.audience}
                </small>
                <div className="platform-tag" style={{ marginTop: 12 }}>
                  {b.platform}
                </div>
              </div>
              {isOwner && canWrite && (
                <div className="brand-actions">
                  <button
                    className="icon-button"
                    aria-label={t("Edit") + " " + b.name}
                    onClick={() => setEditing(b)}
                  >
                    <Pencil size={16} />
                  </button>
                  <button
                    className="icon-button"
                    aria-label={t("Delete") + " " + b.name}
                    onClick={() => setDeleting(b)}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
      {editing !== undefined && (
        <BrandForm
          brand={editing}
          onClose={() => setEditing(undefined)}
          onSaved={reload}
        />
      )}{" "}
      {deleting && (
        <Confirm
          title={t("Delete brand?")}
          text={t(
            "The brand and all its posts will be deleted. Monthly usage stays counted.",
          )}
          confirmLabel={t("Delete")}
          onClose={() => setDeleting(undefined)}
          onConfirm={async () => {
            await api("/businesses/" + deleting.id, { method: "DELETE" });
            setDeleting(undefined);
            reload();
          }}
        />
      )}
    </>
  );
}
function BrandForm({
  brand,
  onClose,
  onSaved,
}: {
  brand: Business | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useLanguage();
  const toast = useToast();
  const [form, setForm] = useState({
      name: brand?.name || "",
      type: brand?.type || "coffee_shop",
      audience: brand?.audience || "",
      platform: brand?.platform || "Instagram",
      description: brand?.description || "",
      image: brand?.image || "/images/coffee-cup.webp",
      color: brand?.color || "#5451d6",
    }),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));
  return (
    <Modal title={t(brand ? "Edit brand" : "New brand")} onClose={onClose}>
      <form
        className="form"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            await api(brand ? "/businesses/" + brand.id : "/businesses", {
              method: brand ? "PUT" : "POST",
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
        <Field label={t("Name")}>
          <input
            className={inputCls}
            required
            maxLength={80}
            value={form.name}
            onChange={(e) => set("name", e.target.value)}
          />
        </Field>
        <div className="form-grid">
          <Field label={t("Business type")}>
            <select
              className={inputCls}
              value={form.type}
              onChange={(e) => set("type", e.target.value)}
            >
              {BUSINESS_TYPES.map(([v, l]) => (
                <option value={v} key={v}>
                  {t(l)}
                </option>
              ))}
            </select>
          </Field>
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
        </div>
        <Field label={t("Audience")}>
          <input
            className={inputCls}
            required
            maxLength={160}
            value={form.audience}
            onChange={(e) => set("audience", e.target.value)}
          />
        </Field>
        <Field label={t("Description")}>
          <textarea
            className={inputCls}
            maxLength={500}
            value={form.description}
            onChange={(e) => set("description", e.target.value)}
          />
        </Field>
        <Field label={t("Brand color")}>
          <input
            className={inputCls}
            type="color"
            value={form.color}
            onChange={(e) => set("color", e.target.value)}
          />
        </Field>
        <Field label={t("Cover image")}>
          <div className="image-choices">
            {IMAGES.map((img) => (
              <button
                type="button"
                className={
                  "image-choice " +
                  (form.image.includes(img + ".") ? "selected" : "")
                }
                key={img}
                aria-label={img.replace(/-/g, " ")}
                aria-pressed={form.image.includes(img + ".")}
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
        <Btn disabled={busy}>{t("Save brand")}</Btn>
      </form>
    </Modal>
  );
}
