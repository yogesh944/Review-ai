import assert from 'node:assert/strict';
import test from 'node:test';
import { pickAngleAndSeed } from '../src/lib/angles';
import { createSessionToken, verifyAdminPassword, verifySessionToken } from '../src/lib/auth';
import { buildGoogleReviewUrl, isValidGooglePlaceOrUrl } from '../src/lib/google-review';
import {
  ensureDarkQrColor,
  extractDominantBrandColorFromRgba,
  isAlignmentModule,
  isFinderModule,
  isFormatInfoModule,
  isModuleInsideLogoPad,
  isSeparatorModule,
  resolveLogoFetchUrl,
  resolveQrTheme,
} from '../src/lib/qr-poster';
import { checkSuggestRateLimit } from '../src/lib/rate-limit';
import { buildUserMessage, SYSTEM_INSTRUCTION, validateReviewText } from '../src/lib/review-postcheck';
import { normalizeAccentColor, slugify } from '../src/lib/slug';
import { suggestInputSchema, eventInputSchema, storeFormSchema } from '../src/lib/validation';

test('slugify and accent color normalization', () => {
  assert.equal(slugify('  Roast & Bean Cafe!  '), 'roast-bean-cafe');
  assert.equal(normalizeAccentColor('#10b981'), '#10b981');
  assert.equal(normalizeAccentColor('invalid'), '#2563eb');
});

test('Zod schemas validate suggest, event, and store inputs', () => {
  assert.equal(
    suggestInputSchema.safeParse({ slug: 'cafe-one', rating: 5, language: 'hinglish' }).success,
    true
  );
  assert.equal(
    suggestInputSchema.safeParse({ slug: 'cafe-one', rating: 6, language: 'en' }).success,
    false
  );
  assert.equal(
    eventInputSchema.safeParse({ slug: 'cafe-one', type: 'copy', rating: 4 }).success,
    true
  );
  assert.equal(
    eventInputSchema.safeParse({ slug: 'cafe-one', type: 'scan' }).success,
    false
  );

  const parsedStore = storeFormSchema.parse({
    name: 'My Store',
    slug: 'My Store!!',
    category: 'Cafe',
    city: 'Pune',
    google_place_id: 'ChIJ123',
    logo_url: '',
    accent_color: '#ff5500',
    keywords: 'coffee, snacks, Pune',
    monthly_quota: '250',
  });
  assert.equal(parsedStore.slug, 'my-store');
  assert.deepEqual(parsedStore.keywords, ['coffee', 'snacks', 'Pune']);
  assert.equal(parsedStore.monthly_quota, 250);
  assert.equal(parsedStore.logo_url, null);
});

test('review post-check rejects empty, URLs, phones, AI mentions, repeated keywords, and similar reviews', () => {
  assert.deepEqual(validateReviewText('   ', { keywords: [], recentSuggestions: [] }), {
    valid: false,
    reason: 'empty',
  });

  assert.deepEqual(
    validateReviewText('Great service check https://example.com for details.', {
      keywords: [],
      recentSuggestions: [],
    }),
    { valid: false, reason: 'url' }
  );

  assert.deepEqual(
    validateReviewText('Call them at +91 98765 43210 for fast support.', {
      keywords: [],
      recentSuggestions: [],
    }),
    { valid: false, reason: 'phone' }
  );

  assert.deepEqual(
    validateReviewText('This AI generated review says the shop is clean.', {
      keywords: [],
      recentSuggestions: [],
    }),
    { valid: false, reason: 'ai_mention' }
  );

  assert.deepEqual(
    validateReviewText('Lovely coffee here. Their coffee made my morning.', {
      keywords: ['coffee'],
      recentSuggestions: [],
    }),
    { valid: false, reason: 'repeated_keyword' }
  );

  assert.deepEqual(
    validateReviewText('Very polite staff and clean place. Felt comfortable during my visit.', {
      keywords: ['Pune'],
      recentSuggestions: ['Very polite staff and clean place. Felt comfortable on my visit.'],
    }),
    { valid: false, reason: 'too_similar' }
  );

  assert.deepEqual(
    validateReviewText(
      'The staff was courteous and attentive throughout my visit. Everything felt well organized and reasonably priced.',
      {
        keywords: ['coffee', 'Pune'],
        recentSuggestions: ['Quick service and cozy seating near the main road.'],
      }
    ),
    { valid: true }
  );
});

test('rate limiter allows 10 requests per 10 minutes and blocks the 11th', () => {
  const ip = `test-ip-${Date.now()}`;
  const baseTime = 1_700_000_000_000;

  for (let i = 0; i < 10; i++) {
    const res = checkSuggestRateLimit(ip, baseTime + i * 1000);
    assert.equal(res.allowed, true);
  }

  const blocked = checkSuggestRateLimit(ip, baseTime + 11_000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSeconds > 0);

  // After 10 minutes window expires, requests are allowed again
  const afterWindow = checkSuggestRateLimit(ip, baseTime + 10 * 60 * 1000 + 1);
  assert.equal(afterWindow.allowed, true);
});

test('admin password & signed session tokens work via Web Crypto', async () => {
  process.env.ADMIN_PASSWORD = 'super-secret-password';
  process.env.ADMIN_COOKIE_SECRET = 'cookie-hmac-secret';

  assert.equal(await verifyAdminPassword('super-secret-password'), true);
  assert.equal(await verifyAdminPassword('wrong-password'), false);

  const token = await createSessionToken();
  assert.equal(await verifySessionToken(token), true);
  assert.equal(await verifySessionToken(`${token}tampered`), false);
  assert.equal(await verifySessionToken(undefined), false);
});

test('angle picker and prompt builder produce expected template', () => {
  const first = pickAngleAndSeed('Coffee Cafe');
  const second = pickAngleAndSeed('Coffee Cafe', first.angle);
  assert.notEqual(first.angle, second.angle);
  assert.ok(first.seed.length > 0);

  assert.ok(SYSTEM_INSTRUCTION.includes("for 'hinglish' use Roman-script Hindi"));
  const msg = buildUserMessage({
    name: 'Beanery',
    category: 'Cafe',
    city: 'Mumbai',
    rating: 5,
    angle: first.angle,
    keywords: ['espresso', 'Mumbai'],
    language: 'hinglish',
    recentSuggestions: ['Nice vibe and friendly team.'],
    seed: first.seed,
  });
  assert.ok(msg.includes('Business: Beanery (Cafe) in Mumbai'));
  assert.ok(msg.includes('Star rating: 5/5'));
  assert.ok(msg.includes('Language: hinglish'));
});

test('Google review URL helper supports both Place IDs and direct Google URLs', () => {
  assert.equal(isValidGooglePlaceOrUrl('ChIJN1t_tDeuEmsRUsoyG83frY4'), true);
  assert.equal(
    isValidGooglePlaceOrUrl(
      'https://www.google.com/search?q=bizleap+#lrd=0x3bd4bfbb90fb63e7:0x91b4f34301c679d6,3,,,,'
    ),
    true
  );
  assert.equal(isValidGooglePlaceOrUrl('https://g.page/r/CY12345/review'), true);
  assert.equal(isValidGooglePlaceOrUrl('https://evil.example.com/review'), false);
  assert.equal(isValidGooglePlaceOrUrl('javascript:alert(1)'), false);
  assert.equal(isValidGooglePlaceOrUrl('bad place id'), false);

  assert.equal(
    buildGoogleReviewUrl('ChIJN1t_tDeuEmsRUsoyG83frY4'),
    'https://search.google.com/local/writereview?placeid=ChIJN1t_tDeuEmsRUsoyG83frY4'
  );
  assert.equal(
    buildGoogleReviewUrl(
      'https://www.google.com/search?q=bizleap+#lrd=0x3bd4bfbb90fb63e7:0x91b4f34301c679d6,3,,,,'
    ),
    'https://www.google.com/search?q=bizleap+#lrd=0x3bd4bfbb90fb63e7:0x91b4f34301c679d6,3,,,,'
  );
});

test('QR poster helpers enforce high-contrast QR colors, finder bounds, and safe logo URLs', () => {
  assert.equal(ensureDarkQrColor('#facc15'), '#141413');
  assert.equal(ensureDarkQrColor('#1e3a8a'), '#1e3a8a');

  const brand = resolveQrTheme('brand', '#facc15');
  assert.equal(brand.headerBg, '#facc15');
  assert.equal(brand.headerText, '#141413');
  assert.equal(brand.finderOuterColor, '#141413');

  const dark = resolveQrTheme('dark', '#2563eb');
  assert.equal(dark.canvasBg, '#141413');
  assert.equal(dark.starFill, '#facc15');

  const indigo = resolveQrTheme('indigo', '#4a6fdc');
  assert.equal(indigo.canvasBg, '#fafafa');
  assert.equal(indigo.headerBg, '#4a6fdc');
  assert.equal(indigo.starFill, '#fbbf24');

  assert.equal(isFinderModule(0, 0, 29), true);
  assert.equal(isFinderModule(28, 0, 29), true);
  assert.equal(isFinderModule(0, 28, 29), true);
  assert.equal(isFinderModule(28, 28, 29), false);

  assert.equal(isModuleInsideLogoPad(14, 14, 29), true);
  assert.equal(isModuleInsideLogoPad(0, 0, 29), false);

  assert.equal(
    resolveLogoFetchUrl('https://example.com/logo.png'),
    '/api/admin/logo-proxy?url=https%3A%2F%2Fexample.com%2Flogo.png'
  );
  assert.equal(resolveLogoFetchUrl('javascript:alert(1)'), null);
  assert.equal(resolveLogoFetchUrl('/logo.png'), '/logo.png');

  assert.equal(isSeparatorModule(7, 7, 29), true);
  assert.equal(isSeparatorModule(0, 0, 29), false);
  assert.equal(isAlignmentModule(22, 22, 29, 3), true);
  assert.equal(isAlignmentModule(22, 22, 29, 1), false);
  assert.equal(isFormatInfoModule(8, 2, 29), true);
  assert.equal(isFormatInfoModule(12, 12, 29), false);

  const rgba = new Uint8ClampedArray([
    255, 255, 255, 255, // ignored white
    220, 38, 38, 255,   // red brand pixel
    220, 38, 38, 255,
    10, 10, 10, 255,    // ignored black
  ]);
  assert.equal(extractDominantBrandColorFromRgba(rgba, 1), '#dc2626');
});
