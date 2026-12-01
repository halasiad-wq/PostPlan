import { Router } from "express";
import { z } from "zod";
import { roles } from "../auth";
import { query, tx } from "../db";
import { HttpError } from "../errors";
import { planSchema, uuid } from "../schemas";
import {
  audit,
  entitlement,
  lockWorkspace,
  notify,
  usage,
  workspaceId,
} from "../workspace";
export const billingRouter = Router();
billingRouter.get("/", roles("owner"), async (req, res) => {
  const wid = workspaceId(req);
  const [subscription, used, plans, invoices, counts] = await Promise.all([
    entitlement(wid),
    usage(wid),
    query("SELECT * FROM plans ORDER BY amount"),
    query(
      "SELECT * FROM invoices WHERE workspace_id=$1 ORDER BY created_at DESC",
      [wid],
    ),
    query(
      'SELECT (SELECT count(*) FROM businesses WHERE workspace_id=$1) AS brands,(SELECT count(*) FROM users WHERE workspace_id=$1 AND active=true) AS members,(SELECT trial_used FROM workspaces WHERE id=$1) AS "trialUsed"',
      [wid],
    ),
  ]);
  res.json({
    subscription,
    usage: { used, limit: subscription.post_limit },
    plans: plans.rows,
    invoices: invoices.rows,
    counts: counts.rows[0],
    simulated: true,
  });
});
billingRouter.post("/checkouts", roles("owner"), async (req, res) => {
  const b = planSchema.parse(req.body);
  if (b.plan === "free")
    throw new HttpError(400, "Use the downgrade action for Free.");
  const checkout = await tx(async (c) => {
    await lockWorkspace(c, req);
    const p = (await c.query("SELECT * FROM plans WHERE id=$1", [b.plan]))
      .rows[0];
    return (
      await c.query(
        "INSERT INTO checkouts(workspace_id,plan_id,amount) VALUES($1,$2,$3) RETURNING id,plan_id,amount,status",
        [workspaceId(req), p.id, p.amount],
      )
    ).rows[0];
  });
  res.status(201).json({ ...checkout, simulated: true });
});
billingRouter.post(
  "/checkouts/:id/complete",
  roles("owner"),
  async (req, res) => {
    const b = z
        .object({ result: z.enum(["success", "decline"]) })
        .strict()
        .parse(req.body),
      id = uuid.parse(req.params.id);
    const result = await tx(async (c) => {
      await lockWorkspace(c, req);
      const wid = workspaceId(req);
      const checkout = (
        await c.query(
          "SELECT c.*,p.name FROM checkouts c JOIN plans p ON p.id=c.plan_id WHERE c.id=$1 AND c.workspace_id=$2 FOR UPDATE OF c",
          [id, wid],
        )
      ).rows[0];
      if (!checkout) throw new HttpError(404, "Checkout not found.");
      if (checkout.status !== "pending")
        return {
          status: checkout.status,
          invoice:
            (await c.query("SELECT * FROM invoices WHERE checkout_id=$1", [id]))
              .rows[0] || null,
        };
      if (b.result === "decline") {
        await c.query(
          "UPDATE checkouts SET status='declined',completed_at=now() WHERE id=$1",
          [id],
        );
        await audit(
          c,
          wid,
          req.user!.id,
          "Simulated payment declined",
          checkout.name,
        );
        return { status: "declined", invoice: null };
      }
      const start = new Date();
      const current = (
        await c.query(
          "SELECT period_end,plan_id FROM subscriptions WHERE workspace_id=$1",
          [wid],
        )
      ).rows[0];
      const anchor =
        current?.plan_id === checkout.plan_id &&
        current.period_end &&
        new Date(current.period_end) > start
          ? new Date(current.period_end)
          : start;
      const end = new Date(anchor.getTime() + 30 * 86400000);
      await c.query(
        "UPDATE subscriptions SET plan_id=$1,status='active',period_end=$2,cancel_at_period_end=false,updated_at=now() WHERE workspace_id=$3",
        [checkout.plan_id, end, wid],
      );
      await c.query("UPDATE users SET plan=$1 WHERE workspace_id=$2", [
        checkout.plan_id,
        wid,
      ]);
      await c.query(
        "UPDATE checkouts SET status='paid',completed_at=now() WHERE id=$1",
        [id],
      );
      const invoice = (
        await c.query(
          "INSERT INTO invoices(workspace_id,checkout_id,number,plan_name,amount,period_start,period_end) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *",
          [
            wid,
            id,
            "SIM-" + id.slice(0, 8).toUpperCase(),
            checkout.name,
            checkout.amount,
            anchor,
            end,
          ],
        )
      ).rows[0];
      await audit(
        c,
        wid,
        req.user!.id,
        "Simulated subscription payment",
        checkout.name,
      );
      await notify(
        c,
        req.user!.id,
        "Subscription updated",
        checkout.name + " is active. No real money was collected.",
        "/plan",
      );
      return { status: "paid", invoice };
    });
    res.json({ ...result, simulated: true });
  },
);
billingRouter.post("/trial", roles("owner"), async (req, res) => {
  await tx(async (c) => {
    const w = await lockWorkspace(c, req);
    if (w.trial_used)
      throw new HttpError(409, "This workspace has already used its trial.");
    const current = await entitlement(w.id, c);
    if (current.id !== "free")
      throw new HttpError(409, "A trial can only start from Free.");
    await c.query("UPDATE workspaces SET trial_used=true WHERE id=$1", [w.id]);
    await c.query(
      "UPDATE subscriptions SET plan_id='pro',status='trialing',period_end=now()+interval '14 days',cancel_at_period_end=true,updated_at=now() WHERE workspace_id=$1",
      [w.id],
    );
    await audit(c, w.id, req.user!.id, "Pro trial started", "14 days");
  });
  res.json({ message: "Your 14-day Pro trial is active." });
});
billingRouter.post("/cancel", roles("owner"), async (req, res) => {
  await tx(async (c) => {
    await lockWorkspace(c, req);
    await c.query(
      "UPDATE subscriptions SET cancel_at_period_end=true,status=CASE WHEN plan_id='free' THEN status ELSE 'cancelled' END,updated_at=now() WHERE workspace_id=$1",
      [workspaceId(req)],
    );
    await audit(
      c,
      workspaceId(req),
      req.user!.id,
      "Subscription renewal cancelled",
    );
  });
  res.json({ message: "Access continues until the current period ends." });
});
billingRouter.post("/downgrade", roles("owner"), async (req, res) => {
  await tx(async (c) => {
    await lockWorkspace(c, req);
    await c.query(
      "UPDATE subscriptions SET plan_id='free',status='active',period_end=null,cancel_at_period_end=false,updated_at=now() WHERE workspace_id=$1",
      [workspaceId(req)],
    );
    await c.query("UPDATE users SET plan='free' WHERE workspace_id=$1", [
      workspaceId(req),
    ]);
    await audit(
      c,
      workspaceId(req),
      req.user!.id,
      "Switched to Free",
      "Existing content is preserved.",
    );
  });
  res.json({
    message:
      "Switched to Free. Existing records are preserved; Free limits apply to new content.",
  });
});
billingRouter.get("/invoices/:id", roles("owner"), async (req, res) => {
  const row = (
    await query("SELECT * FROM invoices WHERE id=$1 AND workspace_id=$2", [
      uuid.parse(req.params.id),
      workspaceId(req),
    ])
  ).rows[0];
  if (!row) throw new HttpError(404, "Invoice not found.");
  res.json(row);
});
