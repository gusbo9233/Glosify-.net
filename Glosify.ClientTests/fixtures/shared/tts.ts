import { initializeSpeech } from './speech/controller.js';

window.GlosifyTts = initializeSpeech(async () => {
    const token = document.querySelector<HTMLInputElement>('[data-speech-token] input')?.value;
    if (!token) throw new Error('Missing token');
    return token;
});
