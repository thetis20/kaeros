import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import moment from 'moment';
import 'moment/locale/fr';
import { MIN_DATE } from '../Hook/useHistoricalDay';
import { saintOfDay } from '../../lib/saints';
import { DEFAULT_EVENT_TAGS, eventTagColor } from '../../lib/eventTags';
import WeatherSummary from './WeatherSummary';
import RadioSummary from './RadioSummary';

const GROUPS = ['enCours', 'bientot', 'avant'];

function todayLocal() {
    return moment().format('YYYY-MM-DD');
}

function parseDate(value) {
    const parsed = moment(value ?? '', 'YYYY-MM-DD', true);
    return parsed.isValid() ? parsed.locale('fr') : null;
}

function capitalize(text) {
    return text.charAt(0).toUpperCase() + text.slice(1);
}

function formatDay(value, viewedYear) {
    const parsed = parseDate(value);
    if (!parsed) return '';
    return parsed.format(String(parsed.year()) === viewedYear ? 'D MMMM' : 'D MMMM YYYY');
}

function formatTime(time) {
    return time ? time.replace(':', 'h') : '';
}

function withTime(day, time) {
    return time ? `${day} ${formatTime(time)}` : day;
}

function orderTags(names) {
    const known = DEFAULT_EVENT_TAGS.filter((name) => names.has(name));
    const others = [...names].filter((name) => !DEFAULT_EVENT_TAGS.includes(name)).sort((a, b) => a.localeCompare(b, 'fr'));
    return [...known, ...others];
}

function RegieACetteDate({ date, onDateChange, data, loading, error, events, status, tracks = [], playingIds = [], onPlayTrack, previewId = null, onTogglePreview, initialTag = 'all', onTagChange }) {
    const { t } = useTranslation();
    const [activeTag, setActiveTag] = useState(initialTag);

    function selectTag(tag) {
        setActiveTag(tag);
        onTagChange?.(tag);
    }

    const parsed = parseDate(date);
    const viewedYear = parsed ? String(parsed.year()) : '';
    const notImported = Boolean(status) && !status.imported;
    const manifest = status?.imported ? status.manifest : null;
    const showDay = !notImported && !loading && !error && data;

    const groups = GROUPS.map((group) => ({ group, items: events?.data?.[group] ?? [] }));
    const presentTags = new Set(groups.flatMap(({ items }) => items.flatMap((item) => item.tags ?? [])));
    const visibleTags = orderTags(presentTags);
    const effectiveTag = visibleTags.includes(activeTag) ? activeTag : 'all';
    const filtered = groups.map(({ group, items }) => ({
        group,
        items: effectiveTag === 'all' ? items : items.filter((item) => (item.tags ?? []).includes(effectiveTag)),
    }));
    const hasAny = filtered.some(({ items }) => items.length > 0);

    function whenLabel(item) {
        const debut = withTime(formatDay(item.debut, viewedYear), item.heureDebut);
        if (item.fin && item.fin !== item.debut) {
            const fin = withTime(formatDay(item.fin, viewedYear), item.heureFin);
            return t('regie.aCetteDate.period', { debut, fin });
        }
        if (item.debut === date) return formatTime(item.heureDebut);
        return t('regie.aCetteDate.onDate', { date: debut });
    }

    function distanceLabel(group, item) {
        if (group === 'bientot') return t('regie.aCetteDate.inDays', { count: item.jours });
        if (group === 'avant') return t('regie.aCetteDate.daysAgo', { count: item.jours });
        return null;
    }

    function renderRow(group, item) {
        const parts = [whenLabel(item), distanceLabel(group, item)].filter(Boolean);
        return (
            <div key={item.id} className="step-row">
                <span className="step-name">
                    <strong>{item.titre}</strong>
                    {item.description ? ` — ${item.description}` : ''}
                    {parts.length > 0 && ` · ${parts.join(' · ')}`}
                </span>
                {(item.tags ?? []).map((tag) => (
                    <span key={tag} className="pill" style={{ background: `${eventTagColor(tag)}22`, color: eventTagColor(tag) }}>{tag}</span>
                ))}
            </div>
        );
    }

    return (
        <div>
            <label style={{display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12, fontSize: 13}}>
                <span>{t('regie.aCetteDate.date')}</span>
                <input
                    type="date"
                    value={date}
                    min={MIN_DATE}
                    max={todayLocal()}
                    onChange={(event) => onDateChange(event.target.value)}
                />
            </label>
            {parsed && (
                <>
                    <p style={{fontSize: 14, fontWeight: 500, margin: '0 0 2px'}}>{capitalize(parsed.format('dddd D MMMM YYYY'))}</p>
                    {saintOfDay(date) && <p style={{fontSize: 13, margin: '0 0 12px', color: 'var(--text-secondary)'}}>{saintOfDay(date)}</p>}
                </>
            )}
            {!notImported && loading && <p className="screen-sub" style={{margin: 0}}>{t('regie.aCetteDate.loading')}</p>}
            {!notImported && error && <p className="screen-sub" role="alert" style={{margin: 0}}>{t('regie.aCetteDate.dayError')}</p>}
            {showDay && <WeatherSummary meteo={data.meteo}/>}
            {showDay && manifest?.musique && (
                <RadioSummary
                    radio={data.radio}
                    tracks={tracks}
                    playingIds={playingIds}
                    onPlayTrack={onPlayTrack}
                    previewId={previewId}
                    onTogglePreview={onTogglePreview}
                />
            )}
            {events?.loading && <p className="screen-sub" style={{margin: '12px 0 0'}}>{t('regie.aCetteDate.loading')}</p>}
            {events?.error && <p className="screen-sub" role="alert" style={{margin: '12px 0 0'}}>{t('regie.aCetteDate.error')}</p>}
            {events && !events.loading && !events.error && events.data && (
                <div style={{marginTop: 12}}>
                    {visibleTags.length > 0 && (
                        <div className="tabs" role="group" aria-label={t('regie.aCetteDate.filter')} style={{marginBottom: 8}}>
                            <button
                                type="button"
                                className={`btn btn-sm ${effectiveTag === 'all' ? 'is-active' : ''}`}
                                onClick={() => selectTag('all')}
                            >{t('regie.aCetteDate.all')}</button>
                            {visibleTags.map((tag) => (
                                <button
                                    key={tag}
                                    type="button"
                                    className={`btn btn-sm ${effectiveTag === tag ? 'is-active' : ''}`}
                                    onClick={() => selectTag(tag)}
                                    style={{ background: `${eventTagColor(tag)}22`, color: eventTagColor(tag) }}
                                >{tag}</button>
                            ))}
                        </div>
                    )}
                    {!hasAny && <p className="screen-sub" style={{margin: 0}}>{t('regie.aCetteDate.noEvents')}</p>}
                    {filtered.map(({ group, items }) => items.length > 0 && (
                        <div key={group} style={{marginBottom: 10}}>
                            <p style={{fontSize: 12, color: 'var(--text-secondary)', margin: '0 0 4px'}}>{t(`regie.aCetteDate.${group}`)}</p>
                            <div className="step-list">
                                {items.map((item) => renderRow(group, item))}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

export default RegieACetteDate;
