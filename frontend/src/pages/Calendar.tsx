import { useState } from "react";
import { ChevronLeft, ChevronRight, Plus, CalendarDays } from "lucide-react";
import { useAuth } from "../App";
import { useData } from "../hooks";
import { useLanguage } from "../i18n";
import { DAYS, type Post } from "../types";
import {
  Btn,
  PageTitle,
  Spinner,
  ErrorState,
  StatusBadge,
  mondayOf,
  addDays,
  fmtDate,
} from "../ui";
import PostModal, { GenerateModal } from "./PostModal";
export default function Calendar() {
  const { t, language } = useLanguage();
  const { canWrite } = useAuth();
  const [week, setWeek] = useState(mondayOf()),
    [brand, setBrand] = useState(""),
    [post, setPost] = useState<Post | undefined>(),
    [newDate, setNewDate] = useState(""),
    [generate, setGenerate] = useState(false);
  const { data: brands } = useData<any[]>("/businesses");
  const {
    data: posts,
    error,
    loading,
    reload,
  } = useData<Post[]>(
    "/posts?weekStart=" +
      week +
      "&pageSize=100" +
      (brand ? "&businessId=" + brand : ""),
  );
  return (
    <>
      <PageTitle title={t("Calendar")} sub={t("Plan your week")}>
        {canWrite && (
          <>
            <Btn
              variant="ghost"
              disabled={!brands?.length}
              onClick={() => setGenerate(true)}
            >
              <CalendarDays size={17} />
              {t("Generate a week")}
            </Btn>
            <Btn disabled={!brands?.length} onClick={() => setNewDate(week)}>
              <Plus size={17} />
              {t("New post")}
            </Btn>
          </>
        )}
      </PageTitle>
      <div className="calendar-toolbar">
        <div className="actions">
          <button
            className="icon-button"
            aria-label={t("Previous week")}
            onClick={() => setWeek(addDays(week, -7))}
          >
            <ChevronLeft size={18} />
          </button>
          <button
            className="icon-button"
            aria-label={t("Next week")}
            onClick={() => setWeek(addDays(week, 7))}
          >
            <ChevronRight size={18} />
          </button>
          <h2 style={{ margin: 0, fontSize: 15 }}>
            {fmtDate(week, language)} – {fmtDate(addDays(week, 6), language)}
          </h2>
          <Btn variant="ghost" onClick={() => setWeek(mondayOf())}>
            {t("This week")}
          </Btn>
        </div>
        <select
          className="input"
          style={{ width: "auto" }}
          aria-label={t("Brand")}
          value={brand}
          onChange={(e) => setBrand(e.target.value)}
        >
          <option value="">{t("All brands")}</option>
          {brands?.map((b) => (
            <option value={b.id} key={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </div>
      {loading ? (
        <Spinner />
      ) : error ? (
        <ErrorState error={error} retry={reload} />
      ) : (
        <div className="calendar-scroll">
          <div className="calendar-grid">
            {DAYS.map((day, i) => {
              const date = addDays(week, i),
                items = posts?.filter((p) => p.dayOfWeek === i) || [];
              return (
                <div className="calendar-day" key={day}>
                  <div
                    className={
                      "day-head " +
                      (date === new Date().toISOString().slice(0, 10)
                        ? "today"
                        : "")
                    }
                  >
                    <span>{t(day)}</span>
                    <b>{Number(date.slice(8))}</b>
                  </div>
                  {items.map((p) => (
                    <button
                      className="calendar-post"
                      key={p.id}
                      style={{ borderInlineStartColor: p.businessColor }}
                      onClick={() => setPost(p)}
                    >
                      <small>{p.businessName}</small>
                      <strong>{p.title}</strong>
                      <StatusBadge status={p.status} />
                    </button>
                  ))}
                  {!items.length && (
                    <div className="day-empty">{t("Nothing planned")}</div>
                  )}
                  {canWrite && !!brands?.length && (
                    <button
                      className="icon-button"
                      style={{
                        width: "100%",
                        marginTop: 10,
                        borderStyle: "dashed",
                      }}
                      onClick={() => setNewDate(date)}
                      aria-label={t("New post") + " " + date}
                    >
                      <Plus size={16} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
      <p className="muted" style={{ fontSize: 13, marginTop: 20 }}>
        {t(
          "Published is manual tracking. Copy your content to your social account; PostPlan does not publish automatically.",
        )}
      </p>
      {(post || newDate) && (
        <PostModal
          post={post}
          initial={{ date: newDate, businessId: brand || undefined }}
          onClose={() => {
            setPost(undefined);
            setNewDate("");
          }}
          onSaved={reload}
        />
      )}{" "}
      {generate && (
        <GenerateModal
          week={week}
          onClose={() => setGenerate(false)}
          onSaved={reload}
        />
      )}
    </>
  );
}
