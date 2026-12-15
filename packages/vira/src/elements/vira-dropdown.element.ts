import {check} from '@augment-vir/assert';
import {filterMap, type PartialWithUndefined, randomString, wait} from '@augment-vir/common';
import {extractEventTarget} from '@augment-vir/web';
import {colorCss} from '@electrovir/color';
import {nav, type NavController, NavDirection} from 'device-navigation';
import {
    attributes,
    type AttributeValues,
    classMap,
    css,
    defineElementEvent,
    html,
    type HtmlInterpolation,
    ifDefined,
    listen,
    nothing,
    onDomCreated,
    testId,
    unsafeCSS,
} from 'element-vir';
import {themeDefaultKey} from 'theme-vir/dist/color-theme/color-theme.js';
import {type ViraIconSvg} from '../icons/icon-svg.js';
import {internalLucideIcons} from '../icons/internal-lucide-icons.js';
import {createSizedIcon} from '../icons/sized-icon.js';
import {createFocusStyles} from '../styles/focus.js';
import {viraFormCssVars} from '../styles/form-styles.js';
import {ViraSize, viraSizeHeights} from '../styles/form-variants.js';
import {noNativeFormStyles, noUserSelect, viraAnimationDurations} from '../styles/index.js';
import {viraShadows} from '../styles/shadows.js';
import {viraTheme} from '../styles/vira-color-theme.js';
import {defineViraElement} from '../util/define-vira-element.js';
import {fuzzyMatch} from '../util/fuzzy-match.js';
import {menuGroupLabelStyles, renderMenuItemEntries} from '../util/menu-helpers.js';
import {type PopoverManager, popoverSkipNavAttribute} from '../util/popover-manager.js';
import {
    isViraDropdownOptionGroup,
    type ViraDropdownOption,
    type ViraDropdownOptionGroup,
} from '../util/vira-dropdown-option.js';
import {ViraMenuItem} from './popover/vira-menu-item.element.js';
import {ViraMenu, ViraMenuCornerStyle} from './popover/vira-menu.element.js';
import {ViraPopoverTrigger} from './popover/vira-popover-trigger.element.js';
import {ViraDrawer} from './vira-drawer.element.js';
import {ViraIcon} from './vira-icon.element.js';

const defaultTriggerIcon = createSizedIcon(internalLucideIcons.ChevronUp16, 24);

function hasSlottedCustomContent({
    host,
    slotName,
}: Readonly<{
    host: Element;
    slotName: string;
}>) {
    return Array.from(host.children).some((child) => {
        return child.slot === slotName;
    });
}

/**
 * A dropdown element that uses popover menus.
 *
 * @category Dropdown
 * @category Elements
 * @see https://electrovir.github.io/vira/book/elements/dropdown/vira-dropdown
 */
export const ViraDropdown = defineViraElement<
    {
        options: ReadonlyArray<Readonly<ViraDropdownOption> | Readonly<ViraDropdownOptionGroup>>;
        /** The selected id from the given options. */
        selected: ReadonlyArray<PropertyKey>;
    } & PartialWithUndefined<{
        /**
         * Text to show if nothing is selected. Also shown as a greyed out, unselectable entry at
         * the top of the opened menu.
         */
        placeholder: string;
        /**
         * Text shown in the opened popover when `options` has no options. When omitted, opening a
         * dropdown with no options shows no popover at all.
         */
        noOptionsText: string;
        /**
         * If false, this will behave like a single select dropdown, otherwise you can select
         * multiple.
         */
        isMultiSelect: boolean;
        /**
         * Replaces the selection text with a text input. Opening the dropdown focuses it and typing
         * into it filters the options to those whose labels fuzzy match the typed text.
         */
        isSearchable: boolean;
        /**
         * Opens the options in a {@link ViraDrawer} at the bottom of the page instead of a popover
         * below the trigger. When `isSearchable` is also set, the search input moves into the
         * drawer.
         */
        isMobileSize: boolean;
        icon: ViraIconSvg;
        /**
         * Replaces the chevron at the end of the trigger. It should point up: it is rotated 180°
         * while the dropdown is closed. Use {@link createSizedIcon} to change its size.
         *
         * @default a 24px ChevronUp icon
         */
        triggerIcon: ViraIconSvg;
        selectionPrefix: string;
        /**
         * Shown in the closed trigger instead of the selected option's label (or the "N Selected"
         * text in multi select) whenever at least one option is selected. The placeholder is still
         * shown when nothing is selected. When `isSearchable` is `true`, the closed search input
         * can only show text, so it only uses a string `selectionLabel`.
         */
        selectionLabel: HtmlInterpolation;
        /**
         * Removes the trigger's border, background, padding, and fixed width so the closed dropdown
         * renders as its selection text (inheriting font and color) followed by the chevron. The
         * opened menu is unaffected.
         */
        isRaw: boolean;
        isDisabled: boolean;
        /**
         * When `true`, the currently selected options' labels are rendered as plain text with no
         * trigger or menu.
         */
        isReadonly: boolean;
        hasError: boolean;
        label: string | HtmlInterpolation;
        /** Attributes applied to the trigger element. */
        attributePassthrough: Readonly<AttributeValues>;
        /**
         * Passed to {@link ViraMenu}'s `hoverScrollSpeed` input. How many menu items per second
         * hovering a scroll arrow scrolls through.
         *
         * @default 24
         */
        menuHoverScrollSpeed: number;
        /**
         * When `isSearchable` is `true`, renders at most this many of the matching options (counted
         * across groups, in their given order) followed by a hint row stating how many more exist.
         * When omitted, all matching options are rendered.
         */
        maxShownOptions: number;
        /**
         * Creates the text of the hint row shown when `maxShownOptions` hides some matching
         * options.
         *
         * @default hiddenCount => `+${hiddenCount}, type to narrow your search`
         */
        hiddenOptionsText: (hiddenCount: number) => string;
    }>
>()({
    tagName: 'vira-dropdown',
    hostClasses: {
        'vira-dropdown-raw'({inputs}) {
            return !!inputs.isRaw;
        },
        'vira-dropdown-trigger-only'({inputs}) {
            return !inputs.label && !inputs.isReadonly;
        },
        'vira-dropdown-readonly'({inputs}) {
            return !!inputs.isReadonly;
        },
    },
    /**
     * While an element is in `vira-dropdown-custom-content`, the popover shows it instead of the
     * options, and clicks inside it don't close the popover. Adding the element opens the popover,
     * so it can be rendered from a `selectedValuesChange` listener to replace the options with
     * something like a date picker. Removing it closes the popover. Escape and outside clicks still
     * close the popover without removing it, so listen to `openChange` to remove it.
     */
    slotNames: ['vira-dropdown-custom-content'],
    testIds: [
        'customContent',
        'drawer',
        'drawerSearchInput',
        'hiddenOptionsHint',
        'leadingIcon',
        'placeholderOption',
        'prefixText',
        'searchInput',
        'trigger',
    ],
    cssVars: {
        /** Font size of the closed trigger (and readonly value), without affecting the menu. */
        'vira-dropdown-trigger-font-size': 'inherit',
        /** Font weight of the closed trigger (and readonly value), without affecting the menu. */
        'vira-dropdown-trigger-font-weight': 'inherit',
    },
    styles({hostClasses, cssVars}) {
        return css`
            :host {
                display: inline-flex;
                vertical-align: middle;
                width: 224px;
                position: relative;
                max-width: 100%;
                min-height: ${viraSizeHeights[ViraSize.Medium]}px;
            }

            ${hostClasses['vira-dropdown-raw'].selector} {
                width: auto;
            }

            ${hostClasses['vira-dropdown-readonly'].selector} {
                min-height: auto;
            }

            ${ViraPopoverTrigger} {
                width: 100%;
            }

            .selection-display {
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
            }

            .option-label {
                display: inline-flex;
                align-items: center;
                gap: 8px;
                max-width: 100%;
                vertical-align: bottom;
            }

            .option-icon {
                flex-shrink: 0;
            }

            .option-label-text {
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
            }

            .search-input {
                ${noNativeFormStyles};
                flex-grow: 1;
                min-width: 0;
                align-self: stretch;
                text-overflow: ellipsis;
                cursor: inherit;
                user-select: text;
                -webkit-user-select: text;
                outline: none;

                &::placeholder {
                    color: inherit;
                    opacity: 0.4;
                }
            }

            .open .search-input {
                cursor: text;
            }

            /** Hovering doesn't focus menu items while typing (see init), so highlight here. */
            ${ViraPopoverTrigger}:has(.search-input:focus)
                ${ViraMenuItem}.${unsafeCSS(
                ViraMenuItem.hostClasses['vira-menu-item-enabled'],
            )}.${unsafeCSS(
                ViraMenuItem.hostClasses['vira-menu-item-default-styles'],
            )}:hover:not(:active) {
                background-color: ${viraFormCssVars['vira-form-selection-hover-color'].value};
            }

            .dropdown-trigger:has(.search-input:focus-visible:not([disabled])) {
                position: relative;

                &::after {
                    ${createFocusStyles({
                        elementBorderSize: '1px',
                        noNesting: true,
                    })}
                }
            }

            .trigger-icon {
                align-self: flex-start;
                will-change: transform;
                transform: rotate(180deg);
                transition: transform
                    ${viraAnimationDurations['vira-interaction-animation-duration'].value} linear;
            }

            .trigger-icon-wrapper {
                flex-grow: 1;
                display: flex;
                justify-content: flex-end;
            }

            .open .trigger-icon {
                transform: rotate(0);
            }

            .dropdown-trigger,
            .readonly-value {
                font-size: ${cssVars['vira-dropdown-trigger-font-size'].value};
                font-weight: ${cssVars['vira-dropdown-trigger-font-weight'].value};
            }

            .dropdown-trigger {
                ${noUserSelect};
                border: 1px solid ${viraFormCssVars['vira-form-border-color'].value};
                height: 100%;
                width: 100%;
                box-sizing: border-box;
                display: flex;
                gap: 8px;
                text-align: left;
                align-items: center;
                min-height: ${viraSizeHeights[ViraSize.Medium]}px;
                padding: 0 3px 0 10px;
                border-radius: ${viraFormCssVars['vira-form-radius'].value};
                background-color: ${viraFormCssVars['vira-form-background-color'].value};
                color: ${viraFormCssVars['vira-form-foreground-color'].value};
            }

            ${hostClasses['vira-dropdown-trigger-only'].selector} {
                /**
                 * On the host, rather than the trigger, so a consumer's \`height\` and \`min-height\` can
                 * shrink it.
                 */
                height: ${viraSizeHeights[ViraSize.Medium]}px;

                & .dropdown-trigger {
                    min-height: 0;
                }

                & .trigger-icon {
                    aspect-ratio: auto;
                    align-self: center;
                }
            }

            .dropdown-wrapper {
                display: flex;
                width: 100%;
            }

            .has-error .dropdown-trigger {
                border-color: ${viraFormCssVars['vira-form-error-color'].value};
            }

            ${hostClasses['vira-dropdown-raw'].selector} {
                /** Overrides the trigger-only fixed height so a raw trigger fits its content. */
                height: auto;

                & .dropdown-trigger {
                    border: none;
                    background: none;
                    border-radius: 0;
                    padding: 0;
                    min-height: 0;
                    color: inherit;
                }

                & .has-error .dropdown-trigger {
                    color: ${viraFormCssVars['vira-form-error-color'].value};
                }

                & .trigger-icon-wrapper {
                    flex-grow: 0;
                }
            }

            .option-group-label {
                ${menuGroupLabelStyles};
            }

            .no-options,
            .placeholder-option,
            .hidden-options-hint {
                ${noUserSelect};
                text-align: left;
                cursor: default;
                opacity: 0.6;
                /* Aligns with the label text of each ViraMenuItem, past its check icon. */
                padding: 8px 12px 8px
                    calc(${ViraMenuItem.cssVars['vira-menu-item-icon-gap'].value} * 3 + 16px);
            }

            ${ViraMenuItem}.option-group-label {
                padding: 0 0 0 calc(${ViraMenuItem.cssVars['vira-menu-item-icon-gap'].value} * 2);
                ${ViraMenuItem.cssVars['vira-menu-item-padding'].name}: 8px 12px 4px 0;
                cursor: pointer;

                &:focus,
                ${ViraPopoverTrigger}:has(.search-input:focus) &:hover:not(:active) {
                    background-color: ${viraFormCssVars['vira-form-selection-hover-color'].value};
                    /** The placeholder grey drops below placeholder contrast on this background. */
                    color: ${viraTheme.colors['vira-grey-foreground-header'].foreground.value};
                }
            }

            .readonly-value {
                overflow-wrap: anywhere;
            }

            .custom-content {
                box-sizing: border-box;
                max-height: 100%;
                overflow: auto;
                border-radius: ${viraFormCssVars['vira-form-radius'].value};
                background-color: ${viraFormCssVars['vira-form-background-color'].value};
                border: 1px solid ${viraFormCssVars['vira-form-border-color'].value};
                color: ${viraFormCssVars['vira-form-foreground-color'].value};
                ${viraShadows.menuShadow}
                outline: none;
            }

            ${ViraDrawer} {
                font-size: ${viraFormCssVars['vira-form-mobile-text-size'].value};

                & .custom-content,
                & ${ViraMenu} {
                    font-size: inherit;
                    border: none;
                    border-radius: 0;
                    box-shadow: none;
                    background-color: transparent;
                }

                & .drawer-search {
                    ${colorCss(viraTheme.colors[themeDefaultKey])}
                    position: sticky;
                    /**
                     * The drawer body has bottom padding, which sticky positioning measures from.
                     * These negative offsets cover that padding so options don't show beneath.
                     */
                    bottom: -20px;
                    margin-bottom: -20px;
                    padding: 8px 0 20px;
                }

                & .drawer-search-input {
                    ${noNativeFormStyles};
                    box-sizing: border-box;
                    width: 100%;
                    padding: 8px 12px;
                    border: 1px solid ${viraFormCssVars['vira-form-border-color'].value};
                    border-radius: ${viraFormCssVars['vira-form-radius'].value};
                }
            }

            .using-placeholder {
                opacity: 0.4;
            }

            label {
                display: flex;
                flex-direction: column;
                justify-content: flex-start;
                gap: 2px;
                width: 100%;
                max-width: 100%;

                & .dropdown-label {
                    font-weight: ${viraFormCssVars['vira-form-label-font-weight'].value};
                    text-align: left;
                    flex-shrink: 0;
                    flex-wrap: wrap;
                }
            }
        `;
    },
    events: {
        /** Emits all currently selected values. */
        selectedValuesChange: defineElementEvent<string[]>(),
        /**
         * `true` when the popover (or drawer, with `isMobileSize`) just opened, `false` when it
         * just closed.
         */
        openChange: defineElementEvent<boolean>(),
    },
    state() {
        return {
            isOpen: false,
            shouldSelectOnMouseUp: false,
            /**
             * The menu item that the mouse was last pressed on. Releasing on a different menu item
             * fires no `click` on either, so the released item gets activated on `mouseup`
             * instead.
             */
            pressedMenuItem: undefined as undefined | InstanceType<typeof ViraMenuItem>,
            /**
             * Used to couple the label and trigger together. This is not applied if no label is
             * provided.
             */
            randomId: randomString(32),
            /** The text typed into the search input while the dropdown is open. */
            searchText: '',
            navController: undefined as undefined | NavController,
            popoverManager: undefined as undefined | PopoverManager,
            /** Whether an element is assigned to the `vira-dropdown-custom-content` slot. */
            hasCustomContent: false,
            /** The last `hasCustomContent` value that was used to open or close the popover. */
            lastAppliedHasCustomContent: false,
            /** Stops watching the host for `vira-dropdown-custom-content` children. */
            cleanupObserver: undefined as undefined | (() => void),
            /** Removes the listeners that keep hovered options from taking the search input's focus. */
            removeHoverFocusBlockers: undefined as undefined | (() => void),
        };
    },
    init({state, updateState, host, slotNames}) {
        state.cleanupObserver?.();
        state.removeHoverFocusBlockers?.();

        function updateHasCustomContent() {
            updateState({
                hasCustomContent: hasSlottedCustomContent({
                    host,
                    slotName: slotNames['vira-dropdown-custom-content'],
                }),
            });
        }

        /** The slot itself only renders while the popover is open, so `slotchange` can't be used. */
        const observer = new MutationObserver(updateHasCustomContent);
        observer.observe(host, {
            childList: true,
            attributes: true,
            attributeFilter: ['slot'],
        });
        updateHasCustomContent();

        /**
         * Menu items focus themselves on hover (both in `ViraMenuItem` and in device-navigation's
         * `nav` directive) and blur on mouse leave, which moves focus out of the search input and
         * hides its text cursor. While the search input is focused, this stops those hover events
         * before they reach the menu items (capture phase on the shadow root runs first) and keeps
         * mouse presses from focusing them.
         */
        let shouldRefocusSearchInput = false;

        function blockHoverFocus(event: Event) {
            if (event.type === 'mousedown') {
                shouldRefocusSearchInput = false;
            }

            if (
                !host.shadowRoot.activeElement?.classList.contains('search-input') ||
                !event.composedPath().some((target) => target instanceof ViraMenuItem)
            ) {
                return;
            } else if (event.type === 'mousedown') {
                event.preventDefault();
                shouldRefocusSearchInput = true;
            } else if (event.target instanceof ViraMenuItem) {
                /** Content inside a menu item keeps its own hover listeners. */
                event.stopPropagation();
            }
        }

        /**
         * Device-navigation activates (and focuses) a menu item on mouseup, which can't be stopped
         * without breaking selection. This runs in the bubble phase, after the menu item's own
         * listeners, to move focus back to the search input.
         */
        function refocusSearchInput() {
            if (!shouldRefocusSearchInput) {
                return;
            }
            shouldRefocusSearchInput = false;
            host.shadowRoot.querySelector<HTMLInputElement>('.search-input')?.focus();
        }

        const blockedEvents = [
            'mouseenter',
            'mousemove',
            'mouseleave',
            'mousedown',
        ] as const;

        blockedEvents.forEach((eventName) => {
            host.shadowRoot.addEventListener(eventName, blockHoverFocus, {
                capture: true,
            });
        });
        host.shadowRoot.addEventListener('mouseup', refocusSearchInput);

        updateState({
            cleanupObserver() {
                observer.disconnect();
            },
            removeHoverFocusBlockers() {
                blockedEvents.forEach((eventName) => {
                    host.shadowRoot.removeEventListener(eventName, blockHoverFocus, {
                        capture: true,
                    });
                });
                host.shadowRoot.removeEventListener('mouseup', refocusSearchInput);
            },
        });
    },
    cleanup({state, updateState}) {
        state.cleanupObserver?.();
        state.removeHoverFocusBlockers?.();
        updateState({
            cleanupObserver: undefined,
            removeHoverFocusBlockers: undefined,
        });
    },
    render({state, inputs, dispatch, events, updateState, testIds, host, slotNames}) {
        function setDrawerOpen(isOpen: boolean) {
            if (state.isOpen === isOpen) {
                return;
            }

            updateState({
                isOpen,
                searchText: '',
            });
            dispatch(
                new events.openChange({
                    detail: isOpen,
                }),
            );
        }

        if (
            (inputs.isMobileSize || state.popoverManager) &&
            state.lastAppliedHasCustomContent !== state.hasCustomContent
        ) {
            updateState({
                lastAppliedHasCustomContent: state.hasCustomContent,
            });

            if (inputs.isMobileSize) {
                setDrawerOpen(state.hasCustomContent);
            } else if (state.hasCustomContent) {
                state.popoverManager?.show();
            } else {
                state.popoverManager?.hide();
            }
        }

        const flatOptions = inputs.options.flatMap((entry) => {
            return isViraDropdownOptionGroup(entry) ? entry.options : [entry];
        });
        const selectedOptions = filterMap(
            inputs.selected,
            (selectedValue) => flatOptions.find((option) => option.value === selectedValue),
            check.isTruthy,
        );

        const leadingIconTemplate = inputs.icon
            ? html`
                  <${ViraIcon.assign({
                      icon: inputs.icon,
                  })}
                      ${testId(testIds.leadingIcon)}
                  ></${ViraIcon}>
              `
            : nothing;

        const shouldUsePlaceholder: boolean = !selectedOptions.length;

        const prefixTemplate =
            inputs.selectionPrefix && !shouldUsePlaceholder
                ? html`
                      <span class="selected-label-prefix" ${testId(testIds.prefixText)}>
                          ${inputs.selectionPrefix}
                      </span>
                  `
                : nothing;

        const selectionDisplay = shouldUsePlaceholder
            ? inputs.placeholder || ''
            : inputs.selectionLabel && check.isString(inputs.selectionLabel)
              ? inputs.selectionLabel
              : inputs.isMultiSelect && selectedOptions.length > 1
                ? `${selectedOptions.length} Selected`
                : selectedOptions[0]?.label || '';

        function renderOptionLabel(option: Readonly<ViraDropdownOption>) {
            return option.icon || option.labelTemplate
                ? html`
                      <span class="option-label">
                          ${option.icon
                              ? html`
                                    <${ViraIcon.assign({
                                        icon: option.icon,
                                    })}
                                        class="option-icon"
                                    ></${ViraIcon}>
                                `
                              : nothing}
                          <span class="option-label-text">
                              ${option.labelTemplate ?? option.label}
                          </span>
                      </span>
                  `
                : option.label;
        }

        const selectionTemplate =
            inputs.selectionLabel && !shouldUsePlaceholder
                ? inputs.selectionLabel
                : check.isLengthExactly(selectedOptions, 1)
                  ? renderOptionLabel(selectedOptions[0])
                  : selectionDisplay;

        function selectOption(option: Readonly<ViraDropdownOption>) {
            const newSelectedValues = inputs.isMultiSelect
                ? selectedOptions.includes(option)
                    ? filterMap(
                          selectedOptions,
                          (selectedOption) => selectedOption.value,
                          (value, selectedOption) => selectedOption !== option,
                      )
                    : [
                          ...selectedOptions.map((selectedOption) => selectedOption.value),
                          option.value,
                      ]
                : [option.value];
            dispatch(
                new events.selectedValuesChange({
                    detail: newSelectedValues,
                }),
            );
        }

        const filteredOptions = state.searchText
            ? filterMap(
                  inputs.options,
                  (entry) => {
                      return isViraDropdownOptionGroup(entry)
                          ? {
                                ...entry,
                                options: entry.options.filter((option) => {
                                    return fuzzyMatch({
                                        search: state.searchText,
                                        text: option.label,
                                    });
                                }),
                            }
                          : entry;
                  },
                  (entry) => {
                      return isViraDropdownOptionGroup(entry)
                          ? !!entry.options.length
                          : fuzzyMatch({
                                search: state.searchText,
                                text: entry.label,
                            });
                  },
              )
            : inputs.options;
        const filteredFlatOptions = filteredOptions.flatMap((entry) => {
            return isViraDropdownOptionGroup(entry) ? entry.options : [entry];
        });

        let remainingShownCount = inputs.isSearchable
            ? (inputs.maxShownOptions ?? Infinity)
            : Infinity;
        /** `filteredOptions` truncated to `maxShownOptions` options, dropping emptied groups. */
        const shownOptions =
            remainingShownCount < filteredFlatOptions.length
                ? filterMap(
                      filteredOptions,
                      (entry) => {
                          const options = (
                              isViraDropdownOptionGroup(entry) ? entry.options : [entry]
                          ).slice(0, Math.max(remainingShownCount, 0));
                          remainingShownCount -= options.length;

                          if (!options.length) {
                              return undefined;
                          }

                          return isViraDropdownOptionGroup(entry)
                              ? {
                                    ...entry,
                                    options,
                                }
                              : entry;
                      },
                      check.isTruthy,
                  )
                : filteredOptions;
        const hiddenOptionsCount =
            filteredFlatOptions.length -
            shownOptions.flatMap((entry) => {
                return isViraDropdownOptionGroup(entry) ? entry.options : [entry];
            }).length;

        function findSearchInput() {
            const searchInput = host.shadowRoot.querySelector('.search-input');

            return searchInput instanceof HTMLInputElement ? searchInput : undefined;
        }

        function clearSearch(searchInput: HTMLInputElement) {
            /** Set directly because the `.value` binding skips values it has already committed. */
            searchInput.value = '';
            updateState({
                searchText: '',
            });
        }

        function toggleGroup(group: Readonly<ViraDropdownOptionGroup>) {
            const enabledGroupOptions = group.options.filter((option) => !option.disabled);
            const isGroupSelected = enabledGroupOptions.every((option) => {
                return selectedOptions.includes(option);
            });

            dispatch(
                new events.selectedValuesChange({
                    detail: (isGroupSelected
                        ? selectedOptions.filter((option) => !enabledGroupOptions.includes(option))
                        : [
                              ...selectedOptions,
                              ...enabledGroupOptions.filter((option) => {
                                  return !selectedOptions.includes(option);
                              }),
                          ]
                    ).map((option) => option.value),
                }),
            );
        }

        function renderGroupLabel(group: Readonly<ViraDropdownOptionGroup>) {
            return inputs.isMultiSelect
                ? html`
                      <${ViraMenuItem.assign({
                          disablePointerStyles: true,
                          hideIcon: true,
                      })}
                          class="option-group-label"
                          ${state.navController ? nav(state.navController) : nothing}
                          ${listen('click', () => {
                              toggleGroup(group);
                          })}
                      >
                          ${group.groupName}
                      </${ViraMenuItem}>
                  `
                : html`
                      <div class="option-group-label">${group.groupName}</div>
                  `;
        }

        /** Drag-select actions in the same order as the rendered menu items. */
        const menuItemActions = shownOptions.flatMap((entry) => {
            const options = isViraDropdownOptionGroup(entry) ? entry.options : [entry];
            const optionActions = options.map((option) => {
                return option.disabled
                    ? undefined
                    : () => {
                          selectOption(option);
                      };
            });

            return isViraDropdownOptionGroup(entry) && inputs.isMultiSelect
                ? [
                      () => {
                          toggleGroup(entry);
                      },
                      ...optionActions,
                  ]
                : optionActions;
        });

        function findEventMenuItem(event: Readonly<Event>) {
            return event
                .composedPath()
                .find((eventTarget): eventTarget is InstanceType<typeof ViraMenuItem> => {
                    return eventTarget instanceof ViraMenuItem;
                });
        }

        function renderOptionEntries(options: ReadonlyArray<Readonly<ViraDropdownOption>>) {
            return renderMenuItemEntries(
                options.map((option) => {
                    return {
                        content: renderOptionLabel(option),
                        onClick() {
                            selectOption(option);
                        },
                        disabled: option.disabled,
                        selected: selectedOptions.includes(option),
                    };
                }),
                state.navController,
            );
        }

        const isMenuShown =
            state.isOpen && (!!filteredFlatOptions.length || !!inputs.noOptionsText);

        /** The drawer only has a default slot, so its contents must not be assigned to another. */
        const popoverSlotName = inputs.isMobileSize
            ? undefined
            : ViraPopoverTrigger.slotNames['vira-popover-trigger-popover'];

        const customContentTemplate = html`
            <div
                class="custom-content"
                slot=${ifDefined(popoverSlotName)}
                ${attributes({
                    [popoverSkipNavAttribute]: true,
                })}
                tabindex="-1"
                ${testId(testIds.customContent)}
                ${onDomCreated((element) => {
                    /**
                     * Showing this removes the focused menu item, which drops focus to the body and
                     * leaves keyboard users outside the popover.
                     */
                    requestAnimationFrame(() => {
                        if (
                            element instanceof HTMLElement &&
                            !element.matches(':focus-within') &&
                            (host.matches(':focus-within') ||
                                document.activeElement === document.body)
                        ) {
                            element.focus();
                        }
                    });
                })}
            >
                <slot name=${slotNames['vira-dropdown-custom-content']}></slot>
            </div>
        `;

        const menuTemplate = html`
            <${ViraMenu.assign({
                cornerStyle: ViraMenuCornerStyle.Round,
                hoverScrollSpeed: inputs.menuHoverScrollSpeed,
            })}
                slot=${ifDefined(popoverSlotName)}
                ${listen('mousedown', (event) => {
                    updateState({
                        pressedMenuItem: findEventMenuItem(event),
                    });
                })}
                ${listen('mouseup', (event) => {
                    const menuItem = findEventMenuItem(event);

                    if (
                        state.shouldSelectOnMouseUp ||
                        (state.pressedMenuItem && state.pressedMenuItem !== menuItem)
                    ) {
                        const menuItemAction = menuItem
                            ? menuItemActions[
                                  Array.from(
                                      extractEventTarget(event, ViraMenu).querySelectorAll(
                                          ViraMenuItem.tagName,
                                      ),
                                  ).indexOf(menuItem)
                              ]
                            : undefined;

                        menuItemAction?.();
                    }
                })}
            >
                ${inputs.placeholder && filteredFlatOptions.length
                    ? html`
                          <div
                              class="placeholder-option"
                              ${testId(testIds.placeholderOption)}
                              ${listen('mousedown', (event) => {
                                  /** Keeps focus in the search input. */
                                  event.preventDefault();
                              })}
                              ${listen('click', (event) => {
                                  /** ViraPopoverTrigger closes on any click inside its popover. */
                                  event.stopPropagation();
                              })}
                          >
                              ${inputs.placeholder}
                          </div>
                      `
                    : nothing}
                ${filteredFlatOptions.length
                    ? shownOptions.map((entry) => {
                          return isViraDropdownOptionGroup(entry)
                              ? html`
                                    ${renderGroupLabel(entry)} ${renderOptionEntries(entry.options)}
                                `
                              : renderOptionEntries([entry]);
                      })
                    : html`
                          <div class="no-options">${inputs.noOptionsText}</div>
                      `}
                ${hiddenOptionsCount
                    ? html`
                          <div
                              class="hidden-options-hint"
                              ${testId(testIds.hiddenOptionsHint)}
                              ${listen('mousedown', (event) => {
                                  /** Keeps focus in the search input. */
                                  event.preventDefault();
                              })}
                              ${listen('click', (event) => {
                                  /** ViraPopoverTrigger closes on any click inside its popover. */
                                  event.stopPropagation();
                              })}
                          >
                              ${inputs.hiddenOptionsText?.(hiddenOptionsCount) ||
                              `+${hiddenOptionsCount}, type to narrow your search`}
                          </div>
                      `
                    : nothing}
            </${ViraMenu}>
        `;

        const triggerTemplate = html`
            <${ViraPopoverTrigger.assign({
                ...inputs,
                keepOpenAfterInteraction: inputs.isMultiSelect || state.hasCustomContent,
                ...(inputs.isMobileSize
                    ? {
                          trigger: false,
                      }
                    : {}),
                focusOnClose: true,
                popoverOffset: {
                    vertical: -1,
                    right: 24,
                },
            })}
                ${listen(ViraPopoverTrigger.events.init, (event) => {
                    updateState({
                        navController: event.detail.navController,
                        popoverManager: event.detail.popoverManager,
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

                    const searchInput = findSearchInput();

                    if (!searchInput) {
                        return;
                    } else if (event.detail) {
                        searchInput.focus();
                    } else {
                        clearSearch(searchInput);
                    }
                })}
                ${listen('keydown', (event) => {
                    const searchInput = findSearchInput();
                    const isSearchKey =
                        event.key === 'Backspace' ||
                        (event.key.length === 1 &&
                            event.key !== ' ' &&
                            !event.ctrlKey &&
                            !event.metaKey &&
                            !event.altKey);

                    if (!searchInput || !isSearchKey || state.hasCustomContent) {
                        return;
                    }

                    if (!state.isOpen) {
                        clearSearch(searchInput);
                    }
                    /**
                     * Focusing during keydown makes the browser type the pressed key into the
                     * search input, even when the key was pressed on the trigger or a menu item.
                     */
                    searchInput.focus();
                    state.popoverManager?.show();
                })}
                ${listen('click', () => {
                    if (inputs.isMobileSize && !inputs.isDisabled) {
                        setDrawerOpen(true);
                    }
                })}
                ${listen('mouseup', () => {
                    if (state.shouldSelectOnMouseUp) {
                        updateState({
                            shouldSelectOnMouseUp: false,
                        });
                    }
                })}
            >
                <div
                    class="dropdown-trigger ${classMap({
                        open: state.isOpen,
                    })}"
                    slot=${ViraPopoverTrigger.slotNames['vira-popover-trigger-trigger']}
                    id=${ifDefined(inputs.label ? state.randomId : undefined)}
                    aria-label=${ifDefined(
                        (check.isString(inputs.label) && inputs.label) || undefined,
                    )}
                    ${attributes(inputs.attributePassthrough)}
                    ${testId(testIds.trigger)}
                    ${listen('mousedown', () => {
                        if (!state.isOpen) {
                            updateState({
                                shouldSelectOnMouseUp: true,
                            });
                        }
                    })}
                >
                    ${leadingIconTemplate}
                    ${inputs.isSearchable && !inputs.isMobileSize
                        ? html`
                              ${state.isOpen ? nothing : prefixTemplate}
                              <input
                                  class="search-input"
                                  ${testId(testIds.searchInput)}
                                  tabindex="-1"
                                  autocomplete="off"
                                  spellcheck="false"
                                  aria-label=${ifDefined(
                                      (check.isString(inputs.label) && inputs.label) || undefined,
                                  )}
                                  ?disabled=${!!inputs.isDisabled}
                                  title=${ifDefined(
                                      shouldUsePlaceholder || state.isOpen
                                          ? undefined
                                          : selectionDisplay,
                                  )}
                                  placeholder=${state.isOpen && !shouldUsePlaceholder
                                      ? selectionDisplay
                                      : inputs.placeholder || ''}
                                  .value=${state.isOpen
                                      ? state.searchText
                                      : shouldUsePlaceholder
                                        ? ''
                                        : selectionDisplay}
                                  ${listen('mousedown', (event) => {
                                      /** Keeps the popover open when clicking into the input. */
                                      if (state.isOpen) {
                                          event.stopPropagation();
                                      }
                                  })}
                                  ${listen('input', (event) => {
                                      updateState({
                                          searchText: extractEventTarget(event, HTMLInputElement)
                                              .value,
                                      });
                                      state.popoverManager?.show();
                                  })}
                                  ${listen('keydown', (event) => {
                                      if (!state.isOpen) {
                                          return;
                                      } else if (
                                          event.key === 'ArrowDown' ||
                                          event.key === 'ArrowUp'
                                      ) {
                                          event.preventDefault();
                                          /**
                                           * Hovering doesn't focus options while typing, so start
                                           * navigating from the hovered one.
                                           */
                                          host.shadowRoot
                                              .querySelector<HTMLElement>(
                                                  `${ViraMenuItem.tagName}:hover`,
                                              )
                                              ?.focus();
                                          state.navController?.navigate({
                                              direction:
                                                  event.key === 'ArrowDown'
                                                      ? NavDirection.Down
                                                      : NavDirection.Up,
                                              allowWrapping: false,
                                          });
                                      } else if (event.key === 'Tab' && !event.shiftKey) {
                                          /**
                                           * Without this, browsers move focus from this input past
                                           * the menu items (sometimes closing the menu).
                                           */
                                          const firstMenuItem = Array.from(
                                              host.shadowRoot.querySelectorAll<HTMLElement>(
                                                  ViraMenuItem.tagName,
                                              ),
                                          ).find((menuItem) => menuItem.tabIndex >= 0);

                                          if (firstMenuItem) {
                                              event.preventDefault();
                                              firstMenuItem.focus();
                                          }
                                      } else if (event.key === 'Enter') {
                                          const firstOption = filteredFlatOptions.find(
                                              (option) => !option.disabled,
                                          );

                                          if (!firstOption) {
                                              return;
                                          }

                                          event.preventDefault();
                                          selectOption(firstOption);

                                          if (inputs.isMultiSelect) {
                                              clearSearch(
                                                  extractEventTarget(event, HTMLInputElement),
                                              );
                                          } else {
                                              state.popoverManager?.hide();
                                          }
                                      }
                                  })}
                              />
                          `
                        : html`
                              <span
                                  class="selection-display ${classMap({
                                      'using-placeholder': shouldUsePlaceholder,
                                  })}"
                                  title=${ifDefined(
                                      shouldUsePlaceholder ? undefined : selectionDisplay,
                                  )}
                              >
                                  ${prefixTemplate} ${selectionTemplate}
                              </span>
                          `}

                    <span class="trigger-icon-wrapper">
                        <${ViraIcon.assign({
                            icon: inputs.triggerIcon || defaultTriggerIcon,
                        })}
                            class="trigger-icon"
                        ></${ViraIcon}>
                    </span>
                </div>
                ${inputs.isMobileSize
                    ? nothing
                    : state.isOpen && state.hasCustomContent
                      ? customContentTemplate
                      : isMenuShown
                        ? menuTemplate
                        : nothing}
            </${ViraPopoverTrigger}>
            ${inputs.isMobileSize
                ? html`
                      <${ViraDrawer.assign({
                          open: state.isOpen,
                          drawerTitle:
                              (check.isString(inputs.label) && inputs.label) ||
                              inputs.placeholder ||
                              '',
                      })}
                          ${testId(testIds.drawer)}
                          ${listen(ViraDrawer.events.drawerClose, () => {
                              setDrawerOpen(false);
                          })}
                          ${listen(ViraMenuItem.events.activate, async () => {
                              if (inputs.isMultiSelect) {
                                  return;
                              }
                              /**
                               * A `selectedValuesChange` listener can respond by adding custom
                               * content, which must keep the drawer open. That content only arrives
                               * after the listener's own render.
                               */
                              await wait({
                                  milliseconds: 0,
                              });
                              if (
                                  !hasSlottedCustomContent({
                                      host,
                                      slotName: slotNames['vira-dropdown-custom-content'],
                                  })
                              ) {
                                  setDrawerOpen(false);
                              }
                          })}
                      >
                          ${state.isOpen && state.hasCustomContent
                              ? customContentTemplate
                              : html`
                                    ${isMenuShown ? menuTemplate : nothing}
                                    ${inputs.isSearchable
                                        ? html`
                                              <div class="drawer-search">
                                                  <input
                                                      class="drawer-search-input"
                                                      type="search"
                                                      autocomplete="off"
                                                      spellcheck="false"
                                                      placeholder="Search"
                                                      aria-label="Search"
                                                      ${testId(testIds.drawerSearchInput)}
                                                      .value=${state.searchText}
                                                      ${listen('input', (event) => {
                                                          updateState({
                                                              searchText: extractEventTarget(
                                                                  event,
                                                                  HTMLInputElement,
                                                              ).value,
                                                          });
                                                      })}
                                                  />
                                              </div>
                                          `
                                        : nothing}
                                `}
                      </${ViraDrawer}>
                  `
                : nothing}
        `;

        const contentTemplate = inputs.isReadonly
            ? html`
                  <span class="readonly-value">${selectionTemplate}</span>
              `
            : triggerTemplate;

        if (inputs.label) {
            return html`
                <label
                    for=${ifDefined(inputs.isReadonly ? undefined : state.randomId)}
                    class=${classMap({
                        'has-error': !!inputs.hasError,
                    })}
                >
                    <span class="dropdown-label">${inputs.label}</span>
                    ${contentTemplate}
                </label>
            `;
        } else {
            return html`
                <span
                    class="dropdown-wrapper ${classMap({
                        'has-error': !!inputs.hasError,
                    })}"
                >
                    ${contentTemplate}
                </span>
            `;
        }
    },
});
