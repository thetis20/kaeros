import { useState } from 'react';
import { useTranslation } from 'react-i18next';

const normalize = (value) => String(value ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

function trackLabel(track) {
    return track.artiste && track.titre ? `${track.artiste} — ${track.titre}` : track.name;
}

function TrackSelect({ id, tracks, value, onChange }) {
    const { t } = useTranslation();
    const [query, setQuery] = useState('');
    const [open, setOpen] = useState(false);

    const musiques = tracks.filter((track) => (track.kind ?? 'musique') === 'musique');
    const selected = value == null ? null : musiques.find((track) => track.id === value) ?? null;
    const words = normalize(query).split(/\s+/).filter(Boolean);
    const matches = musiques
        .map((track) => ({ track, label: trackLabel(track) }))
        .filter(({ track }) => {
            const haystack = normalize(`${track.artiste ?? ''} ${track.titre ?? ''} ${track.name ?? ''}`);
            return words.every((word) => haystack.includes(word));
        })
        .sort((a, b) => a.label.localeCompare(b.label));

    function select(track) {
        onChange(track);
        setQuery('');
        setOpen(false);
    }

    return (
        <div className="tag-multiselect">
            <div className="tag-multiselect-chips">
                {selected ? (
                    <span className="pill pill-removable">
                        {trackLabel(selected)}
                        <button
                            type="button"
                            aria-label={t('radioScreen.trackSelect.remove', { name: trackLabel(selected) })}
                            onClick={() => onChange(null)}
                        >×</button>
                    </span>
                ) : (
                    <input
                        id={id}
                        type="text"
                        className="tag-multiselect-input"
                        placeholder={t('radioScreen.trackSelect.placeholder')}
                        value={query}
                        onFocus={() => setOpen(true)}
                        onBlur={() => setTimeout(() => setOpen(false), 150)}
                        onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
                        onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault(); }}
                    />
                )}
            </div>
            {!selected && open && (
                <div className="tag-multiselect-dropdown">
                    {matches.map(({ track, label }) => (
                        <button
                            type="button"
                            key={track.id}
                            className="tag-multiselect-option"
                            onMouseDown={() => select(track)}
                        >{label}</button>
                    ))}
                    {matches.length === 0 && <p className="screen-sub" style={{ padding: '6px 10px', margin: 0 }}>{t('radioScreen.trackSelect.empty')}</p>}
                </div>
            )}
        </div>
    );
}

export default TrackSelect;
