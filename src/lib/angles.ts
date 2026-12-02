import crypto from 'crypto';

const DEFAULT_ANGLES = [
  'overall service',
  'staff behaviour',
  'cleanliness and hygiene',
  'value for money',
  'ambience and atmosphere',
  'speed and efficiency',
  'product or service quality',
  'location and convenience',
];

const CATEGORY_ANGLES: Array<{ keywords: string[]; angles: string[] }> = [
  {
    keywords: ['restaurant', 'cafe', 'coffee', 'bakery', 'food', 'dining', 'kitchen', 'sweet', 'tea'],
    angles: [
      'taste and freshness',
      'staff behaviour and hospitality',
      'cleanliness and hygiene',
      'ambience and seating comfort',
      'service speed',
      'value for money',
      'portion and quality',
      'location and convenience',
    ],
  },
  {
    keywords: ['salon', 'spa', 'beauty', 'barber', 'hair', 'skin', 'grooming'],
    angles: [
      'skill and attention to detail',
      'staff behaviour and politeness',
      'cleanliness and hygiene',
      'relaxing ambience',
      'punctuality and wait time',
      'value for money',
      'consultation and listening',
      'location and convenience',
    ],
  },
  {
    keywords: ['clinic', 'dental', 'dentist', 'hospital', 'doctor', 'medical', 'pharmacy', 'diagnostic'],
    angles: [
      'doctor or staff attentiveness',
      'clear explanation and care',
      'cleanliness and hygiene',
      'reception and appointment handling',
      'wait time and efficiency',
      'calm environment',
      'fair pricing and value',
      'location and accessibility',
    ],
  },
  {
    keywords: ['retail', 'shop', 'store', 'boutique', 'clothing', 'electronics', 'jewellery', 'mart'],
    angles: [
      'product quality and variety',
      'helpful staff behaviour',
      'clean and organized display',
      'value for money',
      'quick billing and checkout',
      'shopping atmosphere',
      'honest guidance',
      'location and parking convenience',
    ],
  },
  {
    keywords: ['gym', 'fitness', 'yoga', 'pilates', 'wellness', 'studio'],
    angles: [
      'equipment and facility maintenance',
      'trainer guidance and staff behaviour',
      'cleanliness and ventilation',
      'motivating ambience',
      'value for money',
      'crowd comfort and space',
      'location and timings convenience',
    ],
  },
  {
    keywords: ['hotel', 'resort', 'stay', 'lodge', 'hostel', 'homestay'],
    angles: [
      'room cleanliness and comfort',
      'staff hospitality',
      'check-in smoothness',
      'value for money',
      'peaceful ambience',
      'location and convenience',
      'overall upkeep',
    ],
  },
  {
    keywords: ['auto', 'car', 'bike', 'garage', 'mechanic', 'repair', 'service center'],
    angles: [
      'workmanship and quality',
      'transparent communication',
      'turnaround speed',
      'staff behaviour',
      'value for money',
      'clean waiting area',
      'location and convenience',
    ],
  },
];

export function getAnglesForCategory(category: string): string[] {
  const lower = category.toLowerCase();
  for (const entry of CATEGORY_ANGLES) {
    if (entry.keywords.some((kw) => lower.includes(kw))) {
      return entry.angles;
    }
  }
  return DEFAULT_ANGLES;
}

export function pickAngleAndSeed(
  category: string,
  excludeAngle?: string
): { angle: string; seed: string } {
  const allAngles = getAnglesForCategory(category);
  const candidates =
    excludeAngle && allAngles.length > 1
      ? allAngles.filter((a) => a !== excludeAngle)
      : allAngles;

  const angle = candidates[crypto.randomInt(0, candidates.length)];
  const seed = crypto.randomBytes(6).toString('hex');
  return { angle, seed };
}
