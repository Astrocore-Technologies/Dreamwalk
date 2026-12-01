import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { createAuthoredDraft } from '@dreamwalk/game-core';
import {
  authoringRequest,
  launchPrivateFixture,
  savePrivateFixture,
} from './support/private-authoring';

/** The author's first message is the first thing a player reads, before any turn. */
test('a new game opens with the story first message as the narrator’s opening', async ({
  page,
}) => {
  test.setTimeout(90000);
  const suffix = randomUUID().replaceAll('-', '').slice(0, 12);
  const registered = await page.request.post('/api/v1/auth/register', {
    data: {
      email: `opening-${suffix}@example.test`,
      handle: `opening_${suffix}`,
      name: 'Opening QA',
      password: `Opening-${randomUUID()}!`,
    },
  });
  expect(registered.status()).toBe(201);
  await page.addInitScript(() => localStorage.setItem('dreamwalk-language', 'ru'));
  const opening = 'Туман стелется по причалу. Лодочник машет тебе фонарём: «Скорее, отлив!»';
  const story = await authoringRequest(page, '/studio/adventures', {
    title: `Opening ${suffix}`,
    content: { world: 'Старый порт в тумане.', firstMessage: opening },
  });
  const draft = createAuthoredDraft('courtyard');
  await savePrivateFixture(page, story.id, draft);
  await launchPrivateFixture(page, story.id, true);
  const shown = page.getByTestId('story-opening');
  await expect(shown).toBeVisible();
  await expect(shown).toContainText('Лодочник машет тебе фонарём');
  await expect(page.getByText('История продолжится с твоего хода.', { exact: true })).toHaveCount(
    0,
  );
  await page.reload();
  await expect(page.getByTestId('story-opening')).toContainText('Скорее, отлив!');
});
