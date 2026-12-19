import 'react';
import {useMemo, useState} from 'react';
import {useTranslation} from 'react-i18next';
import useWorkflows from '../Hook/useWorkflows';
import useSession from '../Hook/useSession';
import useAudios from '../Hook/useAudios';
import useTracks from '../Hook/useTracks';
import useTags from '../Hook/useTags';
import useHistoricalDay from '../Hook/useHistoricalDay';
import useHistoricalDataStatus from '../Hook/useHistoricalDataStatus';
import useNumberOneRuns from '../Hook/useNumberOneRuns';
import {withNumberOnes} from '../../lib/numberOnes';
import useAudioOutputs from '../Hook/useAudioOutputs';
import useCuePreview from '../Hook/useCuePreview';
import moment from 'moment';
import SessionController from '../Controller/SessionController';
import RegieLiveController from './RegieLiveController';
import RegieTrackPicker from '../Track/RegieTrackPicker';
import CueOutputBar from '../Track/CueOutputBar';
import RegieACetteDate from '../ACetteDate/RegieACetteDate';
import useDatedEvents from '../Hook/useDatedEvents';

const TABS = ['music', 'soundEffect', 'session', 'aCetteDate'];

function RegieSessionRow({workflow, onPlay, checkingId}) {
    const {t} = useTranslation();
    const checking = checkingId === workflow.id;

    return (
        <div className="step-row">
            <span className="step-name">{workflow.name}</span>
            <button type="button" className="btn btn-sm" onClick={() => onPlay(workflow)} disabled={checkingId !== null}>
                {checking ? t('mediaCheck.checking') : t('workflow.play')}
            </button>
        </div>
    );
}

function RegieScreen({onPlay, checkingId = null}) {
    const {t} = useTranslation();
    const workflows = useWorkflows();
    const session = useSession();
    const audios = useAudios();
    const rawTracks = useTracks();
    const numberOneRuns = useNumberOneRuns();
    const tracks = useMemo(() => withNumberOnes(rawTracks, numberOneRuns), [rawTracks, numberOneRuns]);
    const tags = useTags();
    const [activeTab, setActiveTab] = useState(session ? 'session' : 'music');
    const [selectedDate, setSelectedDate] = useState(() => moment().format('YYYY-MM-DD'));
    const [eventTag, setEventTag] = useState('all');
    const historicalDay = useHistoricalDay(selectedDate);
    const datedEvents = useDatedEvents(selectedDate);
    const historicalStatus = useHistoricalDataStatus();
    const {outputs, defaultLabel, selectedId, select, refresh} = useAudioOutputs();
    const cue = useCuePreview({outputs, selectedId, refresh});

    const playingIds = audios.map((audio) => audio.id);

    function startTrack(track) {
        if (cue.previewId === track.id) cue.stop();
        document.dispatchEvent(new CustomEvent('audio-play', {detail: track}));
    }

    function togglePreview(track) {
        // Remembering an auto-selected output matters: if macOS later makes it the
        // default, the preview must not move to the audience speakers.
        select(selectedId);
        cue.toggle(track);
    }

    const cueProps = {
        previewId: cue.previewId,
        onTogglePreview: selectedId === null ? undefined : togglePreview,
    };

    const cueBar = (
        <CueOutputBar
            outputs={outputs}
            selectedId={selectedId}
            defaultLabel={defaultLabel}
            error={cue.error}
            onSelect={select}
        />
    );

    return (
        <div className="content" style={{paddingTop: 12}}>
            <div className="panel-tabs" role="group" aria-label="regie-tabs">
                {TABS.map((tab) => (
                    <button
                        key={tab}
                        type="button"
                        className={`panel-tab ${activeTab === tab ? 'is-active' : ''}`}
                        aria-pressed={activeTab === tab}
                        onClick={() => setActiveTab(tab)}
                    >{t(`regie.tabs.${tab}`)}</button>
                ))}
            </div>

            {/* Panels stay mounted: SessionController owns the keyboard shortcuts, which must work from every tab. */}
            <div className="tab-panel" hidden={activeTab !== 'music'}>
                {activeTab === 'music' && cueBar}
                <RegieTrackPicker tracks={tracks} tags={tags} playingIds={playingIds} onStart={startTrack} releasedBefore={selectedDate !== moment().format('YYYY-MM-DD') ? selectedDate : null} {...cueProps}/>
            </div>

            <div className="tab-panel" hidden={activeTab !== 'soundEffect'}>
                {activeTab === 'soundEffect' && cueBar}
                <RegieTrackPicker kind="bruitage" tracks={tracks} tags={tags} playingIds={playingIds} onStart={startTrack} {...cueProps}/>
            </div>

            <div className="tab-panel" hidden={activeTab !== 'session'}>
                {session ? (
                    <div className="two-col">
                        <div>
                            <SessionController/>
                        </div>
                        <div className="card">
                            <RegieLiveController/>
                        </div>
                    </div>
                ) : (
                    <>
                        <p className="screen-sub" style={{margin: '0 0 12px'}}>{t('regie.empty.title')}</p>
                        <div className="step-list">
                            {workflows.map((workflow) => (
                                <RegieSessionRow key={workflow.id} workflow={workflow} onPlay={onPlay} checkingId={checkingId}/>
                            ))}
                        </div>
                    </>
                )}
            </div>

            <div className="tab-panel" hidden={activeTab !== 'aCetteDate'}>
                {activeTab === 'aCetteDate' && cueBar}
                {activeTab === 'aCetteDate' && (
                    <RegieACetteDate
                        date={selectedDate}
                        onDateChange={setSelectedDate}
                        data={historicalDay.data}
                        loading={historicalDay.loading}
                        error={historicalDay.error}
                        events={datedEvents}
                        status={historicalStatus}
                        initialTag={eventTag}
                        onTagChange={setEventTag}
                        tracks={tracks}
                        playingIds={playingIds}
                        onPlayTrack={startTrack}
                        {...cueProps}
                    />
                )}
            </div>
        </div>
    );
}

export default RegieScreen;
