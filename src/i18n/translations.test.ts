import test from 'node:test';
import assert from 'node:assert/strict';
import { MENU_CATEGORIES } from '../../shared/menu.ts';
import { SUPPORTED_LOCALES, TRANSLATIONS } from './translations.ts';

test('English locale provides every dish, category, dietary label, and error message', () => {
  assert.equal(SUPPORTED_LOCALES.length, 1);
  assert.equal(SUPPORTED_LOCALES[0].code, 'en');
  assert.equal(SUPPORTED_LOCALES[0].dir, 'ltr');

  const bundle = TRANSLATIONS.en;
  const categoryKeys = MENU_CATEGORIES.map((c) => c.id).sort();
  const allDishNames = MENU_CATEGORIES.flatMap((c) => c.items.map((i) => i.name)).sort();

  assert.deepEqual(Object.keys(bundle.categories).sort(), categoryKeys);
  assert.deepEqual(Object.keys(bundle.dishes).sort(), allDishNames);
  assert.ok(Object.keys(bundle.errors).length > 0);
  assert.ok(bundle.errors.schoolRequired.length > 0);
  assert.ok(bundle.errors.graduationClassRequired.length > 0);
  assert.ok(bundle.authMemberErrorBlocked.length > 0);

  const invite = bundle.whatsappInviteMessage('https://example.com');
  assert.equal(bundle.heroTitle, 'Team Taraba River December Thanksgiving (Potluck) Hangout');
  assert.match(bundle.notesPlaceholder, /^Do you have any allergy\?/);
  assert.doesNotMatch(bundle.notesPlaceholder, /\bAllergies\b/);
  assert.match(bundle.whatsappTitle, /TEAM TARABA RIVER DECEMBER THANKSGIVING \(POTLUCK\) HANGOUT/);
  assert.match(bundle.rsvpWhatsAppTitle, /TEAM TARABA RIVER DECEMBER THANKSGIVING \(POTLUCK\) HANGOUT/);
  assert.match(invite, /TEAM TARABA RIVER DECEMBER THANKSGIVING \(POTLUCK\) HANGOUT/);
  assert.match(bundle.eventDateValue, /1:00 PM prompt/);
  assert.match(invite, /Sunday 6th Dec 2026/);
  assert.match(invite, /1:00 PM prompt/);
  assert.match(invite, /Monsayegh Restaurant & Bar/);
  assert.match(invite, /memorable music/i);
  assert.match(invite, /drinks bought at the venue/i);
  assert.match(invite, /₦5,000 and above/i);
  assert.match(bundle.heroSubtitle, /chip in ₦5,000 and above for drinks/i);
  assert.doesNotMatch(invite, /service/i);
  assert.doesNotMatch(bundle.heroSubtitle, /service/i);
  assert.doesNotMatch(bundle.whatsappCashHeader, /service/i);
  assert.match(invite, /https:\/\/example\.com/);
  assert.equal(bundle.dishes['Coconut rice'], 'Coconut rice');
  assert.equal(bundle.dishes.Akara, 'Akara');
  assert.equal(bundle.dishes.Atama, 'Atama');
  assert.equal(bundle.dishes['Ukazi/Afang soup'], 'Ukazi/Afang soup');
  assert.equal(bundle.categories.snacks.title, 'Snacks and Sweets');
  assert.equal(bundle.dishes.Cake, 'Cake');
  assert.equal(bundle.dishes.Shawarma, 'Shawarma');
  assert.equal(bundle.dishes['Ice cream'], 'Ice cream');
  assert.equal(bundle.dishes['Fish pie'], 'Fish pie');
  assert.equal(bundle.dishes['Cashew nuts'], 'Cashew nuts');
});
