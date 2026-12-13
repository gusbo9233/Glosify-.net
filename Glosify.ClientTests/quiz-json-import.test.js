import test from 'node:test';
import assert from 'node:assert/strict';
import {
    buildExternalRepairPrompt,
    isRequestTimeout,
    previewMatches,
    problemMessages
} from './build/quiz/json-import-state.js';

test('validation problems become path-aware messages', () => {
    assert.deepEqual(problemMessages({
        errors: {
            '$.quizzes[0].name': ['Quiz name is required.'],
            '$.version': ['Only version 1 is supported.']
        }
    }), [
        '$.quizzes[0].name: Quiz name is required.',
        '$.version: Only version 1 is supported.'
    ]);
});

test('problem detail is used when field errors are unavailable', () => {
    assert.deepEqual(problemMessages({ detail: 'Insufficient credits.' }), ['Insufficient credits.']);
    assert.deepEqual(problemMessages({ detail: 'Details', title: 'Title', error: 'Legacy' }), ['Details']);
    assert.deepEqual(problemMessages({ title: 'Title', error: 'Legacy' }), ['Title']);
    assert.deepEqual(problemMessages({ error: 'Legacy' }), ['Legacy']);
});

test('editing canonical JSON invalidates its preview', () => {
    assert.equal(previewMatches('{"version":1}', '{"version":1}'), true);
    assert.equal(previewMatches('{"version":1}', '{"version":2}'), false);
    assert.equal(previewMatches(null, '{"version":1}'), false);
});

test('external repair prompt carries errors and content without provider coupling', () => {
    const prompt = buildExternalRepairPrompt('{ bad json }', ['$.version: Missing.']);
    assert.match(prompt, /GlobeGlotter version 1/);
    assert.match(prompt, /\$\.version: Missing\./);
    assert.match(prompt, /\{ bad json \}/);
});

test('request timeouts recognize browser abort and timeout errors', () => {
    assert.equal(isRequestTimeout({ name: 'AbortError' }), true);
    assert.equal(isRequestTimeout({ name: 'TimeoutError' }), true);
    assert.equal(isRequestTimeout(new TypeError('offline')), false);
});
