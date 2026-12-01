import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Plus, Download, ChartNoAxesCombined, Copy } from "lucide-react";
import { useAuth } from "../App";
import { useLanguage } from "../i18n";
import { useData } from "../hooks";
import { PLATFORMS, STATUSES, type Post, type Business } from "../types";
import {
  Btn,
  Card,
  Empty,
  ErrorState,
  PageTitle,
  Spinner,
  StatusBadge,
  fmtDate,
  inputCls,
  copyText,
  useToast,
  message,
} from "../ui";
import PostModal, { MetricsModal } from "./PostModal";
export default function Posts() {
  const { canWrite, isOwner, user } = useAuth();
  const { t, language } = useLanguage();
  const toast = useToast();
  const [params] = useSearchParams();
  const [status, setStatus] = useState(params.get("status") || ""),
    [brand, setBrand] = useState(""),
    [platform, setPlatform] = useState(""),
    [q, setQ] = useState(""),
    [search, setSearch] = useState(""),
    [sort, setSort] = useState("newest"),
    [page, setPage] = useState(1),
    [post, setPost] = useState<Post | undefined>(),
    [creating, setCreating] = useState(false),
    [metrics, setMetrics] = useState<Post | undefined>();
  useEffect(() => {
    const timer = setTimeout(() => setSearch(q), 250);
    return () => clearTimeout(timer);
  }, [q]);
  useEffect(() => setPage(1), [status, brand, platform, search, sort]);
  const { data: brands } = useData<Business[]>("/businesses");
  const query = new URLSearchParams({
    sort,
    page: String(page),
    pageSize: "12",
    ...(status ? { status } : {}),
    ...(brand ? { businessId: brand } : {}),
    ...(platform ? { platform } : {}),
    ...(search ? { q: search } : {}),
  });
  const {
    data: posts,
    error,
    loading,
    reload,
  } = useData<Post[]>("/posts?" + query);
  return (
    <>
      <PageTitle
        title={t("Content library")}
        sub={t("A home for ideas, drafts and finished work.")}
      >
        <a className="button ghost" href="/api/exports/posts" download>
          <Download size={17} />
          {t("Export CSV")}
        </a>
        {canWrite && (
          <Btn disabled={!brands?.length} onClick={() => setCreating(true)}>
            <Plus size={17} />
            {t("New post")}
          </Btn>
        )}
      </PageTitle>
      <div className="filterbar">
        <input
          className={inputCls + " search-input"}
          type="search"
          placeholder={t("Search content")}
          aria-label={t("Search content")}
          maxLength={100}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <select
          className={inputCls}
          aria-label={t("Brand")}
          value={brand}
          onChange={(e) => setBrand(e.target.value)}
        >
          <option value="">{t("All brands")}</option>
          {brands?.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
        <select
          className={inputCls}
          aria-label={t("Status")}
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="">{t("All statuses")}</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {t(s)}
            </option>
          ))}
        </select>
        <select
          className={inputCls}
          aria-label={t("Platform")}
          value={platform}
          onChange={(e) => setPlatform(e.target.value)}
        >
          <option value="">{t("All platforms")}</option>
          {PLATFORMS.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
        <select
          className={inputCls}
          aria-label={t("Content date")}
          value={sort}
          onChange={(e) => setSort(e.target.value)}
        >
          {[
            ["newest", "Newest first"],
            ["oldest", "Oldest first"],
            ["date", "Content date"],
            ["engagement", "Most engagement"],
          ].map(([v, l]) => (
            <option value={v} key={v}>
              {t(l)}
            </option>
          ))}
        </select>
      </div>
      {loading ? (
        <Spinner />
      ) : error ? (
        <ErrorState error={error} retry={reload} />
      ) : !posts?.length ? (
        <Empty>{t("No results yet.")}</Empty>
      ) : (
        <div className="post-grid">
          {posts.map((p) => (
            <Card className="post-card" key={p.id}>
              <img
                className="post-image"
                alt=""
                loading="lazy"
                src={
                  p.mediaId
                    ? "/api/media/" + p.mediaId
                    : p.businessImage || "/images/coffee-cup.webp"
                }
                width="350"
                height="160"
              />
              <div className="post-card-body">
                <div className="post-meta">
                  <span>{p.businessName}</span>
                  <StatusBadge status={p.status} />
                </div>
                <h3>
                  <button
                    style={{
                      border: 0,
                      background: "none",
                      padding: 0,
                      textAlign: "start",
                      fontWeight: "inherit",
                    }}
                    onClick={() => setPost(p)}
                  >
                    {p.title}
                  </button>
                </h3>
                <p dir="auto">{p.caption}</p>
                <div className="post-meta">
                  <span className="platform-tag">{p.platform}</span>
                  <span>{fmtDate(p.date, language)}</span>
                </div>
              </div>
              <div className="post-foot">
                <button className="text-link" onClick={() => setPost(p)}>
                  {t(canWrite ? "Edit" : "View post")}
                </button>
                <div className="actions">
                  <button
                    className="icon-button"
                    title={t("Copy caption")}
                    aria-label={t("Copy caption")}
                    onClick={async () => {
                      try {
                        await copyText(p.caption + "\n\n" + p.hashtags);
                        toast("ok", t("Content copied."));
                      } catch (e) {
                        toast("err", message(e));
                      }
                    }}
                  >
                    <Copy size={16} />
                  </button>
                  {isOwner &&
                    user.plan !== "free" &&
                    p.status === "published" && (
                      <button
                        className="icon-button"
                        aria-label={t("Record results")}
                        onClick={() => setMetrics(p)}
                      >
                        <ChartNoAxesCombined size={16} />
                      </button>
                    )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
      <div className="pagination">
        <Btn
          variant="ghost"
          disabled={page === 1 || loading}
          onClick={() => setPage((x) => x - 1)}
        >
          {t("Previous")}
        </Btn>
        <small>
          {t("Page")} {page}
        </small>
        <Btn
          variant="ghost"
          disabled={!posts || posts.length < 12 || loading}
          onClick={() => setPage((x) => x + 1)}
        >
          {t("Next")}
        </Btn>
      </div>
      {(post || creating) && (
        <PostModal
          post={post}
          onClose={() => {
            setPost(undefined);
            setCreating(false);
          }}
          onSaved={reload}
        />
      )}{" "}
      {metrics && (
        <MetricsModal
          post={metrics}
          onClose={() => setMetrics(undefined)}
          onSaved={reload}
        />
      )}
    </>
  );
}
