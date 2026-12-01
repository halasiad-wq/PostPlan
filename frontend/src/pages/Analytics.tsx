import { Link } from "react-router-dom";
import {
  ChartNoAxesCombined,
  Heart,
  MessageCircle,
  Eye,
  Percent,
} from "lucide-react";
import { useAuth } from "../App";
import { useLanguage } from "../i18n";
import { useData } from "../hooks";
import { Card, Empty, ErrorState, PageTitle, Spinner } from "../ui";
export default function Analytics() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const { data, error, loading, reload } = useData(
    user.plan === "free" ? "/dashboard" : "/analytics",
  );
  if (user.plan === "free")
    return (
      <>
        <PageTitle title={t("Performance")} />
        <Card>
          <Empty>
            <ChartNoAxesCombined size={34} />
            <h2>{t("Unlock performance tracking")}</h2>
            <p>
              {t(
                "Pro and Studio include manually recorded results and comparisons.",
              )}
            </p>
            {user.role === "owner" && (
              <Link className="button primary" to="/plan">
                {t("Choose a plan")}
              </Link>
            )}
          </Empty>
        </Card>
      </>
    );
  if (loading) return <Spinner />;
  if (error) return <ErrorState error={error} retry={reload} />;
  const max = Math.max(1, ...data.platforms.map((p: any) => p.engagement));
  return (
    <>
      <PageTitle
        title={t("Performance")}
        sub={t("See what starts a conversation.")}
      />
      <div className="notice neutral">
        {t(
          "No social accounts are connected. Enter the numbers from your social platform.",
        )}
      </div>
      <div className="stats-grid">
        {[
          [Heart, data.totals.likes, "Likes"],
          [MessageCircle, data.totals.comments, "Comments"],
          [Eye, data.totals.reach, "Reach"],
          [Percent, data.totals.engagementRate + "%", "Engagement rate"],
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
          <h2>{t("Top content")}</h2>
          {data.best.length ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{t("Content")}</th>
                    <th>{t("Likes")}</th>
                    <th>{t("Comments")}</th>
                    <th>{t("Reach")}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.best.map((p: any) => (
                    <tr key={p.id}>
                      <td>
                        <strong>{p.title}</strong>
                        <small>
                          {p.businessName} · {p.platform}
                        </small>
                      </td>
                      <td>{p.likes}</td>
                      <td>{p.comments}</td>
                      <td>{p.reach}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty>{t("No results yet.")}</Empty>
          )}
        </Card>
        <Card>
          <h2>{t("Engagement by platform")}</h2>
          {data.platforms.map((p: any) => (
            <div className="chart-row" key={p.platform}>
              <span>{p.platform}</span>
              <div className="chart-bar">
                <div style={{ width: (p.engagement / max) * 100 + "%" }} />
              </div>
              <strong>{p.engagement}</strong>
            </div>
          ))}
          <small>
            {t(
              "Engagement = likes + comments. Rate = engagement ÷ reach × 100.",
            )}
          </small>
        </Card>
      </div>
    </>
  );
}
