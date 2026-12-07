import { IStore } from '../../app/types';
import { openLeaveReasonDialog } from '../../conference/actions.web';
import { hangup } from '../connection/actions.web';
import { gumPending } from '../media/actions';
import { MEDIA_TYPE, MediaType } from '../media/constants';
import { IGUMPendingState } from '../media/types';
import { createAndAddInitialAVTracks } from '../tracks/actions.web';

export * from './actions.any';

/**
 * Tells the user that the server refused their token, e.g. because it expired or is not valid yet, and leaves the
 * meeting: nothing on the page can recover from that, so, like when kicked, the user is not left on a meeting that
 * never starts.
 *
 * @param {string} reason - Why the token is invalid, as far as the client can tell, or an empty string.
 * @returns {Function}
 */
export function notifyTokenAuthFailed(reason: string) {
    return async (dispatch: IStore['dispatch']) => {
        await dispatch(openLeaveReasonDialog(
            reason ? 'dialog.tokenAuthFailedWithReasons' : 'dialog.tokenAuthFailed',
            { reason }));

        dispatch(hangup());
    };
}

/**
 * Starts audio and/or video for the visitor.
 *
 * @param {Array<MediaType>} media - The media types that need to be started.
 * @returns {Function}
 */
export function setupVisitorStartupMedia(media: Array<MediaType>) {
    return (dispatch: IStore['dispatch']) => {
        // Clear the gum pending state in case we have set it to pending since we are starting the
        // conference without tracks.
        dispatch(gumPending([ MEDIA_TYPE.AUDIO, MEDIA_TYPE.VIDEO ], IGUMPendingState.NONE));

        if (media && Array.isArray(media) && media.length > 0) {
            dispatch(createAndAddInitialAVTracks(media));
        }
    };
}
