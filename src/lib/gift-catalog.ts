import type { EventType } from "@/lib/types";

/**
 * Eventic gift catalog: curated, ready-to-add gift ideas with built-in artwork
 * (served from /public/gift-catalog/<id>.svg) so hosts never have to hunt for images.
 */
export type GiftCatalogCategory =
  | "Kitchen"
  | "Home"
  | "Tech"
  | "Fashion & Beauty"
  | "Experiences"
  | "Party Favourites"
  | "Baby"
  | "Study & Work";

export interface GiftCatalogItem {
  id: string;
  title: string;
  description: string;
  category: GiftCatalogCategory;
  estimatedPriceNgn: number;
  /** Emoji used to render the item's artwork */
  emoji: string;
  /** Marks trending / viral party gifts in the picker */
  viral?: boolean;
}

export const GIFT_CATALOG: GiftCatalogItem[] = [
  // Kitchen
  { id: "air-fryer", title: "Air Fryer", description: "Crispy, healthier frying for everyday meals.", category: "Kitchen", estimatedPriceNgn: 85000, emoji: "🍟", viral: true },
  { id: "blender", title: "Blender", description: "Smoothies, pepper mixes and soups in seconds.", category: "Kitchen", estimatedPriceNgn: 55000, emoji: "🥤" },
  { id: "microwave", title: "Microwave Oven", description: "Quick reheating and defrosting.", category: "Kitchen", estimatedPriceNgn: 120000, emoji: "🍲" },
  { id: "cookware-set", title: "Non-Stick Cookware Set", description: "Pots and pans for a brand new kitchen.", category: "Kitchen", estimatedPriceNgn: 75000, emoji: "🍳" },
  { id: "dinnerware-set", title: "Dinnerware Set (24 pcs)", description: "Plates and bowls for hosting family and friends.", category: "Kitchen", estimatedPriceNgn: 60000, emoji: "🍽️" },
  { id: "toaster", title: "2-Slice Toaster", description: "Golden toast every morning.", category: "Kitchen", estimatedPriceNgn: 35000, emoji: "🍞" },
  { id: "electric-kettle", title: "Electric Kettle", description: "Fast boiling for tea, coffee and pap.", category: "Kitchen", estimatedPriceNgn: 25000, emoji: "🫖" },
  { id: "coffee-maker", title: "Coffee Maker", description: "Café-style coffee at home.", category: "Kitchen", estimatedPriceNgn: 70000, emoji: "☕", viral: true },
  { id: "knife-set", title: "Kitchen Knife Set", description: "Sharp, balanced knives with a block.", category: "Kitchen", estimatedPriceNgn: 40000, emoji: "🔪" },
  { id: "rice-cooker", title: "Rice Cooker", description: "Perfect jollof base and fluffy rice.", category: "Kitchen", estimatedPriceNgn: 50000, emoji: "🍚" },
  { id: "cutlery-set", title: "Cutlery Set", description: "Elegant spoons, forks and knives.", category: "Kitchen", estimatedPriceNgn: 30000, emoji: "🍴" },
  { id: "glassware-set", title: "Wine & Juice Glass Set", description: "Glasses for toasts and celebrations.", category: "Kitchen", estimatedPriceNgn: 35000, emoji: "🥂" },
  { id: "food-processor", title: "Food Processor", description: "Chop, grind and blend with ease.", category: "Kitchen", estimatedPriceNgn: 95000, emoji: "🥕" },
  { id: "stand-mixer", title: "Stand Mixer", description: "For bakers: cakes, chin chin and bread.", category: "Kitchen", estimatedPriceNgn: 150000, emoji: "🧁" },
  { id: "juicer", title: "Juice Extractor", description: "Fresh juice from fruits and veggies.", category: "Kitchen", estimatedPriceNgn: 60000, emoji: "🍊" },
  { id: "gas-cooker", title: "Gas Cooker", description: "A reliable cooker with oven.", category: "Kitchen", estimatedPriceNgn: 250000, emoji: "🔥" },
  { id: "refrigerator", title: "Refrigerator", description: "Keep food fresh and drinks chilled.", category: "Kitchen", estimatedPriceNgn: 450000, emoji: "🧊" },

  // Home
  { id: "bedsheet-set", title: "Luxury Bedsheet Set", description: "Soft cotton sheets and pillowcases.", category: "Home", estimatedPriceNgn: 45000, emoji: "🛏️" },
  { id: "duvet-pillows", title: "Duvet & Pillows", description: "Cosy bedding for restful nights.", category: "Home", estimatedPriceNgn: 65000, emoji: "🛌" },
  { id: "towel-set", title: "Bath Towel Set", description: "Plush towels for the whole home.", category: "Home", estimatedPriceNgn: 25000, emoji: "🧺" },
  { id: "standing-fan", title: "Standing Fan", description: "Stay cool through the hot season.", category: "Home", estimatedPriceNgn: 45000, emoji: "🌀" },
  { id: "vacuum-cleaner", title: "Vacuum Cleaner", description: "Spotless floors and rugs.", category: "Home", estimatedPriceNgn: 110000, emoji: "🧹" },
  { id: "steam-iron", title: "Steam Iron", description: "Crisp outfits for every occasion.", category: "Home", estimatedPriceNgn: 25000, emoji: "👔" },
  { id: "washing-machine", title: "Washing Machine", description: "Laundry day, sorted.", category: "Home", estimatedPriceNgn: 400000, emoji: "🫧" },
  { id: "smart-tv", title: "Smart TV (43-inch)", description: "Movies, shows and streaming at home.", category: "Home", estimatedPriceNgn: 350000, emoji: "📺" },
  { id: "wall-clock", title: "Decorative Wall Clock", description: "A stylish piece for the living room.", category: "Home", estimatedPriceNgn: 20000, emoji: "🕰️" },
  { id: "scented-candles", title: "Scented Candle Set", description: "Calming fragrance for any room.", category: "Home", estimatedPriceNgn: 18000, emoji: "🕯️", viral: true },
  { id: "photo-frames", title: "Photo Frame Set", description: "Display your favourite memories.", category: "Home", estimatedPriceNgn: 20000, emoji: "🖼️" },
  { id: "area-rug", title: "Area Rug", description: "Warmth and style underfoot.", category: "Home", estimatedPriceNgn: 70000, emoji: "🟫" },
  { id: "air-purifier", title: "Air Purifier", description: "Cleaner, fresher air indoors.", category: "Home", estimatedPriceNgn: 130000, emoji: "🌿" },
  { id: "rechargeable-lamp", title: "Rechargeable Lamp", description: "Light that keeps going when power goes.", category: "Home", estimatedPriceNgn: 15000, emoji: "💡" },
  { id: "led-strip-lights", title: "LED Strip Lights", description: "Colour-changing mood lighting.", category: "Home", estimatedPriceNgn: 15000, emoji: "🌈", viral: true },

  // Tech
  { id: "wireless-earbuds", title: "Wireless Earbuds", description: "Music and calls, cable-free.", category: "Tech", estimatedPriceNgn: 90000, emoji: "🎧", viral: true },
  { id: "smartwatch", title: "Smartwatch", description: "Fitness tracking and notifications.", category: "Tech", estimatedPriceNgn: 120000, emoji: "⌚", viral: true },
  { id: "bluetooth-speaker", title: "Bluetooth Speaker", description: "Portable party sound.", category: "Tech", estimatedPriceNgn: 60000, emoji: "🔊", viral: true },
  { id: "power-bank", title: "Power Bank (20,000mAh)", description: "Phones stay charged all day.", category: "Tech", estimatedPriceNgn: 25000, emoji: "🔋" },
  { id: "instant-camera", title: "Instant Camera", description: "Print photos on the spot.", category: "Tech", estimatedPriceNgn: 85000, emoji: "📸", viral: true },
  { id: "ring-light", title: "Ring Light & Tripod", description: "Content-ready lighting for selfies and videos.", category: "Tech", estimatedPriceNgn: 30000, emoji: "⭕", viral: true },
  { id: "gaming-console", title: "Gaming Console", description: "Game nights, upgraded.", category: "Tech", estimatedPriceNgn: 450000, emoji: "🎮", viral: true },
  { id: "e-reader", title: "E-Reader", description: "A library in your pocket.", category: "Tech", estimatedPriceNgn: 120000, emoji: "📖" },
  { id: "headphones", title: "Over-Ear Headphones", description: "Rich sound with noise cancelling.", category: "Tech", estimatedPriceNgn: 80000, emoji: "🎵" },
  { id: "mini-projector", title: "Mini Projector", description: "Movie nights on any wall.", category: "Tech", estimatedPriceNgn: 95000, emoji: "📽️", viral: true },

  // Fashion & Beauty
  { id: "designer-perfume", title: "Designer Perfume", description: "A signature scent.", category: "Fashion & Beauty", estimatedPriceNgn: 70000, emoji: "🌸", viral: true },
  { id: "designer-handbag", title: "Designer Handbag", description: "A statement bag for any outfit.", category: "Fashion & Beauty", estimatedPriceNgn: 90000, emoji: "👜" },
  { id: "trendy-sneakers", title: "Trendy Sneakers", description: "Comfortable, stylish everyday kicks.", category: "Fashion & Beauty", estimatedPriceNgn: 75000, emoji: "👟", viral: true },
  { id: "classic-wristwatch", title: "Classic Wristwatch", description: "Timeless elegance.", category: "Fashion & Beauty", estimatedPriceNgn: 85000, emoji: "⏱️" },
  { id: "sunglasses", title: "Sunglasses", description: "Style and UV protection.", category: "Fashion & Beauty", estimatedPriceNgn: 30000, emoji: "🕶️" },
  { id: "jewellery-set", title: "Jewellery Set", description: "Necklace and earrings to treasure.", category: "Fashion & Beauty", estimatedPriceNgn: 65000, emoji: "💎" },
  { id: "skincare-set", title: "Skincare Gift Set", description: "Glow-up essentials.", category: "Fashion & Beauty", estimatedPriceNgn: 40000, emoji: "🧴", viral: true },
  { id: "hair-dryer", title: "Hair Dryer", description: "Salon-style finish at home.", category: "Fashion & Beauty", estimatedPriceNgn: 30000, emoji: "💨" },

  // Experiences
  { id: "honeymoon-fund", title: "Honeymoon Fund", description: "Help send the couple somewhere special.", category: "Experiences", estimatedPriceNgn: 200000, emoji: "🏝️" },
  { id: "date-night", title: "Date Night Voucher", description: "Dinner out on us.", category: "Experiences", estimatedPriceNgn: 50000, emoji: "🌹" },
  { id: "spa-day", title: "Spa Day Voucher", description: "A day of rest and pampering.", category: "Experiences", estimatedPriceNgn: 60000, emoji: "💆" },
  { id: "weekend-getaway", title: "Weekend Getaway", description: "Two nights at a resort.", category: "Experiences", estimatedPriceNgn: 150000, emoji: "🏨" },

  // Party favourites
  { id: "celebration-cake", title: "Celebration Cake", description: "A custom cake for the big day.", category: "Party Favourites", estimatedPriceNgn: 45000, emoji: "🎂", viral: true },
  { id: "flower-bouquet", title: "Flower Bouquet", description: "Fresh flowers, beautifully wrapped.", category: "Party Favourites", estimatedPriceNgn: 30000, emoji: "💐", viral: true },
  { id: "balloon-bouquet", title: "Balloon Bouquet", description: "Show-stopping balloon arrangement.", category: "Party Favourites", estimatedPriceNgn: 25000, emoji: "🎈", viral: true },
  { id: "champagne", title: "Champagne / Wine", description: "Something bubbly to toast with.", category: "Party Favourites", estimatedPriceNgn: 40000, emoji: "🍾" },
  { id: "chocolate-box", title: "Chocolate Gift Box", description: "Premium assorted chocolates.", category: "Party Favourites", estimatedPriceNgn: 20000, emoji: "🍫", viral: true },
  { id: "gift-hamper", title: "Luxury Gift Hamper", description: "A curated basket of treats.", category: "Party Favourites", estimatedPriceNgn: 75000, emoji: "🧺", viral: true },
  { id: "custom-portrait", title: "Custom Portrait Art", description: "A hand-painted portrait from a photo.", category: "Party Favourites", estimatedPriceNgn: 50000, emoji: "🎨", viral: true },
  { id: "money-bouquet", title: "Money Bouquet", description: "Crisp notes arranged as a bouquet.", category: "Party Favourites", estimatedPriceNgn: 50000, emoji: "💵", viral: true },

  // Baby
  { id: "baby-stroller", title: "Baby Stroller", description: "Smooth rides for the little one.", category: "Baby", estimatedPriceNgn: 150000, emoji: "👶" },
  { id: "baby-car-seat", title: "Baby Car Seat", description: "Safe travel from day one.", category: "Baby", estimatedPriceNgn: 120000, emoji: "🚗" },
  { id: "diaper-bundle", title: "Diaper Bundle", description: "A stack of diapers and wipes.", category: "Baby", estimatedPriceNgn: 30000, emoji: "🍼" },
  { id: "baby-clothing", title: "Baby Clothing Set", description: "Soft onesies and outfits.", category: "Baby", estimatedPriceNgn: 25000, emoji: "🧸" },
  { id: "baby-monitor", title: "Baby Monitor", description: "Peace of mind, day and night.", category: "Baby", estimatedPriceNgn: 60000, emoji: "📡" },
  { id: "baby-bath-set", title: "Baby Bath Set", description: "Tub, towels and gentle toiletries.", category: "Baby", estimatedPriceNgn: 20000, emoji: "🛁" },

  // Study & Work
  { id: "laptop", title: "Laptop", description: "For work, study and creating.", category: "Study & Work", estimatedPriceNgn: 600000, emoji: "💻" },
  { id: "laptop-backpack", title: "Laptop Backpack", description: "Carry everything in style.", category: "Study & Work", estimatedPriceNgn: 35000, emoji: "🎒" },
  { id: "office-chair", title: "Ergonomic Office Chair", description: "Comfort for long work sessions.", category: "Study & Work", estimatedPriceNgn: 120000, emoji: "🪑" },
  { id: "notebook-pen-set", title: "Notebook & Pen Set", description: "Premium stationery for new beginnings.", category: "Study & Work", estimatedPriceNgn: 15000, emoji: "🖋️" },
];

/** Default wishlist items added automatically when an event is created. */
export const DEFAULT_GIFTS_BY_EVENT_TYPE: Record<EventType, string[]> = {
  wedding: [
    "cookware-set", "dinnerware-set", "blender", "air-fryer", "microwave",
    "toaster", "electric-kettle", "knife-set", "rice-cooker", "glassware-set",
    "bedsheet-set", "duvet-pillows", "towel-set", "standing-fan", "vacuum-cleaner",
    "smart-tv", "wall-clock", "scented-candles", "photo-frames", "honeymoon-fund",
  ],
  birthday: [
    "designer-perfume", "wireless-earbuds", "smartwatch", "bluetooth-speaker", "instant-camera",
    "flower-bouquet", "celebration-cake", "chocolate-box", "gift-hamper", "trendy-sneakers",
  ],
  anniversary: [
    "weekend-getaway", "spa-day", "date-night", "champagne", "jewellery-set",
    "classic-wristwatch", "designer-perfume", "flower-bouquet", "photo-frames", "scented-candles",
  ],
  naming: [
    "baby-stroller", "baby-car-seat", "diaper-bundle", "baby-clothing", "baby-monitor",
    "baby-bath-set", "towel-set", "gift-hamper", "instant-camera", "photo-frames",
  ],
  graduation: [
    "laptop", "laptop-backpack", "office-chair", "headphones", "smartwatch",
    "power-bank", "e-reader", "classic-wristwatch", "designer-perfume", "notebook-pen-set",
  ],
  other: [
    "gift-hamper", "flower-bouquet", "chocolate-box", "bluetooth-speaker", "designer-perfume",
    "scented-candles", "wireless-earbuds", "celebration-cake", "champagne", "photo-frames",
  ],
};

export function getCatalogImageUrl(item: Pick<GiftCatalogItem, "id">): string {
  return `/gift-catalog/${item.id}.svg`;
}

export function getCatalogItem(id: string): GiftCatalogItem | undefined {
  return GIFT_CATALOG.find((g) => g.id === id);
}

export function getDefaultGiftsForEventType(eventType: EventType): GiftCatalogItem[] {
  const ids = DEFAULT_GIFTS_BY_EVENT_TYPE[eventType] ?? DEFAULT_GIFTS_BY_EVENT_TYPE.other;
  return ids
    .map((id) => getCatalogItem(id))
    .filter((g): g is GiftCatalogItem => Boolean(g));
}
