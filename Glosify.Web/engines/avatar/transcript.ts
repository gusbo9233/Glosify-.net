import { text as localize } from '../shared/localization.js';
export function transcriptPresentation(status: { turnCount?: number; savedTurns?: number; transcriptId?: string | null; suppressed?: boolean } | null | undefined) {
    const count = status?.turnCount || 0;
    const saved = status?.savedTurns || 0;
    return {
        enabled: count > 0,
        label: status?.transcriptId ? localize('Avatar.Update', 'Update transcript') : localize('Avatar.Save', 'Save transcript'),
        message: count === 0 ? '' : status?.suppressed ? localize('Avatar.Suppressed', 'Automatic saving paused after deletion. Save to resume.')
            : saved >= count ? localize('Avatar.Saved', 'Transcript saved') : localize('Avatar.Unsaved', '{0} unsaved spoken turns', count - saved),
        href: status?.transcriptId ? `/Transcripts/${encodeURIComponent(status.transcriptId)}` : null,
    };
}
