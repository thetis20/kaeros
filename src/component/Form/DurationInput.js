import 'react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { joinMs, splitMs } from '../../lib/duration';

const PARTS = [
    { key: 'min', labelKey: 'duration.minutes', suffix: 'min', max: undefined, width: 64 },
    { key: 'sec', labelKey: 'duration.seconds', suffix: 's', max: 59, width: 56 },
    { key: 'ms', labelKey: 'duration.milliseconds', suffix: 'ms', max: 999, width: 72 },
];

function DurationInput({ value, onChange, name, label, invalid, inputRef, id }) {
    const { t } = useTranslation();
    const [parts, setParts] = useState(() => splitMs(value));

    // Keep the user's in-progress typing, but follow values set from outside
    // (e.g. the end offset prefilled with the media duration).
    useEffect(() => {
        const current = joinMs(parts);
        const incoming = value === undefined || value === null || value === '' ? '' : Number(value);
        if (current !== incoming) setParts(splitMs(value));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [value]);

    function handlePartChange(key, partValue) {
        const next = { ...parts, [key]: partValue };
        setParts(next);
        onChange(joinMs(next));
    }

    return (
        <div role="group" aria-label={label} id={id} className="duration-input" style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10 }}>
            {PARTS.map((part, index) => (
                <span key={part.key} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <input
                        type="number"
                        min="0"
                        max={part.max}
                        ref={index === 0 ? inputRef : undefined}
                        aria-label={t(part.labelKey)}
                        name={`${name}.${part.key}`}
                        className={invalid ? 'is-invalid' : ''}
                        style={{ width: part.width }}
                        value={parts[part.key]}
                        onChange={(e) => handlePartChange(part.key, e.target.value)}
                    />
                    <span>{part.suffix}</span>
                </span>
            ))}
        </div>
    );
}

export default DurationInput;
