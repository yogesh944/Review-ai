import type { Language } from './types';

export interface IssueTagOption {
  id: string;
  labels: Record<Language, string>;
}

export const FEEDBACK_ISSUE_TAGS: IssueTagOption[] = [
  {
    id: 'service-speed',
    labels: {
      en: 'Wait time / speed',
      hi: 'प्रतीक्षा समय',
      hinglish: 'Wait time zyada tha',
    },
  },
  {
    id: 'staff-behavior',
    labels: {
      en: 'Staff behaviour',
      hi: 'स्टाफ व्यवहार',
      hinglish: 'Staff behaviour',
    },
  },
  {
    id: 'quality',
    labels: {
      en: 'Product / service quality',
      hi: 'गुणवत्ता',
      hinglish: 'Quality expectation se kam thi',
    },
  },
  {
    id: 'pricing',
    labels: {
      en: 'Pricing / billing',
      hi: 'कीमत / बिलिंग',
      hinglish: 'Pricing / billing issue',
    },
  },
  {
    id: 'cleanliness',
    labels: {
      en: 'Cleanliness',
      hi: 'सफाई',
      hinglish: 'Cleanliness',
    },
  },
  {
    id: 'communication',
    labels: {
      en: 'Communication',
      hi: 'संवाद / जानकारी',
      hinglish: 'Clear communication nahi mili',
    },
  },
];

/**
 * Strips formatting characters from a phone number and validates E.164 digit length (8..15).
 */
export function normalizeWhatsappNumber(input: string | null | undefined): string | null {
  if (!input) return null;
  const digits = input.replace(/[^\d]/g, '').replace(/^0+/, '');
  if (digits.length < 8 || digits.length > 15) {
    return null;
  }
  return digits;
}

export function buildWhatsappUrl(phone: string, message: string): string {
  const digits = normalizeWhatsappNumber(phone);
  if (!digits) {
    throw new Error('Invalid WhatsApp number.');
  }
  return `https://wa.me/${digits}?text=${encodeURIComponent(message.trim())}`;
}

export function getIssueTagLabel(tagId: string, language: Language): string {
  const found = FEEDBACK_ISSUE_TAGS.find((t) => t.id === tagId);
  return found ? found.labels[language] : tagId;
}

export function buildInstantWhatsappTemplate(params: {
  storeName: string;
  rating: number;
  language: Language;
  issueTagIds: string[];
}): string {
  const name = params.storeName.trim() || 'your team';
  const tags = params.issueTagIds
    .map((id) => getIssueTagLabel(id, params.language))
    .filter(Boolean);
  const tagSummary = tags.join(', ');

  if (params.language === 'hi') {
    if (tags.length > 0) {
      return `नमस्ते ${name} टीम, मैंने आज का अनुभव (${params.rating}/5 स्टार) साझा करने के लिए संदेश भेजा है। सुधार के क्षेत्र: ${tagSummary}। कृपया इस पर ध्यान दें।`;
    }
    return `नमस्ते ${name} टीम, आज का मेरा अनुभव उम्मीद से कम (${params.rating}/5 स्टार) रहा। मैं चाहूँगा/चाहूँगी कि आप इस फीडबैक पर ध्यान दें।`;
  }

  if (params.language === 'hinglish') {
    if (tags.length > 0) {
      return `Hi ${name} team, aaj ke visit par mera experience ${params.rating}/5 stars raha. Main ${tagSummary} ko lekar apna feedback share karna chahta/chahti hoon. Please ispar dhyan dein.`;
    }
    return `Hi ${name} team, aaj ke visit par mera experience ${params.rating}/5 stars raha aur kuch improvement ki zaroorat lagi. Aapse direct feedback share kar raha/rahi hoon.`;
  }

  if (tags.length > 0) {
    return `Hi ${name} team, I'm sharing direct feedback from my recent visit (${params.rating}/5). Areas that could be improved: ${tagSummary}.`;
  }
  return `Hi ${name} team, I'm sharing direct feedback from my recent visit (${params.rating}/5). Here is what could have been better: `;
}
