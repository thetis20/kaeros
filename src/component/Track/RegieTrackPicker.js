import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import moment from 'moment';
import 'moment/locale/fr';
import { trackLabel } from '../../lib/trackLabel';
import { usedTags } from '../../lib/usedTags';
import CueButton from './CueButton';

function RegieTrackPicker({ tracks, tags, playingIds, onStart, kind = 'musique', releasedBefore = null, previewId = null, onTogglePreview }) {
    const { t } = useTranslation();
    const [activeTag, setActiveTag] = useState('all');
    const [showAll, setShowAll] = useState(false);

    useEffect(() => {
        setShowAll(false);
    }, [releasedBefore]);

    const dateFilter = kind === 'musique' && releasedBefore && !showAll ? releasedBefore : null;
    const listed = tracks.filter((track) => {
        if ((track.kind ?? 'musique') !== kind) return false;
        if (dateFilter) return Boolean(track.datePremiereN1) && track.datePremiereN1 <= dateFilter;
        return true;
    });
    const visibleTags = usedTags(listed, tags);
    const effectiveTag = visibleTags.some((tag) => tag.id === activeTag) ? activeTag : 'all';
    const matching = listed.filter((track) => effectiveTag === 'all' || (track.tags ?? []).includes(effectiveTag));
    const filtered = dateFilter
        ? [...matching].sort((a, b) => b.datePremiereN1.localeCompare(a.datePremiereN1))
        : matching;

    function resolveTag(id) {
        return tags.find((tag) => tag.id === id);
    }

    return (
        <div>
            {visibleTags.length > 0 && (
                <div className="tabs" role="group" aria-label="tag-filter">
                    <button
                        type="button"
                        className={`btn btn-sm ${effectiveTag === 'all' ? 'is-active' : ''}`}
                        onClick={() => setActiveTag('all')}
                    >{t('track.tag.all')}</button>
                    {visibleTags.map((tag) => (
                        <button
                            key={tag.id}
                            type="button"
                            className={`btn btn-sm ${effectiveTag === tag.id ? 'is-active' : ''}`}
                            onClick={() => setActiveTag(tag.id)}
                            style={{ background: `${tag.color}22`, color: tag.color }}
                        >{tag.name}</button>
                    ))}
                </div>
            )}
            {dateFilter && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '8px 0' }}>
                    <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{t('track.releasedBefore', { date: moment(releasedBefore).locale('fr').format('D MMMM YYYY') })}</span>
                    <button type="button" className="btn btn-sm" onClick={() => setShowAll(true)}>{t('track.showAll')}</button>
                </div>
            )}
            <div className="step-list">
                {filtered.map((track) => {
                    const playing = playingIds.includes(track.id);
                    return (
                        <div key={track.id} className="step-row">
                            <span className="dot" style={{background: resolveTag((track.tags ?? [])[0])?.color}}/>
                            <span className="step-name">{trackLabel(track, t)}</span>
                            {(track.tags ?? []).map((tagId) => {
                                const tag = resolveTag(tagId);
                                return tag ? <span key={tagId} className="pill" style={{ background: `${tag.color}22`, color: tag.color }}>{tag.name}</span> : null;
                            })}
                            <CueButton track={track} previewId={previewId} onToggle={onTogglePreview}/>
                            <button
                                type="button"
                                className="btn btn-sm"
                                disabled={playing}
                                onClick={() => onStart(track)}
                            >{playing ? t('track.playing') : t('track.start')}</button>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

export default RegieTrackPicker;
