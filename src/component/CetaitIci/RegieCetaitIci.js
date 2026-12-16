import { useTranslation } from 'react-i18next';
import moment from 'moment';
import 'moment/locale/fr';
import { MIN_DATE } from '../Hook/useHistoricalDay';
import { findTrackForHit } from '../../lib/trackMatch';
import CueButton from '../Track/CueButton';

function todayLocal() {
    return moment().format('YYYY-MM-DD');
}

function formatTemperature(value) {
    return value === null || value === undefined ? '—' : `${value} °C`;
}

function year(value) {
    return value ? String(value).slice(0, 4) : '—';
}

function RegieCetaitIci({ date, onDateChange, data, loading, error, status, tracks = [], playingIds = [], onPlayTrack, previewId = null, onTogglePreview }) {
    const { t } = useTranslation();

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
                >{playing ? t('regie.cetaitIci.enCours') : t('regie.cetaitIci.ecouter')}</button>
            </>
        );
    }

    function dayTitle(offset) {
        if (offset === 0) return t('regie.cetaitIci.sameDay');
        if (offset === 1) return t('regie.cetaitIci.dayBefore');
        return t('regie.cetaitIci.daysBefore', { count: offset });
    }

    const notImported = Boolean(status) && !status.imported;
    const manifest = status?.imported ? status.manifest : null;

    const films = manifest?.films;
    const cinema = data?.cinema ?? [];
    const musique = manifest?.musique;
    const actuel = data?.radio?.actuel ?? null;
    const precedents = data?.radio?.precedents ?? [];

    return (
        <div>
            {manifest && (
                <p style={{fontSize: 11, color: 'var(--text-muted)', margin: '0 0 8px'}}>
                    {t('regie.cetaitIci.coverage', {
                        debut: year(manifest.meteo?.debut),
                        fin: year(manifest.meteo?.fin),
                        evtDebut: year(manifest.evenements?.debut),
                        evtFin: year(manifest.evenements?.fin),
                    })}
                    {manifest.films && t('regie.cetaitIci.coverageFilms', {
                        debut: year(manifest.films.debut),
                        fin: year(manifest.films.fin),
                    })}
                    {manifest.musique && t('regie.cetaitIci.coverageMusique', {
                        debut: year(manifest.musique.debut),
                        fin: year(manifest.musique.fin),
                    })}
                </p>
            )}
            <label style={{display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12, fontSize: 13}}>
                <span>{t('regie.cetaitIci.date')}</span>
                <input
                    type="date"
                    value={date}
                    min={MIN_DATE}
                    max={todayLocal()}
                    onChange={(event) => onDateChange(event.target.value)}
                />
            </label>
            {notImported && <p className="screen-sub" style={{margin: 0}}>{t('regie.cetaitIci.notImported')}</p>}
            {!notImported && loading && <p className="screen-sub" style={{margin: 0}}>{t('regie.cetaitIci.loading')}</p>}
            {!notImported && error && <p className="screen-sub" role="alert" style={{margin: 0}}>{t('regie.cetaitIci.error')}</p>}
            {!notImported && !loading && !error && data && (
                <div>
                    <p style={{fontSize: 12, color: 'var(--text-secondary)', margin: '0 0 4px'}}>{t('regie.cetaitIci.weather')}</p>
                    {data.meteo ? (
                        <p style={{fontSize: 13, margin: '0 0 12px'}}>
                            {formatTemperature(data.meteo.tmin)} / {formatTemperature(data.meteo.tmax)}
                            {typeof data.meteo.precipitations === 'number' ? ` · ${data.meteo.precipitations} mm` : ''}
                            {data.meteo.resume ? ` — ${data.meteo.resume}` : ''}
                        </p>
                    ) : (
                        <p className="screen-sub" style={{margin: '0 0 12px'}}>{t('regie.cetaitIci.noWeather')}</p>
                    )}
                    <p style={{fontSize: 12, color: 'var(--text-secondary)', margin: '0 0 4px'}}>{t('regie.cetaitIci.events')}</p>
                    {data.jours.map((jour) => (
                        <div key={jour.date} style={{marginBottom: 10}}>
                            <p style={{fontSize: 13, fontWeight: 500, margin: '0 0 4px'}}>
                                {dayTitle(jour.offset)} — {moment(jour.date).locale('fr').format('dddd D MMMM YYYY')}
                            </p>
                            {jour.evenements.length === 0 ? (
                                <p className="screen-sub" style={{margin: 0}}>{t('regie.cetaitIci.noEvents')}</p>
                            ) : (
                                <div className="step-list">
                                    {jour.evenements.map((evenement, index) => (
                                        <div key={index} className="step-row">
                                            <span className="step-name">{evenement.texte}</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    ))}
                    {films && (
                        <div>
                            <p style={{fontSize: 12, color: 'var(--text-secondary)', margin: '0 0 4px'}}>{t('regie.cetaitIci.cinema')}</p>
                            {cinema.length === 0 ? (
                                <p className="screen-sub" style={{margin: 0}}>{t('regie.cetaitIci.noFilms')}</p>
                            ) : (
                                <div className="step-list">
                                    {cinema.map((film, index) => (
                                        <div key={index} className="step-row">
                                            <span className="step-name">
                                                <strong>{film.titre}</strong>
                                                {film.realisateurs ? ` — ${film.realisateurs}` : ''}
                                                {` · ${t('regie.cetaitIci.releasedOn', {date: moment(film.date).locale('fr').format('dddd D MMMM')})}`}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}
                    {musique && (
                        <div style={{marginTop: 12}}>
                            <p style={{fontSize: 12, color: 'var(--text-secondary)', margin: '0 0 4px'}}>{t('regie.cetaitIci.radio')}</p>
                            {!actuel ? (
                                <p className="screen-sub" style={{margin: 0}}>{t('regie.cetaitIci.noRadio')}</p>
                            ) : (
                                <div>
                                    <p style={{fontSize: 13, margin: '0 0 4px'}}>
                                        {t('regie.cetaitIci.numeroUn')} : {actuel.artiste} — <em>{actuel.titre}</em>
                                        {` · ${t('regie.cetaitIci.depuisSemaines', {count: actuel.semaines})}`}
                                        {listenButton(actuel)}
                                    </p>
                                    {precedents.length > 0 && (
                                        <p style={{fontSize: 13, margin: 0}}>
                                            {t('regie.cetaitIci.justeAvant')} : {precedents.map((morceau, index) => (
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
                    )}
                </div>
            )}
        </div>
    );
}

export default RegieCetaitIci;
