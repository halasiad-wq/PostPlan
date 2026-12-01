import { useState } from "react";
import { Link } from "react-router-dom";
import {
  CalendarDays,
  FileText,
  Store,
  ClipboardCheck,
  Plus,
  History,
} from "lucide-react";
import { useAuth } from "../App";
import { useLanguage } from "../i18n";
import { useData } from "../hooks";
import {
  Btn,
  Card,
  PageTitle,
  Spinner,
  Empty,
  ErrorState,
  StatusBadge,
  fmtDate,
} from "../ui";
import PostModal, { GenerateModal } from "./PostModal";
export default function Dashboard() {
  const { user, canWrite } = useAuth();
  const { t, language } = useLanguage();
  const { data, error, loading, reload } = useData("/dashboard");
  const [modal, setModal] = useState<"post" | "generate" | null>(null);
  if (loading) return <Spinner />;
  if (error) return <ErrorState error={error} retry={reload} />;
  return (
    <>
      <PageTitle
        title={t("Your content, at a glance.")}
        sub={user.workspaceName || ""}
      >
        {canWrite && (
          <>
            <Btn
              variant="ghost"
              onClick={() => setModal("generate")}
              disabled={!data.businesses}
            >
              <CalendarDays size={17} />
              {t("Generate a week")}
            </Btn>
            <Btn onClick={() => setModal("post")} disabled={!data.businesses}>
              <Plus size={17} />
              {t("New post")}
            </Btn>
          </>
        )}
      </PageTitle>
      <section className="welcome-banner">
        <div>
          <div className="eyebrow">{t("A little progress, every day.")}</div>
          <h2>{t("Your next great week starts here.")}</h2>
          <p>{t("Keep your brands, people and plans together.")}</p>
          <Link
            to={data.businesses ? "/calendar" : "/businesses"}
            className="button primary"
          >
            {t(data.businesses ? "View calendar" : "Create your first brand")}
          </Link>
        </div>
        <div className="welcome-art">
          <CalendarDays strokeWidth={1} />
        </div>
      </section>
      <div className="stats-grid">
        {[
          [FileText, data.usage.used, "Posts created"],
          [ClipboardCheck, data.byStatus.in_review, "Ready for review"],
          [CalendarDays, data.byStatus.scheduled, "Scheduled"],
          [Store, data.businesses, "Active brands"],
        ].map(([Icon, value, label]: any) => (
          <div className="stat" key={label}>
            <div className="stat-icon">
              <Icon size={20} />
            </div>
            <div className="stat-label">{t(label)}</div>
            <div className="stat-value">{value}</div>
          </div>
        ))}
      </div>
      <div className="dashboard-grid">
        <Card>
          <div className="section-head">
            <h2>{t("Upcoming content")}</h2>
            <Link className="text-link" to="/calendar">
              {t("View all")}
            </Link>
          </div>
          {data.upcoming.length ? (
            data.upcoming.map((p: any) => (
              <Link key={p.id} className="content-row" to="/posts">
                <img
                  className="row-thumb"
                  alt=""
                  src={p.mediaId ? "/api/media/" + p.mediaId : p.businessImage}
                />
                <div className="row-info">
                  <strong>{p.title}</strong>
                  <small>
                    {p.businessName} · {fmtDate(p.date, language)}
                  </small>
                </div>
                <StatusBadge status={p.status} />
              </Link>
            ))
          ) : (
            <Empty>{t("No upcoming posts. Make space for an idea.")}</Empty>
          )}
        </Card>
        <div className="form">
          <Card>
            <div className="section-head">
              <h2>{t("Monthly allowance")}</h2>
              <span className="badge">
                {t(
                  data.plan === "free"
                    ? "Free"
                    : data.plan === "pro"
                      ? "Pro"
                      : "Studio",
                )}
              </span>
            </div>
            <div className="section-head" style={{ marginBottom: 0 }}>
              <strong style={{ fontSize: 24 }}>
                {data.usage.used} <small>/ {data.usage.limit}</small>
              </strong>
              <small>{t("This month")}</small>
            </div>
            <div
              className="progress"
              role="progressbar"
              aria-valuenow={data.usage.used}
              aria-valuemin={0}
              aria-valuemax={data.usage.limit}
            >
              <span
                style={{
                  width:
                    Math.min(100, (data.usage.used / data.usage.limit) * 100) +
                    "%",
                }}
              />
            </div>
            <small>
              {t(
                "Deleting content does not restore the monthly allowance. Resets at the start of each UTC calendar month.",
              )}
            </small>
          </Card>
          <Card>
            <div className="section-head">
              <h2>{t("Recent activity")}</h2>
              <Link to="/activity" className="text-link">
                {t("View all")}
              </Link>
            </div>
            {data.activity.length ? (
              data.activity.slice(0, 4).map((a: any) => (
                <div className="timeline-item" key={a.id}>
                  <span className="timeline-icon">
                    <History size={14} />
                  </span>
                  <div>
                    <p>{t(a.action)}</p>
                    <small>
                      {a.actor} · {fmtDate(a.createdAt, language)}
                    </small>
                  </div>
                </div>
              ))
            ) : (
              <Empty>{t("No activity yet.")}</Empty>
            )}
          </Card>
        </div>
      </div>
      {modal === "post" && (
        <PostModal onClose={() => setModal(null)} onSaved={reload} />
      )}{" "}
      {modal === "generate" && (
        <GenerateModal onClose={() => setModal(null)} onSaved={reload} />
      )}
    </>
  );
}
