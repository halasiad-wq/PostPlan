import { z } from "zod";
export const PLATFORMS = [
  "Instagram",
  "Facebook",
  "TikTok",
  "X",
  "LinkedIn",
] as const;
export const BUSINESS_TYPES = [
  "coffee_shop",
  "restaurant",
  "bakery",
  "clothing_store",
  "salon",
  "other",
] as const;
export const STATUSES = [
  "draft",
  "in_review",
  "approved",
  "scheduled",
  "published",
] as const;
export const text = (min: number, max: number) =>
  z.string().trim().min(min).max(max);
export const validDate = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(Date.parse(value + "T00:00:00Z")) &&
  new Date(value + "T00:00:00Z").toISOString().slice(0, 10) === value;
export const date = z
  .string()
  .refine(
    (v) =>
      validDate(v) &&
      Number(v.slice(0, 4)) >= 2000 &&
      Number(v.slice(0, 4)) <= 2100,
    "Use a real date between 2000 and 2100 in YYYY-MM-DD format.",
  );
export const weekDate = date.refine(
  (v) => new Date(v + "T00:00:00Z").getUTCDay() === 1,
  "The week must start on Monday.",
);
export const uuid = z.string().uuid("Invalid id");
export const password = z
  .string()
  .min(10, "Use at least 10 characters.")
  .refine(
    (v) => Buffer.byteLength(v, "utf8") <= 72,
    "Use at most 72 UTF-8 bytes.",
  );
export const email = z.string().trim().toLowerCase().email().max(254);
export const registerSchema = z
  .object({
    name: text(2, 60),
    email,
    password,
    workspaceName: text(2, 80).optional(),
    inviteToken: z
      .string()
      .regex(/^[a-f0-9]{64}$/)
      .optional(),
  })
  .strict();
export const loginSchema = z
  .object({ email, password: z.string().min(1).max(100) })
  .strict();
export const planSchema = z
  .object({ plan: z.enum(["free", "pro", "studio"]) })
  .strict();
export const businessSchema = z
  .object({
    name: text(1, 80),
    type: z.enum(BUSINESS_TYPES),
    audience: text(1, 160),
    platform: z.enum(PLATFORMS),
    description: text(0, 500).default(""),
    color: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/)
      .default("#5856D6"),
    image: z
      .string()
      .regex(/^\/images\/[a-z0-9-]+\.webp$/)
      .default("/images/coffee-cup.webp"),
  })
  .strict();
export const generateSchema = z
  .object({
    businessId: uuid,
    promotion: text(0, 120).default(""),
    weekStart: weekDate.optional(),
    language: z.enum(["en", "ar"]).default("en"),
    mode: z.literal("local").default("local"),
  })
  .strict();
export const postCreateSchema = z
  .object({
    businessId: uuid,
    weekStart: weekDate,
    dayOfWeek: z.number().int().min(0).max(6),
    title: text(1, 120),
    caption: text(1, 2200),
    platform: z.enum(PLATFORMS).optional(),
    promotion: text(0, 120).default(""),
    status: z.enum(STATUSES).default("draft"),
    hashtags: text(0, 500).default(""),
    language: z.enum(["en", "ar"]).default("en"),
    mediaId: uuid.nullable().optional(),
  })
  .strict();
export const postPatchSchema = z
  .object({
    weekStart: weekDate,
    dayOfWeek: z.number().int().min(0).max(6),
    title: text(1, 120),
    caption: text(1, 2200),
    platform: z.enum(PLATFORMS),
    promotion: text(0, 120),
    status: z.enum(STATUSES),
    hashtags: text(0, 500),
    language: z.enum(["en", "ar"]),
    mediaId: uuid.nullable(),
  })
  .partial()
  .strict();
export const metricsSchema = z
  .object({
    likes: z.number().int().min(0).max(1e9),
    comments: z.number().int().min(0).max(1e9),
    reach: z.number().int().min(0).max(1e9),
  })
  .strict();
export const postListQuery = z.object({
  status: z.enum(STATUSES).optional(),
  platform: z.enum(PLATFORMS).optional(),
  businessId: uuid.optional(),
  weekStart: weekDate.optional(),
  q: z.string().trim().max(100).optional(),
  sort: z.enum(["newest", "oldest", "date", "engagement"]).default("newest"),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
});
