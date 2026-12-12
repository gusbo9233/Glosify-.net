import { matchesSampleAnswer } from './practice.js';
export { isReversePractice } from './practice.js';

export function createPractice(cards: { Source: string; Target: string }[], locale = 'en') {
    let index = 0;
    let correct = 0;
    let answered = false;
    const answers = cards.map(card => ({ prompt: card.Source, answer: card.Target }));
    return {
        get current() { return cards[index]; },
        get index() { return index; },
        get correct() { return correct; },
        get done() { return index >= cards.length; },
        answer(value: string) {
            if (answered || index >= cards.length) return null;
            answered = true;
            const matches = matchesSampleAnswer(answers, cards[index].Source, value, locale);
            if (matches) correct++;
            return matches;
        },
        rate(known: boolean) {
            if (answered || index >= cards.length) return;
            answered = true;
            if (known) correct++;
        },
        next() { if (answered) { index++; answered = false; } },
        restart() { index = 0; correct = 0; answered = false; }
    };
}
