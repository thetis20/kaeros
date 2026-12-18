import 'react';
import { useEffect, useState } from 'react';
import { formatTimecode, parseTimecode } from '../../lib/duration';

function normalize(value) {
    return value === undefined || value === null || value === '' ? '' : Number(value);
}

function DurationInput({ value, onChange, name, label, invalid, inputRef, id, disabled }) {
    const [text, setText] = useState(() => formatTimecode(value));

    // Keep the user's in-progress typing, but follow values set from outside
    // (e.g. the end offset prefilled with the media duration).
    useEffect(() => {
        if (parseTimecode(text) !== normalize(value)) setText(formatTimecode(value));
    }, [value]);

    function handleChange(e) {
        const next = e.target.value;
        setText(next);
        const parsed = parseTimecode(next);
        if (parsed !== null) onChange(parsed);
    }

    function reformat() {
        setText(formatTimecode(value));
    }

    function handleKeyDown(e) {
        if (e.key === 'Enter') {
            e.preventDefault();
            reformat();
        }
    }

    const textInvalid = parseTimecode(text) === null;

    return (
        <input
            type="text"
            inputMode="decimal"
            id={id}
            ref={inputRef}
            name={name}
            aria-label={label}
            placeholder="00:00.000"
            autoComplete="off"
            disabled={disabled}
            className={`duration-input${invalid || textInvalid ? ' is-invalid' : ''}`}
            style={{ width: 110, fontVariantNumeric: 'tabular-nums' }}
            value={text}
            onChange={handleChange}
            onBlur={reformat}
            onKeyDown={handleKeyDown}
        />
    );
}

export default DurationInput;
