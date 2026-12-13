// Legacy practice links use case-insensitive query names and direction values.
export function isReversePractice(search: ConstructorParameters<typeof URLSearchParams>[0]) {
    for (const [key, value] of new URLSearchParams(search))
        if (key.toLowerCase() === 'practicedirection') return value.toLowerCase() === 'target-to-source';
    return false;
}

export function matchesSampleAnswer(
    cards: readonly { prompt: string; answer: string }[], prompt: string, value: string, locale: string
) {
    const normalize = (text: string) => text.trim().normalize('NFC').replace(/[‘’ʼ]/g, "'").toLocaleLowerCase(locale);
    const given = normalize(value);
    // The same prompt can have multiple translations, e.g. French "bonjour".
    return cards.some(card => card.prompt === prompt && normalize(card.answer) === given);
}
