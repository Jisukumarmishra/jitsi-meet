import MiddlewareRegistry from '../base/redux/MiddlewareRegistry';
import { showErrorNotification } from '../notifications/actions';
import { maybeNotifyRecordingStart, maybeNotifyRecordingStop } from '../recording/middleware';

import { TRANSCRIBER_LEFT } from './actionTypes';
import './subscriber';

/**
 * Implements the middleware of the feature transcribing.
 *
 * @param {Store} store - The redux store.
 * @returns {Function}
 */
MiddlewareRegistry.register(({ dispatch, getState }) => next => action => {
    const result = next(action);

    if (action.type === TRANSCRIBER_LEFT && action.abruptly) {
        dispatch(showErrorNotification({
            titleKey: 'transcribing.failed'
        }));
        maybeNotifyRecordingStart(dispatch, getState);
        maybeNotifyRecordingStop(dispatch, getState);
    }

    return result;
});
