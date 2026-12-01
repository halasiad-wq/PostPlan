import { Link } from "react-router-dom";
import {
  CalendarDays,
  Users,
  ChartNoAxesCombined,
  Check,
  CheckCircle2,
  Heart,
} from "lucide-react";
import { Logo } from "../brand";
import { LanguageSwitch, useLanguage } from "../i18n";
import { money } from "../ui";
function Nav({ signedIn = false }: { signedIn?: boolean }) {
  const { t } = useLanguage();
  return (
    <nav className="public-nav">
      <Link to="/welcome">
        <Logo />
      </Link>
      <div className="public-links">
        <a href="/welcome#features">{t("See how it works")}</a>
        <Link to="/help">{t("Help")}</Link>
        <LanguageSwitch />
        <Link className="button primary" to={signedIn ? "/" : "/login"}>
          {t(signedIn ? "Go to overview" : "Sign in")}
        </Link>
      </div>
    </nav>
  );
}
function Footer() {
  const { t } = useLanguage();
  return (
    <footer className="public-footer">
      <div>
        <Logo />
        <p style={{ margin: "12px 0 0" }}>{t("Small business. Big ideas.")}</p>
      </div>
      <div className="actions">
        <Link to="/privacy">{t("Privacy")}</Link>
        <Link to="/terms">{t("Terms")}</Link>
        <Link to="/help">{t("Help")}</Link>
      </div>
    </footer>
  );
}
export function Landing({ signedIn }: { signedIn: boolean }) {
  const { t, language } = useLanguage();
  return (
    <div className="public">
      <Nav signedIn={signedIn} />
      <section className="hero">
        <div>
          <div className="eyebrow">{t("Made for small businesses")}</div>
          <h1>{t("Your next great week starts here.")}</h1>
          <p>
            {t(
              "Turn scattered ideas into a content plan your whole team can work with. One calm space for your brands, drafts and everyday wins.",
            )}
          </p>
          <div className="actions">
            <Link className="button primary" to={signedIn ? "/" : "/register"}>
              {t("Get started")}
            </Link>
            <a href="#features" className="button ghost">
              {t("See how it works")}
            </a>
          </div>
        </div>
        <div className="hero-art">
          <img
            className="hero-photo"
            src="/images/cafe-counter.webp"
            alt={language === "ar" ? "مقهى صغير" : "A welcoming small café"}
            width="290"
            height="350"
          />
          <div className="floating-card one">
            <CalendarDays size={28} />
            <div>
              <strong>{t("Plan your week")}</strong>
              {t("A little progress, every day.")}
            </div>
          </div>
          <div className="floating-card two">
            <CheckCircle2 size={28} />
            <div>
              <strong>{t("Ready for review")}</strong>Bean There Café
            </div>
          </div>
        </div>
      </section>
      <section id="features" className="public-section">
        <div className="section-intro">
          <h2>{t("Everything has its place.")}</h2>
          <p className="muted">
            {t("A little planning. A lot more possibility.")}
          </p>
        </div>
        <div className="feature-grid">
          {[
            [
              CalendarDays,
              "Plan your week",
              "Seven editable drafts, built around your brand and audience.",
            ],
            [
              Users,
              "Make it a team effort",
              "Give editors room to create, with owners approving the final version.",
            ],
            [
              ChartNoAxesCombined,
              "Learn what resonates",
              "Record your results and see the content that starts conversations.",
            ],
          ].map(([Icon, title, desc]: any) => (
            <article className="feature" key={title}>
              <div className="feature-icon">
                <Icon size={26} />
              </div>
              <h3>{t(title)}</h3>
              <p>{t(desc)}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="public-pricing">
        <div className="public-section">
          <div className="section-intro">
            <h2>{t("Simple plans. Room to grow.")}</h2>
            <p className="muted">
              {t(
                "Start free, then choose more room for brands, people and content.",
              )}
            </p>
          </div>
          <div className="plan-grid">
            {[
              ["Free", 0, 10, 1, 1],
              ["Pro", 9900, 100, 5, 5],
              ["Studio", 19900, 500, 20, 20],
            ].map(([name, price, posts, brands, members], i) => (
              <article
                className={"card plan-card " + (i === 1 ? "featured" : "")}
                key={name}
              >
                <h2>{t(String(name))}</h2>
                <div className="plan-price">
                  {money(Number(price), language)}{" "}
                  <small>/ {t("per month")}</small>
                </div>
                <ul className="plan-list">
                  <li>
                    <Check size={18} />
                    {posts} {t("posts / month")}
                  </li>
                  <li>
                    <Check size={18} />
                    {brands} {t("brands")}
                  </li>
                  <li>
                    <Check size={18} />
                    {members} {t("team members")}
                  </li>
                  {i > 0 && (
                    <li>
                      <Check size={18} />
                      {t("Performance tracking")}
                    </li>
                  )}
                </ul>
                <Link
                  className={"button " + (i === 1 ? "primary" : "ghost")}
                  to={signedIn ? "/plan" : "/register"}
                >
                  {t("Get started")}
                </Link>
              </article>
            ))}
          </div>
          <p className="muted" style={{ textAlign: "center", fontSize: 13 }}>
            {t("Local payment simulator. No real charges.")}
          </p>
        </div>
      </section>
      <Footer />
    </div>
  );
}
export function InfoPage({ kind }: { kind: "privacy" | "terms" | "help" }) {
  const { language, t } = useLanguage();
  const ar = language === "ar";
  const sections =
    kind === "privacy"
      ? [
          [
            ar ? "بياناتك داخل المساحة" : "Your workspace data",
            ar
              ? "يُحفظ الحساب والعلامات والمنشورات والاشتراكات في PostgreSQL على جهاز تشغيل المشروع. الصور المرفوعة خاصة بمساحة العمل وتُخزّن محلياً أو في حاوية MinIO المحلية عند استخدام Docker."
              : "Accounts, brands, posts and subscription records are stored in PostgreSQL on the computer running this project. Uploaded images are private to the workspace and stored locally, or in the local MinIO bucket when using Docker.",
          ],
          [
            ar ? "الحسابات والجلسات" : "Accounts and sessions",
            ar
              ? "تُجزّأ كلمات المرور باستخدام bcrypt. تُخزّن الجلسات برموز مجزأة في قاعدة البيانات وملفات تعريف ارتباط HttpOnly. يمكن إنهاء الجلسات من الإعدادات. احفظ مفتاح الاسترداد بشكل خاص."
              : "Passwords are hashed with bcrypt. Sessions use hashed tokens in the database and HttpOnly cookies. Revoke sessions in Settings. Keep your recovery key private.",
          ],
          [
            ar ? "التخزين على الجهاز" : "On your device",
            ar
              ? "نحفظ اختيار اللغة في المتصفح. لا نخزن رمز الجلسة في localStorage. تُحفظ صفحة عدم الاتصال والأيقونة فقط في ذاكرة PWA؛ لا تُخزّن صفحاتك أو بياناتك الخاصة للعمل دون اتصال."
              : "The browser remembers your language choice. Session credentials are not stored in localStorage. The PWA caches only its offline page and icon; private pages and API responses are not stored for offline use.",
          ],
          [
            ar ? "البيانات التجريبية" : "Demonstration records",
            ar
              ? "الحسابات والعلامات والنتائج الأولية خيالية ومخصصة للتقييم المحلي. لا تستخدم معلومات شخصية حساسة في الحسابات التجريبية المشتركة."
              : "The initial accounts, brands and performance numbers are fictional and provided for local assessment. Avoid sensitive personal data in shared classroom accounts.",
          ],
        ]
      : kind === "terms"
        ? [
            [
              ar ? "مشروع محلي" : "Local software",
              ar
                ? "PostPlan مشروع دراسي يعمل محلياً. تدير كل مؤسسة مساحة منفصلة وصلاحيات فريقها. لا يتضمن هذا التسليم استضافة أو نشر سحابي."
                : "PostPlan is a local classroom project. Each business manages a separate workspace and team permissions. This handoff does not include cloud hosting or deployment.",
            ],
            [
              ar ? "الدفع التجريبي" : "Simulated billing",
              ar
                ? "تجربة الدفع محلية بالكامل ولا تُحصّل أموالاً. الأسعار بالشيكل للتوضيح. تستمر الفترات المدفوعة 30 يوماً ولا تُجدّد تلقائياً."
                : "Checkout is a local simulator and collects no money. Prices in ILS illustrate subscription tiers. Paid periods last 30 days and do not renew automatically.",
            ],
            [
              ar ? "المحتوى والنشر" : "Content and publishing",
              ar
                ? "راجع المعلومات والعروض قبل استخدامها. الإنشاء المحلي يعتمد قوالب. حالة «منشور» والنتائج سجلات يدوية، والتطبيق لا ينشر أو يجلب نتائج من شبكات التواصل."
                : "Review facts and promotions before using content. Local generation uses templates. Published status and performance figures are manual records; this app does not publish to or fetch metrics from social networks.",
            ],
            [
              ar ? "حصة الاستخدام" : "Usage allowance",
              ar
                ? "تُحسب المنشورات عند إنشائها في الشهر بتوقيت UTC. الحذف لا يعيد الحصة. تغيير الباقة يحافظ على السجلات ويغيّر حدود الإجراءات الجديدة."
                : "Posts count when created in the current UTC calendar month. Deleting them does not restore the allowance. A plan change preserves records and changes the limits for new actions.",
            ],
          ]
        : [
            [
              ar ? "ابدأ بعلامتك" : "Start with a brand",
              ar
                ? "أنشئ حساب مالك ومساحة عمل. أضف علامتك ونشاطها وجمهورها ومنصتها. الحساب الجديد يبدأ مجانياً وينتظر موافقة مدير المنصة."
                : "Create an owner account and workspace, then add a brand, business type, audience and preferred platform. New workspaces start on Free and wait for platform approval.",
            ],
            [
              ar ? "خطط وراجع" : "Plan and review",
              ar
                ? "اختر أسبوعاً يبدأ بالاثنين وأنشئ سبع مسودات أو منشوراً واحداً. يرسل المحرر المحتوى للمراجعة، ويعتمده المالك بعد موافقة المنصة على المساحة."
                : "Choose a Monday week and generate seven drafts, or create a single post. Editors submit drafts for review; the owner approves them after the platform approves the workspace.",
            ],
            [
              ar ? "تعاون وجرّب الباقات" : "Collaborate and try plans",
              ar
                ? "يرسل المالك رابط دعوة للمحرر أو المشاهد. جرّب Pro لمدة 14 يوماً أو استخدم محاكاة الدفع من الاشتراك. لا تدخل بطاقة حقيقية."
                : "Owners share invitation links with editors or viewers. Start a 14-day Pro trial or use the payment simulator on Subscription. Never enter a real card.",
            ],
            [
              ar ? "ثبّت التطبيق" : "Install the app",
              ar
                ? "استخدم زر التثبيت في متصفح يدعم PWA. على iPhone استخدم المشاركة ثم إضافة للشاشة الرئيسية. تحتاج عمليات القراءة والحفظ اتصالاً بالخادم المحلي. يظهر تحديث متاح عند تغيير نسخة التطبيق؛ احفظ عملك ثم حدّث."
                : "Use Install in a browser that supports PWA installation. On iPhone, use Share and Add to Home Screen. Reading workspace data and saving require the local server. When an app update is ready, save your work before updating.",
            ],
          ];
  return (
    <div className="public">
      <Nav />
      <article className="prose">
        <h1>
          {t(
            kind === "privacy"
              ? "Privacy & your data"
              : kind === "terms"
                ? "Terms of use"
                : "Getting started",
          )}
        </h1>
        {sections.map(([title, body]) => (
          <section key={title}>
            <h2>{title}</h2>
            <p>{body}</p>
          </section>
        ))}
      </article>
      <Footer />
    </div>
  );
}
