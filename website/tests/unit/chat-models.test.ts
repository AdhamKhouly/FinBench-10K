// The free-model guard: only free models may ever be called by the chat assistant.
// Run: npm run test:data
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FREE_MODEL_CHAIN, isFreeId, isFreePricing, parseModelList, servedModelIsFree, verifiedFreeModels } from '../../src/lib/chat/models.ts';

const free = { prompt: '0', completion: '0' };
const catalog = [
  { id: 'google/gemma-4-31b-it:free', pricing: free },
  { id: 'google/gemma-4-26b-a4b-it:free', pricing: free },
  { id: 'openrouter/free', pricing: free },
  { id: 'google/gemma-4-31b-it', pricing: { prompt: '0.0000001', completion: '0.0000002' } },
  { id: 'evil/sneaky:free', pricing: { prompt: '0', completion: '0.00001' } },
];

test('the chain is the three free models in the requested order', () => {
  assert.deepEqual([...FREE_MODEL_CHAIN], ['google/gemma-4-31b-it:free', 'google/gemma-4-26b-a4b-it:free', 'openrouter/free']);
  assert.ok(FREE_MODEL_CHAIN.every(isFreeId));
});

test('ids: only ":free" models and the free router pass', () => {
  assert.equal(isFreeId('google/gemma-4-31b-it'), false);
  assert.equal(isFreeId('openrouter/auto'), false);
  assert.equal(isFreeId('openai/gpt-5'), false);
  assert.equal(isFreeId('google/gemma-4-31b-it:free'), true);
});

test('prices: every listed price must be zero', () => {
  assert.equal(isFreePricing(free), true);
  assert.equal(isFreePricing({ prompt: '0', completion: '0', request: '0', image: '0' }), true);
  assert.equal(isFreePricing({ prompt: '0', completion: '0.000001' }), false);
  assert.equal(isFreePricing({ prompt: '0', completion: '0', request: '0.01' }), false);
  assert.equal(isFreePricing(undefined), false);
  assert.equal(isFreePricing({}), false);
});

test('verification drops paid, mis-priced and unlisted models', () => {
  assert.deepEqual(verifiedFreeModels(FREE_MODEL_CHAIN, catalog), [...FREE_MODEL_CHAIN]);
  assert.deepEqual(verifiedFreeModels(['google/gemma-4-31b-it', 'evil/sneaky:free', 'missing/model:free'], catalog), []);
  assert.deepEqual(verifiedFreeModels(FREE_MODEL_CHAIN, catalog.slice(1)), ['google/gemma-4-26b-a4b-it:free', 'openrouter/free']);
});

test('the model that answered must be free too', () => {
  assert.equal(servedModelIsFree('google/gemma-4-31b-it:free', catalog), true);
  assert.equal(servedModelIsFree('google/gemma-4-31b-it', catalog), false);
  assert.equal(servedModelIsFree('evil/sneaky:free', catalog), false);
  assert.equal(servedModelIsFree('meta/some-model-0101:free', catalog), true);
  assert.equal(servedModelIsFree('meta/some-model', catalog), false);
  assert.equal(servedModelIsFree(undefined, catalog), false);
});

test('an override list keeps only free ids', () => {
  assert.deepEqual(parseModelList('openai/gpt-5, a/b:free ,openrouter/free'), ['a/b:free', 'openrouter/free']);
  assert.equal(parseModelList('openai/gpt-5'), null);
  assert.equal(parseModelList(undefined), null);
});
