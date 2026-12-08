const test = require('node:test');
const assert = require('node:assert/strict');
const {
  BoundedAuthoringTextProvider,
} = require('../../apps/api/dist/live-test/authoring-provider.js');
const definition = {
  version: 'fixture-v1',
  schema: {
    type: 'object',
    properties: { title: { type: 'string' } },
    required: ['title'],
    additionalProperties: false,
  },
  instructions: 'Return a bounded private layout.',
  validateProposal: (x) => x,
};
const request = {
  jobId: 'synthetic-job',
  context: { brief: 'Synthetic fixture' },
  signal: new AbortController().signal,
};
test('owner text profile pins explicit model, current pricing and conservative usage without a test session', async () => {
  const now = Date.now();
  const profile = {
    model: 'synthetic-owner-model',
    contextTokens: 12000,
    maxOutputTokens: 64,
    maxInputBytes: 4096,
    inputMicrosPerMillion: 200000,
    outputMicrosPerMillion: 600000,
    upperMicros: 2439,
    pricing: {
      reviewedAt: new Date(now - 1000).toISOString(),
      validUntil: new Date(now + 60000).toISOString(),
    },
  };
  let calls = 0;
  const transport = async (url, init) => {
    calls++;
    assert.equal(url, 'https://api.openai.com/v1/responses');
    const body = JSON.parse(init.body);
    assert.equal(body.model, 'synthetic-owner-model');
    assert.equal(body.max_output_tokens, 64);
    assert.equal(body.service_tier, 'default');
    return new Response(
      JSON.stringify({
        id: 'synthetic-owner-response',
        status: 'completed',
        service_tier: 'default',
        usage: { input_tokens: 50, output_tokens: 10 },
        output: [
          { type: 'message', content: [{ type: 'output_text', text: '{"title":"Synthetic"}' }] },
        ],
      }),
    );
  };
  const provider = new BoundedAuthoringTextProvider(
    definition,
    'synthetic-owner-key',
    transport,
    profile,
  );
  profile.model = 'mutated-after-construction';
  const result = await provider.generate(request);
  assert.equal(result.usage.costMicros, 16);
  assert.deepEqual(result.proposal, { title: 'Synthetic' });
  assert.equal(calls, 1);
  const stale = new BoundedAuthoringTextProvider(definition, 'synthetic-owner-key', transport, {
    ...profile,
    pricing: {
      // Dates no longer expire prices; a review dated in the future is not in force.
      reviewedAt: new Date(now + 60000).toISOString(),
      validUntil: new Date(now - 1).toISOString(),
    },
  });
  await assert.rejects(
    stale.generate(request),
    (e) => e.code === 'GENERATION_PRICING_EXPIRED' && !e.uncertain,
  );
  assert.equal(calls, 1);
  assert.throws(
    () =>
      new BoundedAuthoringTextProvider(definition, 'synthetic-owner-key', transport, {
        ...profile,
        upperMicros: 1,
      }),
    /INVALID_AUTHORING_PROVIDER_PROFILE/,
  );
});
test('private adapter pins model/endpoint/caps and retains known usage for invalid JSON', async () => {
  let calls = 0;
  const provider = new BoundedAuthoringTextProvider(
    definition,
    'synthetic-not-a-real-key',
    async (url, init) => {
      calls++;
      assert.equal(url, 'https://api.openai.com/v1/responses');
      assert.equal(init.redirect, 'error');
      const body = JSON.parse(init.body);
      assert.equal(body.model, 'gpt-6-luna');
      assert.equal(body.max_output_tokens, 2048);
      assert.equal(body.reasoning.effort, 'none');
      assert.equal(body.service_tier, 'default');
      assert.equal(body.store, false);
      assert.equal(body.tools, undefined);
      return new Response(
        JSON.stringify({
          id: 'synthetic-receipt',
          status: 'completed',
          service_tier: 'default',
          usage: { input_tokens: 50, output_tokens: 10 },
          output: [{ type: 'message', content: [{ type: 'output_text', text: 'invalid-json' }] }],
        }),
        { status: 200 },
      );
    },
  );
  const result = await provider.generate(request);
  assert.equal(calls, 1);
  assert.equal(result.failureCode, 'PROVIDER_INVALID_RESULT');
  assert.equal(result.usage.costMicros, 20);
});
test('403 and uncertain HTTP retain only a bounded safe request ID, never retry', async () => {
  let calls = 0;
  const provider = new BoundedAuthoringTextProvider(
    definition,
    'synthetic-not-a-real-key',
    async () => {
      calls++;
      return new Response('body is never inspected', {
        status: 403,
        headers: { 'x-request-id': 'req_synthetic_403' },
      });
    },
  );
  await assert.rejects(
    provider.generate(request),
    (e) =>
      e.code === 'PROVIDER_HTTP_403' && e.uncertain === true && e.requestId === 'req_synthetic_403',
  );
  assert.equal(calls, 1);
  const invalid = new BoundedAuthoringTextProvider(
    definition,
    'synthetic-not-a-real-key',
    async () =>
      new Response('{}', { status: 403, headers: { 'x-request-id': 'spaces are rejected' } }),
  );
  await assert.rejects(invalid.generate(request), (e) => e.requestId === undefined);
});
test('oversized context fails before transport', async () => {
  let calls = 0;
  const provider = new BoundedAuthoringTextProvider(
    definition,
    'synthetic-not-a-real-key',
    async () => {
      calls++;
      throw new Error('must not call');
    },
  );
  await assert.rejects(
    provider.generate({ ...request, context: { text: 'x'.repeat(64001) } }),
    (e) => e.code === 'AUTHORING_CONTEXT_TOO_LARGE' && !e.uncertain,
  );
  assert.equal(calls, 0);
});
test('story plan output budget is explicit, purpose-specific, quoted and pinned before dispatch', async () => {
  const profile = {
    model: 'synthetic',
    contextTokens: 32768,
    contextBudgetTokens: 32768,
    maxOutputTokens: 2048,
    storyPlanMaxOutputTokens: 8192,
    maxInputBytes: 64000,
    inputMicrosPerMillion: 200000,
    outputMicrosPerMillion: 600000,
    upperMicros: 20000,
    estimation: {
      kind: 'operator_heuristic',
      textTokensPerKiBUtf8: 1024,
      textProtocolTokens: 256,
      marginBps: 2500,
      fixedMarginMicros: 100,
    },
  };
  let calls = 0;
  const transport = async (_url, init) => {
    calls++;
    assert.equal(JSON.parse(init.body).max_output_tokens, 8192);
    return new Response(
      JSON.stringify({
        id: 'synthetic-plan',
        status: 'incomplete',
        service_tier: 'default',
        usage: { input_tokens: 50, output_tokens: 8192 },
        output: [],
      }),
    );
  };
  const story = { ...definition, purpose: 'story_plan' };
  const provider = new BoundedAuthoringTextProvider(story, 'synthetic', transport, profile);
  const ordinary = new BoundedAuthoringTextProvider(definition, 'synthetic', transport, profile);
  const fallback = new BoundedAuthoringTextProvider(story, 'synthetic', transport, {
    ...profile,
    storyPlanMaxOutputTokens: undefined,
  });
  const prepared = provider.prepareTextRequest(request.context);
  const old = fallback.prepareTextRequest(request.context);
  assert.equal(provider.profile.maxOutputTokens, 8192);
  assert.equal(ordinary.profile.maxOutputTokens, 2048);
  assert.equal(fallback.profile.maxOutputTokens, 2048);
  assert.equal(profile.maxOutputTokens, 2048);
  assert.equal(prepared.snapshot.maxOutputTokens, 8192);
  assert.ok(prepared.snapshot.reserveMicros > old.snapshot.reserveMicros);
  assert.notEqual(provider.version, fallback.version);
  await assert.rejects(
    provider.generate({
      ...request,
      textReservationSnapshot: old.snapshot,
      maxCostMicros: prepared.snapshot.reserveMicros,
    }),
    (e) => e.code === 'PROVIDER_REQUEST_SNAPSHOT_CHANGED',
  );
  await assert.rejects(
    provider.generate({
      ...request,
      textReservationSnapshot: prepared.snapshot,
      maxCostMicros: old.snapshot.reserveMicros,
    }),
    (e) => e.code === 'PROVIDER_BUDGET_TOO_SMALL',
  );
  assert.equal(calls, 0);
  const result = await provider.generate({
    ...request,
    textReservationSnapshot: prepared.snapshot,
    maxCostMicros: prepared.snapshot.reserveMicros,
  });
  assert.equal(result.failureCode, 'PROVIDER_INCOMPLETE');
  assert.equal(result.usage.outputTokens, 8192);
  assert.equal(calls, 1);
  assert.throws(
    () =>
      new BoundedAuthoringTextProvider(story, undefined, transport, {
        ...profile,
        estimation: undefined,
      }),
    /INVALID_AUTHORING_PROVIDER_PROFILE/,
  );
});
