const { test } = require('node:test');
const assert = require('node:assert/strict');
const g = require('../../packages/game-core/dist');
const { withOpeningNarration } = require('../../apps/api/dist/game/story-opening');
const { storyPlanSchema, storyPlanDefinition } = require('../../apps/api/dist/game/story-plan');
const { buildOpenAiNpcRequestBody } = require('../../apps/api/dist/ai/openai-provider');

const stateWith = (premise) => {
  const state = g.createStateFromPlayable(
    g.compilePlayableDraft(g.createCompleteObservatoryDraft()).playable,
    ['alice'],
  );
  state.narrativePremise = { title: 'T', summary: '', ...premise };
  return state;
};

test('players see the author opening first, else the prepared narrator opening, else nothing', () => {
  assert.equal(
    g.projectState(stateWith({ openingScene: 'Автор: вы на причале.' }), 'alice').opening,
    'Автор: вы на причале.',
  );
  assert.equal(
    g.projectState(stateWith({ openingNarration: 'Ведущий: туман.' }), 'alice').opening,
    'Ведущий: туман.',
  );
  assert.equal(g.projectState(stateWith({}), 'alice').opening, undefined);
  assert.equal(
    g.gameProjectionSchema.safeParse(
      g.projectState(stateWith({ openingNarration: 'Ведущий: туман.' }), 'alice'),
    ).success,
    true,
  );
});

test('the prepared opening never replaces an author opening and is bounded', () => {
  const premise = { title: 'T', summary: '' };
  assert.equal(withOpeningNarration(premise, 'Ведущий').openingNarration, 'Ведущий');
  assert.equal(
    withOpeningNarration({ ...premise, openingScene: 'Автор' }, 'Ведущий').openingNarration,
    undefined,
  );
  assert.equal(withOpeningNarration(premise, '   '), premise);
  assert.equal(withOpeningNarration(undefined, 'x'), undefined);
  assert.equal(withOpeningNarration(premise, 'я'.repeat(5000)).openingNarration.length, 3000);
});

test('the planner may return an opening and is told when to write it', () => {
  assert.ok(storyPlanSchema.shape.opening);
  assert.match(
    storyPlanDefinition.instructions,
    /When content.firstMessage is empty, also write opening/,
  );
});

const config = { model: 'gpt-6-luna', maxOutputTokens: 2048, maxInputBytes: 64000 };
const instructions = (context) =>
  JSON.parse(buildOpenAiNpcRequestBody(config, 'story_turn', context)).instructions;

test('the turn-based narrator is told to drive the story and leave the hero to the player', () => {
  const established = { mode: 'director', establishedRoleplay: { entities: [] } };
  const text = instructions(established);
  assert.match(text, /storyteller who keeps the story moving/);
  assert.match(text, /End on a concrete situation the player can respond to/);
  assert.match(text, /Never decide the actions, words, thoughts or feelings of the player hero/);
  assert.doesNotMatch(instructions({ mode: 'director' }), /storyteller who keeps the story moving/);
  assert.doesNotMatch(
    JSON.parse(buildOpenAiNpcRequestBody(config, 'speech', established)).instructions,
    /storyteller who keeps the story moving/,
  );
});
