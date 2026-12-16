import { useTranslation } from 'react-i18next';
import { findTrackForHit } from '../../lib/trackMatch';
import CueButton from '../Track/CueButton';

function RadioSummary({ radio, tracks = [], playingIds = [], onPlayTrack, previewId = null, onTogglePreview }) {
    const { t } = useTranslation();
    const actuel = radio?.actuel ?? null;
    const precedents = radio?.precedents ?? [];

    function listenButton(hit) {
        const track = findTrackForHit(tracks, hit);
        if (!track) return null;
        const playing = playingIds.includes(track.id);
        return (
            <>
                <span style={{ marginLeft: 6 }}>
                    <CueButton track={track} previewId={previewId} onToggle={onTogglePreview}/>
                </span>
                <button
                    type="button"
                    className="btn btn-sm"
                    style={{ marginLeft: 6 }}
                    disabled={playing}
                    onClick={() => onPlayTrack?.(track)}
                >{playing ? t('regie.aCetteDate.radio.playing') : t('regie.aCetteDate.radio.listen')}</button>
            </>
        );
    }

    return (
        <div style={{marginTop: 12}}>
            <p style={{fontSize: 12, color: 'var(--text-secondary)', margin: '0 0 4px'}}>{t('regie.aCetteDate.radio.title')}</p>
            {!actuel ? (
                <p className="screen-sub" style={{margin: 0}}>{t('regie.aCetteDate.radio.empty')}</p>
            ) : (
                <div>
                    <p style={{fontSize: 13, margin: '0 0 4px'}}>
                        {t('regie.aCetteDate.radio.numeroUn')} : {actuel.artiste} — <em>{actuel.titre}</em>
                        {` · ${t('regie.aCetteDate.radio.depuisSemaines', {count: actuel.semaines})}`}
                        {listenButton(actuel)}
                    </p>
                    {precedents.length > 0 && (
                        <p style={{fontSize: 13, margin: 0}}>
                            {t('regie.aCetteDate.radio.justeAvant')} : {precedents.map((morceau, index) => (
                                <span key={index}>
                                    {index > 0 && ', '}
                                    {morceau.artiste} — <em>{morceau.titre}</em>
                                    {listenButton(morceau)}
                                </span>
                            ))}
                        </p>
                    )}
                </div>
            )}
        </div>
    );
}

export default RadioSummary;
