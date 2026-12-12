import { text as localize } from '../shared/localization.js';
import { errorMessage, errorStatus, problemMessage } from '../shared/errors.js';
import type { AvatarConfig, AvatarMessage, ReplyHelp, SessionStarted, TranscriptStatus, Usage } from './types.js';

import { normalizeQuality } from './render-quality.js';
import { transcriptPresentation } from './transcript.js';
import { preserveConversation } from './retention.js';
import { setupFloatingChat } from './chat-panel.js';
import { AvatarAudio } from './audio.js';
import { createConversationMemory, type ConversationPreferences } from './memory.js';
import { VoiceConnection } from './connection.js';
import { createAvatar } from '/js/avatar/scene.min.js';

interface AvatarElements {
    'practice-context': HTMLTextAreaElement;
    level: HTMLSelectElement; quality: HTMLSelectElement; character: HTMLSelectElement; quiz: HTMLSelectElement;
    translate: HTMLInputElement; suggest: HTMLInputElement; autosave: HTMLInputElement;
    canvas: HTMLCanvasElement; 'saved-link': HTMLAnchorElement; 'unsaved-dialog': HTMLDialogElement;
    talk: HTMLButtonElement; 'hands-free': HTMLButtonElement; ask: HTMLButtonElement;
    'make-quiz': HTMLButtonElement; save: HTMLButtonElement; 'new-conversation': HTMLButtonElement;
}

const el = <K extends string>(name: K) => document.getElementById('avatar-' + name) as K extends keyof AvatarElements ? AvatarElements[K] : HTMLElement;
const chat = setupFloatingChat({ panel: el('dialogue'), stage: el('stage'), move: el('chat-move'), resize: el('chat-resize'), toggle: el('chat-toggle'), controls: el('controls'), unread: el('chat-unread') });
let transcriptStatus: TranscriptStatus | null = null, savingTranscript = false, transcriptStatusRequest = 0;
let lastTranscript: { speaker: string; text: string } | null = null, clearedChatTurn: string | undefined, chatRevision = 0;
let sessionStore: Storage | undefined;
try { sessionStore = globalThis.sessionStorage; } catch { /* Storage may be disabled. */ }
const memory = createConversationMemory(document.body?.dataset.speechUser, sessionStore);
const preferences = memory.preferences();
let practiceContext = preferences?.practiceContext || '';
el('practice-context').value = practiceContext;
let qualityMode = 'auto';
try { qualityMode = normalizeQuality(localStorage.getItem('glosify.avatar.quality')); } catch { /* Optional local preference. */ }
el('quality').value = qualityMode;
el('quality').addEventListener('change', () => {
    qualityMode = normalizeQuality(el('quality').value);
    try { localStorage.setItem('glosify.avatar.quality', qualityMode); } catch { /* Storage may be disabled. */ }
    visual?.setQuality(qualityMode);
});
const helpKey = document.body?.dataset.speechUser ? `glosify.avatar.help.${document.body.dataset.speechUser}` : null;
const helpOptions = () => ({ translateReplies: !!el('translate').checked, suggestAnswers: !!el('suggest').checked, languageLevel: el('level').value || 'C' });
el('level').value = 'C';
let replyHelp: ReplyHelp | null = null, spaceHeld = false, spaceRecording = false;
try {
    const saved = JSON.parse(helpKey && sessionStore?.getItem(helpKey) || '{}');
    el('translate').checked = saved?.translateReplies === true;
    el('suggest').checked = saved?.suggestAnswers === true;
    el('level').value = ['A', 'B', 'C'].includes(saved?.languageLevel) ? saved.languageLevel : 'C';
} catch { /* Disabled or invalid storage leaves both options off. */ }
function renderHelp() {
    const options = helpOptions();
    const translation = options.translateReplies ? replyHelp?.translation : '';
    const suggestion = options.suggestAnswers ? replyHelp?.suggestion : '';
    const suggestionTranslation = suggestion && options.translateReplies ? replyHelp?.suggestionTranslation : '';
    el('translation').textContent = translation || ''; el('translation').hidden = !translation;
    el('suggestion-text').textContent = suggestion || ''; el('suggestion').hidden = !suggestion;
    el('suggestion-translation').textContent = suggestionTranslation || ''; el('suggestion-translation').hidden = !suggestionTranslation;
    el('chat-current').hidden = el('caption').hidden && !translation && !suggestion;
    el('chat-empty').hidden = !!lastTranscript || !el('chat-current').hidden;
    if (translation || suggestion) chat?.markUnread();
}
for (const name of ['translate', 'suggest', 'level'] as const) el(name).addEventListener('change', () => {
    try { if (helpKey) sessionStore?.setItem(helpKey, JSON.stringify(helpOptions())); } catch { /* Optional preference storage. */ }
    renderHelp();
});
const characters: Record<string, { name: string; gender: string }> = {
    rain: { name: 'Rain', gender: 'female' }, rowan: { name: 'Rowan', gender: 'male' },
    kwame: { name: 'Kwame', gender: 'male' }, mei: { name: 'Mei', gender: 'female' }
};
let characterId = preferences && Object.hasOwn(characters, preferences.characterId) ? preferences.characterId : 'kwame', characterLoading = false, pageLeaving = false, modelEpoch = 0, configEpoch = 0, pageCleanup = Promise.resolve();
const character = () => characters[characterId];
const number = (value: number) => new Intl.NumberFormat(document.documentElement?.lang || undefined, { maximumFractionDigits: 4 }).format(value);
let ending: Promise<void> | null = null, retiring: Promise<void> | null = null, changingQuiz = false, captureEpoch = 0, usageEpoch = 0;
let preconnecting = false, preconnectActivated = false, audioOpening = false, prepareTimer: number | undefined, idleTimer: number | undefined, preparedMemory: { context: ConversationPreferences; id: string } | null = null;
let config: AvatarConfig | null = null, visual: Awaited<ReturnType<typeof createAvatar>> | null = null, socket: VoiceConnection<AvatarMessage> | null = null, audio: AvatarAudio | null = null, sessionId: string | null = null, turnId: string | null = null, state = 'off', muted = false, holding = false, epoch = 0, speechFrames = 0;
let preRoll: ArrayBuffer[] = [], awaitingCommit = false, flushing = false, ready = false, modelReady = false, currentReply = '', cancelledTurn: string | null = null;
const mode = () => document.querySelector<HTMLInputElement>('input[name="avatar-mode"]:checked')!.value;
const selection = () => ({ language: config?.language || null, characterId, quizId: el('quiz').value || null, practiceContext });
const canStart = () => !!config?.available && !!config?.language && modelReady && !sessionId && !audio && !preconnecting && !ending && !changingQuiz && !pageLeaving;
const token = document.querySelector<HTMLInputElement>('#avatar-page input[name="__RequestVerificationToken"]')!.value;
function send(value: unknown) { return socket ? socket.send(JSON.stringify(value)) !== false : false; }
function setState(value: string) {
    state = value;
    // A preparation is connected before any microphone opens; it is not muted.
    const ready = localize('Avatar.Ready', 'Ready when you are');
    const labels: Record<string, string> = {
        off: ready,
        connecting: localize('Avatar.Connecting', 'Connecting'),
        reconnecting: localize('Avatar.Reconnecting', 'Reconnecting'),
        listening: localize('Avatar.Listening', 'Listening'),
        thinking: localize('Avatar.Thinking', 'Thinking'),
        speaking: localize('Avatar.Speaking', 'Speaking'),
        idle: !audio ? ready : muted
            ? localize('Avatar.Muted', 'Microphone muted')
            : localize('Avatar.YourTurn', 'Your turn'),
        error: localize('Client.TryAgain', 'Try again'),
    };
    el('status').textContent = labels[value] || value;
    visual?.setState(value);
    refreshStart();
}
function toggleSettings(open: boolean) {
    const toggle = el('settings-toggle');
    el('settings').hidden = !open;
    el('workspace').classList.toggle('settings-closed', !open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? localize('Avatar.CloseSettings', 'Close conversation settings') : localize('Avatar.OpenSettings', 'Open conversation settings'));
    toggle.title = open ? localize('Avatar.Close', 'Close settings') : localize('Avatar.Open', 'Open settings');
}
el('settings-toggle').addEventListener('click', () => {
    const open = el('settings').hidden;
    toggleSettings(open);
    if (open) el('settings').scrollIntoView({ block: 'nearest', behavior: 'instant' });
});
el('settings').addEventListener('keydown', event => {
    if (event.key === 'Escape') {
        event.preventDefault(); toggleSettings(false); el('settings-toggle').focus();
    }
});
function notice(text = '') {
    el('notice').textContent = text;
    if (text) toggleSettings(true);
}
function caption(text: string, speaker = 'assistant') {
    const body = el('chat-body'), follow = body.scrollHeight - body.scrollTop - body.clientHeight < 48;
    el('chat-speaker').textContent = speaker === 'user' ? localize('Avatar.You', 'You') : character().name;
    el('chat-current').dataset.speaker = speaker;
    el('caption').textContent = text; el('caption').dataset.speaker = speaker;
    el('caption').hidden = !text.trim();
    if (!text.trim() || speaker === 'user') replyHelp = null;
    renderHelp();
    if (text.trim()) chat?.markUnread();
    if (follow) body.scrollTop = body.scrollHeight;
}
function transcript(speaker: string, text: string) {
    const body = el('chat-body'), follow = body.scrollHeight - body.scrollTop - body.clientHeight < 48;
    const item = document.createElement('li'), who = document.createElement('strong');
    item.dataset.speaker = speaker === 'You' ? 'user' : 'assistant';
    who.textContent = (speaker === 'You' ? localize('Avatar.You', 'You') : speaker) + ' '; item.append(who, document.createTextNode(text));
    el('transcript').append(item);
    while (el('transcript').children.length > 48) el('transcript').firstChild?.remove();
    lastTranscript = { speaker, text };
    chat?.markUnread();
    if (el('caption').textContent === text && el('chat-speaker').textContent === speaker) el('caption').hidden = true;
    renderHelp();
    if (follow) body.scrollTop = body.scrollHeight;
}
function clearChat() {
    clearedChatTurn = turnId ?? undefined; ++chatRevision;
    el('transcript').replaceChildren(); lastTranscript = null; caption('');
    chat?.clearUnread();
}
el('chat-clear').addEventListener('click', clearChat);
function refreshStart() {
    const handsFree = mode() === 'hands-free', reconnecting = state === 'reconnecting';
    // A hands-free error stops listening until the explicit retry.
    const recording = holding || (handsFree && !!audio && !muted && state !== 'error');
    const disabled = !holding && (!!ending || changingQuiz || pageLeaving || !(ready || canStart() || ((preconnecting || sessionId) && !audio) || reconnecting));
    el('talk').hidden = handsFree;
    el('talk').disabled = handsFree || disabled;
    el('talk').setAttribute('aria-label', localize('Avatar.Hold', 'Hold to record'));
    el('talk').setAttribute('aria-pressed', String(!handsFree && holding));
    el('talk').title = reconnecting ? localize('Avatar.StartOver', 'Start over') : holding ? localize('Avatar.Release', 'Release to send') : localize('Avatar.Hold', 'Hold to record');
    el('hands-free').setAttribute('aria-label', localize('Avatar.HandsFree', 'Hands-free conversation'));
    el('hands-free').hidden = !handsFree;
    el('hands-free').disabled = !handsFree || disabled;
    el('hands-free').setAttribute('aria-pressed', String(handsFree && recording));
    el('hands-free').textContent = reconnecting
        ? localize('Avatar.RestartHandsFree', 'Restart hands-free')
        : recording
            ? localize('Avatar.PauseHandsFree', 'Pause hands-free')
            : localize('Avatar.StartHandsFree', 'Start hands-free');
    el('hands-free').title = el('hands-free').textContent || '';
    el('practice-context').disabled = !!ending || changingQuiz || characterLoading || (!!audio && !ready) || pageLeaving;
    el('quiz').disabled = !!ending || changingQuiz || characterLoading || (!!audio && !ready) || pageLeaving;
    el('character').disabled = characterLoading || !!ending || changingQuiz || (!!audio && !ready) || pageLeaving;
}
async function chooseCharacter() {
    if (pageLeaving || characterLoading || el('character').disabled) {
        el('character').value = characterId; return;
    }
    const selected = el('character').value;
    const previous = selection();
    // The select has already changed; the active character is still the old one.
    if (selected !== characterId && config && memory.get(previous)) {
        changingQuiz = true; refreshStart();
        try { if (!await prepareConversationChange(previous)) { el('character').value = characterId; return; } }
        finally { changingQuiz = false; refreshStart(); }
    }
    characterId = Object.hasOwn(characters, selected) ? selected : 'kwame';
    el('character').value = characterId;
    const generation = ++modelEpoch;
    characterLoading = true; modelReady = false; refreshStart();
    if (audio || sessionId || preconnecting) await end();
    if (pageLeaving || generation !== modelEpoch) return;
    if (config) selectMemory();
    visual?.dispose(); visual = null;
    caption('');
    el('name').textContent = character().name;
    el('canvas').setAttribute('aria-label', localize('Avatar.PartnerName', '{0}, your animated conversation partner', character().name));
    el('voice').textContent = character().gender === 'male'
        ? localize('Avatar.MaleVoice', 'A male voice matched to your learning language.')
        : localize('Avatar.FemaleVoice', 'A female voice matched to your learning language.');
    el('render-status').hidden = false;
    el('render-status').textContent = localize('Avatar.PreparingName', 'Getting {0} ready…', character().name);
    el('status').textContent = localize('Avatar.Preparing', 'Getting ready');
    try {
        const next = await createAvatar(el('canvas'), characterId, { quality: qualityMode });
        if (pageLeaving || generation !== modelEpoch) { next.dispose(); return; }
        next.setQuality(qualityMode);
        visual = next; modelReady = true; el('render-status').hidden = true; setState('off');
    } catch {
        if (generation !== modelEpoch) return;
        el('render-status').textContent = localize('Avatar.LoadFailedName', '{0} could not load. Choose another partner or refresh to retry.', character().name);
        el('status').textContent = localize('Avatar.LoadFailed', 'Could not load');
    } finally {
        if (generation === modelEpoch) { characterLoading = false; refreshStart(); schedulePreparation(); }
    }
}
el('character').addEventListener('change', () => { void chooseCharacter(); });
async function requestJson<T = unknown>(path: string, options: RequestInit = {}, timeout = 10000): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
        const response = await fetch(path, { credentials: 'same-origin', ...options, signal: controller.signal });
        if (!response.ok) {
            const problem = await response.json().catch(() => ({}));
            throw Object.assign(new Error(problemMessage(problem) || localize('Avatar.RequestFailed', 'The voice request failed. Please retry.')), { status: response.status });
        }
        if (response.status === 204) {
            await response.text();
            return null as T;
        }
        return await response.json() as T;
    } catch (error) {
        if (controller.signal.aborted) throw new Error(localize('Avatar.Timeout', 'Voice connection timed out. Please try again.'), { cause: error });
        throw error;
    } finally { clearTimeout(timer); }
}
function api<T = unknown>(path: string, body: unknown, timeout?: number) {
    return requestJson<T>(path, { method: 'POST', headers: { 'Content-Type': 'application/json', RequestVerificationToken: token }, body: JSON.stringify(body) }, timeout);
}
function showTranscriptStatus(status: TranscriptStatus | null) {
    if (status && status.conversationId !== memory.get(selection())) return;
    if (status && transcriptStatus?.conversationId === status.conversationId
        && (status.revision ?? 0) < (transcriptStatus.revision ?? 0)) return;
    if (status && transcriptStatus?.conversationId === status.conversationId)
        status = { ...status, turnCount: Math.max(status.turnCount, transcriptStatus.turnCount),
            savedTurns: status.transcriptId && status.transcriptId === transcriptStatus.transcriptId
                ? Math.max(status.savedTurns, transcriptStatus.savedTurns) : status.savedTurns };
    transcriptStatus = status;
    if (!status || status.savedTurns >= status.turnCount) showSaveError();
    const view = transcriptPresentation(status);
    el('ask').disabled = el('make-quiz').disabled = !view.enabled;
    el('save').disabled = !view.enabled || savingTranscript;
    el('save').textContent = view.label;
    el('save-status').textContent = el('save-error').textContent || view.message;
    el('saved-link').hidden = !view.href;
    if (view.href) el('saved-link').href = view.href;
}
function showSaveError(message = '') {
    el('save-error').textContent = message;
    el('save-error').hidden = !message;
}
async function refreshTranscriptStatus() {
    const id = memory.get(selection());
    if (!id) { showTranscriptStatus(null); return; }
    const request = ++transcriptStatusRequest;
    try {
        const status = await requestJson<TranscriptStatus>(`/api/avatar/conversations/${id}/transcript`);
        if (request === transcriptStatusRequest) showTranscriptStatus(status);
    }
    catch { /* Preserve known state; navigation resolves unknown state before leaving. */ }
}
async function saveTranscript() {
    const id = memory.get(selection());
    if (!id || savingTranscript) return;
    ++transcriptStatusRequest; // An earlier GET cannot overwrite the save result.
    savingTranscript = true; showTranscriptStatus(transcriptStatus);
    try { showTranscriptStatus(await api<TranscriptStatus>(`/api/avatar/conversations/${id}/transcript`, {})); }
    catch (error) {
        if (memory.get(selection()) === id) {
            el('save-status').textContent = errorMessage(error, localize('Avatar.RequestFailed', 'The voice request failed. Please retry.')); showSaveError(errorMessage(error, localize('Avatar.RequestFailed', 'The voice request failed. Please retry.')));
        }
    }
    finally { savingTranscript = false; el('save').disabled = !transcriptStatus?.turnCount; }
}
el('save').addEventListener('click', () => { void saveTranscript(); });
for (const name of ['ask', 'make-quiz'] as const) el(name).addEventListener('click', () => {
    const conversationId = memory.get(selection());
    if (conversationId) window.dispatchEvent(new CustomEvent('assistant:avatar', { detail: { conversationId, quiz: name === 'make-quiz' } }));
});
window.addEventListener('assistant:opened', () => {
    muted = true; holding = false; spaceRecording = false; audio?.mute(true);
    ++captureEpoch; awaitingCommit = false; flushing = false; preRoll = [];
    if (state === 'listening' || state === 'connecting') interrupt();
    else setState(state);
});
el('autosave').addEventListener('change', async () => {
    const enabled = el('autosave').checked;
    el('autosave').disabled = true;
    try {
        await api('/api/avatar/preferences', { autoSaveConversations: enabled });
        if (enabled) await saveTranscript();
    } catch (error) { el('autosave').checked = !enabled; notice(errorMessage(error, localize('Avatar.RequestFailed', 'The voice request failed. Please retry.'))); }
    finally { el('autosave').disabled = false; }
});
el('new-conversation').addEventListener('click', async () => {
    if (pageLeaving || changingQuiz || ending) return;
    changingQuiz = true; el('new-conversation').disabled = true; refreshStart();
    try {
        if (!await prepareConversationChange(selection())) return;
        memory.save(selection(), '');
        clearChat(); showTranscriptStatus(null);
        notice(localize('Avatar.NewReady', 'New conversation ready. Saved transcripts are kept.'));
    } finally { changingQuiz = false; el('new-conversation').disabled = false; refreshStart(); }
});
function chooseUnsavedConversation() {
    const dialog = el('unsaved-dialog');
    return new Promise<string>(resolve => {
        const complete = () => resolve(dialog.returnValue || 'cancel');
        dialog.addEventListener('close', complete, { once: true });
        dialog.returnValue = 'cancel'; dialog.showModal();
    });
}
async function prepareConversationChange(context: ConversationPreferences) {
    const id = memory.get(context);
    if (!id) { if (audio || sessionId || preconnecting) await end(); return true; }
    const pendingTurn = ['connecting', 'listening', 'thinking', 'speaking'].includes(state);
    if (audio) {
        muted = true; holding = false; spaceRecording = false; audio.mute(true);
        if (state === 'listening' || state === 'connecting') interrupt();
        else setState(state);
    }
    try {
        const accepted = await preserveConversation(id, {
            status: value => requestJson<TranscriptStatus>(`/api/avatar/conversations/${value}/transcript`),
            choose: chooseUnsavedConversation,
            pendingTurn, stop: end,
            save: value => api(`/api/avatar/conversations/${value}/transcript`, {}),
            forget: value => api(`/api/avatar/memories/${value}/forget`, {})
        });
        if (!accepted) return false;
        memory.save(context, '');
        clearChat(); showTranscriptStatus(null);
        window.dispatchEvent(new CustomEvent('assistant:avatar-ended', { detail: { conversationId: id } }));
        return true;
    } catch (error) {
        notice(errorMessage(error, localize('Avatar.RequestFailed', 'The voice request failed. Please retry.')));
        // A reference that expired or disappeared cannot block starting over.
        // Keep missing references for a possible language change in another tab.
        if (errorStatus(error) === 410) memory.save(context, '');
        if (errorStatus(error) === 404 || errorStatus(error) === 410) {
            // The accepted change must also retire a preparation made with a
            // fresh memory ID while this remembered reference was stale.
            await end(); showTranscriptStatus(null); return true;
        }
        return false;
    }
}
// Normal navigation offers the same save decision as switching partner or quiz.
// Refresh/closing uses the browser's own warning; the reference remains resumable.
document.addEventListener('click', event => {
    const link = (event.target as Element | null)?.closest?.<HTMLAnchorElement>('a[href]');
    if (!link || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey
        || link.target === '_blank' || link.hasAttribute('download') || link.getAttribute('href')?.startsWith('#')) return;
    if (!memory.get(selection())) return;
    if (transcriptStatus && transcriptStatus.turnCount <= transcriptStatus.savedTurns
        && !['connecting', 'listening', 'thinking', 'speaking'].includes(state)) return;
    event.preventDefault();
    if (changingQuiz) return;
    changingQuiz = true; refreshStart();
    void prepareConversationChange(selection()).then(accepted => { if (accepted) location.assign(link.href); })
        .finally(() => { changingQuiz = false; refreshStart(); });
}, { capture: true });
window.addEventListener('beforeunload', event => {
    if (memory.get(selection()) && (!transcriptStatus || transcriptStatus.turnCount > transcriptStatus.savedTurns)) {
        event.preventDefault(); event.returnValue = '';
    }
});
function selectMemory() {
    const discarded = memory.select(selection());
    if (discarded) showTranscriptStatus(null);
    void refreshTranscriptStatus();
    if (!discarded) return;
    el('transcript').replaceChildren(); lastTranscript = null; caption('');
    // Selection can also change in another tab. Keep its opaque reference until
    // an explicit Save/Discard decision; switching back can resume that context.
}
function connectionLost() {
    // The transport's reconnect deadline ends this state with its own notice.
    clearTimeout(idleTimer);
    ++captureEpoch;
    ready = false; holding = false; spaceRecording = false; awaitingCommit = false; flushing = false;
    preRoll = []; speechFrames = 0; cancelledTurn = turnId; turnId = null; currentReply = '';
    audio?.stop(); audio?.mute(true); muted = true;
    caption(''); setState('reconnecting');
    notice(localize('Avatar.Lost', 'Connection lost. Reconnecting… Use the conversation control to start over instead. Interrupted audio will not be replayed.'));
}
function listen(preserveCapture = false) {
    if (!ready || muted) return;
    clearTimeout(idleTimer);
    if (!preserveCapture) { ++captureEpoch; flushing = false; }
    cancelledTurn = turnId; turnId = null; currentReply = ''; audio?.stop();
    setState('connecting'); send({ type: 'listen', mode: mode(), ...helpOptions() });
}
function interrupt() {
    ++captureEpoch; flushing = false;
    cancelledTurn = turnId; turnId = null; currentReply = ''; audio?.stop();
    awaitingCommit = false; preRoll = [];
    if (send({ type: 'interrupt' })) { setState('idle'); armIdleCleanup(); }
}
function bufferFrame(pcm: ArrayBuffer) {
    if (preRoll.length >= 25) {
        holding = false;
        if (ready) interrupt();
        else { ++captureEpoch; awaitingCommit = false; flushing = false; preRoll = []; }
        setState('error'); notice(localize('Avatar.Slow', 'Voice is taking too long to connect. Please retry the microphone.'));
        return;
    }
    preRoll.push(pcm);
}
function frame({ pcm, rms }: { pcm: ArrayBuffer; rms: number }) {
    if (muted) return;
    if (!ready) {
        if (audio && mode() === 'push-to-talk' && (holding || flushing)) bufferFrame(pcm);
        return;
    }
    visual?.hear(rms);
    if (state === 'listening') {
        if (mode() !== 'push-to-talk' || holding || flushing) socket?.send(pcm);
        preRoll = []; return;
    }
    if (mode() === 'push-to-talk' && state === 'connecting') {
        if (!holding && !flushing) return;
        // Preserve the entire onset (up to five seconds), leaving room in the
        // server's 32-frame queue for live frames and the commit marker.
        bufferFrame(pcm);
    } else {
        preRoll.push(pcm); if (preRoll.length > 3) preRoll.shift();
    }
    if (mode() === 'hands-free' && (state === 'speaking' || state === 'thinking')) {
        // Browser echo cancellation plus two voiced frames prevents most playback
        // leakage from interrupting Rain. The retained onset is sent after Ready.
        speechFrames = rms > .045 ? speechFrames + 1 : 0;
        if (speechFrames >= 2) { speechFrames = 0; listen(); }
    }
}
async function onMessage(message: AvatarMessage, generation: number) {
    if (generation !== epoch) return;
    if (message.type === 'transcript-status') { showTranscriptStatus(message.status); return; }
    if (message.type === 'transcript-save-error') {
        el('save-status').textContent = message.detail; showSaveError(message.detail);
        void refreshTranscriptStatus(); return;
    }
    if (message.type === 'connected') {
        ready = true; setState(audioOpening ? 'connecting' : 'idle');
        if (message.resumed) {
            notice(localize('Avatar.Restored', 'Connection restored. Use the conversation control to continue and repeat the interrupted turn.'));
        }
        if (audio && !audioOpening && mode() === 'hands-free' && !muted) listen();
        // A pending flush may still deliver the only audio of a short first press.
        else if (audio && !audioOpening && (holding || (awaitingCommit && (preRoll.length || flushing)))) listen(true);
        else {
            if (!audioOpening) { awaitingCommit = false; armIdleCleanup(message.resumed || audio || preconnectActivated ? 60000 : 30000); }
            refreshStart();
        }
        return;
    }
    if (message.type === 'usage') { showUsage(message); return; }
    if (message.type === 'connecting') {
        turnId = message.turnId;
        // The server now keeps this preparation's conversation.
        if (preparedMemory) { memory.save(preparedMemory.context, preparedMemory.id); preparedMemory = null; void refreshTranscriptStatus(); }
        setState('connecting'); return;
    }
    if (message.turnId && (message.turnId !== turnId || message.turnId === cancelledTurn)) return;
    const showChat = !turnId || turnId !== clearedChatTurn;
    switch (message.type) {
        case 'listening':
            setState('listening');
            if (mode() === 'push-to-talk' && !holding && !awaitingCommit) { interrupt(); break; }
            for (const pcm of preRoll) { if (socket?.send(pcm) === false) break; } preRoll = [];
            if (awaitingCommit && !flushing) commit();
            break;
        case 'partial': if (showChat) caption(message.text, 'user'); break;
        case 'transcript': if (showChat) { caption(message.text, 'user'); transcript('You', message.text); } break;
        case 'thinking': setState('thinking'); break;
        case 'reply':
            currentReply = message.text;
            if (showChat) { replyHelp = message; caption(message.text); }
            visual?.setReply(message.text); setState('speaking'); break;
        case 'audio': audio?.play(message.pcm); break;
        case 'audio-end': {
            const id = turnId, text = currentReply, revision = chatRevision;
            if (await audio?.finished() && generation === epoch && id === turnId) {
                if (showChat && revision === chatRevision) transcript(character().name, text);
                send({ type: 'played', turnId: id });
            }
            break;
        }
        case 'idle':
            // An interrupt acknowledgement can arrive before the replacement turn.
            if (state === 'connecting') break;
            armIdleCleanup();
            setState('idle'); if (mode() === 'hands-free' && !muted) listen(); break;
        case 'error':
            audio?.stop(); setState('error'); notice(message.detail); armIdleCleanup();
            // Explicit retry avoids an unattended loop of chargeable failed requests.
            break;
    }
}
function showUsage(usage: Usage) {
    el('spending').textContent = localize('Avatar.Usage',
        'Current session · {0} credits · Listening {1} / Replies {2} / Speech {3}',
        number(usage.total), number(usage.recognition), number(usage.replies), number(usage.speech));
    document.querySelectorAll<HTMLElement>('[data-credit-balance]').forEach(span => {
        span.textContent = (span.dataset.creditLabel || '').replace('__COUNT__', number(Math.ceil(usage.available)));
    });
}
// The spending line follows the conversation the learner is talking in. An unused
// preparation leaves the previous conversation's final totals in place.
function resetUsage() { ++usageEpoch; el('spending').textContent = localize('Avatar.UsageEmpty', 'Current session · 0 credits'); }
// Preparation is a single best-effort attempt per page/selection, never an idle loop.
function schedulePreparation() {
    clearTimeout(prepareTimer);
    prepareTimer = setTimeout(() => {
        prepareTimer = undefined;
        if (!document.hidden && canStart()) void start(true);
    }, 250);
}
function armIdleCleanup(milliseconds = 60000) {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
        if (holding || audioOpening) return;
        if (audio) notice(localize('Avatar.Inactive', 'Conversation ended after inactivity. Start again whenever you like.'));
        void end();
    }, milliseconds);
}
// A new capture starts empty, and a release from an older capture cannot commit it.
function beginCapture() { holding = mode() === 'push-to-talk'; awaitingCommit = false; preRoll = []; ++captureEpoch; }
function startFailed(error: unknown) {
    notice(error && typeof error === 'object' && 'name' in error && error.name === 'NotAllowedError' ? localize('Avatar.AllowMicrophone', 'Allow microphone access to start a conversation.') : errorMessage(error, localize('Avatar.RequestFailed', 'The voice request failed. Please retry.')));
}
async function openMicrophone(generation: number) {
    const nextAudio = new AvatarAudio(); audio = nextAudio; audioOpening = true; refreshStart();
    try {
        const opened = await nextAudio.open(frame);
        if (generation !== epoch) { await nextAudio.close(); return false; }
        if (!opened) {
            await nextAudio.close();
            if (generation !== epoch) return false;
            audio = null; holding = false; awaitingCommit = false; flushing = false; preRoll = []; ++captureEpoch;
            visual?.setAnalyser(null); setState(ready ? 'idle' : 'off'); armIdleCleanup(30000);
            return false;
        }
        nextAudio.mute(muted);
        visual?.setAnalyser(nextAudio.analyser);
        return true;
    } finally { if (generation === epoch) { audioOpening = false; refreshStart(); } }
}
async function activatePrepared() {
    const generation = epoch;
    preconnectActivated = true;
    clearTimeout(idleTimer);
    // Extend the server's unused-preparation lease through the microphone prompt.
    // Before Ready, the connected handler sends this after 'prepare'.
    if (ready && !send({ type: 'activate' })) return;
    muted = false; beginCapture(); resetUsage();
    setState('connecting');
    try {
        if (!await openMicrophone(generation)) return;
        if (ready && !muted && (mode() === 'hands-free' || holding || (awaitingCommit && preRoll.length))) listen(true);
        else if (!holding) { if (ready) setState('idle'); armIdleCleanup(); }
    } catch (error) {
        if (generation !== epoch) return;
        startFailed(error);
        await end();
    }
}
async function start(background = false) {
    if (!canStart()) return;
    clearTimeout(prepareTimer); prepareTimer = undefined;
    const generation = ++epoch; ready = false; muted = background; preconnecting = true; preconnectActivated = false;
    if (!background) { notice(); caption(''); setState('connecting'); resetUsage(); }
    const context = selection();
    if (background) armIdleCleanup(30000);
    refreshStart();
    try {
        // A new preparation cannot replace a session whose end is still in flight.
        if (background && retiring) { await retiring; if (generation !== epoch) return; }
        if (!background && !await openMicrophone(generation)) return;
        const request = { quizId: context.quizId, characterId: context.characterId, memoryId: memory.get(context) || null, practiceContext: context.practiceContext };
        let result: SessionStarted, preparation = background;
        try { result = await api<SessionStarted>('/api/avatar/sessions', { ...request, ...(background ? { preconnect: true } : {}) }); }
        catch (error) {
            // Only an explicit Talk action may replace another tab's active session.
            if (!background || !preconnectActivated || generation !== epoch || errorStatus(error) !== 409) throw error;
            result = await api<SessionStarted>('/api/avatar/sessions', request); preparation = false;
        }
        if (generation !== epoch) { await api(`/api/avatar/sessions/${result.sessionId}/end`, {}); return; }
        sessionId = result.sessionId;
        // The server discards a preparation's new conversation if it ends before
        // any turn, so its reference is kept only once the first turn starts.
        if (preparation) preparedMemory = { context, id: result.memoryId };
        else memory.save(context, result.memoryId);
        void refreshTranscriptStatus();
        el('voice').textContent = result.nativeVoice
            ? localize('Avatar.Native', '{0} · Native voice', result.voiceName)
            : localize('Avatar.Multilingual', '{0} · Multilingual voice', result.voiceName);
        const url = new URL(result.connectUrl, location.href); url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
        const connection = new VoiceConnection<AvatarMessage>(url, {
            onMessage: message => {
                if (generation !== epoch) return;
                if (message.type === 'connected') {
                    // Warm idle background sessions only. Foreground starts keep
                    // an idle lease, then connect recognition directly with listen.
                    if (preparation && !send({ type: 'prepare', mode: mode() })) return;
                    if ((!preparation || preconnectActivated) && !send({ type: 'activate' })) return;
                }
                return onMessage(message, generation);
            },
            onLost: () => {
                if (generation !== epoch) return;
                if (!audio || audioOpening) void end(); else connectionLost();
            },
            onEnded: detail => { if (generation === epoch) { if (audio) notice(detail); void end(); } }
        });
        // Construction can fail synchronously and trigger cleanup before assignment.
        if (generation !== epoch) { connection.close(); return; }
        socket = connection;
        refreshStart();
    } catch (error) {
        if (generation !== epoch) return;
        if (!background || audio) startFailed(error);
        await end();
    } finally { if (generation === epoch) { preconnecting = false; refreshStart(); } }
}
function end(): Promise<void> {
    clearTimeout(prepareTimer); clearTimeout(idleTimer); prepareTimer = idleTimer = undefined;
    preconnecting = false; preconnectActivated = false; audioOpening = false; preparedMemory = null;
    if (ending) return ending;
    ++epoch;
    ++captureEpoch;
    ready = false; holding = false; spaceRecording = false; awaitingCommit = false; flushing = false;
    preRoll = []; speechFrames = 0; muted = false; turnId = null;
    const oldSession = sessionId, oldAudio = audio; sessionId = null; audio = null;
    socket?.close(); socket = null;
    visual?.setAnalyser(null); caption(''); setState('off');
    // Cleanup has a deadline; a dead network must not leave the talk control disabled forever.
    const cleanup = (async () => {
        try { await oldAudio?.close(); } catch { /* Tracks stop before AudioContext closes. */ }
        if (oldSession) await api(`/api/avatar/sessions/${oldSession}/end`, {}, 5000).catch(() => {});
    })();
    if (!oldAudio) {
        // Nothing was said without a microphone. An explicit start replaces this
        // session server-side, so only a new preparation waits for its end.
        const retired = retiring = cleanup.finally(() => { if (retiring === retired) retiring = null; });
        refreshStart(); return retired;
    }
    ending = cleanup.finally(() => {
        ending = null; refreshStart();
        if (oldSession) void refreshUsage(oldSession);
    });
    refreshStart(); return ending;
}
async function refreshUsage(id: string) {
    const generation = usageEpoch;
    try {
        for (let attempt = 0; attempt < 5 && generation === usageEpoch; attempt++) {
            const usage = await requestJson<Usage>(`/api/avatar/sessions/${id}/usage`, {}, 5000);
            if (generation !== usageEpoch) return;
            showUsage(usage);
            if (!usage.pending) break;
            await new Promise(resolve => setTimeout(resolve, 500));
        }
    } catch { /* The durable ledger is reconciled server-side even while offline. */ }
}
function startOver() {
    // Recovery can keep waiting for a session the server already discarded, for
    // example after mobile suspension. Remembered context carries into a new one.
    const ended = end();
    // end() resets capture synchronously; the press that started over is still a
    // push-to-talk hold, buffered from the new microphone exactly like a first press.
    beginCapture(); refreshStart();
    return (ending ? ended : Promise.resolve()).then(() => start());
}
function press(event?: Event) {
    if (mode() !== 'push-to-talk') return;
    activateConversation(event);
}
function toggleHandsFree(event?: Event) {
    if (mode() !== 'hands-free') return;
    activateConversation(event);
}
function activateConversation(event?: Event) {
    if (ending || changingQuiz || pageLeaving) return;
    const draft = el('practice-context').value.trim();
    if (draft !== practiceContext) {
        event?.preventDefault();
        if (memory.get(selection())) {
            // Resolve retention before opening a microphone. If a dialog is
            // needed, the learner starts recording with their next press.
            void chooseQuiz(draft); return;
        }
        practiceContext = draft; el('practice-context').value = draft; selectMemory();
        // Nothing has been said yet, so this press replaces the old context's session.
        if (audio || sessionId || preconnecting) { notice(); void startOver(); return; }
    }
    if (state === 'reconnecting') { event?.preventDefault(); notice(); void startOver(); return; }
    if (!audio && (preconnecting || sessionId)) { event?.preventDefault(); notice(); void activatePrepared(); return; }
    if (audioOpening || (!ready && !canStart())) return;
    event?.preventDefault(); notice(); clearTimeout(idleTimer);
    if (!ready) { beginCapture(); void start(); return; }
    if (mode() === 'hands-free') {
        const reply = state === 'speaking' || state === 'thinking';
        if (muted || state === 'error') {
            // During a reply, unpausing re-enables interruption; its idle starts listening.
            muted = false; audio?.mute(false);
            if (reply) setState(state); else listen();
        } else {
            // Pausing stops capture only; a reply that is already under way still plays.
            muted = true; audio?.mute(true);
            if (state === 'listening' || state === 'connecting') interrupt(); else setState(state);
        }
        return;
    }
    if (muted) { muted = false; audio?.mute(false); }
    if (holding) return;
    holding = true; awaitingCommit = false; preRoll = []; listen();
}
function commit() {
    awaitingCommit = false; if (send({ type: 'commit' })) setState('thinking');
}
async function release() {
    if (!holding) return;
    holding = false; awaitingCommit = true; flushing = true; refreshStart();
    const generation = epoch, capture = captureEpoch;
    const current = () => generation === epoch && capture === captureEpoch;
    try { await audio?.flush(); }
    catch {
        if (!current()) return;
        interrupt();
        if (ready) { setState('error'); notice(localize('Avatar.MicrophoneFailed', 'Microphone stopped responding. Please retry.')); }
    }
    finally { if (current()) flushing = false; }
    // A release during setup waits for Ready so the entire buffered utterance
    // reaches recognition, followed by its commit, even for a short button press.
    if (current() && ready && awaitingCommit && state === 'listening') commit();
}
async function chooseQuiz(nextPracticeContext = el('practice-context').value.trim()) {
    // A blur caused by disabling the field must not overwrite a pending draft.
    if (changingQuiz || pageLeaving || ending) return;
    const previous = memory.preferences();
    if (!audio && (!previous || !memory.get(previous))) {
        // Nothing was said; an unused preparation belongs to the old selection.
        if (sessionId || preconnecting) void end();
        practiceContext = nextPracticeContext; el('practice-context').value = practiceContext;
        selectMemory(); schedulePreparation(); return;
    }
    changingQuiz = true; refreshStart();
    try {
        if (previous && !await prepareConversationChange(previous)) {
            el('quiz').value = previous.quizId || '';
            el('practice-context').value = practiceContext; return;
        }
        if (!pageLeaving) {
            practiceContext = nextPracticeContext;
            el('practice-context').value = practiceContext;
            selectMemory();
        }
    } finally { changingQuiz = false; refreshStart(); schedulePreparation(); }
}
el('quiz').addEventListener('change', () => { void chooseQuiz(); });
el('practice-context').addEventListener('change', () => {
    const value = el('practice-context').value.trim();
    if (value !== practiceContext) void chooseQuiz(value);
});
el('hands-free').addEventListener('click', toggleHandsFree);
el('talk').addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    el('talk').setPointerCapture(event.pointerId); press(event);
});
el('talk').addEventListener('pointerup', release); el('talk').addEventListener('pointercancel', release);
el('talk').addEventListener('lostpointercapture', release);
el('talk').addEventListener('blur', release);
el('talk').addEventListener('contextmenu', event => event.preventDefault());
el('talk').addEventListener('keydown', event => {
    if (event.code === 'Enter') { event.preventDefault(); if (!event.repeat) press(event); }
});
el('talk').addEventListener('keyup', event => { if (event.code === 'Enter') { event.preventDefault(); void release(); } });
// Space controls recording even when Avatar settings or chat controls have focus.
// Text editing, dialogs and controls elsewhere keep their native behavior.
function isTypingSpace(event: KeyboardEvent) {
    const target = event.target as HTMLElement | null;
    if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey
        || target?.isContentEditable) return true;
    if (event.target === el('talk')) return false;
    if (target?.closest?.('textarea, input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]):not([type="reset"]), [contenteditable], [role="textbox"], dialog, [role="dialog"], [data-assistant-panel]')) return true;
    if (target?.closest?.('#avatar-settings, #avatar-settings-toggle, #avatar-dialogue, #avatar-controls')) return false;
    return !!target?.closest?.('button, input, textarea, select, a[href], summary, dialog, [role="dialog"], [data-assistant-panel], [contenteditable], [role="textbox"], [role="combobox"], [role="button"], [role="checkbox"], [role="radio"], [role="switch"], [role="slider"], [role="spinbutton"], [role="listbox"]');
}
document.addEventListener('keydown', event => {
    if (event.code !== 'Space' || pageLeaving) return;
    if (!spaceHeld && (event.defaultPrevented || isTypingSpace(event))) return;
    event.preventDefault(); event.stopPropagation();
    if (spaceHeld || event.repeat) return;
    spaceHeld = true;
    const handsFree = mode() === 'hands-free';
    if (el(handsFree ? 'hands-free' : 'talk').disabled) return;
    if (handsFree) toggleHandsFree();
    else {
        const wasHolding = holding;
        press(); spaceRecording = !wasHolding && holding;
    }
}, { capture: true });
document.addEventListener('keyup', event => {
    if (event.code !== 'Space' || (!spaceHeld && isTypingSpace(event))) return;
    event.preventDefault(); event.stopPropagation();
    const releaseHold = spaceHeld && spaceRecording;
    spaceHeld = false; spaceRecording = false;
    if (releaseHold) void release();
}, { capture: true });
function releaseKeyboard() { spaceHeld = false; spaceRecording = false; void release(); }
window.addEventListener('blur', releaseKeyboard);
document.querySelectorAll('input[name="avatar-mode"]').forEach(input => input.addEventListener('change', () => {
    spaceHeld = false; spaceRecording = false; holding = false;
    // A mode selection pauses capture; the matching button or Space starts it.
    if (audio) { muted = true; audio.mute(true); }
    if (ready) interrupt();
    else { ++captureEpoch; awaitingCommit = false; flushing = false; preRoll = []; }
    setState(state);
}));
window.addEventListener('pagehide', () => {
    spaceHeld = false; pageLeaving = true; ++modelEpoch; ++configEpoch; modelReady = false; characterLoading = false; config = null;
    pageCleanup = end().catch(() => {});
    visual?.dispose(); visual = null; refreshStart();
});
window.addEventListener('pageshow', async event => {
    if (!event.persisted) return;
    const generation = modelEpoch;
    await pageCleanup;
    if (generation !== modelEpoch) return;
    pageLeaving = false; el('character').value = characterId; refreshStart();
    void initialize(); void chooseCharacter();
});
// A tab switch pauses only the renderer. Keep voice alive, but finish a held
// push-to-talk utterance because its key/pointer release may happen in another tab.
document.addEventListener('visibilitychange', () => {
    if (document.hidden) { releaseKeyboard(); if (!audio && (sessionId || preconnecting)) void end(); }
});

async function initialize() {
    const generation = ++configEpoch;
    try {
        const next = await requestJson<AvatarConfig>('/api/avatar/config');
        if (pageLeaving || generation !== configEpoch) return;
        config = next;
        el('autosave').checked = !!config.autoSaveConversations;
        el('caption').lang = config.language || '';
        el('suggestion-text').lang = config.language || '';
        el('language').textContent = config.languageName
            ? localize('Avatar.Practicing', 'Practicing {0}', localize('LanguageName.' + config.languageName, config.languageName))
            : localize('Avatar.SelectLanguage', 'Choose a learning language in the sidebar.');
        const saved = memory.preferences();
        const selectedQuiz = saved?.language === config.language ? el('quiz').value || saved.quizId : '';
        el('quiz').replaceChildren(new Option(localize('Avatar.JustTalk', 'Just a conversation'), ''));
        for (const quiz of config.quizzes) el('quiz').add(new Option(quiz.name, quiz.id));
        el('quiz').value = config.quizzes.some(quiz => quiz.id === selectedQuiz) ? selectedQuiz || '' : '';
        selectMemory();
        if (!config.language) notice(localize('Avatar.SelectToStart', 'Choose a learning language in the sidebar to start a conversation.'));
        else if (!config.available) notice(localize('Avatar.Unavailable', 'Voice provider configuration is needed before conversations can start.'));
        refreshStart(); schedulePreparation();
    } catch (error) { if (!pageLeaving && generation === configEpoch) notice(errorMessage(error, localize('Avatar.RequestFailed', 'The voice request failed. Please retry.'))); }
}
el('character').value = characterId;
if (window.innerWidth <= 1100) toggleSettings(false);
void initialize();
void chooseCharacter();
