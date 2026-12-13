// ADR 0002 keeps error as a fallback for older responses.
export function problemMessage(problem?: { detail?: string; title?: string; error?: string } | null) {
    return problem?.detail || problem?.title || problem?.error;
}

export function errorMessage(error: unknown, fallback: string): string {
    return error && typeof error === 'object' && 'message' in error && typeof error.message === 'string'
        ? error.message : fallback;
}

export function errorStatus(error: unknown): number | undefined {
    return error && typeof error === 'object' && 'status' in error && typeof error.status === 'number'
        ? error.status : undefined;
}
