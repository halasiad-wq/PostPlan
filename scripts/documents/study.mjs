import { page, p, h, table } from "./content.mjs";
const pair = (en, ar) =>
  p(en) + `<p class="arabic" lang="ar" dir="rtl">${ar}</p>`;
export function studyPages() {
  return [
    page(
      "Explain the product",
      pair(
        "PostPlan helps small businesses plan and review social media content. A workspace is one tenant. Several brands and team members may belong to it, depending on the plan.",
        "يساعد PostPlan المشاريع الصغيرة على تخطيط محتوى التواصل ومراجعته. مساحة العمل تمثل المؤسسة أو المستأجر، ويمكن أن تضم علامات وأعضاء حسب الباقة.",
      ) +
        h(
          "A short opening",
          "“My project is a local SaaS demonstration for content planning. Owners manage their workspace and subscription, editors prepare drafts, and viewers read the plan. The platform administrator reviews applications.”",
        ) +
        pair(
          "The submitted copy runs locally. It is not already an online cloud service. Payments, publishing status and results are demonstration or manual workflows.",
          "النسخة المسلّمة تعمل محلياً، وليست خدمة سحابية منشورة. الدفع محاكاة، وحالة النشر والنتائج تُسجّل يدوياً.",
        ) +
        pair(
          "Use the app while studying. Create a brand and a post yourself, then explain the exact request that saved them. Do not memorize claims you have not seen working.",
          "استخدم التطبيق أثناء الدراسة. أنشئ علامة ومنشوراً بنفسك ثم اشرح الطلب الذي حفظهما. لا تحفظ ادعاءً لم تره يعمل.",
        ),
      "Study guide",
    ),
    page(
      "SaaS, PaaS and IaaS",
      table(
        ["Model", "Meaning", "PostPlan connection"],
        [
          [
            "SaaS",
            "Users consume a managed application",
            "Product design: workspaces, roles and plans",
          ],
          [
            "PaaS",
            "Provider manages the application platform",
            "Not used; local Node.js processes",
          ],
          [
            "IaaS",
            "Provider supplies virtual infrastructure",
            "Not used; runs on the local computer",
          ],
        ],
      ) +
        pair(
          "A subscription is a business model; payment alone does not make a system a cloud service. Tenant isolation and centrally managed software are important parts of SaaS design.",
          "الاشتراك نموذج تجاري؛ وجود الدفع وحده لا يجعل النظام خدمة سحابية. عزل بيانات المؤسسات وإدارة البرنامج المشترك من عناصر تصميم SaaS.",
        ) +
        pair(
          "PostPlan implements tenant workspaces, roles and usage plans on a local computer. It does not use a hosted application platform, virtual cloud server or remote cloud database.",
          "ينفّذ PostPlan مساحات عمل المؤسسات والأدوار وباقات الاستخدام على جهاز محلي. ولا يستخدم منصة تطبيقات مستضافة أو خادماً سحابياً افتراضياً أو قاعدة بيانات سحابية بعيدة.",
        ) +
        pair(
          "Docker packages processes into containers. It can run locally or on a server. A container is not proof of deployment or a cloud service model.",
          "يجمع Docker العمليات واعتمادياتها داخل حاويات تعمل محلياً أو على خادم. الحاوية ليست دليلاً على نشر سحابي.",
        ),
      "Cloud concepts",
    ),
    page(
      "Understand the technology stack",
      table(
        ["Technology", "Job"],
        [
          ["React", "Builds reusable interface components"],
          ["Vite", "Development server and frontend build tool"],
          ["TypeScript", "Checks types before execution/build"],
          ["Node.js", "Runs JavaScript outside the browser"],
          ["Express", "Routes API requests and applies middleware"],
          ["PostgreSQL", "Stores relational application records"],
        ],
      ) +
        pair(
          "React runs the interface in the browser. Node.js runs the API and the frontend development/gateway server. Express is the backend web framework; Vite is a build/development tool. This project does not use Next.js.",
          "تعرض React الواجهة في المتصفح. يشغّل Node.js واجهة API وخادم التطوير والبوابة. Express إطار عمل للخادم وVite أداة تطوير وبناء. المشروع لا يستخدم Next.js.",
        ) +
        pair(
          "An API is the contract between interface and server. The interface requests JSON, renders it and sends edits. The server decides whether the action is allowed and saves it in PostgreSQL.",
          "واجهة API عقد بين الواجهة والخادم. تطلب الواجهة JSON وترسل التعديلات، بينما يحدد الخادم الصلاحية ويحفظ البيانات.",
        ) +
        pair(
          "The same-origin gateway forwards /api requests privately. Its internal token is server-to-server authentication, not the user’s login credential.",
          "تمر طلبات /api عبر بوابة المصدر نفسه. رمز البوابة خاص بالخوادم، ويختلف عن جلسة المستخدم.",
        ),
      "Technology",
    ),
    page(
      "CRUD, SQL and relationships",
      table(
        ["CRUD", "HTTP example", "What happens"],
        [
          ["Create", "POST /api/businesses", "Insert a new brand"],
          ["Read", "GET /api/businesses", "Select visible brands"],
          ["Update", "PUT /api/businesses/:id", "Change the same record"],
          [
            "Delete",
            "DELETE /api/businesses/:id",
            "Remove the brand and its posts",
          ],
        ],
      ) +
        pair(
          "CRUD means Create, Read, Update and Delete. Show all four operations on one temporary record. An update keeps its ID; creating a new record gives a new ID.",
          "CRUD اختصار للإنشاء والقراءة والتعديل والحذف. اعرض العمليات الأربع على سجل مؤقت واحد. يحتفظ التعديل بمعرّف السجل بينما ينشئ الإدراج معرّفاً جديداً.",
        ) +
        pair(
          "A primary key identifies a row. A foreign key points to a valid related row. A composite key includes more than one column. PostPlan checks both business_id and workspace_id in the relationship.",
          "المفتاح الأساسي يميز السجل، والخارجي يشير لسجل مرتبط صالح. المفتاح المركب يضم أكثر من عمود، لذا يفحص PostPlan معرّف العلامة ومساحة العمل معاً.",
        ) +
        pair(
          "Parameterized SQL separates values from SQL syntax. An index speeds selected lookups; it does not replace authorization. A migration changes the schema in a controlled sequence while preserving data.",
          "تفصل الاستعلامات المعلّمة القيم عن صياغة SQL. يسرّع الفهرس البحث لكنه لا يحل محل الصلاحيات. تغيّر الهجرة بنية القاعدة بترتيب مضبوط وتحافظ على البيانات.",
        ),
      "Database concepts",
    ),
    page(
      "Authentication and authorization",
      pair(
        "Authentication asks who you are. Authorization asks what you may do. A correct password does not grant permission to change another workspace or to use an owner-only endpoint.",
        "المصادقة تتحقق من هويتك، والتخويل يحدد ما يسمح لك بفعله. كلمة مرور صحيحة لا تمنحك حق تعديل مساحة أخرى أو إجراء يخص المالك.",
      ) +
        pair(
          "bcrypt hashes passwords. A random session token is sent in an HttpOnly cookie; only its hash is stored. The database lets the server revoke it immediately on logout or member deactivation.",
          "تُجزّأ كلمة المرور باستخدام bcrypt. يُرسل رمز جلسة عشوائي في ملف ارتباط HttpOnly ولا تُخزّن إلا بصمته. تسمح قاعدة البيانات بإلغائه عند الخروج أو تعطيل العضو.",
        ) +
        pair(
          "CSRF protection prevents another site from making an unwanted authenticated write. PostPlan checks a session-bound CSRF token and the exact Origin. HttpOnly keeps scripts from reading the session cookie; SameSite helps constrain cross-site cookie sending.",
          "تحمي CSRF من تنفيذ موقع آخر إجراءً باسم المستخدم. يفحص التطبيق رمزاً مرتبطاً بالجلسة ومصدر الطلب. تمنع HttpOnly قراءة ملف الجلسة بالبرامج وتقيّد SameSite إرساله بين المواقع.",
        ) +
        pair(
          "Local HTTP omits Secure so the cookie works on localhost. The launcher binds to loopback and the API checks the exact request Origin. Classroom passwords are intentionally documented for local evaluation.",
          "لا تستخدم النسخة المحلية خاصية Secure لعملها عبر HTTP. يربط المشغّل الخدمات بعنوان الجهاز المحلي وتفحص API مصدر الطلب بدقة. كلمات المرور الدراسية موثقة للتقييم المحلي.",
        ),
      "Security concepts",
    ),
    page(
      "Transactions, quotas and billing",
      pair(
        "A transaction commits all related writes or rolls them back. Generating a week must create seven posts and seven usage events together. It never silently saves a partial week.",
        "تعتمد المعاملة كل التغييرات المرتبطة أو تتراجع عنها جميعاً. إنشاء الأسبوع يحفظ سبعة منشورات وأحداث استخدام معاً، ولا يحفظ أسبوعاً جزئياً بصمت.",
      ) +
        pair(
          "Two requests can otherwise read the same remaining allowance. A row lock makes the second request wait, so it checks usage after the first transaction commits. This is a concrete concurrency problem.",
          "قد يقرأ طلبان الحصة المتبقية نفسها. يجعل قفل السجل الطلب الثاني ينتظر حتى تعتمد المعاملة الأولى، ثم يفحص الاستخدام المحدّث. هذا مثال عملي على التزامن.",
        ) +
        pair(
          "Usage is counted when a post is created in the UTC calendar month. Deleting it does not refund the allowance. A subscription expiry changes effective permissions on the next request; old records remain readable.",
          "يُحسب الاستخدام عند إنشاء المنشور خلال الشهر بتوقيت UTC. لا يعيد الحذف الحصة. انتهاء الاشتراك يغيّر الصلاحية عند الطلب التالي مع بقاء السجلات.",
        ) +
        pair(
          "Idempotency means repeating an action does not create a second effect. A paid checkout returns the same invoice on replay. The payment flow is a local simulator and creates no real payment transaction.",
          "تعني عدم تكرار الأثر أن إعادة الطلب لا تنشئ نتيجة ثانية. يعيد الدفع المكتمل الفاتورة نفسها. الدفع الحالي محاكاة محلية ولا ينشئ معاملة دفع حقيقية.",
        ),
      "Consistency",
    ),
    page(
      "PWA, environments and local data",
      pair(
        "A PWA uses web capabilities to support app-like installation. The manifest supplies the name, icons and standalone display. Apple touch icons support home-screen appearance on Apple devices.",
        "تستخدم PWA إمكانات الويب لتثبيت التطبيق. يحدد ملف manifest الاسم والأيقونات والعرض المستقل، وتخدم أيقونة Apple مظهر التطبيق على الشاشة الرئيسية لأجهزة Apple.",
      ) +
        pair(
          "A service worker handles selected network behavior. PostPlan caches only its public offline page and icon. Private content still needs the local server. New builds activate a new worker; an open page offers an update without losing an unsaved draft.",
          "يتعامل عامل الخدمة مع سلوك شبكي محدد. يخزن التطبيق صفحة عدم الاتصال العامة والأيقونة فقط. يحتاج المحتوى الخاص الخادم المحلي، ويعرض الإصدار الجديد خيار التحديث دون فقد المسودة.",
        ) +
        pair(
          "Environment variables configure a running process. Database passwords and internal tokens belong on the server, never in VITE_ browser variables or a public ZIP. The launcher generates local PostgreSQL credentials.",
          "تضبط متغيرات البيئة العملية. تبقى كلمات مرور القاعدة ورموز الخوادم على الخادم، ولا توضع في متغيرات VITE_ أو ملف مصدر عام. ينشئ المشغّل بيانات القاعدة المحلية.",
        ) +
        pair(
          "The .data folder contains persistent local state. Another computer gets its own database and initial sample accounts. Back up data privately after stopping the server; the source ZIP intentionally excludes it.",
          "يحتوي مجلد .data بيانات التشغيل المستمرة. ينشئ جهاز آخر قاعدة منفصلة وحسابات تجريبية أولية. انسخ البيانات احتياطياً بشكل خاص بعد إيقاف الخادم؛ لا تتضمنها حزمة المصدر.",
        ),
      "PWA and operation",
    ),
    page(
      "Practice before presenting",
      pair(
        "Explain one successful request and one denied request using the browser Network panel. Identify method, path, response status and the backend function that handles it.",
        "اشرح طلباً ناجحاً وآخر مرفوضاً من لوحة الشبكة. حدد الطريقة والمسار ورمز الاستجابة والدالة التي تعالجه في الخادم.",
      ) +
        h(
          "Try these without reading the report",
          "Create a brand; edit its audience; create a caption; submit it as an editor; approve it as the owner; record it as published; add manual metrics. Then try the viewer and separate-workspace accounts.",
        ) +
        `<div class="arabic" dir="rtl"><h2>أسئلة قصيرة</h2><p>ما الفرق بين المستخدم ومساحة العمل والعلامة؟ لماذا نخزن كلمة المرور مجزأة؟ لماذا لا يكفي إخفاء زر من الواجهة؟ كيف يمنع القفل تجاوز الحصة؟ لماذا لا يعيد الحذف الحصة؟ ما الفرق بين حالة «مجدول» والنشر الفعلي؟ أين تظهر الفاتورة التجريبية؟ ماذا يحدث دون اتصال؟</p></div>` +
        pair(
          "Honest limits are part of the explanation: no cloud deployment, social OAuth, timed publishing, fetched analytics or real payments. Weekly generation uses reusable templates. Docker configuration is present but its runtime was not tested here.",
          "الحدود جزء من الشرح: لا نشر سحابي أو OAuth اجتماعي أو نشر تلقائي أو تحليلات مجلوبة أو دفع حقيقي. يستخدم إنشاء الأسبوع قوالب قابلة لإعادة الاستخدام. يوجد إعداد Docker لكن لم يُختبر تشغيله هنا.",
        ) +
        p(
          "Reference reading: NIST SP 800-145; PostgreSQL constraints documentation; Node.js About; MDN Progressive web apps. Implementation examples are in docs/API.md and tests/api.test.ts.",
        ),
      "Oral preparation",
    ),
  ];
}
