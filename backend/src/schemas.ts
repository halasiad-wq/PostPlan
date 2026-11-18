import { z } from 'zod';

export const PLATFORMS = ['Instagram', 'Facebook', 'TikTok', 'X'] as const;
export const BUSINESS_TYPES = ['coffee_shop', 'restaurant', 'bakery', 'clothing_store', 'salon', 'other'] as const;
export const STATUSES = ['draft', 'scheduled', 'published'] as const;

const text = (min: number, max: number) => z.string().trim().min(min).max(max);
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD').refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid date');
export const uuid = z.string().uuid('Invalid id');

export const registerSchema = z.object({
  name: text(2, 60),
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(8, 'At least 8 characters').max(72),
});
export const loginSchema = z.object({ email: z.string().trim().toLowerCase().email().max(254), password: z.string().min(1).max(72) });
export const planSchema = z.object({ plan: z.enum(['free', 'pro']) });

export const businessSchema = z.object({
  name: text(1, 80), type: z.enum(BUSINESS_TYPES), audience: text(1, 120), platform: z.enum(PLATFORMS),
});

export const generateSchema = z.object({
  businessId: uuid, promotion: text(0, 120).default(''), weekStart: date.optional(),
});

export const postCreateSchema = z.object({
  businessId: uuid, weekStart: date, dayOfWeek: z.number().int().min(0).max(6),
  title: text(1, 120), caption: text(1, 2200), platform: z.enum(PLATFORMS).optional(),
  promotion: text(0, 120).default(''), status: z.enum(STATUSES).default('draft'),
});
export const postPatchSchema = z.object({
  weekStart: date, dayOfWeek: z.number().int().min(0).max(6), title: text(1, 120), caption: text(1, 2200),
  platform: z.enum(PLATFORMS), promotion: text(0, 120), status: z.enum(STATUSES),
}).partial();

export const metricsSchema = z.object({
  likes: z.number().int().min(0).max(1_000_000_000),
  comments: z.number().int().min(0).max(1_000_000_000),
  reach: z.number().int().min(0).max(1_000_000_000),
});

export const postListQuery = z.object({
  status: z.enum(STATUSES).optional(), platform: z.enum(PLATFORMS).optional(), businessId: uuid.optional(),
  weekStart: date.optional(), q: z.string().trim().max(100).optional(),
  sort: z.enum(['newest', 'oldest', 'date', 'engagement']).default('newest'),
});
