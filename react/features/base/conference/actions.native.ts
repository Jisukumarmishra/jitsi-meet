import { IStore } from '../../app/types';
import { showErrorNotification } from '../../notifications/actions';
import { setAudioMuted, setVideoMuted } from '../media/actions';
import { MEDIA_TYPE, MediaType, VIDEO_MUTISM_AUTHORITY } from '../media/constants';

export * from './actions.any';

/**
 * Tells the user that the server refused their token, e.g. because it expired or is not valid yet.
 *
 * @param {string} reason - Why the token is invalid, as far as the client can tell, or an empty string.
 * @returns {Function}
 */
export function notifyTokenAuthFailed(reason: string) {
    return showErrorNotification({
        descriptionKey: reason ? 'dialog.tokenAuthFailedWithReasons' : 'dialog.tokenAuthFailed',
        descriptionArguments: { reason },
        titleKey: 'dialog.tokenAuthFailedTitle'
    });
}

/**
 * Starts audio and/or video for the visitor.
 *
 * @param {Array<MediaType>} mediaTypes - The media types that need to be started.
 * @returns {Function}
 */
export function setupVisitorStartupMedia(mediaTypes: Array<MediaType>) {
    return (dispatch: IStore['dispatch']) => {
        if (!mediaTypes || !Array.isArray(mediaTypes)) {
            return;
        }

        mediaTypes.forEach(mediaType => {
            switch (mediaType) {
            case MEDIA_TYPE.AUDIO:
                dispatch(setAudioMuted(false, true));
                break;
            case MEDIA_TYPE.VIDEO:
                dispatch(setVideoMuted(false, VIDEO_MUTISM_AUTHORITY.USER, true));
            }
        });
    };
}
