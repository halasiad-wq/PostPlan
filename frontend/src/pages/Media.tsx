import { useState } from "react";
import { Upload, Trash2 } from "lucide-react";
import { api, uploadImage } from "../api";
import { useAuth } from "../App";
import { useLanguage } from "../i18n";
import { useData } from "../hooks";
import {
  Card,
  Confirm,
  Empty,
  ErrorState,
  PageTitle,
  Spinner,
  message,
  useToast,
} from "../ui";
export default function MediaPage() {
  const { t } = useLanguage();
  const { canWrite } = useAuth();
  const toast = useToast();
  const { data, error, loading, reload } = useData<any[]>("/media");
  const [busy, setBusy] = useState(false),
    [deleting, setDeleting] = useState<any>(null);
  return (
    <>
      <PageTitle
        title={t("Media library")}
        sub={t(
          "JPEG, PNG or WebP, up to 5 MB. Images stay private to your workspace.",
        )}
      >
        {canWrite && (
          <label
            className={"button primary upload-button " + (busy ? "busy" : "")}
          >
            <Upload size={17} />
            {t(busy ? "Loading…" : "Upload image")}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              aria-label={t("Upload image")}
              disabled={busy}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                if (file.size > 5 * 1024 * 1024) {
                  toast(
                    "err",
                    t(
                      "JPEG, PNG or WebP, up to 5 MB. Images stay private to your workspace.",
                    ),
                  );
                  e.target.value = "";
                  return;
                }
                setBusy(true);
                try {
                  await uploadImage(file);
                  reload();
                  toast("ok", t("Image uploaded."));
                } catch (e) {
                  toast("err", message(e));
                } finally {
                  setBusy(false);
                  e.target.value = "";
                }
              }}
            />
          </label>
        )}
      </PageTitle>
      {loading ? (
        <Spinner />
      ) : error ? (
        <ErrorState error={error} retry={reload} />
      ) : !data?.length ? (
        <Empty>{t("No images yet. Upload your first one.")}</Empty>
      ) : (
        <div className="media-grid">
          {data.map((m) => (
            <Card key={m.id} className="media-item">
              <img src={"/api/media/" + m.id} alt={m.name} loading="lazy" />
              <div className="section-head">
                <div>
                  <strong>{m.name}</strong>
                  <small style={{ display: "block" }}>
                    {m.width} × {m.height} · {Math.ceil(m.bytes / 1024)} KB
                  </small>
                </div>
                {canWrite && (
                  <button
                    className="icon-button"
                    aria-label={t("Delete") + " " + m.name}
                    onClick={() => setDeleting(m)}
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
      {deleting && (
        <Confirm
          title={t("Delete image?")}
          text={t("Images attached to a post must be detached first.")}
          confirmLabel={t("Delete")}
          onClose={() => setDeleting(null)}
          onConfirm={async () => {
            await api("/media/" + deleting.id, { method: "DELETE" });
            setDeleting(null);
            reload();
          }}
        />
      )}
    </>
  );
}
