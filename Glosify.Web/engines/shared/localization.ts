declare global { interface Window { glosifyText: ReturnType<typeof createTextFormatter>; } }

export function createTextFormatter(serialized?: string) {
    let dictionary: Record<string, unknown> = {};
    try {
        const parsed: unknown = JSON.parse(serialized || '{}');
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) dictionary = parsed as Record<string, unknown>;
    } catch { /* Use the caller's fallback if localization data is unavailable. */ }

    return (key: string, fallback = '', ...values: unknown[]): string => {
        const localized = Object.hasOwn(dictionary, key) ? dictionary[key] : undefined;
        const template = typeof localized === 'string' && localized ? localized : fallback || key;
        return template.replace(/\{(\d+)\}/g, (placeholder, index) =>
            Number(index) < values.length ? String(values[Number(index)]) : placeholder);
    };
}

// Standalone audio and scene modules also run before hydration or in a worker.
const fallbackText = createTextFormatter();
export const text = (key: string, fallback: string, ...values: unknown[]) =>
    (typeof window !== 'undefined' && window.glosifyText || fallbackText)(key, fallback, ...values);
