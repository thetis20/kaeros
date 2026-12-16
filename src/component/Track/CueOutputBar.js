import { useId } from 'react';
import { useTranslation } from 'react-i18next';

function displayLabel(label) {
    return label.replace(/\s*\(Built-in\)\s*$/, '');
}

function CueOutputBar({ outputs = [], selectedId = null, defaultLabel = null, error = false, onSelect }) {
    const { t } = useTranslation();
    const selectId = useId();
    const hasOutputs = outputs.length > 0;
    if (!hasOutputs && !error) return null;
    const selectionKnown = outputs.some((output) => output.deviceId === selectedId);

    return (
        <div className="cue-bar">
            {hasOutputs && (
                <>
                    <label htmlFor={selectId}>{t('regie.cue.output')}</label>
                    <select
                        id={selectId}
                        value={selectionKnown ? selectedId : ''}
                        onChange={(event) => onSelect?.(event.target.value)}
                    >
                        {!selectionKnown && <option value="" disabled>{t('regie.cue.choose')}</option>}
                        {outputs.map((output) => (
                            <option key={output.deviceId} value={output.deviceId}>{displayLabel(output.label)}</option>
                        ))}
                    </select>
                    {defaultLabel && <span className="cue-bar-live">{t('regie.cue.live', { label: displayLabel(defaultLabel) })}</span>}
                </>
            )}
            {error && <span role="alert" className="cue-bar-error">{t('regie.cue.error')}</span>}
        </div>
    );
}

export default CueOutputBar;
