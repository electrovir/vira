import {type PartialWithUndefined} from '@augment-vir/common';
import {type NavController} from 'device-navigation';
import {classMap, css, defineElementEvent, html, listen, nothing} from 'element-vir';
import {viraFormCssVars} from '../../styles/form-styles.js';
import {defineViraElement} from '../../util/define-vira-element.js';
import {type PopoverTrigger} from '../../util/popover-manager.js';
import {ViraDrawer} from '../vira-drawer.element.js';
import {ViraMenuItem} from './vira-menu-item.element.js';
import {ViraMenu, ViraMenuCornerStyle} from './vira-menu.element.js';
import {
    ViraPopoverTrigger,
    type PopoverAnchor,
    type PopoverOffset,
} from './vira-popover-trigger.element.js';

/**
 * Test ids for {@link ViraMenuTrigger}.
 *
 * @category Internal
 */
export const viraMenuTriggerTestIds = {
    menu: 'menu-trigger-menu',
};

/**
 * A more specific wrapper of `ViraPopoverTrigger` that always opens a menu.
 *
 * @category Popover
 * @category Elements
 */
export const ViraMenuTrigger = defineViraElement<
    PartialWithUndefined<{
        isDisabled: boolean;
        /**
         * Defaults to {@link PopoverTrigger.Mousedown}. `true` or `false` force the popover open or
         * closed.
         */
        trigger: boolean | PopoverTrigger;
        popoverOffset: PopoverOffset;
        /** @default PopoverAnchor.FullWidth */
        popoverAnchor: PopoverAnchor;
        keepOpenAfterInteraction: boolean;
        /** @default ViraMenuCornerStyle.Round */
        menuCornerStyle: ViraMenuCornerStyle;
        /**
         * Passed to {@link ViraMenu}'s `hoverScrollSpeed` input. How many menu items per second
         * hovering a scroll arrow scrolls through.
         *
         * @default 24
         */
        menuHoverScrollSpeed: number;
        /**
         * If true, the focus outline is moved inside the element.
         *
         * @default false
         */
        useInsideFocus: boolean;
        /**
         * When `true`, the trigger will focus itself when the popover closes.
         *
         * @default false
         */
        focusOnClose: boolean;
        /**
         * Opens the menu in a {@link ViraDrawer} at the bottom of the page instead of a popover
         * below the trigger.
         */
        isMobileSize: boolean;
        /** The drawer's title while `isMobileSize` is set. */
        drawerTitle: string;
    }>
>()({
    tagName: 'vira-menu-trigger',
    slotNames: [
        'vira-menu-trigger-trigger',
    ],
    styles: css`
        :host {
            display: inline-flex;
            box-sizing: border-box;
            vertical-align: middle;
            max-width: 100%;
        }

        ${ViraPopoverTrigger} {
            width: 100%;
        }

        ${ViraDrawer} ${ViraMenu} {
            font-size: ${viraFormCssVars['vira-form-mobile-text-size'].value};
            border: none;
            border-radius: 0;
            box-shadow: none;
            background-color: transparent;
        }
    `,
    events: {
        /** `true` when the popover just opened, `false` when it just closed. */
        openChange: defineElementEvent<boolean>(),
    },
    state() {
        return {
            navController: undefined as undefined | NavController,
            isOpen: false,
        };
    },
    render({inputs, state, updateState, dispatch, events, slotNames}) {
        function setDrawerOpen(isOpen: boolean) {
            if (state.isOpen === isOpen) {
                return;
            }

            updateState({
                isOpen,
            });
            dispatch(
                new events.openChange({
                    detail: isOpen,
                }),
            );
        }

        return html`
            <${ViraPopoverTrigger.assign({
                ...inputs,
                ...(inputs.isMobileSize
                    ? {
                          trigger: false,
                      }
                    : {}),
            })}
                class=${classMap({
                    open: state.isOpen,
                })}
                ${listen(ViraPopoverTrigger.events.init, (event) => {
                    updateState({
                        navController: event.detail.navController,
                    });
                })}
                ${listen(ViraPopoverTrigger.events.openChange, (event) => {
                    if (state.isOpen !== event.detail) {
                        dispatch(
                            new events.openChange({
                                detail: event.detail,
                            }),
                        );
                    }
                    updateState({
                        isOpen: event.detail,
                    });
                })}
                ${listen('click', () => {
                    if (inputs.isMobileSize && !inputs.isDisabled) {
                        setDrawerOpen(true);
                    }
                })}
            >
                <slot
                    name=${slotNames['vira-menu-trigger-trigger']}
                    slot=${ViraPopoverTrigger.slotNames['vira-popover-trigger-trigger']}
                ></slot>
                ${state.navController && state.isOpen && !inputs.isMobileSize
                    ? html`
                          <${ViraMenu.assign({
                              cornerStyle: inputs.menuCornerStyle || ViraMenuCornerStyle.Round,
                              hoverScrollSpeed: inputs.menuHoverScrollSpeed,
                          })}
                              slot=${ViraPopoverTrigger.slotNames['vira-popover-trigger-popover']}
                          >
                              <slot></slot>
                          </${ViraMenu}>
                      `
                    : nothing}
            </${ViraPopoverTrigger}>
            ${inputs.isMobileSize
                ? html`
                      <${ViraDrawer.assign({
                          open: state.isOpen,
                          drawerTitle: inputs.drawerTitle || '',
                      })}
                          ${listen(ViraDrawer.events.drawerClose, () => {
                              setDrawerOpen(false);
                          })}
                          ${listen(ViraMenuItem.events.activate, () => {
                              if (!inputs.keepOpenAfterInteraction) {
                                  setDrawerOpen(false);
                              }
                          })}
                      >
                          ${state.navController && state.isOpen
                              ? html`
                                    <${ViraMenu.assign({
                                        cornerStyle: ViraMenuCornerStyle.Square,
                                        hoverScrollSpeed: inputs.menuHoverScrollSpeed,
                                    })}>
                                        <slot></slot>
                                    </${ViraMenu}>
                                `
                              : nothing}
                      </${ViraDrawer}>
                  `
                : nothing}
        `;
    },
});
