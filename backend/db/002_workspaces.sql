ALTER TABLE users DROP CONSTRAINT IF EXISTS users_plan_check;
ALTER TABLE users ADD CONSTRAINT users_plan_check CHECK(plan IN ('free','pro','studio'));
ALTER TABLE users ADD COLUMN role text NOT NULL DEFAULT 'owner' CHECK(role IN ('admin','owner','editor','viewer'));
ALTER TABLE users ADD COLUMN active boolean NOT NULL DEFAULT true;
CREATE TABLE workspaces (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_id uuid NOT NULL UNIQUE REFERENCES users(id),
 name text NOT NULL, status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','suspended')),
 review_note text NOT NULL DEFAULT '', trial_used boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE users ADD COLUMN workspace_id uuid REFERENCES workspaces(id);
INSERT INTO workspaces(owner_id,name,status) SELECT id,name||' workspace','approved' FROM users;
UPDATE users u SET workspace_id=w.id FROM workspaces w WHERE w.owner_id=u.id;
ALTER TABLE businesses ADD COLUMN workspace_id uuid REFERENCES workspaces(id);
UPDATE businesses b SET workspace_id=u.workspace_id FROM users u WHERE b.user_id=u.id;
ALTER TABLE businesses ALTER COLUMN workspace_id SET NOT NULL;
ALTER TABLE businesses ADD CONSTRAINT business_workspace_key UNIQUE(id,workspace_id);
ALTER TABLE businesses ADD COLUMN description text NOT NULL DEFAULT '';
ALTER TABLE businesses ADD COLUMN color text NOT NULL DEFAULT '#5856D6';
ALTER TABLE businesses ADD COLUMN image text NOT NULL DEFAULT '/images/coffee-cup.webp';
ALTER TABLE posts ADD COLUMN workspace_id uuid REFERENCES workspaces(id);
UPDATE posts p SET workspace_id=b.workspace_id FROM businesses b WHERE p.business_id=b.id;
ALTER TABLE posts ALTER COLUMN workspace_id SET NOT NULL;
ALTER TABLE posts ADD CONSTRAINT posts_business_workspace_fk FOREIGN KEY(business_id,workspace_id) REFERENCES businesses(id,workspace_id) ON DELETE CASCADE;
ALTER TABLE posts DROP CONSTRAINT posts_status_check;
ALTER TABLE posts ADD CONSTRAINT posts_status_check CHECK(status IN ('draft','in_review','approved','scheduled','published'));
ALTER TABLE posts ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE posts ADD COLUMN approved_by uuid REFERENCES users(id);
ALTER TABLE posts ADD COLUMN media_id uuid;
ALTER TABLE posts ADD COLUMN hashtags text NOT NULL DEFAULT '';
ALTER TABLE posts ADD COLUMN language text NOT NULL DEFAULT 'en' CHECK(language IN ('en','ar'));
CREATE INDEX posts_workspace_date ON posts(workspace_id,week_start,day_of_week);
CREATE INDEX businesses_workspace ON businesses(workspace_id);
CREATE TABLE plans (
 id text PRIMARY KEY, name text NOT NULL, amount integer NOT NULL CHECK(amount>=0),
 post_limit integer NOT NULL, business_limit integer NOT NULL, member_limit integer NOT NULL, analytics boolean NOT NULL
);
INSERT INTO plans VALUES ('free','Free',0,10,1,1,false),('pro','Pro',9900,100,5,5,true),('studio','Studio',19900,500,20,20,true);
CREATE TABLE subscriptions (
 workspace_id uuid PRIMARY KEY REFERENCES workspaces(id), plan_id text NOT NULL REFERENCES plans(id),
 status text NOT NULL CHECK(status IN ('active','trialing','cancelled','past_due')), period_end timestamptz,
 cancel_at_period_end boolean NOT NULL DEFAULT false, updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO subscriptions(workspace_id,plan_id,status,period_end)
 SELECT u.workspace_id,u.plan,'active',CASE WHEN u.plan='free' THEN null ELSE now()+interval '30 days' END FROM users u WHERE u.workspace_id IS NOT NULL;
CREATE TABLE usage_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), workspace_id uuid NOT NULL REFERENCES workspaces(id),
 post_id uuid UNIQUE REFERENCES posts(id) ON DELETE SET NULL, created_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO usage_events(workspace_id,post_id,created_at) SELECT workspace_id,id,created_at FROM posts;
CREATE INDEX usage_month ON usage_events(workspace_id,created_at);
CREATE TABLE sessions (
 token_hash text PRIMARY KEY, id uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(), user_id uuid REFERENCES users(id) ON DELETE CASCADE, csrf_token text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz NOT NULL
);
CREATE INDEX sessions_user ON sessions(user_id,expires_at);
CREATE TABLE recovery_keys(user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, token_hash text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE team_invites (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), workspace_id uuid NOT NULL REFERENCES workspaces(id), email text NOT NULL,
 role text NOT NULL CHECK(role IN ('editor','viewer')), token_hash text NOT NULL UNIQUE, expires_at timestamptz NOT NULL, used_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE checkouts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), workspace_id uuid NOT NULL REFERENCES workspaces(id), plan_id text NOT NULL REFERENCES plans(id),
 amount integer NOT NULL, status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','paid','declined')),
 created_at timestamptz NOT NULL DEFAULT now(), completed_at timestamptz
);
CREATE TABLE invoices (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), workspace_id uuid NOT NULL REFERENCES workspaces(id), checkout_id uuid NOT NULL UNIQUE REFERENCES checkouts(id),
 number text NOT NULL UNIQUE, plan_name text NOT NULL, amount integer NOT NULL, currency text NOT NULL DEFAULT 'ILS',
 period_start timestamptz NOT NULL, period_end timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE templates (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), workspace_id uuid REFERENCES workspaces(id), name text NOT NULL, category text NOT NULL,
 title text NOT NULL, caption text NOT NULL, platform text NOT NULL DEFAULT 'Instagram', language text NOT NULL DEFAULT 'en',
 image text NOT NULL DEFAULT '/images/creative-workspace.webp', created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE media_assets (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), workspace_id uuid NOT NULL REFERENCES workspaces(id), uploaded_by uuid NOT NULL REFERENCES users(id),
 object_key text NOT NULL UNIQUE, original_name text NOT NULL, width integer NOT NULL, height integer NOT NULL,
 bytes integer NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE media_assets ADD CONSTRAINT media_workspace_key UNIQUE(id,workspace_id);
ALTER TABLE posts ADD CONSTRAINT posts_media_workspace_fk FOREIGN KEY(media_id,workspace_id) REFERENCES media_assets(id,workspace_id);
CREATE TABLE notifications (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 title text NOT NULL, body text NOT NULL, link text NOT NULL DEFAULT '/', read_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE activity (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), workspace_id uuid REFERENCES workspaces(id), actor_id uuid REFERENCES users(id),
 action text NOT NULL, detail text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX activity_workspace ON activity(workspace_id,created_at);
CREATE TABLE rate_limits(key text PRIMARY KEY, count integer NOT NULL DEFAULT 1, expires_at timestamptz NOT NULL);
CREATE TABLE local_setup(name text PRIMARY KEY, created_at timestamptz NOT NULL DEFAULT now());
