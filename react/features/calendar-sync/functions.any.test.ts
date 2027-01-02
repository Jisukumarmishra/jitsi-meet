import { expect, it, vi } from 'vitest';

vi.mock('./actions', () => ({ setCalendarEvents: (events: any) => events }));

import { _updateCalendarEntries } from './functions.any';

/**
 * Returns the meeting URL found in the description of a calendar event.
 *
 * @param {string} description - The description of the event.
 * @returns {string|undefined}
 */
function getMeetingURL(description: string) {
    const dispatch = vi.fn();
    const getState = () => ({ 'features/base/known-domains': [ 'meet.jit.si' ] });
    const now = Date.now();

    _updateCalendarEntries.call({ dispatch, getState } as any, [ {
        calendarId: 'calendar',
        description,
        endDate: new Date(now + 3600000).toISOString(),
        id: 'event',
        startDate: new Date(now).toISOString(),
        title: 'Sync'
    } ]);

    return dispatch.mock.calls[0][0][0].url;
}

it.each([
    [ 'Join at https://meet.jit.si/TeamSync.', 'https://meet.jit.si/TeamSync' ],
    [ 'Join us (https://meet.jit.si/TeamSync).', 'https://meet.jit.si/TeamSync' ],
    [ '(Join at https://meet.jit.si/TeamSync.)', 'https://meet.jit.si/TeamSync' ],
    [ 'Join at https://meet.jit.si/TeamSync...', 'https://meet.jit.si/TeamSync' ],
    [ '<a href="https://meet.jit.si/TeamSync">Join</a>', 'https://meet.jit.si/TeamSync' ],
    [ '<a href="https://meet.jit.si/TeamSync?jwt=a.b.c">Join</a>', 'https://meet.jit.si/TeamSync?jwt=a.b.c' ],
    [ '<a href="https://meet.jit.si/TeamSync#config.startSilent=true">Join</a>',
        'https://meet.jit.si/TeamSync#config.startSilent=true' ],
    [ 'https://meet.jit.si/my.team/Team.Sync now', 'https://meet.jit.si/my.team/Team.Sync' ]
])('finds the meeting URL in "%s"', (description, url) => {
    expect(getMeetingURL(description)).toBe(url);
});
