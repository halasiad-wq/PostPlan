// Rule/template-based weekly content generator (no AI). Deterministic and testable.
export interface GenInput {
  name: string;
  type: string;
  audience: string;
  platform: string;
  promotion: string;
  language?: string;
}
export interface GenPost {
  dayOfWeek: number;
  title: string;
  caption: string;
}

const FLAVOUR: Record<string, { emoji: string; item: string; verb: string }> = {
  coffee_shop: { emoji: "☕", item: "Coffee", verb: "brewing" },
  restaurant: { emoji: "🍽️", item: "Dish", verb: "cooking" },
  bakery: { emoji: "🥐", item: "Fresh Bake", verb: "baking" },
  clothing_store: { emoji: "👗", item: "Style", verb: "styling" },
  salon: { emoji: "💇", item: "Look", verb: "creating" },
  other: { emoji: "✨", item: "Favourite", verb: "making" },
};

export function mondayOf(d: Date): string {
  const x = new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()),
  );
  x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7));
  return x.toISOString().slice(0, 10);
}

export function generateWeek(i: GenInput): GenPost[] {
  if (i.language === "ar") {
    const themes = [
      "بداية أسبوع جديدة",
      "وراء الكواليس",
      "تفاصيل العرض",
      "تعرّف على الفريق",
      "سؤال للجمهور",
      "منتج يستحق التجربة",
      "حصاد الأسبوع",
    ];
    return themes.map((title, dayOfWeek) => ({
      dayOfWeek,
      title: dayOfWeek === 2 && i.promotion ? i.promotion : title,
      caption: `${title} مع ${i.name}. ${dayOfWeek === 2 && i.promotion ? i.promotion + ". " : ""}محتوى مناسب لـ ${i.audience}. شاركونا آراءكم وأسئلتكم. #${i.name.replace(/[^\p{L}\p{N}]+/gu, "")}`,
    }));
  }
  const f = FLAVOUR[i.type] ?? FLAVOUR.other;
  const tags = `#${i.name.replace(/[^\p{L}\p{N}]+/gu, "")} #${i.platform.toLowerCase()}`;
  const promo = i.promotion.trim();
  const wed = promo
    ? {
        title: `🔥 ${promo}`,
        caption: `${promo} for ${i.audience}! Show this post at ${i.name} to claim it. Tag a friend who needs this today. ${tags}`,
      }
    : {
        title: `✨ Midweek ${f.item}`,
        caption: `Halfway through the week, ${i.audience}. Treat yourself to our ${f.item.toLowerCase()} of the day at ${i.name}. ${tags}`,
      };
  const sun = promo
    ? {
        title: "🎯 This week at our place",
        caption: `${promo} at ${i.name}. Contact the team for the full details and share your questions. ${tags}`,
      }
    : {
        title: "🎯 Week recap",
        caption: `What a week! Thank you ${i.audience} for making ${i.name} special. Which post was your favourite? ${tags}`,
      };
  const days = [
    {
      title: `${f.emoji} ${f.item} Monday`,
      caption: `New week, new energy! Start it right with ${i.name}. What is the first thing you do on Monday morning? Tell ${i.audience} in the comments. ${tags}`,
    },
    {
      title: "📸 Customer spotlight",
      caption: `Share a photo of a happy customer (ask permission first). "Thank you for choosing ${i.name}!" Tag us in yours to be featured. ${tags}`,
    },
    wed,
    {
      title: "🎬 Behind the scenes",
      caption: `Ever wonder who is ${f.verb} for you at ${i.name}? Post a short clip of the team at work. The details make the difference. ${tags}`,
    },
    {
      title: "🗳️ Friday poll",
      caption: `Question for ${i.audience}: what should we add next at ${i.name}? Vote in the poll and your pick may become our new favourite. ${tags}`,
    },
    {
      title: "⭐ Customer love",
      caption: `Post a real review as an image with a short quote. People trust people, so let our customers do the talking. ${tags}`,
    },
    sun,
  ];
  return days.map((d, dayOfWeek) => ({ dayOfWeek, ...d }));
}
