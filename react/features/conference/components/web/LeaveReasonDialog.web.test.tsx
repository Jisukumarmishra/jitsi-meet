// @vitest-environment jsdom

import i18next from 'i18next';
import React from 'react';
import { flushSync } from 'react-dom';
import { Root, createRoot } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { afterEach, describe, expect, it, vi } from 'vitest';

import MAIN from '../../../../../lang/main.json';

import LeaveReasonDialog from './LeaveReasonDialog.web';

vi.mock('tss-react/mui', () => ({ makeStyles: () => () => () => ({ classes: {} }) }));
vi.mock('../../../base/ui/components/web/Dialog', () => ({
    default: ({ children }: { children?: unknown; }) => children
}));

let root: Root | undefined;

/**
 * Renders the dialog with the English translations of the app.
 *
 * @param {Object} props - The title and its arguments.
 * @returns {Promise<HTMLElement>} The element the dialog is rendered in.
 */
async function renderDialog(props: { title?: string; titleArguments?: Record<string, string>; }) {
    const i18n = i18next.createInstance();

    // The same separators and interpolation as the app, see base/i18n/i18next.ts.
    await i18n.init({
        defaultNS: 'main',
        interpolation: {
            escapeValue: false
        },
        lng: 'en',
        ns: [ 'main' ],
        resources: {
            en: {
                main: MAIN
            }
        }
    });

    const container = document.createElement('div');

    root = createRoot(container);
    flushSync(() => root?.render(
        <I18nextProvider i18n = { i18n }>
            <LeaveReasonDialog
                onClose = { vi.fn() }
                { ...props } />
        </I18nextProvider>
    ));

    return container;
}

afterEach(() => {
    root?.unmount();
    root = undefined;
});

describe('LeaveReasonDialog', () => {
    it('translates a title with arguments once, keeping the text before its colon', async () => {
        const container = await renderDialog({
            title: 'dialog.tokenAuthFailedWithReasons',
            titleArguments: { reason: 'Token is expired.' }
        });

        expect(container.textContent)
            .toBe('Sorry, you\'re not allowed to join this call. Possible reasons: Token is expired.');
    });

    it('still translates a title without arguments', async () => {
        const container = await renderDialog({ title: 'dialog.kickSystemTitle' });

        expect(container.textContent).toBe(MAIN.dialog.kickSystemTitle);
    });
});
