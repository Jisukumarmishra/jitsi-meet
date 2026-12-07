import { beforeEach, describe, expect, it, vi } from 'vitest';

import { notifyTokenAuthFailed } from './actions.web';

const mocks = vi.hoisted(() => {
    return {
        hangup: vi.fn(() => {
            return { type: 'HANGUP' };
        }),
        openLeaveReasonDialog: vi.fn()
    };
});

vi.mock('../../conference/actions.web', () => ({ openLeaveReasonDialog: mocks.openLeaveReasonDialog }));
vi.mock('../connection/actions.web', () => ({ hangup: mocks.hangup }));
vi.mock('../media/actions', () => ({ gumPending: vi.fn() }));
vi.mock('../tracks/actions.web', () => ({ createAndAddInitialAVTracks: vi.fn() }));
vi.mock('./actions.any', () => ({}));

describe('notifyTokenAuthFailed', () => {
    let closeDialog: () => void;
    let dispatched: Array<{ type: string; }>;

    /**
     * Dispatches an action, running it if it is a thunk.
     *
     * @param {Function|Object} action - The action.
     * @returns {any} What the thunk returns.
     */
    function dispatch(action: Function | { type: string; }): any {
        if (typeof action === 'function') {
            return action(dispatch);
        }

        dispatched.push(action);
    }

    beforeEach(() => {
        dispatched = [];
        mocks.hangup.mockClear();
        mocks.openLeaveReasonDialog.mockReset();
        mocks.openLeaveReasonDialog.mockImplementation(() => () => new Promise<void>(resolve => {
            closeDialog = resolve;
        }));
    });

    it('tells why the token was refused, then leaves the meeting once the dialog is closed', async () => {
        const done = dispatch(notifyTokenAuthFailed('Token is expired.'));

        expect(mocks.openLeaveReasonDialog).toHaveBeenCalledWith(
            'dialog.tokenAuthFailedWithReasons', { reason: 'Token is expired.' });

        await Promise.resolve();

        expect(dispatched).toEqual([]);

        closeDialog();
        await done;

        expect(mocks.hangup).toHaveBeenCalledWith();
        expect(dispatched).toEqual([ { type: 'HANGUP' } ]);
    });

    it('only says that joining is not allowed when the client cannot tell why', async () => {
        const done = dispatch(notifyTokenAuthFailed(''));

        expect(mocks.openLeaveReasonDialog).toHaveBeenCalledWith('dialog.tokenAuthFailed', { reason: '' });

        closeDialog();
        await done;

        expect(dispatched).toEqual([ { type: 'HANGUP' } ]);
    });
});
