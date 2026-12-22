import {assertWrap} from '@augment-vir/assert';
import {type PartialWithUndefined} from '@augment-vir/common';
import {colorCss} from '@electrovir/color';
import {css, defineElementEvent, html, listen, nothing, onDomCreated} from 'element-vir';
import {themeDefaultKey} from 'theme-vir/dist/color-theme/color-theme.js';
import {listenToGlobal} from 'typed-event-target';
import {internalLucideIcons} from '../icons/internal-lucide-icons.js';
import {viraFormCssVars} from '../styles/form-styles.js';
import {ViraColorVariant, ViraEmphasis} from '../styles/form-variants.js';
import {noNativeSpacing} from '../styles/native-styles.js';
import {viraShadows} from '../styles/shadows.js';
import {viraTheme} from '../styles/vira-color-theme.js';
import {defineViraElement} from '../util/define-vira-element.js';
import {isMouseEventOnScrollbar} from '../util/popover-manager.js';
import {ViraButton} from './vira-button.element.js';

// cspell:word closedby

const globalEventsToCloseModalOn = [
    'pagehide',
    'pageshow',
    'popstate',
] as const satisfies (keyof WindowEventMap)[];

/**
 * A modal element that uses the built-in `dialog` element.
 *
 * @category Elements
 * @see https://electrovir.github.io/vira/book/elements/vira-modal
 */
export const ViraModal = defineViraElement<
    {
        open: boolean;
    } & PartialWithUndefined<{
        /** If this isn't set, make sure to use the modal title slot to fill it in. */
        modalTitle: string;
        /**
         * If `true`, the following conditions trigger the modal to close:
         *
         * - The user clicks the "x" close button
         * - The `open` input is set to `false`
         *
         * If set to `false` (the default), the following conditions trigger the modal to close:
         *
         * - The user clicks outside of the modal
         * - The user presses the "Escape" key
         * - The user clicks the "x" close button
         * - The `open` input is set to `false`
         *
         * @default false
         */
        blockLightDismissal: boolean;
        /**
         * If `true`, nothing the user does closes the modal: it blocks everything that
         * `blockLightDismissal` blocks, omits the "x" close button, and never dispatches
         * `modalClose`. Only setting the `open` input to `false` closes it.
         *
         * @default false
         */
        preventDismissal: boolean;
        modalSubtitle: string;
        isMobileSize: boolean;
        noContentPadding: boolean;
    }>
>()({
    tagName: 'vira-modal',
    events: {
        modalClose: defineElementEvent<void>(),
    },
    state() {
        return {
            dialogElement: undefined as HTMLDialogElement | undefined,
            contentElement: undefined as HTMLDivElement | undefined,
            previousOpenValue: undefined as undefined | boolean,
            /** Remove listeners. */
            cleanupListeners: undefined as undefined | (() => void),
        };
    },
    cleanup({state}) {
        state.cleanupListeners?.();
    },
    hostClasses: {
        'vira-modal-phone-size'({inputs}) {
            return !!inputs.isMobileSize;
        },
        'vira-modal-no-content-padding'({inputs}) {
            return !!inputs.noContentPadding;
        },
    },
    slotNames: ['vira-modal-modal-title'],
    cssVars: {
        'vira-modal-backdrop-filter': 'blur(3px)',
        'vira-modal-border-radius': '8px',
        /** Can go no wider than the viewport. */
        'vira-modal-max-width': 'calc(100dvw - 100px)',
    },
    styles({hostClasses, cssVars}) {
        return css`
            :host {
                display: contents;
                min-width: 280px;
                border-radius: ${cssVars['vira-modal-border-radius'].value};
            }

            h1 {
                ${noNativeSpacing};
            }

            dialog {
                ${colorCss(viraTheme.colors[themeDefaultKey])}
                border: none;
                flex-direction: column;
                border-radius: inherit;
                padding: 0;
                /**
                 * Firefox and Safari focus the dialog itself on open because they don't search the
                 * close button's shadow root for a focus target.
                 */
                outline: none;
                overflow: hidden;
                min-width: inherit;
                min-height: inherit;
                max-width: min(${cssVars['vira-modal-max-width'].value}, 100dvw);
                max-height: calc(100dvh - 100px);
                ${viraShadows.modal}

                &[open] {
                    display: flex;
                }
                &::backdrop {
                    background: ${viraFormCssVars['vira-form-modal-backdrop-color'].value};
                    backdrop-filter: ${cssVars['vira-modal-backdrop-filter'].value};
                }

                & .modal-content-wrapper {
                    overflow: hidden;
                    display: flex;
                    flex-direction: column;

                    & .header {
                        padding: 12px 20px;
                        display: flex;
                        gap: 16px;
                        align-items: flex-start;

                        & .header-text-wrapper {
                            display: flex;
                            flex-direction: column;
                            gap: 4px;
                            align-self: center;
                            margin-right: auto;
                            overflow: hidden;

                            & h1 {
                                font-size: 20px;
                            }

                            & sub {
                                font-size: 14px;
                                color: ${viraFormCssVars['vira-form-secondary-body-foreground']
                                    .value};
                            }
                        }

                        & .close {
                            flex-shrink: 0;
                            margin-top: -8px;
                            margin-right: -12px;
                        }
                    }
                    & .body {
                        padding: 12px 20px;
                        overflow: auto;
                        overscroll-behavior: contain;
                    }
                }
            }

            ${hostClasses['vira-modal-phone-size'].selector} {
                & dialog {
                    width: 100dvw;
                    max-width: 100dvw;
                    /* Phones have little vertical space to spare, so nearly all of it goes to the
                       modal instead of the desktop-sized gap above and below it. */
                    max-height: calc(100dvh - 24px);

                    & .modal-content-wrapper {
                        & .header,
                        & .body {
                            padding: 10px 12px;
                        }
                    }
                }
            }

            /* Placed last so it also overrides the phone-size body padding above. */
            ${hostClasses['vira-modal-no-content-padding'].selector} {
                & dialog .modal-content-wrapper .body {
                    padding: 0;
                }
            }
        `;
    },
    render({inputs, state, updateState, events, dispatch, slotNames}) {
        if (state.dialogElement && inputs.open !== state.dialogElement.open) {
            if (inputs.open) {
                state.dialogElement.showModal();
            } else {
                state.dialogElement.close();
            }
        }

        if (state.previousOpenValue !== inputs.open) {
            state.cleanupListeners?.();
            updateState({
                previousOpenValue: inputs.open,
            });
            if (inputs.open) {
                const removers = globalEventsToCloseModalOn.map((eventName) => {
                    return listenToGlobal(eventName, () => {
                        if (!inputs.preventDismissal) {
                            dispatch(
                                new events.modalClose({
                                    detail: undefined,
                                }),
                            );
                        }
                    });
                });

                updateState({
                    cleanupListeners() {
                        removers.forEach((remover) => remover());
                    },
                });
            }
        }

        function close() {
            if (inputs.open) {
                state.cleanupListeners?.();
                dispatch(
                    new events.modalClose({
                        detail: undefined,
                    }),
                );
            }
        }

        const isLightDismissalBlocked = !!inputs.blockLightDismissal || !!inputs.preventDismissal;

        return html`
            <dialog
                ${onDomCreated((element) => {
                    updateState({
                        dialogElement: assertWrap.instanceOf(element, HTMLDialogElement),
                    });
                })}
                closedby=${
                    /**
                     * Vetoing `cancel` is not enough on its own: Chromium and Firefox still close
                     * the dialog when Escape is pressed repeatedly.
                     */
                    isLightDismissalBlocked ? 'none' : nothing
                }
                ${listen('cancel', (event) => {
                    /** Blocks Escape in browsers that ignore `closedby`. */
                    if (isLightDismissalBlocked) {
                        event.preventDefault();
                    }
                })}
                ${listen('close', () => {
                    if (inputs.open && inputs.preventDismissal) {
                        /**
                         * A browser that ignores `closedby` and stops honoring the `cancel` veto
                         * can still close the dialog by itself.
                         */
                        state.dialogElement?.showModal();
                    } else {
                        close();
                    }
                })}
                ${listen('mousedown', (event) => {
                    if (
                        state.contentElement &&
                        !event.composedPath().includes(state.contentElement) &&
                        !isLightDismissalBlocked &&
                        !isMouseEventOnScrollbar(event)
                    ) {
                        /** Background click. */
                        close();
                    }
                })}
            >
                <div
                    class="modal-content-wrapper"
                    ${onDomCreated((element) => {
                        updateState({
                            contentElement: assertWrap.instanceOf(element, HTMLDivElement),
                        });
                    })}
                >
                    <div class="header">
                        <div class="header-text-wrapper">
                            <h1>
                                <slot name=${slotNames['vira-modal-modal-title']}>
                                    ${inputs.modalTitle}
                                </slot>
                            </h1>
                            ${inputs.modalSubtitle
                                ? html`
                                      <sub>${inputs.modalSubtitle}</sub>
                                  `
                                : nothing}
                        </div>
                        ${inputs.preventDismissal
                            ? nothing
                            : html`
                                  <${ViraButton.assign({
                                      icon: internalLucideIcons.X16,
                                      buttonEmphasis: ViraEmphasis.Subtle,
                                      color: ViraColorVariant.Neutral,
                                  })}
                                      class="close"
                                      aria-label="Close"
                                      ${listen('click', () => {
                                          state.dialogElement?.close();
                                      })}
                                  ></${ViraButton}>
                              `}
                    </div>
                    ${inputs.open
                        ? html`
                              <div class="body">
                                  <slot></slot>
                              </div>
                          `
                        : nothing}
                </div>
            </dialog>
        `;
    },
});
