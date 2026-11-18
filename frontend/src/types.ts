export type Plan = 'free' | 'pro';
export type Status = 'draft' | 'scheduled' | 'published';
export interface User { id: string; email: string; name: string; plan: Plan }
export interface Business { id: string; name: string; type: string; audience: string; platform: string }
export interface Post {
  id: string; businessId: string; businessName: string; dayOfWeek: number; weekStart: string; date: string;
  title: string; caption: string; platform: string; promotion: string; status: Status;
  likes: number; comments: number; reach: number; engagement: number;
}
export const PLATFORMS = ['Instagram', 'Facebook', 'TikTok', 'X'];
export const STATUSES: Status[] = ['draft', 'scheduled', 'published'];
export const BUSINESS_TYPES: [string, string][] = [
  ['coffee_shop', 'Coffee shop'], ['restaurant', 'Restaurant'], ['bakery', 'Bakery'],
  ['clothing_store', 'Clothing store'], ['salon', 'Salon'], ['other', 'Other'],
];
export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
