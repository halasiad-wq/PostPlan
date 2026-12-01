export type Plan = "free" | "pro" | "studio";
export type Role = "admin" | "owner" | "editor" | "viewer";
export type Status =
  "draft" | "in_review" | "approved" | "scheduled" | "published";
export interface User {
  id: string;
  email: string;
  name: string;
  plan: Plan;
  role: Role;
  workspaceId: string | null;
  workspaceName: string | null;
  workspaceStatus: string | null;
}
export interface Business {
  id: string;
  name: string;
  type: string;
  audience: string;
  platform: string;
  description?: string;
  image?: string;
  color?: string;
}
export interface Post {
  id: string;
  businessId: string;
  businessName: string;
  businessImage?: string;
  businessColor?: string;
  dayOfWeek: number;
  weekStart: string;
  date: string;
  title: string;
  caption: string;
  platform: string;
  promotion: string;
  status: Status;
  likes: number;
  comments: number;
  reach: number;
  engagement: number;
  hashtags?: string;
  language?: string;
  mediaId?: string | null;
  authorName?: string;
}
export const PLATFORMS = ["Instagram", "Facebook", "TikTok", "X", "LinkedIn"];
export const STATUSES: Status[] = [
  "draft",
  "in_review",
  "approved",
  "scheduled",
  "published",
];
export const BUSINESS_TYPES: [string, string][] = [
  ["coffee_shop", "Coffee shop"],
  ["restaurant", "Restaurant"],
  ["bakery", "Bakery"],
  ["clothing_store", "Clothing store"],
  ["salon", "Salon"],
  ["other", "Other"],
];
export const DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];
