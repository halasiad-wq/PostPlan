import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  useId,
  Children,
  isValidElement,
  cloneElement,
} from "react";
import {
  X,
  LoaderCircle,
  CheckCircle2,
  AlertCircle,
  Inbox,
} from "lucide-react";
import { useLanguage } from "./i18n";
import type { Status } from "./types";
const ToastCtx = createContext<(kind: "ok" | "err", text: string) => void>(
  () => {},
);
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<
    { id: number; kind: string; text: string }[]
  >([]);
  const push = useCallback((kind: "ok" | "err", text: string) => {
    const id = Date.now() + Math.random();
    setItems((s) => [...s.slice(-3), { id, kind, text }]);
    setTimeout(() => setItems((s) => s.filter((t) => t.id !== id)), 5500);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" aria-live="polite" role="status">
        {items.map((x) => (
          <div className={"toast " + x.kind} key={x.id}>
            {x.kind === "ok" ? (
              <CheckCircle2 size={20} />
            ) : (
              <AlertCircle size={20} />
            )}
            <span>{x.text}</span>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
export const inputCls = "input";
export function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <label className="field">
      <span id={id}>{label}</span>
      {Children.map(children, (child) =>
        isValidElement(child) &&
        typeof child.type === "string" &&
        ["input", "textarea", "select"].includes(child.type)
          ? cloneElement(child as React.ReactElement<any>, {
              "aria-labelledby": id,
            })
          : child,
      )}
      {error && <small className="error-text">{error}</small>}
    </label>
  );
}
export function Btn({
  variant = "primary",
  className = "",
  ...p
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "ghost" | "danger" | "gold";
}) {
  return <button {...p} className={"button " + variant + " " + className} />;
}
export const Card = ({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) => <div className={"card " + className}>{children}</div>;
export function Spinner() {
  const { t } = useLanguage();
  return (
    <div className="loading" role="status">
      <LoaderCircle size={24} className="spin" />
      {t("Loading…")}
    </div>
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="empty">
      <Inbox size={30} />
      <div>{children}</div>
    </div>
  );
}
export function PageTitle({
  title,
  sub,
  children,
}: {
  title: string;
  sub?: string;
  children?: ReactNode;
}) {
  return (
    <div className="page-title">
      <div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      <div className="actions">{children}</div>
    </div>
  );
}
export function StatusBadge({ status }: { status: Status | string }) {
  const { t } = useLanguage();
  return <span className={"badge status-" + status}>{t(status)}</span>;
}
export function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const { t } = useLanguage();
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const before = document.activeElement as HTMLElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const el = ref.current!;
    const controls = () =>
      Array.from(
        el.querySelectorAll<HTMLElement>(
          'button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),a[href],[tabindex="0"]',
        ),
      );
    controls()[0]?.focus();
    const h = (e: KeyboardEvent) => {
      if (Array.from(document.querySelectorAll(".modal")).at(-1) !== el) return;
      if (e.key === "Escape") close.current();
      if (e.key === "Tab") {
        const list = controls(),
          first = list[0],
          last = list[list.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", h);
    return () => {
      document.removeEventListener("keydown", h);
      document.body.style.overflow = overflow;
      before?.focus();
    };
  }, []);
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        ref={ref}
      >
        <div className="modal-head">
          <h2>{title}</h2>
          <button
            className="icon-button"
            onClick={onClose}
            aria-label={t("Close")}
          >
            <X size={21} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
export function Confirm({
  title,
  text,
  confirmLabel,
  onConfirm,
  onClose,
}: {
  title: string;
  text: string;
  confirmLabel: string;
  onConfirm: () => void | Promise<void>;
  onClose: () => void;
}) {
  const { t } = useLanguage();
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  return (
    <Modal title={title} onClose={onClose}>
      <p className="muted">{text}</p>
      <div className="modal-actions">
        <Btn variant="ghost" onClick={onClose}>
          {t("Cancel")}
        </Btn>
        <Btn
          variant="danger"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await onConfirm();
            } catch (e) {
              toast("err", message(e));
            } finally {
              setBusy(false);
            }
          }}
        >
          {confirmLabel}
        </Btn>
      </div>
    </Modal>
  );
}
export const message = (e: unknown) =>
  e instanceof Error ? e.message : "Something went wrong.";
export function ErrorState({
  error,
  retry,
}: {
  error: string;
  retry: () => void;
}) {
  const { t } = useLanguage();
  return (
    <div className="error-state">
      <AlertCircle size={24} />
      <p>{t(error)}</p>
      <Btn variant="ghost" onClick={retry}>
        {t("Try again")}
      </Btn>
    </div>
  );
}
export const mondayOf = (d = new Date()) => {
  const x = new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()),
  );
  x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7));
  return x.toISOString().slice(0, 10);
};
export const addDays = (iso: string, n: number) => {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
export const fmtDate = (iso: string, language = "en") =>
  new Date(iso.length === 10 ? iso + "T00:00:00Z" : iso).toLocaleDateString(
    language === "ar" ? "ar-PS" : "en-GB",
    { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" },
  );
export async function copyText(text: string) {
  await navigator.clipboard.writeText(text);
}
export const money = (cents: number, language = "en") =>
  new Intl.NumberFormat(language === "ar" ? "ar-PS" : "en-GB", {
    style: "currency",
    currency: "ILS",
    maximumFractionDigits: 0,
  }).format(cents / 100);
