import { useTranslation } from 'react-i18next';
import { IconHeadphones } from '@tabler/icons-react';

function CueButton({ track, previewId, onToggle }) {
    const { t } = useTranslation();
    if (!onToggle) return null;
    const active = previewId === track.id;
    const label = active ? t('regie.cue.stop') : t('regie.cue.start');
    return (
        <button
            type="button"
            className={`btn btn-icon btn-sm ${active ? 'is-active' : ''}`}
            aria-label={label}
            title={label}
            aria-pressed={active}
            onClick={() => onToggle(track)}
        ><IconHeadphones size={16} aria-hidden="true"/></button>
    );
}

export default CueButton;
