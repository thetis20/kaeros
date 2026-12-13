import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import moment from 'moment';
import 'moment/locale/fr';
import { trackLabel } from '../../lib/trackLabel';

function RegieTrackPicker({ tracks, tags, playingIds, onStart, releasedBefore = null }) {
    const { t } = useTranslation();
    const [activeTag, setActiveTag] = useState('all');

    const [activeKind, setActiveKind] = useState('musique');
    const [showAll, setShowAll] = useState(false);

    useEffect(() => {
        setShowAll(false);
    }, [releasedBefore]);

    const dateFilter = releasedBefore && !showAll ? releasedBefore : null;
    const matching = tracks.filter((track) => {
        const kind = track.kind ?? 'musique';
        if (kind !== activeKind) return false;
        if (activeTag !== 'all' && !track.tags.includes(activeTag)) return false;
        if (dateFilter && kind === 'musique') return Boolean(track.datePremiereN1) && track.datePremiereN1 <= dateFilter;
        return true;
    });
    const filtered = dateFilter && activeKind === 'musique'
        ? [...matching].sort((a, b) => b.datePremiereN1.localeCompare(a.datePremiereN1))
        : matching;

    function resolveTag(id) {
        return tags.find((tag) => tag.id === id);
    }

    return (
        <div>
            <div className="tabs" role="group" aria-label="kind-filter">
                <button type="button" className={`btn btn-sm ${activeKind === 'musique' ? 'is-active' : ''}`} onClick={() => setActiveKind('musique')}>{t('musique.tabMusiques')}</button>
                <button type="button" className={`btn btn-sm ${activeKind === 'bruitage' ? 'is-active' : ''}`} onClick={() => setActiveKind('bruitage')}>{t('musique.tabBruitages')}</button>
            </div>
            <div className="tabs" role="group" aria-label="tag-filter">
                <button
                    type="button"
                    className={`btn btn-sm ${activeTag === 'all' ? 'is-active' : ''}`}
                    onClick={() => setActiveTag('all')}
                >{t('track.tag.all')}</button>
                {tags.map((tag) => (
                    <button
                        key={tag.id}
                        type="button"
                        className={`btn btn-sm ${activeTag === tag.id ? 'is-active' : ''}`}
                        onClick={() => setActiveTag(tag.id)}
                        style={{ background: `${tag.color}22`, color: tag.color }}
                    >{tag.name}</button>
                ))}
            </div>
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
                            <span className="dot" style={{background: resolveTag(track.tags[0])?.color}}/>
                            <span className="step-name">{trackLabel(track, t)}</span>
                            {track.tags.map((tagId) => {
                                const tag = resolveTag(tagId);
                                return tag ? <span key={tagId} className="pill" style={{ background: `${tag.color}22`, color: tag.color }}>{tag.name}</span> : null;
                            })}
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
