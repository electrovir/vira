import {assert, assertWrap, waitUntil} from '@augment-vir/assert';
import {awaitedForEach} from '@augment-vir/common';
import {describe, it, testWeb} from '@augment-vir/test';
import {waitForAnimationFrame} from '@augment-vir/web';
import {resetMouse, sendKeys, sendMouse} from '@web/test-runner-commands';
import {css, html, listen, nothing} from 'element-vir';
import {ViraModal} from './vira-modal.element.js';

async function renderModalWidth({isCapped}: Readonly<{isCapped: boolean}>) {
    const modal = await testWeb.render(html`
        <${ViraModal.assign({
            open: true,
            modalTitle: 'Title',
            modalSubtitle:
                'This subtitle is long enough that it would stretch the modal far past its width cap. '.repeat(
                    4,
                ),
        })}
            style=${isCapped
                ? css`
                      ${ViraModal.cssVars['vira-modal-max-width'].name}: 400px;
                  `
                : nothing}
        ></${ViraModal}>
    `);
    await waitForAnimationFrame();

    return assertWrap.isDefined(modal.shadowRoot?.querySelector('dialog')).getBoundingClientRect()
        .width;
}

type DismissalInputs = Readonly<Omit<typeof ViraModal.InputsType, 'open'>>;

async function setupDismissalTest(inputs: DismissalInputs) {
    const closeEvents: InstanceType<typeof ViraModal.events.modalClose>[] = [];

    const modal = await testWeb.render(html`
        <${ViraModal.assign({
            ...inputs,
            open: true,
        })}
            ${listen(ViraModal.events.modalClose, (event) => {
                closeEvents.push(event);
            })}
        >
            Content
        </${ViraModal}>
    `);
    assert.instanceOf(modal, ViraModal);
    const dialog = assertWrap.isDefined(modal.shadowRoot.querySelector('dialog'));
    await waitUntil.isTrue(() => dialog.open);

    return {
        modal,
        dialog,
        closeEvents,
    };
}

/**
 * Pressed twice because a dialog that only vetoes its `cancel` event still closes on repeated
 * presses in Chromium and Firefox.
 */
async function pressEscape() {
    await sendKeys({
        press: 'Escape',
    });
    await sendKeys({
        press: 'Escape',
    });
}

async function clickBackdrop() {
    try {
        await sendMouse({
            type: 'click',
            position: [
                5,
                5,
            ],
        });
    } finally {
        await resetMouse();
    }
}

/**
 * Leaves out `pagehide`: the test runner closes its own web socket on that event, which ends the
 * run with "browser disconnected".
 */
function dispatchGlobalCloseEvents() {
    [
        'pageshow',
        'popstate',
    ].forEach((eventName) => window.dispatchEvent(new Event(eventName)));
}

const lightDismissals = [
    pressEscape,
    clickBackdrop,
];

const allDismissals = [
    ...lightDismissals,
    dispatchGlobalCloseEvents,
];

async function testDismissals({
    inputs,
    dismissals,
    isBlocked,
}: Readonly<{
    inputs: DismissalInputs;
    dismissals: ReadonlyArray<() => Promise<void> | void>;
    isBlocked: boolean;
}>) {
    await awaitedForEach(dismissals, async (dismiss) => {
        const {dialog, closeEvents} = await setupDismissalTest(inputs);

        await dismiss();
        await waitForAnimationFrame();

        if (isBlocked) {
            assert.isTrue(dialog.open);
            assert.isEmpty(closeEvents);
        } else {
            assert.isLengthAtLeast(closeEvents, 1);
        }
    });
}

function findCloseButton(dialog: HTMLDialogElement) {
    return dialog.querySelector('.close');
}

describe(ViraModal.tagName, () => {
    it('caps its width with the max width css var', async () => {
        assert.isAtMost(
            await renderModalWidth({
                isCapped: true,
            }),
            400,
        );
    });

    it('grows past the cap without the css var', async () => {
        assert.isAbove(
            await renderModalWidth({
                isCapped: false,
            }),
            400,
        );
    });

    it('dispatches modalClose for every dismissal by default', async () => {
        await testDismissals({
            inputs: {},
            dismissals: allDismissals,
            isBlocked: false,
        });
    });

    it('dispatches modalClose when the close button is clicked', async () => {
        const {dialog, closeEvents} = await setupDismissalTest({
            blockLightDismissal: true,
        });

        await testWeb.click(assertWrap.isDefined(findCloseButton(dialog)));

        await waitUntil.isLengthExactly(1, () => closeEvents);
    });

    it('blocks only light dismissals with blockLightDismissal', async () => {
        await testDismissals({
            inputs: {
                blockLightDismissal: true,
            },
            dismissals: lightDismissals,
            isBlocked: true,
        });
        await testDismissals({
            inputs: {
                blockLightDismissal: true,
            },
            dismissals: [dispatchGlobalCloseEvents],
            isBlocked: false,
        });
    });

    it('blocks every dismissal with preventDismissal', async () => {
        await testDismissals({
            inputs: {
                preventDismissal: true,
            },
            dismissals: allDismissals,
            isBlocked: true,
        });
    });

    it('dispatches modalClose again once preventDismissal is turned off', async () => {
        const {modal, closeEvents} = await setupDismissalTest({
            preventDismissal: true,
        });

        modal.assignInputs({
            preventDismissal: false,
            open: true,
        });
        await waitForAnimationFrame();
        dispatchGlobalCloseEvents();

        assert.isLengthAtLeast(closeEvents, 1);
    });

    it('omits the close button with preventDismissal', async () => {
        const {dialog} = await setupDismissalTest({
            preventDismissal: true,
        });

        assert.isNull(findCloseButton(dialog));
    });

    it('closes without modalClose when open is set to false', async () => {
        const {modal, dialog, closeEvents} = await setupDismissalTest({
            preventDismissal: true,
        });

        modal.assignInputs({
            preventDismissal: true,
            open: false,
        });

        await waitUntil.isFalse(() => dialog.open);
        await waitForAnimationFrame();
        assert.isEmpty(closeEvents);
    });

    it('reopens a dialog that closes itself with preventDismissal', async () => {
        const {dialog, closeEvents} = await setupDismissalTest({
            preventDismissal: true,
        });

        dialog.close();
        assert.isFalse(dialog.open);

        await waitUntil.isTrue(() => dialog.open);
        assert.isEmpty(closeEvents);
    });
});
