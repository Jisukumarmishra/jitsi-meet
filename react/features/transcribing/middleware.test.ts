// @vitest-environment happy-dom

import { AnyAction, Middleware, createStore } from 'redux';
import Thunk from 'redux-thunk';
import { describe, expect, it, vi } from 'vitest';

import { CONFERENCE_JOINED, UPDATE_CONFERENCE_METADATA } from '../base/conference/actionTypes';
import '../base/conference/reducer';
import { JitsiRecordingConstants } from '../base/lib-jitsi-meet';
import MiddlewareRegistry from '../base/redux/MiddlewareRegistry';
import ReducerRegistry from '../base/redux/ReducerRegistry';
import StateListenerRegistry from '../base/redux/StateListenerRegistry';
import { PLAY_SOUND } from '../base/sounds/actionTypes';
import { SHOW_NOTIFICATION } from '../notifications/actionTypes';
import { RECORDING_SESSION_UPDATED } from '../recording/actionTypes';
import { RECORDING_AND_TRANSCRIPTION_ON_SOUND_ID, RECORDING_ON_SOUND_ID } from '../recording/constants';
import '../recording/reducer';
import '../subtitles/reducer';

import { transcriberJoined, transcriberLeft } from './actions';
import './middleware';
import './reducer';

vi.mock('../analytics/functions', () => ({ sendAnalytics: vi.fn() }));
vi.mock('../base/i18n/i18next', () => ({ DEFAULT_LANGUAGE: 'en' }));
vi.mock('../base/conference/functions', () => ({
    getConferenceState: (state: Record<string, unknown>) => state['features/base/conference'],
    getCurrentConference: (state: Record<string, { conference?: object; }>) =>
        state['features/base/conference'].conference
}));
vi.mock('../base/lib-jitsi-meet', () => {
    const recording = {
        mode: { FILE: 'file', STREAM: 'stream' },
        status: { OFF: 'off', ON: 'on', PENDING: 'pending' }
    };

    return { default: { constants: { recording } }, JitsiRecordingConstants: recording };
});
vi.mock('../base/participants/actions', () => ({}));
vi.mock('../base/participants/functions', () => ({
    getLocalParticipant: () => undefined,
    getParticipantDisplayName: () => undefined,
    isLocalParticipantModerator: () => false
}));
vi.mock('../recording/components/Recording', () => ({}));
vi.mock('../recording/components/Recording/LocalRecordingManager', () => ({ default: {} }));
vi.mock('../recording/nudge', () => ({}));

const { mode, status } = JitsiRecordingConstants;

/**
 * Sets up the recording and transcription middleware on a joined participant's store.
 *
 * @returns {Object} The store and the notifications and sounds it dispatches.
 */
function createMeetingStore() {
    const actions: AnyAction[] = [];
    const observeActions: Middleware = () => next => action => {
        actions.push(action);

        return next(action);
    };
    const store = createStore(ReducerRegistry.combineReducers({
        'features/base/config': (state = {}) => state
    }), MiddlewareRegistry.applyMiddleware(Thunk, observeActions));

    StateListenerRegistry.subscribe(store);
    store.dispatch({ type: CONFERENCE_JOINED, conference: { isE2EESupported: () => false } });

    return {
        store,
        recordingNotices: () => actions.filter(action => action.type === SHOW_NOTIFICATION
            && action.props.descriptionKey?.startsWith('recording.on')).map(action => action.props.descriptionKey),
        recordingSounds: () => actions.filter(action => action.type === PLAY_SOUND
            && [ RECORDING_ON_SOUND_ID, RECORDING_AND_TRANSCRIPTION_ON_SOUND_ID ].includes(action.soundId))
            .map(action => action.soundId),
        transcriberErrors: () => actions.filter(action => action.type === SHOW_NOTIFICATION
            && action.props.titleKey === 'transcribing.failed')
    };
}

type MeetingStore = ReturnType<typeof createMeetingStore>['store'];

/**
 * Delivers a room metadata update from the participant requesting both services.
 *
 * @param {MeetingStore} store - The observing participant's store.
 * @param {boolean} requested - Whether recording and transcription are requested.
 * @returns {void}
 */
function updateRecordingRequest(store: MeetingStore, requested: boolean) {
    store.dispatch({
        type: UPDATE_CONFERENCE_METADATA,
        metadata: { recording: { isRecordingRequested: requested, isTranscribingEnabled: requested } }
    });
}

/**
 * Delivers a file recording session update.
 *
 * @param {MeetingStore} store - The observing participant's store.
 * @param {string} id - The recording session ID.
 * @param {string} sessionStatus - The recorder's status.
 * @param {string} [initiator] - The participant ID supplied by jicofo.
 * @returns {void}
 */
function updateFileRecording(store: MeetingStore, id: string, sessionStatus: string, initiator?: string) {
    store.dispatch({
        type: RECORDING_SESSION_UPDATED,
        sessionData: {
            id,
            initiator,
            mode: mode.FILE,
            status: sessionStatus
        }
    });
}

describe('recording and transcription start notifications', () => {
    it.each([
        { departure: 'before the recorder starts', recorderIsOn: false },
        { departure: 'before the recording initiator arrives', recorderIsOn: true }
    ])('announces only recording when the transcriber disconnects $departure', ({ recorderIsOn }) => {
        const { store, recordingNotices, recordingSounds, transcriberErrors } = createMeetingStore();

        updateRecordingRequest(store, true);
        store.dispatch(transcriberJoined('transcriber'));
        if (recorderIsOn) {
            updateFileRecording(store, 'file-session', status.ON);
        }
        store.dispatch(transcriberLeft('transcriber', true));

        expect(transcriberErrors()).toHaveLength(1);
        expect(recordingNotices()).toEqual([]);
        expect(recordingSounds()).toEqual([]);

        updateFileRecording(store, 'file-session', status.ON, 'moderator');

        expect(recordingNotices()).toEqual([ 'recording.on' ]);
        expect(recordingSounds()).toEqual([ RECORDING_ON_SOUND_ID ]);
        expect(store.getState()['features/recording'].startRecordingIntent).toBeNull();
    });

    it('waits for transcription again on the next combined start', () => {
        const { store, recordingNotices, recordingSounds } = createMeetingStore();

        updateRecordingRequest(store, true);
        store.dispatch(transcriberJoined('first-transcriber'));
        store.dispatch(transcriberLeft('first-transcriber', true));
        updateFileRecording(store, 'first-file-session', status.ON, 'moderator');
        updateRecordingRequest(store, false);
        updateFileRecording(store, 'first-file-session', status.OFF);

        const noticesAfterFirstSession = recordingNotices();
        const soundsAfterFirstSession = recordingSounds();

        updateRecordingRequest(store, true);
        updateFileRecording(store, 'second-file-session', status.ON, 'moderator');

        expect(recordingNotices()).toEqual(noticesAfterFirstSession);
        expect(recordingSounds()).toEqual(soundsAfterFirstSession);

        store.dispatch(transcriberJoined('second-transcriber'));

        expect(recordingNotices()).toEqual([ ...noticesAfterFirstSession, 'recording.onWithTranscription' ]);
        expect(recordingSounds()).toEqual([ ...soundsAfterFirstSession, RECORDING_AND_TRANSCRIPTION_ON_SOUND_ID ]);
    });
});
