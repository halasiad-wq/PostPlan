import { hashPassword } from "./auth";
import { pool, tx } from "./db";
import { generateWeek, mondayOf } from "./generator";
export const DEMO_EMAIL = "owner@postplan.test";
export const DEMO_PASSWORD = "PostPlanLocal2026!";
export async function ensureDemoAccount() {
  await tx(async (c) => {
    await c.query(
      "SELECT pg_advisory_xact_lock(hashtext('postplan-local-fixtures'))",
    );
    if (
      (
        await c.query(
          "SELECT 1 FROM local_setup WHERE name='postplan-local-v2'",
        )
      ).rowCount
    )
      return;
    const addUser = async (
      email: string,
      name: string,
      role: string,
      wid: string | null = null,
    ) => {
      let user = (
        await c.query("SELECT id,workspace_id FROM users WHERE email=$1", [
          email,
        ])
      ).rows[0];
      if (user) return { ...user, existing: true };
      user = (
        await c.query(
          "INSERT INTO users(email,name,password_hash,role,workspace_id) VALUES($1,$2,$3,$4,$5) RETURNING id,workspace_id",
          [
            email,
            name,
            await hashPassword(process.env.DEMO_PASSWORD || DEMO_PASSWORD),
            role,
            wid,
          ],
        )
      ).rows[0];
      return { ...user, existing: false };
    };
    const addWorkspace = async (
      email: string,
      name: string,
      status: string,
      plan = "free",
    ) => {
      const u = await addUser(email, name + " owner", "owner");
      let w = (
        await c.query("SELECT * FROM workspaces WHERE owner_id=$1", [u.id])
      ).rows[0];
      if (!w) {
        w = (
          await c.query(
            "INSERT INTO workspaces(owner_id,name,status) VALUES($1,$2,$3) RETURNING *",
            [u.id, name, status],
          )
        ).rows[0];
        await c.query("UPDATE users SET workspace_id=$1,plan=$2 WHERE id=$3", [
          w.id,
          plan,
          u.id,
        ]);
        await c.query(
          "INSERT INTO subscriptions(workspace_id,plan_id,status,period_end) VALUES($1,$2,'active',CASE WHEN $2='free' THEN null ELSE now()+interval '30 days' END)",
          [w.id, plan],
        );
      }
      return { u, w };
    };
    await addUser("admin@postplan.test", "Hala Platform Admin", "admin");
    const main = await addWorkspace(
      DEMO_EMAIL,
      "Juniper Studio",
      "approved",
      "pro",
    );
    await addUser(
      "editor@postplan.test",
      "Lina Content Editor",
      "editor",
      main.w.id,
    );
    await addUser(
      "viewer@postplan.test",
      "Omar Brand Reviewer",
      "viewer",
      main.w.id,
    );
    const free = await addWorkspace(
      "free@postplan.test",
      "Bean There Cafe",
      "approved",
    );
    const secondary = await addWorkspace(
      "second@postplan.test",
      "Bloom Social",
      "approved",
      "pro",
    );
    await addWorkspace("pending@postplan.test", "Mira Boutique", "pending");
    await addWorkspace(
      "suspended@postplan.test",
      "Archived Studio",
      "suspended",
    );
    const week = mondayOf(new Date());
    const brandRows = [
      {
        owner: main.u.id,
        wid: main.w.id,
        name: "Bean There Cafe",
        type: "coffee_shop",
        audience: "Coffee lovers and university students",
        platform: "Instagram",
        image: "/images/coffee-cup.webp",
        color: "#C87950",
      },
      {
        owner: main.u.id,
        wid: main.w.id,
        name: "Botanica Living",
        type: "other",
        audience: "People who love thoughtful spaces and indoor plants",
        platform: "Instagram",
        image: "/images/plants.webp",
        color: "#3D7F62",
      },
      {
        owner: main.u.id,
        wid: main.w.id,
        name: "Aura Skin Studio",
        type: "other",
        audience: "Customers looking for a simple daily skincare routine",
        platform: "Facebook",
        image: "/images/skincare-products.webp",
        color: "#AD7B98",
      },
      {
        owner: free.u.id,
        wid: free.w.id,
        name: "The Corner Bakery",
        type: "bakery",
        audience: "Families in the neighborhood",
        platform: "Facebook",
        image: "/images/artisan-bread.webp",
        color: "#BE8650",
      },
      {
        owner: secondary.u.id,
        wid: secondary.w.id,
        name: "Bloom & Stem",
        type: "other",
        audience: "Customers celebrating everyday moments",
        platform: "Instagram",
        image: "/images/flowers.webp",
        color: "#BA6984",
      },
    ];
    for (let i = 0; i < brandRows.length; i++) {
      const b = brandRows[i];
      if (
        (
          await c.query(
            "SELECT 1 FROM businesses WHERE workspace_id=$1 AND name=$2",
            [b.wid, b.name],
          )
        ).rowCount
      )
        continue;
      const brand = (
        await c.query(
          "INSERT INTO businesses(user_id,workspace_id,name,type,audience,platform,image,color,description) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id",
          [
            b.owner,
            b.wid,
            b.name,
            b.type,
            b.audience,
            b.platform,
            b.image,
            b.color,
            "A fictional small business created for local classroom evaluation.",
          ],
        )
      ).rows[0];
      for (const item of generateWeek({
        ...b,
        promotion: i === 0 ? "A fresh seasonal menu is here" : "",
      })) {
        const status =
          item.dayOfWeek < 2
            ? "published"
            : item.dayOfWeek === 2
              ? "scheduled"
              : item.dayOfWeek === 3
                ? "approved"
                : item.dayOfWeek === 4
                  ? "in_review"
                  : "draft";
        const post = (
          await c.query(
            "INSERT INTO posts(user_id,workspace_id,business_id,week_start,day_of_week,title,caption,platform,promotion,status,likes,comments,reach,approved_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING id",
            [
              b.owner,
              b.wid,
              brand.id,
              week,
              item.dayOfWeek,
              item.title,
              item.caption,
              b.platform,
              "",
              status,
              status === "published" ? 120 + i * 23 + item.dayOfWeek * 17 : 0,
              status === "published" ? 14 + i * 3 : 0,
              status === "published" ? 950 + i * 180 : 0,
              ["published", "scheduled", "approved"].includes(status)
                ? b.owner
                : null,
            ],
          )
        ).rows[0];
        await c.query(
          "INSERT INTO usage_events(workspace_id,post_id) VALUES($1,$2)",
          [b.wid, post.id],
        );
      }
    }
    const templates = [
      [
        "Behind the scenes",
        "Storytelling",
        "A little behind the scenes",
        "Here is the care that goes into what we create at {business}. What would you like to see next?",
        "/images/cafe-counter.webp",
      ],
      [
        "Product spotlight",
        "Products",
        "One detail worth sharing",
        "Meet a favorite from {business}. Made for {audience}. Ask us a question in the comments.",
        "/images/handmade-ceramics.webp",
      ],
      [
        "A genuine offer",
        "Promotions",
        "Something for this week",
        "{promotion} Visit {business} or contact us for the full details.",
        "/images/boutique.webp",
      ],
      [
        "Ask your audience",
        "Engagement",
        "Your opinion matters",
        "A question for {audience}: what would you like us to share next? Tell the team at {business}.",
        "/images/plants.webp",
      ],
      [
        "Meet the team",
        "Storytelling",
        "People behind the brand",
        "A quick introduction to the people who make {business} happen. Share a real team story today.",
        "/images/creative-workspace.webp",
      ],
      [
        "A useful tip",
        "Education",
        "One small tip",
        "Share one useful idea for {audience}. Save this post and ask {business} your next question.",
        "/images/skincare-products.webp",
      ],
    ];
    for (const [name, category, title, caption, image] of templates)
      await c.query(
        "INSERT INTO templates(name,category,title,caption,image) VALUES($1,$2,$3,$4,$5)",
        [name, category, title, caption, image],
      );
    await c.query(
      "INSERT INTO templates(name,category,title,caption,language,image) VALUES('سؤال للجمهور','Engagement','رأيكم يهمنا','سؤال من {business} إلى {audience}: ما الذي تحبون رؤيته في منشوراتنا القادمة؟','ar','/images/flowers.webp')",
    );
    await c.query(
      "INSERT INTO notifications(user_id,title,body,link) VALUES($1,'Your workspace is ready','Explore the calendar, brand library and content review workflow.','/')",
      [main.u.id],
    );
    await c.query(
      "INSERT INTO activity(workspace_id,actor_id,action,detail) VALUES($1,$2,'Workspace initialized','Fictional classroom brands and content were created once.')",
      [main.w.id, main.u.id],
    );
    await c.query("INSERT INTO local_setup(name) VALUES('postplan-local-v2')");
  });
  console.log(
    "PostPlan local accounts and records are ready. Existing passwords and edits are preserved.",
  );
}
if (require.main === module)
  ensureDemoAccount()
    .then(() => pool.end())
    .catch(() => {
      console.error("Local fixture setup failed.");
      process.exitCode = 1;
    });
