import {assert, assertWrap, waitUntil} from '@augment-vir/assert';
import {wait} from '@augment-vir/common';
import {describe, it, testWeb} from '@augment-vir/test';
import {waitForAnimationFrame} from '@augment-vir/web';
import {sendMouse, setViewport} from '@web/test-runner-commands';
import {css, defineElement, html, type CSSResult, type HtmlInterpolation} from 'element-vir';
import {ViraTooltip} from '../elements/popover/vira-tooltip.element.js';
import {PopoverTrigger} from '../util/popover-manager.js';
import {tooltip, type TooltipOptions} from './tooltip.directive.js';

/** Puts the anchor inside a shadow root so that the tooltip must pick up that shadow root's styles. */
const TooltipTestHost = defineElement<{
    anchorStyle: CSSResult;
    content: HtmlInterpolation;
    options?: TooltipOptions | undefined;
}>()({
    tagName: 'tooltip-test-host',
    styles: css`
        .anchor {
            position: fixed;
            width: 20px;
            height: 20px;
        }

        b {
            color: rgb(255, 0, 0);
        }
    `,
    render({inputs}) {
        return html`
            <span
                class="anchor"
                style=${inputs.anchorStyle}
                ${tooltip(inputs.content, inputs.options)}
            ></span>
        `;
    },
});

async function setupTooltipTest(
    anchorStyle: CSSResult,
    content: HtmlInterpolation = 'Tooltip text',
    options?: TooltipOptions,
) {
    const host = assertWrap.instanceOf(
        await testWeb.render(html`
            <${TooltipTestHost.assign({
                anchorStyle,
                content,
                options,
            })}></${TooltipTestHost}>
        `),
        TooltipTestHost,
    );
    const anchor = assertWrap.instanceOf(host.shadowRoot.querySelector('.anchor'), HTMLElement);

    function findTooltip() {
        return host.shadowRoot.querySelector(ViraTooltip.tagName) || undefined;
    }

    function getCaretRect(caretClass: string) {
        return assertWrap
            .isDefined(findTooltip()?.shadowRoot?.querySelector(`.${caretClass}`))
            .getBoundingClientRect();
    }

    function findOpenTooltip() {
        const tooltipElement = findTooltip();
        return tooltipElement?.matches(':popover-open') ? tooltipElement : undefined;
    }

    return {
        host,
        anchor,
        findTooltip,
        findOpenTooltip,
        async hover(this: void) {
            await testWeb.moveMouseTo(anchor);
            await waitUntil.isDefined(findOpenTooltip, {
                timeout: {
                    seconds: 2,
                },
            });
            await waitForAnimationFrame(2);

            return {
                popoverRect: assertWrap.isDefined(findOpenTooltip()).getBoundingClientRect(),
                anchorRect: anchor.getBoundingClientRect(),
                caretDownRect: getCaretRect('caret-down'),
                caretUpRect: getCaretRect('caret-up'),
                caretLeftRect: getCaretRect('caret-left'),
                caretRightRect: getCaretRect('caret-right'),
            };
        },
    };
}

/**
 * Opens a tooltip in a narrow viewport and asserts that all of it is on screen. Keep the anchor off
 * center, because a tooltip centered on the middle of the viewport fits without any fallback.
 */
async function assertFitsNarrowViewport(anchorStyle: CSSResult, options?: TooltipOptions) {
    const originalViewport = {
        width: window.innerWidth,
        height: window.innerHeight,
    };

    try {
        await setViewport({
            width: 320,
            height: originalViewport.height,
        });
        const {hover} = await setupTooltipTest(
            anchorStyle,
            'A tooltip with enough text to wrap onto several lines, so that it always reaches its maximum width.',
            options,
        );
        const {popoverRect, anchorRect} = await hover();

        assert.isAtLeast(popoverRect.left, 0);
        assert.isAtLeast(popoverRect.top, 0);
        assert.isAtMost(popoverRect.right, document.documentElement.clientWidth);
        assert.isAtMost(popoverRect.bottom, window.innerHeight);

        return {
            popoverRect,
            anchorRect,
        };
    } finally {
        await setViewport(originalViewport);
    }
}

describe('tooltip', () => {
    it('stays on screen above an anchor in a narrow viewport', async () => {
        const {popoverRect, anchorRect} = await assertFitsNarrowViewport(css`
            top: 200px;
            left: 100px;
        `);

        assert.isAtMost(popoverRect.bottom, anchorRect.top);
    });

    it('stays on screen below an anchor at the top of a narrow viewport', async () => {
        const {popoverRect, anchorRect} = await assertFitsNarrowViewport(css`
            top: 5px;
            left: 100px;
        `);

        assert.isAtLeast(popoverRect.top, anchorRect.bottom);
    });

    it('moves a horizontal tooltip above its anchor in a narrow viewport', async () => {
        const {popoverRect, anchorRect} = await assertFitsNarrowViewport(
            css`
                top: 200px;
                left: 100px;
            `,
            {
                horizontal: true,
            },
        );

        assert.isAtMost(popoverRect.bottom, anchorRect.top);
    });

    it('moves a horizontal tooltip below an anchor at the top of a narrow viewport', async () => {
        const {popoverRect, anchorRect} = await assertFitsNarrowViewport(
            css`
                top: 5px;
                left: 100px;
            `,
            {
                horizontal: true,
            },
        );

        assert.isAtLeast(popoverRect.top, anchorRect.bottom);
    });

    it('keeps a tall horizontal tooltip on screen when only the right side has room', async () => {
        const {hover} = await setupTooltipTest(
            css`
                top: 35vh;
                left: 5px;
            `,
            html`
                <div
                    style=${css`
                        height: 80vh;
                    `}
                >
                    Tall
                </div>
            `,
            {
                horizontal: true,
            },
        );

        const {popoverRect, anchorRect} = await hover();

        assert.isAtLeast(popoverRect.left, anchorRect.right);
        assert.isAtLeast(popoverRect.top, 0);
        assert.isAtMost(popoverRect.bottom, window.innerHeight);
    });

    it('does not inherit text alignment from around its anchor', async () => {
        const {host, hover, findTooltip} = await setupTooltipTest(css`
            top: 200px;
            left: 200px;
        `);
        host.style.textAlign = 'right';
        await hover();

        assert.strictEquals(
            getComputedStyle(assertWrap.isDefined(findTooltip())).textAlign,
            'start',
        );
    });

    it('shows centered above the anchor on hover and hides on mouse leave', async () => {
        const {hover, findOpenTooltip} = await setupTooltipTest(css`
            top: 200px;
            left: 200px;
        `);

        const {popoverRect, anchorRect, caretDownRect, caretUpRect} = await hover();

        assert.isApproximately(popoverRect.bottom, anchorRect.top - 7, 1);
        assert.isApproximately(
            popoverRect.left + popoverRect.width / 2,
            anchorRect.left + anchorRect.width / 2,
            1,
        );
        assert.isApproximately(caretDownRect.top, popoverRect.bottom, 1);
        assert.isApproximately(caretDownRect.height, 5, 1);
        assert.isApproximately(
            caretDownRect.left + caretDownRect.width / 2,
            anchorRect.left + anchorRect.width / 2,
            1,
        );
        assert.strictEquals(caretUpRect.height, 0);

        await sendMouse({
            type: 'move',
            position: [
                0,
                0,
            ],
        });
        await waitUntil.isUndefined(findOpenTooltip);
    });

    it('aligns to the left edge of an anchor at the left of the viewport', async () => {
        const {hover} = await setupTooltipTest(css`
            top: 200px;
            left: 5px;
        `);

        const {popoverRect, anchorRect, caretDownRect} = await hover();

        assert.isApproximately(popoverRect.bottom, anchorRect.top - 7, 1);
        assert.isApproximately(popoverRect.left, anchorRect.left, 1);
        assert.isApproximately(
            caretDownRect.left + caretDownRect.width / 2,
            anchorRect.left + anchorRect.width / 2,
            1,
        );
    });

    it('aligns to the right edge of an anchor at the right of the viewport', async () => {
        const {hover} = await setupTooltipTest(css`
            top: 200px;
            right: 5px;
        `);

        const {popoverRect, anchorRect} = await hover();

        assert.isApproximately(popoverRect.bottom, anchorRect.top - 7, 1);
        assert.isApproximately(popoverRect.right, anchorRect.right, 1);
    });

    it('flips below an anchor at the top of the viewport', async () => {
        const {hover} = await setupTooltipTest(css`
            top: 5px;
            left: 200px;
        `);

        const {popoverRect, anchorRect, caretDownRect, caretUpRect} = await hover();

        assert.isApproximately(popoverRect.top, anchorRect.bottom + 7, 1);
        assert.isApproximately(
            popoverRect.left + popoverRect.width / 2,
            anchorRect.left + anchorRect.width / 2,
            1,
        );
        assert.isApproximately(caretUpRect.bottom, popoverRect.top, 1);
        assert.isApproximately(caretUpRect.height, 5, 1);
        assert.strictEquals(caretDownRect.height, 0);
    });

    it('shows a horizontal tooltip vertically centered right of the anchor', async () => {
        const {hover} = await setupTooltipTest(
            css`
                top: 200px;
                left: 200px;
            `,
            'Tooltip text',
            {
                horizontal: true,
            },
        );

        const {popoverRect, anchorRect, caretLeftRect, caretRightRect, caretDownRect, caretUpRect} =
            await hover();

        assert.isApproximately(popoverRect.left, anchorRect.right + 7, 1);
        assert.isApproximately(
            popoverRect.top + popoverRect.height / 2,
            anchorRect.top + anchorRect.height / 2,
            1,
        );
        assert.isApproximately(caretLeftRect.right, popoverRect.left, 1);
        assert.isApproximately(caretLeftRect.width, 5, 1);
        assert.isApproximately(
            caretLeftRect.top + caretLeftRect.height / 2,
            anchorRect.top + anchorRect.height / 2,
            1,
        );
        assert.deepEquals(
            [
                caretRightRect.width,
                caretDownRect.height,
                caretUpRect.height,
            ],
            [
                0,
                0,
                0,
            ],
        );
    });

    it('keeps a horizontal tooltip right of the anchor on a right-to-left page', async () => {
        document.documentElement.dir = 'rtl';

        try {
            const {hover} = await setupTooltipTest(
                css`
                    top: 200px;
                    left: 200px;
                `,
                'Tooltip text',
                {
                    horizontal: true,
                },
            );

            const {popoverRect, anchorRect} = await hover();

            assert.isApproximately(popoverRect.left, anchorRect.right + 7, 1);
        } finally {
            document.documentElement.removeAttribute('dir');
        }
    });

    it('flips a horizontal tooltip left of an anchor at the right of the viewport', async () => {
        const {hover} = await setupTooltipTest(
            css`
                top: 200px;
                right: 5px;
            `,
            'Tooltip text',
            {
                horizontal: true,
            },
        );

        const {popoverRect, anchorRect, caretLeftRect, caretRightRect} = await hover();

        assert.isApproximately(popoverRect.right, anchorRect.left - 7, 1);
        assert.isApproximately(caretRightRect.left, popoverRect.right, 1);
        assert.isApproximately(caretRightRect.width, 5, 1);
        assert.strictEquals(caretLeftRect.width, 0);
    });

    it('aligns a horizontal tooltip to the top edge of an anchor at the top of the viewport', async () => {
        const {hover} = await setupTooltipTest(
            css`
                top: 2px;
                left: 200px;
            `,
            html`
                Tall
                <br />
                tooltip
            `,
            {
                horizontal: true,
            },
        );

        const {popoverRect, anchorRect} = await hover();

        assert.isApproximately(popoverRect.left, anchorRect.right + 7, 1);
        assert.isApproximately(popoverRect.top, anchorRect.top, 1);
    });

    it('renders template contents styled by the parent and updates them while shown', async () => {
        const anchorStyle = css`
            top: 200px;
            left: 200px;
        `;
        const {host, hover, findTooltip} = await setupTooltipTest(
            anchorStyle,
            html`
                <b>Bold</b>
            `,
        );

        await hover();
        const bold = assertWrap.isDefined(findTooltip()?.querySelector('b'));
        assert.deepEquals(
            {
                text: bold.textContent,
                color: getComputedStyle(bold).color,
            },
            {
                text: 'Bold',
                color: 'rgb(255, 0, 0)',
            },
        );

        host.assignInputs({
            anchorStyle,
            content: 'Updated',
        });
        await waitUntil.isTrue(() => findTooltip()?.textContent.trim() === 'Updated');
    });

    it('forces the tooltip open or closed with a boolean trigger', async () => {
        const anchorStyle = css`
            top: 200px;
            left: 200px;
        `;
        const {host, findOpenTooltip} = await setupTooltipTest(anchorStyle, 'Forced', {
            trigger: true,
        });

        await waitUntil.isDefined(findOpenTooltip);

        host.assignInputs({
            anchorStyle,
            content: 'Forced',
            options: {
                trigger: false,
            },
        });
        await waitUntil.isUndefined(findOpenTooltip);
    });

    it('waits for the delay before showing on click', async () => {
        const {anchor, findOpenTooltip} = await setupTooltipTest(
            css`
                top: 200px;
                left: 200px;
            `,
            'Delayed',
            {
                trigger: PopoverTrigger.Click,
                delay: {
                    seconds: 1,
                },
            },
        );

        await testWeb.click(anchor);
        await wait({
            milliseconds: 500,
        });
        assert.isUndefined(findOpenTooltip());
        await waitUntil.isDefined(findOpenTooltip, {
            timeout: {
                seconds: 2,
            },
        });
    });

    it('hides after the timeout while still hovered', async () => {
        const {hover, findOpenTooltip} = await setupTooltipTest(
            css`
                top: 200px;
                left: 200px;
            `,
            'Brief',
            {
                timeout: {
                    milliseconds: 500,
                },
            },
        );

        await hover();
        await waitUntil.isUndefined(findOpenTooltip, {
            timeout: {
                seconds: 2,
            },
        });
    });

    it('hides when the pointer leaves the anchor towards the tooltip and ignores the pointer', async () => {
        const {hover, findOpenTooltip} = await setupTooltipTest(css`
            top: 200px;
            left: 200px;
        `);

        const {anchorRect} = await hover();
        assert.strictEquals(
            getComputedStyle(assertWrap.isDefined(findOpenTooltip())).pointerEvents,
            'none',
        );

        await sendMouse({
            type: 'move',
            position: [
                Math.round(anchorRect.left + anchorRect.width / 2),
                Math.round(anchorRect.top - 3),
            ],
        });
        await waitUntil.isUndefined(findOpenTooltip);
    });

    it('stays open while the pointer moves through the cone onto the tooltip with mouse interaction', async () => {
        const {hover, findOpenTooltip} = await setupTooltipTest(
            css`
                top: 200px;
                left: 200px;
            `,
            'Tooltip text',
            {
                allowMouseInteraction: true,
            },
        );

        const {popoverRect, anchorRect} = await hover();
        const anchorCenterX = anchorRect.left + anchorRect.width / 2;

        await sendMouse({
            type: 'move',
            position: [
                Math.round(anchorCenterX),
                Math.round(anchorRect.top - 3),
            ],
        });
        await sendMouse({
            type: 'move',
            position: [
                Math.round(popoverRect.left + 2),
                Math.round(popoverRect.top + popoverRect.height / 2),
            ],
        });
        await wait({
            milliseconds: 100,
        });
        assert.isDefined(findOpenTooltip());

        await sendMouse({
            type: 'move',
            position: [
                Math.round(popoverRect.left - 20),
                Math.round(anchorRect.top - 3),
            ],
        });
        await waitUntil.isUndefined(findOpenTooltip);
    });
});
