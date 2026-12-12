import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const script = readFileSync(new URL('./build/shared/tts.bundle.js', import.meta.url), 'utf8');
const tick = () => new Promise(resolve => setImmediate(resolve));

class Control {
    constructor(value = '') { this.value = value; this.options = []; this.listeners = {}; this.hidden = false; }
    addEventListener(name, listener) { (this.listeners[name] ||= []).push(listener); }
    fire(name) { for (const listener of this.listeners[name] || []) listener({}); }
    replaceChildren() { this.options = []; this.value = ''; }
    add(option) { this.options.push(option); if (this.options.length === 1) this.value = option.value; }
}
function setup(fetchResponse = async () => ({ ok: true, blob: async () => ({}) }), initial = {}, options = {}) {
    const storageKey = 'glosify.speech.preferences.user:' + (options.userId ?? 'speaker');
    const requests = [], requestOptions = [], spoken = [], audio = [], stored = options.stored || new Map([[storageKey, JSON.stringify(initial)]]);
    const controls = Object.fromEntries(['provider', 'language', 'voice', 'status', 'save', 'credits', 'price', 'cancel'].map(key => [key, new Control()]));
    controls.language.options = ['en-GB', 'sv-SE', 'pl-PL'].map(value => ({ value }));
    controls.price.dataset = { priceTemplate: '{0} credits total; {1} per segment' };
    const dialog = new Control();
    dialog.dataset = { loading: 'Loading', elevenlabsUnavailable: 'ElevenLabs unavailable', noElevenLabsVoices: 'No ElevenLabs voices', noBrowserVoices: 'No browser voices', rate: '{0} credits per segment', reviewRate: 'Review rate in settings', voiceUnavailable: 'Saved voice unavailable; open settings', elevenlabsLabel: 'ElevenLabs · Uses AI credits', browserLabel: 'Browser (free)', estimate: 'Estimated total: {0} AI credits' };
    dialog.querySelector = selector => controls[selector.match(/data-speech-(\w+)/)[1]];
    dialog.showModal = () => { dialog.open = true; };
    dialog.close = () => { dialog.open = false; queueMicrotask(() => dialog.fire('close')); };
    const error = new Control();
    error.value = 'speech-test-token';
    error.querySelector = () => error;
    const browserVoices = [{ name: 'English', voiceURI: 'en-local', lang: 'en-US' }, { name: 'Swedish', voiceURI: 'sv-local', lang: 'sv-SE' }];
    const speechSynthesis = { getVoices: () => browserVoices, addEventListener() {}, removeEventListener() {}, cancel() {}, speak(utterance) { spoken.push(utterance); queueMicrotask(() => utterance.onend?.()); } };
    class Audio { constructor(url) { this.url = url; audio.push(this); } play() { queueMicrotask(() => this.onended?.()); return Promise.resolve(); } pause() {} removeAttribute() {} }
    const documentListeners = {};
    const context = { document: { body: { dataset: { speechUser: options.userId ?? 'speaker', ttsLocales: JSON.stringify({ zh: 'zh-CN', english: 'en-GB', swedish: 'sv-SE', polish: 'pl-PL' }) } }, querySelector: selector => selector === '[data-speech-dialog]' ? dialog : error, addEventListener(name, listener) { documentListeners[name] = listener; }, dispatchEvent() {} }, window: { speechSynthesis }, localStorage: { getItem: key => stored.get(key), setItem: (key, value) => stored.set(key, value) }, CustomEvent: function(name) { this.type = name; }, Option: function(label, value) { this.label = label; this.value = value; }, Audio, AbortController, setTimeout, console, URL: { createObjectURL: () => 'blob:test', revokeObjectURL() {} }, fetch: async (url, options) => { requests.push(url); requestOptions.push(options); return fetchResponse(url, options); }, SpeechSynthesisUtterance: function(text) { this.text = text; } };
    context.window.SpeechSynthesisUtterance = context.SpeechSynthesisUtterance;
    vm.runInNewContext(script, context);
    return { click: documentListeners.click, api: context.window.GlosifyTts, requests, requestOptions, spoken, audio, controls, dialog, error, stored, browserVoices, storageKey };
}

test('browser provider never calls ElevenLabs and honors the selected browser voice', async () => {
    const h = setup();
    const result = await h.api.playQueue([{ text: 'Hej', lang: 'Swedish', provider: 'browser', voice: 'sv-local' }]);
    assert.equal(result.state, 'completed');
    assert.equal(h.requests.length, 0);
    assert.equal(h.spoken[0].voice.voiceURI, 'sv-local');
});

test('paid playback retries token acquisition on the next play after a failure', async () => {
    const h = setup();
    const items = [{ text: 'Hej', lang: 'sv', provider: 'elevenlabs', maxCredits: 2 }];
    h.error.value = '';
    assert.equal((await h.api.playQueue(items)).state, 'error');
    assert.equal(h.requests.length, 0);
    h.error.value = 'new-token';
    assert.equal((await h.api.playQueue(items)).state, 'completed');
    assert.equal(h.requestOptions[0].headers.RequestVerificationToken, 'new-token');
});

test('the frozen speech facade sends the antiforgery token and explicit spending limit', async () => {
    const h = setup();
    assert.equal(Object.isFrozen(h.api), true);
    assert.deepEqual(Object.keys(h.api).sort(), ['estimateQueue', 'getBookLanguage', 'getProvider', 'openSettings', 'playQueue', 'playSavedQueue', 'stop']);
    const result = await h.api.playQueue([{ text: 'Hej', lang: 'sv', provider: 'elevenlabs', maxCredits: 2 }]);
    assert.equal(result.state, 'completed');
    assert.equal(h.requestOptions[0].headers.RequestVerificationToken, 'speech-test-token');
    assert.equal(h.requestOptions[0].credentials, 'same-origin');
    assert.equal(JSON.parse(h.requestOptions[0].body).maxCredits, 2);
});

test('paid speech reports the problem title ahead of a legacy error when detail is missing', async () => {
    const h = setup(async () => ({ ok: false, status: 429, json: async () => ({ title: 'Slow down', error: 'Legacy' }) }));
    const result = await h.api.playQueue([{ text: 'Hej', lang: 'sv', provider: 'elevenlabs' }]);
    assert.equal(result.error.message, 'Slow down');
});

for (const status of [401, 402, 429, 501, 502, 503]) {
    test(`ElevenLabs ${status} stops playback without browser fallback`, async () => {
        const h = setup(async () => ({ ok: false, status, json: async () => ({ detail: 'ElevenLabs error' }) }));
        const result = await h.api.playQueue([{ text: 'Hej', lang: 'Swedish', provider: 'elevenlabs' }, { text: 'Again', lang: 'Swedish', provider: 'elevenlabs' }]);
        assert.equal(result.state, 'error');
        assert.equal(result.error.message, 'ElevenLabs error');
        assert.equal(h.requests.length, 1);
        assert.equal(h.spoken.length, 0);
    });
}

const elevenlabsResponse = (rate = 1) => async url => url.includes('/voices?')
    ? { ok: true, json: async () => ({ configured: true, creditsPerRequest: rate, voices: [
        { shortName: 'sv-SE-SofieNeural', displayName: 'Sofie', locale: 'sv-SE' },
        { shortName: 'sv-SE-MattiasNeural', displayName: 'Mattias', locale: 'sv-SE' },
        { shortName: 'pl-PL-ZofiaNeural', displayName: 'Zofia', locale: 'pl-PL' },
    ] }) } : { ok: true, blob: async () => ({}) };
const prefs = h => JSON.parse(h.stored.get(h.storageKey));
const paidRequests = h => h.requestOptions.filter(options => options.method === 'POST');
async function saveElevenLabs(h, lang = 'Swedish', bookId) {
    h.api.openSettings({ lang, bookId });
    h.controls.provider.value = 'elevenlabs'; h.controls.provider.fire('change');
    await tick();
    h.controls.save.fire('click');
    await tick();
}

test('Read defaults to browser and repeated reads never open settings', async () => {
    const h = setup();
    for (let i = 0; i < 3; i++) assert.equal((await h.api.playSavedQueue([{ text: 'Hello', lang: 'English' }])).state, 'completed');
    assert.equal(h.spoken.length, 3);
    assert.equal(h.spoken[0].lang, 'en-US');
    assert.equal(h.dialog.open, undefined);
    assert.equal(h.requests.length, 0);
});

test('Save accepts rate and remembers voice across reload without audio or charges', async () => {
    const h = setup(elevenlabsResponse());
    h.api.openSettings({ lang: 'Swedish' });
    h.controls.provider.value = 'elevenlabs'; h.controls.provider.fire('change');
    await tick();
    assert.equal(h.controls.price.textContent, '1 credits per segment');
    h.controls.voice.value = 'sv-SE-MattiasNeural';
    h.controls.save.fire('click');
    assert.equal(h.audio.length, 0);
    assert.equal(h.spoken.length, 0);
    assert.equal(paidRequests(h).length, 0);
    assert.equal(prefs(h).acceptedElevenLabsRate, 1);
    const reloaded = setup(elevenlabsResponse(), prefs(h));
    for (let i = 0; i < 2; i++) assert.equal((await reloaded.api.playSavedQueue([{ text: 'Hej', lang: 'Swedish' }])).state, 'completed');
    assert.equal(reloaded.dialog.open, undefined);
    const payload = JSON.parse(paidRequests(reloaded)[0].body);
    assert.equal(payload.voice, 'sv-SE-MattiasNeural');
    assert.equal(payload.lang, 'sv-SE');
    assert.equal(payload.maxCredits, 1);
    assert.equal(payload.quality, '');
    assert.equal(reloaded.audio.length, 2);
    assert.equal(reloaded.spoken.length, 0);
});

test('Cancel discards provider, voice, rate and book-language edits', async () => {
    const h = setup(elevenlabsResponse());
    h.api.openSettings({ lang: 'Swedish', bookId: 'one' });
    h.controls.provider.value = 'elevenlabs'; h.controls.provider.fire('change');
    await tick();
    h.controls.cancel.fire('click');
    assert.deepEqual(prefs(h), {});
    assert.equal(h.api.getBookLanguage('one'), '');
    assert.equal(h.api.getProvider(), 'browser');
    assert.equal(paidRequests(h).length, 0);
    assert.equal(h.audio.length + h.spoken.length, 0);
});

test('voices are scoped to language, provider is global, and book overrides stay in their book', async () => {
    const h = setup(elevenlabsResponse(), { provider: 'elevenlabs', 'elevenlabs:pl-PL': 'pl-PL-ZofiaNeural', acceptedElevenLabsRate: 1 });
    assert.equal((await h.api.playSavedQueue([{ text: 'Hej', lang: 'Swedish' }])).state, 'completed');
    assert.equal(JSON.parse(paidRequests(h)[0].body).voice, 'sv-SE-SofieNeural');
    await saveElevenLabs(h, 'Swedish', 'one');
    assert.equal(h.api.getBookLanguage('one'), 'sv-SE');
    assert.equal(h.api.getBookLanguage('two'), '');
    assert.equal(prefs(h)['elevenlabs:pl-PL'], 'pl-PL-ZofiaNeural');
    assert.equal((await h.api.playSavedQueue([{ text: 'Cześć', lang: 'Polish' }])).state, 'completed');
    assert.equal(JSON.parse(paidRequests(h)[1].body).voice, 'pl-PL-ZofiaNeural');
});

for (const acceptedElevenLabsRate of [undefined, 1]) {
    test(`missing/increased accepted rate (${acceptedElevenLabsRate}) stops inline without dialog or charge`, async () => {
        const h = setup(elevenlabsResponse(2), { provider: 'elevenlabs', acceptedElevenLabsRate });
        const result = await h.api.playSavedQueue([{ text: 'Hej', lang: 'Swedish' }]);
        assert.equal(result.state, 'error');
        assert.equal(h.error.textContent, 'Review rate in settings');
        assert.equal(h.error.hidden, false);
        assert.equal(h.dialog.open, undefined);
        assert.equal(paidRequests(h).length, 0);
        await saveElevenLabs(h);
        assert.equal((await h.api.playSavedQueue([{ text: 'Hej', lang: 'Swedish' }])).state, 'completed');
        assert.equal(JSON.parse(paidRequests(h)[0].body).maxCredits, 2);
    });
}

test('unavailable saved voice reports inline instead of silently changing voice', async () => {
    const h = setup(elevenlabsResponse(), { provider: 'elevenlabs', acceptedElevenLabsRate: 1, 'elevenlabs:sv-SE': 'removed' });
    assert.equal((await h.api.playSavedQueue([{ text: 'Hej', lang: 'Swedish' }])).state, 'error');
    assert.equal(h.error.textContent, 'Saved voice unavailable; open settings');
    assert.equal(paidRequests(h).length, 0);
    assert.equal(h.dialog.open, undefined);
});

test('unconfigured browser language cannot use an unrelated voice', async () => {
    const h = setup();
    assert.equal((await h.api.playSavedQueue([{ text: 'Cześć', lang: 'Polish' }])).state, 'error');
    assert.equal(h.error.textContent, 'No browser voices');
    assert.equal(h.spoken.length, 0);
    assert.equal(h.requests.length, 0);
});

test('stop while metadata loads prevents late playback and charges', async () => {
    let complete;
    const states = [];
    const h = setup(() => new Promise(resolve => { complete = resolve; }), { provider: 'elevenlabs', acceptedElevenLabsRate: 1 });
    const result = h.api.playSavedQueue([{ text: 'Hej', lang: 'Swedish' }], { onStateChange: state => states.push(state) });
    h.api.stop();
    complete(await elevenlabsResponse()('/api/tts/voices?lang=sv-SE'));
    assert.equal((await result).state, 'stopped');
    assert.deepEqual(states, ['playing', 'stopped']);
    assert.equal(paidRequests(h).length, 0);
});

test('late ElevenLabs results cannot replace browser settings', async () => {
    let complete;
    const h = setup(() => new Promise(resolve => { complete = resolve; }));
    h.api.openSettings({ lang: 'Swedish' });
    h.controls.provider.value = 'elevenlabs'; h.controls.provider.fire('change');
    h.controls.provider.value = 'browser'; h.controls.provider.fire('change');
    complete(await elevenlabsResponse()('/api/tts/voices?lang=sv-SE'));
    await tick();
    assert.equal(h.controls.voice.value, 'sv-local');
    assert.equal(h.controls.credits.hidden, true);
});

test('estimate matches bounded requests and does not reserve credits', async () => {
    const h = setup(elevenlabsResponse(2), { provider: 'elevenlabs', acceptedElevenLabsRate: 2 });
    const items = [{ text: 'a'.repeat(179) + '😀' + 'b'.repeat(30), lang: 'Swedish' }];
    assert.equal(await h.api.estimateQueue(items), 'ElevenLabs · Uses AI credits · Estimated total: 4 AI credits');
    assert.equal(paidRequests(h).length, 0);
    assert.equal((await h.api.playSavedQueue(items)).state, 'completed');
    const payloads = paidRequests(h).map(request => JSON.parse(request.body));
    assert.equal(payloads.length, 2);
    assert.equal(payloads[0].text, 'a'.repeat(179));
    assert.equal(payloads[1].text, '😀' + 'b'.repeat(30));
    assert.ok(payloads.every(payload => payload.maxCredits === 2));
});

test('insufficient credits are shown inline with no fallback', async () => {
    const h = setup(async url => url.includes('/voices?') ? elevenlabsResponse()(url)
        : { ok: false, status: 402, json: async () => ({ detail: 'Insufficient AI credits' }) }, { provider: 'elevenlabs', acceptedElevenLabsRate: 1 });
    assert.equal((await h.api.playSavedQueue([{ text: 'Hej', lang: 'Swedish' }])).state, 'error');
    assert.equal(h.error.textContent, 'Insufficient AI credits');
    assert.equal(h.dialog.open, undefined);
    assert.equal(h.spoken.length, 0);
});


test('paid preferences and rate acceptance belong to the signed-in account', async () => {
    const alice = setup(elevenlabsResponse(), {}, { userId: 'alice' });
    await saveElevenLabs(alice);
    const bob = setup(elevenlabsResponse(), {}, { userId: 'bob', stored: alice.stored });
    assert.equal(bob.api.getProvider(), 'browser');
    assert.equal((await bob.api.playSavedQueue([{ text: 'Hej', lang: 'Swedish' }])).state, 'completed');
    assert.equal(paidRequests(bob).length, 0);
    const aliceAgain = setup(elevenlabsResponse(), {}, { userId: 'alice', stored: alice.stored });
    assert.equal((await aliceAgain.api.playSavedQueue([{ text: 'Hej', lang: 'Swedish' }])).state, 'completed');
    assert.equal(paidRequests(aliceAgain).length, 1);
});

test('legacy voices are retained without inheriting account-less billing consent', async () => {
    const stored = new Map([['glosify.speech.preferences', JSON.stringify({ provider: 'elevenlabs', acceptedElevenLabsRate: 1, 'elevenlabs:sv-SE': 'sv-SE-MattiasNeural' })]]);
    const h = setup(elevenlabsResponse(), {}, { stored });
    assert.equal((await h.api.playSavedQueue([{ text: 'Hej', lang: 'Swedish' }])).state, 'error');
    assert.equal(paidRequests(h).length, 0);
    h.api.openSettings({ lang: 'Swedish' });
    await tick();
    assert.equal(h.controls.voice.value, 'sv-SE-MattiasNeural');
    h.controls.save.fire('click');
    assert.equal(prefs(h).acceptedElevenLabsRate, 1);
});

for (const lang of ['zh-HK', 'zh-CN']) {
    test(`generic zh voices cannot stand in for ${lang}`, async () => {
        const h = setup();
        h.browserVoices.splice(0, h.browserVoices.length, { name: 'Generic Chinese', voiceURI: 'zh-local', lang: 'zh' });
        assert.equal((await h.api.playSavedQueue([{ text: '你好', lang }])).state, 'error');
        assert.equal(h.spoken.length, 0);
        assert.equal((await h.api.playQueue([{ text: '你好', lang, provider: 'browser' }])).state, 'error');
        assert.equal(h.spoken.length, 0);
    });
}

test('completed playback never receives a later stopped callback', async () => {
    const h = setup();
    const states = [];
    await h.api.playSavedQueue([{ text: 'Hej', lang: 'Swedish' }], { onStateChange: state => states.push(state) });
    const completedStates = [...states];
    h.api.openSettings({ lang: 'Swedish' });
    assert.deepEqual(states, completedStates);
    assert.equal(states.at(-1), 'completed');
});

test('stopping active playback reports stopped exactly once', async () => {
    const h = setup(() => new Promise(() => {}));
    const states = [];
    const result = h.api.playQueue([{ text: 'Hej', lang: 'Swedish', provider: 'elevenlabs', maxCredits: 1 }], { onStateChange: state => states.push(state) });
    await tick();
    h.api.stop();
    assert.equal((await result).state, 'stopped');
    assert.deepEqual(states, ['playing', 'stopped']);
});


test('ElevenLabs uses the advertised segment limit for both quotes and paid requests', async () => {
    const h = setup(async url => {
        const response = await elevenlabsResponse(2)(url);
        if (!url.includes('/voices?')) return response;
        return { ok: true, json: async () => ({ ...await response.json(), maxTextLength: 100 }) };
    }, { provider: 'elevenlabs', acceptedElevenLabsRate: 2 });
    const items = [{ text: 'a'.repeat(250), lang: 'Swedish' }];
    assert.equal(await h.api.estimateQueue(items), 'ElevenLabs · Uses AI credits · Estimated total: 6 AI credits');
    assert.equal(paidRequests(h).length, 0);
    assert.equal((await h.api.playSavedQueue(items)).state, 'completed');
    assert.deepEqual(paidRequests(h).map(request => JSON.parse(request.body).text.length), [100, 100, 50]);
});

test('retired Azure preferences reset to browser without paid synthesis', async () => {
    const h = setup(elevenlabsResponse(), { provider: 'azure', 'azure:sv-SE': 'sv-SE-SofieNeural', acceptedRates: { azure: 1 } });
    const result = await h.api.playSavedQueue([{ text: 'Hej', lang: 'Swedish' }]);
    assert.equal(result.state, 'completed');
    assert.equal(h.requests.length, 0);
    assert.equal(h.spoken.length, 1);
    assert.equal(h.spoken[0].voice.voiceURI, 'sv-local');
    assert.equal(h.audio.length, 0);
});

test('fractional character billing requires accepting the whole maximum quote', async () => {
    const response = async (url) => url.includes('/voices?')
        ? { ok: true, json: async () => ({ configured: true, creditsPerRequest: 4, maximumSegmentCredits: 4,
            maxTextLength: 200, creditsPerMillionCharacters: 18225.8034026465, pricingUnit: 'characters',
            voices: [{ shortName: 'JBFqnCBsd6RMkjVDRZzb', displayName: 'George', locale: 'sv' }] }) }
        : { ok: true, blob: async () => ({}) };
    const h = setup(response, { provider: 'elevenlabs', acceptedElevenLabsRate: 1 });
    h.dialog.dataset.rate = 'Up to {0} credits per {1} characters';
    assert.equal((await h.api.playSavedQueue([{ text: 'Hej', lang: 'Swedish' }])).state, 'error');
    assert.equal(paidRequests(h).length, 0);
    await saveElevenLabs(h);
    assert.equal(h.controls.price.textContent, 'Up to 4 credits per 200 characters');
    assert.equal((await h.api.playSavedQueue([{ text: 'Hej', lang: 'Swedish' }])).state, 'completed');
    assert.equal(JSON.parse(paidRequests(h)[0].body).maxCredits, 4);
    assert.equal(JSON.parse(paidRequests(h)[0].body).text, 'Hej');
});

 test('guests ignore a legacy paid provider and use browser speech', async () => {
    const stored = new Map([['glosify.speech.preferences', JSON.stringify({ provider: 'elevenlabs' })]]);
    const h = setup(undefined, {}, { userId: '', stored });
    assert.equal(h.api.getProvider(), 'browser');
    assert.equal((await h.api.playSavedQueue([{ text: 'Hej', lang: 'Swedish' }])).state, 'completed');
    assert.equal(h.requests.length, 0);
    assert.equal(h.spoken[0].text, 'Hej');
    h.api.openSettings({ lang: 'Swedish' });
    await tick();
    assert.equal(h.controls.provider.value, 'browser');
});


test('delegated pronunciation buttons use saved voices and reset their accessible state', async () => {
    const h = setup();
    const attributes = { 'data-tts': 'Hej', 'data-tts-lang': 'Swedish' };
    const classes = new Set();
    const button = {
        closest: selector => selector === '[data-tts]' ? button : null,
        getAttribute: name => attributes[name],
        setAttribute(name, value) { attributes[name] = value; },
        classList: {
            contains: name => classes.has(name),
            toggle(name, enabled) { if (enabled) classes.add(name); else classes.delete(name); },
        },
    };
    let prevented = false;
    h.click({ target: button, preventDefault() { prevented = true; } });
    assert.equal(prevented, true);
    assert.equal(attributes['aria-pressed'], 'true');
    await tick();
    assert.equal(h.spoken[0].text, 'Hej');
    assert.equal(h.spoken[0].voice.voiceURI, 'sv-local');
    assert.equal(attributes['aria-pressed'], 'false');
    assert.equal(classes.has('is-playing'), false);
});

test('malformed stored billing consent never authorizes paid synthesis', async () => {
    const h = setup(elevenlabsResponse(), { provider: 'elevenlabs', acceptedElevenLabsRate: '1' });
    const result = await h.api.playSavedQueue([{ text: 'Hej', lang: 'Swedish' }]);
    assert.equal(result.state, 'error');
    assert.equal(result.error.message, 'Review rate in settings');
    assert.equal(paidRequests(h).length, 0);
});
