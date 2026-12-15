import {check} from '@augment-vir/assert';
import {createArray} from '@augment-vir/common';
import {BookPageControlType, defineBookPage, definePageControl} from 'element-book';
import {type CSSResult, css, html, listen, renderIf} from 'element-vir';
import {
    LucideChevronUpIcon,
    LucideCodeXmlIcon,
    LucidePlusIcon,
    LucideUploadIcon,
    LucideXIcon,
    ViraButton,
    ViraDropdown,
    type ViraDropdownOption,
    ViraInput,
    ViraSize,
    allIconsByName,
    createSizedIcon,
    tooltip,
    viraColorPalette,
} from 'vira';
import {elementsBookPage} from '../top-level-pages.js';

const exampleDropdownOptions = [
    {
        label: 'Option 1',
        value: '1',
    },
    {
        label: 'Option 2',
        value: '2',
    },
    {
        label: 'Option 3',
        value: '3',
    },
    {
        label: 'Really really super duper long option',
        value: '4',
    },
    {
        label: 'Really really super duper long option',
        value: '5',
    },
    {
        label: 'Really really super duper long option',
        value: '6',
    },
    {
        label: 'Really really super duper long option',
        value: '7',
    },
    {
        label: "Really really super duper long it just keeps going because it's so long option",
        value: '8',
    },
] satisfies ReadonlyArray<Readonly<ViraDropdownOption>>;

const iconDropdownOptions = [
    {
        label: 'Element',
        value: '1',
        icon: LucideCodeXmlIcon,
    },
    {
        label: 'Add',
        value: '2',
        icon: LucidePlusIcon,
    },
    {
        label: 'Upload',
        value: '3',
        icon: LucideUploadIcon,
    },
    {
        label: 'Remove',
        value: '4',
        icon: LucideXIcon,
    },
] satisfies ReadonlyArray<Readonly<ViraDropdownOption>>;

const colorDropdownOptions = (
    [
        [
            'Blue',
            viraColorPalette['vira-blue-600'],
        ],
        [
            'Green',
            viraColorPalette['vira-green-600'],
        ],
        [
            'Purple',
            viraColorPalette['vira-purple-600'],
        ],
        [
            'Red',
            viraColorPalette['vira-red-600'],
        ],
    ] as const
).map(
    ([
        label,
        color,
    ]): ViraDropdownOption => {
        return {
            label,
            value: label.toLowerCase(),
            labelTemplate: html`
                <span
                    style=${css`
                        display: inline-block;
                        width: 10px;
                        height: 10px;
                        margin-right: 6px;
                        border-radius: 50%;
                        background-color: ${color.value};
                    `}
                ></span>
                ${label}
            `,
        };
    },
);

const manyDropdownOptions = createArray(100, (index) => {
    return {
        label: `Option ${index + 1}`,
        value: String(index + 1),
    };
});

const examples: ReadonlyArray<{
    title: string;
    inputs?: Partial<typeof ViraDropdown.InputsType>;
    customStyle?: CSSResult;
    /** Wraps the dropdown in a `.container` div so `customStyle` can style an ancestor. */
    isInContainer?: boolean;
}> = [
    {
        title: 'default',
    },
    {
        title: 'disabled',
        inputs: {
            isDisabled: true,
        },
    },
    {
        title: 'short options',
        inputs: {
            options: [
                {
                    value: '1',
                    label: '1',
                },
                {
                    value: '2',
                    label: '2',
                },
            ],
        },
    },
    {
        title: 'multi select',
        inputs: {
            isMultiSelect: true,
        },
    },
    {
        title: 'multi select with multiple selected',
        inputs: {
            isMultiSelect: true,
            selected: [
                '1',
                '3',
            ],
        },
    },
    {
        title: 'long selection',
        inputs: {
            selected: [
                '8',
            ],
        },
    },
    {
        title: 'with disabled item',
        inputs: {
            selected: [],
            options: [
                ...exampleDropdownOptions,
                {
                    value: '42',
                    label: 'this is disabled',
                    disabled: true,
                },
            ],
        },
    },
    {
        title: 'constrained width',
        customStyle: css`
            :host {
                max-width: 150px;
            }
        `,
    },
    {
        title: 'stretched width',
        customStyle: css`
            ${ViraDropdown} {
                width: 400px;
            }
        `,
    },
    {
        title: 'without a placeholder',
        inputs: {
            placeholder: undefined,
        },
    },
    {
        title: 'with a prefix',
        inputs: {
            selectionPrefix: 'Pre:',
            selected: [
                '1',
            ],
        },
    },
    {
        title: 'with an icon',
        inputs: {
            icon: createSizedIcon(LucideCodeXmlIcon, 24),
        },
    },
    {
        title: 'options with icons',
        inputs: {
            options: iconDropdownOptions,
            selected: [
                '1',
            ],
        },
    },
    {
        title: 'options with label templates',
        inputs: {
            options: colorDropdownOptions,
            selected: [
                'blue',
            ],
        },
    },
    {
        title: 'readonly option with an icon',
        inputs: {
            isReadonly: true,
            options: iconDropdownOptions,
            selected: [
                '2',
            ],
        },
    },
    {
        title: 'searchable options with label templates',
        inputs: {
            isSearchable: true,
            options: colorDropdownOptions,
        },
    },
    {
        title: 'searchable options with tooltips',
        inputs: {
            isSearchable: true,
            options: exampleDropdownOptions.map((option) => {
                return {
                    ...option,
                    labelTemplate: html`
                        <span ${tooltip(`Tooltip for ${option.label}`)}>${option.label}</span>
                    `,
                };
            }),
        },
    },
    {
        title: 'with a label',
        inputs: {
            label: 'My Label',
        },
    },
    {
        title: 'with an error',
        inputs: {
            hasError: true,
        },
    },
    {
        title: 'readonly',
        inputs: {
            isReadonly: true,
            label: 'My Label',
            selected: [
                '2',
            ],
        },
    },
    {
        title: 'option groups',
        inputs: {
            options: [
                {
                    groupName: 'First Group',
                    options: exampleDropdownOptions.slice(0, 2),
                },
                {
                    groupName: 'Second Group',
                    options: exampleDropdownOptions.slice(2, 4),
                },
            ],
        },
    },
    {
        title: 'readonly without a selection',
        inputs: {
            isReadonly: true,
            label: 'My Label',
        },
    },
    {
        title: 'readonly multi select',
        inputs: {
            isReadonly: true,
            isMultiSelect: true,
            label: 'My Label',
            selected: [
                '1',
                '2',
            ],
        },
    },
    {
        title: 'with a label and an error',
        inputs: {
            label: 'My Label',
            hasError: true,
        },
    },
    {
        title: 'option groups with multi select and a disabled item',
        inputs: {
            isMultiSelect: true,
            options: [
                {
                    groupName: 'First Group',
                    options: exampleDropdownOptions.slice(0, 2),
                },
                {
                    groupName: 'Second Group',
                    options: [
                        ...exampleDropdownOptions.slice(2, 4),
                        {
                            value: '42',
                            label: 'this is disabled',
                            disabled: true,
                        },
                    ],
                },
            ],
        },
    },
    {
        title: 'no options',
        inputs: {
            options: [],
        },
    },
    {
        title: 'no options with text',
        inputs: {
            options: [],
            noOptionsText: 'No options available',
        },
    },
    {
        title: 'many options',
        inputs: {
            options: manyDropdownOptions,
        },
    },
    {
        title: 'searchable',
        inputs: {
            isSearchable: true,
            options: manyDropdownOptions,
            noOptionsText: 'No matches',
        },
    },
    {
        title: 'searchable with a max shown options cap',
        inputs: {
            isSearchable: true,
            options: manyDropdownOptions,
            maxShownOptions: 20,
            noOptionsText: 'No matches',
        },
    },
    {
        title: 'searchable multi select with option groups',
        inputs: {
            isSearchable: true,
            isMultiSelect: true,
            options: [
                {
                    groupName: 'First',
                    options: exampleDropdownOptions.slice(0, 3),
                },
                {
                    groupName: 'Second',
                    options: exampleDropdownOptions.slice(3),
                },
            ],
        },
    },
    {
        title: 'mobile size',
        inputs: {
            isMobileSize: true,
            label: 'Fruit',
        },
    },
    {
        title: 'mobile size searchable',
        inputs: {
            isMobileSize: true,
            isSearchable: true,
            options: manyDropdownOptions,
            noOptionsText: 'No matches',
        },
    },
    {
        title: 'mobile size multi select',
        inputs: {
            isMobileSize: true,
            isMultiSelect: true,
        },
    },
    {
        title: 'raw',
        inputs: {
            isRaw: true,
            selected: [
                '1',
            ],
        },
        customStyle: css`
            :host {
                font-size: 24px;
                font-weight: bold;
                color: ${viraColorPalette['vira-blue-600'].value};
            }
        `,
    },
    {
        title: 'raw with a selection label',
        inputs: {
            isRaw: true,
            isMultiSelect: true,
            selectionLabel: 'All Options',
            options: [
                {
                    groupName: 'First Group',
                    options: exampleDropdownOptions.slice(0, 2),
                },
                {
                    groupName: 'Second Group',
                    options: exampleDropdownOptions.slice(2, 4),
                },
            ],
            selected: [
                '1',
                '2',
                '3',
                '4',
            ],
        },
        customStyle: css`
            ${ViraDropdown} {
                ${ViraDropdown.cssVars['vira-dropdown-trigger-font-size'].name}: 24px;
                ${ViraDropdown.cssVars['vira-dropdown-trigger-font-weight'].name}: bold;
            }
        `,
    },
    {
        title: 'raw with trigger font vars',
        inputs: {
            isRaw: true,
            selected: [
                '1',
            ],
        },
        customStyle: css`
            ${ViraDropdown} {
                ${ViraDropdown.cssVars['vira-dropdown-trigger-font-size'].name}: 24px;
                ${ViraDropdown.cssVars['vira-dropdown-trigger-font-weight'].name}: bold;
            }
        `,
    },
    {
        title: 'small trigger with a small chevron',
        inputs: {
            isRaw: true,
            triggerIcon: createSizedIcon(LucideChevronUpIcon, 16),
            selected: [
                '1',
            ],
        },
        customStyle: css`
            ${ViraDropdown} {
                ${ViraDropdown.cssVars['vira-dropdown-trigger-font-size'].name}: 12px;
            }
        `,
    },
    {
        title: 'with a selection label',
        inputs: {
            isMultiSelect: true,
            selectionLabel: 'Custom label',
            selected: [
                '1',
                '2',
            ],
        },
    },
    {
        title: 'inside a clipping container',
        isInContainer: true,
        customStyle: css`
            .container {
                height: 40px;
                overflow: hidden;
            }
        `,
    },
    {
        title: 'inside a scrolling container',
        isInContainer: true,
        customStyle: css`
            .container {
                height: 80px;
                overflow-y: auto;

                &::after {
                    content: '';
                    display: block;
                    height: 300px;
                }
            }
        `,
    },
];

export const viraDropdownPage = defineBookPage({
    title: ViraDropdown.tagName,
    parent: elementsBookPage,
    controls: {
        Selected: definePageControl({
            controlType: BookPageControlType.Dropdown,
            initValue: '',
            options: [
                '',
                ...exampleDropdownOptions.map((option) => option.label),
            ],
        }),
        Prefix: definePageControl({
            controlType: BookPageControlType.Text,
            initValue: '',
        }),
        'Multi Select': definePageControl({
            controlType: BookPageControlType.Dropdown,
            options: [
                '',
                'all',
                'none',
            ],
            initValue: '',
        }),
        Icon: definePageControl({
            controlType: BookPageControlType.Dropdown,
            initValue: '',
            options: [
                '',
                ...Object.keys(allIconsByName),
            ],
        }),
        Disabled: definePageControl({
            controlType: BookPageControlType.Dropdown,
            options: [
                '',
                'all',
                'none',
            ],
            initValue: '',
        }),
        Placeholder: definePageControl({
            controlType: BookPageControlType.Text,
            initValue: 'Select something',
        }),
    },
    defineExamples({defineExample}) {
        examples.forEach((example) => {
            defineExample({
                title: example.title,
                state() {
                    return {
                        selected: example.inputs?.selected || [],
                    };
                },
                styles: example.customStyle,
                render({state, updateState, controls}) {
                    const finalInputs: typeof ViraDropdown.InputsType = {
                        ...example.inputs,
                        placeholder:
                            example.inputs && 'placeholder' in example.inputs
                                ? example.inputs.placeholder
                                : controls.Placeholder,
                        options: example.inputs?.options || exampleDropdownOptions,
                        selected: controls.Selected
                            ? [
                                  exampleDropdownOptions.find(
                                      (option) => option.label === controls.Selected,
                                  )?.value,
                              ].filter(check.isTruthy)
                            : state.selected,
                        selectionPrefix: controls.Prefix || example.inputs?.selectionPrefix,
                        isDisabled: controls.Disabled
                            ? controls.Disabled === 'all'
                            : example.inputs?.isDisabled,
                        icon: controls.Icon
                            ? allIconsByName[controls.Icon as keyof typeof allIconsByName]
                            : example.inputs?.icon,
                        isMultiSelect: controls['Multi Select']
                            ? controls['Multi Select'] === 'all'
                            : example.inputs?.isMultiSelect,
                    };

                    const dropdownTemplate = html`
                        <${ViraDropdown.assign(finalInputs)}
                            ${listen(ViraDropdown.events.selectedValuesChange, (event) => {
                                updateState({
                                    selected: event.detail,
                                });
                            })}
                        ></${ViraDropdown}>
                    `;

                    return example.isInContainer
                        ? html`
                              <div class="container">${dropdownTemplate}</div>
                          `
                        : dropdownTemplate;
                },
            });
        });
        [
            false,
            true,
        ].forEach((isMobileSize) => {
            defineExample({
                title: isMobileSize ? 'mobile size custom content' : 'custom content',
                state() {
                    return {
                        selectedDays: 7,
                        draftDays: undefined as string | undefined,
                    };
                },
                styles: css`
                    .custom-days {
                        display: flex;
                        flex-direction: column;
                        gap: 8px;
                        padding: 12px;
                    }

                    .custom-days-actions {
                        display: flex;
                        justify-content: flex-end;
                        gap: 8px;
                    }
                `,
                render({state, updateState}) {
                    const presetDays = [
                        7,
                        30,
                        90,
                    ];
                    const draftDayCount = Number(state.draftDays);
                    const isDraftValid = Number.isInteger(draftDayCount) && draftDayCount > 0;

                    return html`
                        <${ViraDropdown.assign({
                            options: [
                                ...presetDays.map((days) => {
                                    return {
                                        label: `Last ${days} days`,
                                        value: String(days),
                                    };
                                }),
                                {
                                    label: 'Custom…',
                                    value: 'custom',
                                },
                            ],
                            selected: presetDays.includes(state.selectedDays)
                                ? [String(state.selectedDays)]
                                : ['custom'],
                            isMobileSize,
                            selectionLabel: presetDays.includes(state.selectedDays)
                                ? undefined
                                : `Last ${state.selectedDays} days`,
                        })}
                            ${listen(
                                ViraDropdown.events.selectedValuesChange,
                                ({detail: [value]}) => {
                                    if (value === 'custom') {
                                        updateState({
                                            draftDays: String(state.selectedDays),
                                        });
                                    } else if (value) {
                                        updateState({
                                            selectedDays: Number(value),
                                        });
                                    }
                                },
                            )}
                            ${listen(ViraDropdown.events.openChange, ({detail: isOpen}) => {
                                if (!isOpen) {
                                    updateState({
                                        draftDays: undefined,
                                    });
                                }
                            })}
                        >
                            ${renderIf(
                                state.draftDays != undefined,
                                html`
                                    <div
                                        class="custom-days"
                                        slot=${ViraDropdown.slotNames[
                                            'vira-dropdown-custom-content'
                                        ]}
                                    >
                                        <${ViraInput.assign({
                                            label: 'Number of days',
                                            value: state.draftDays || '',
                                            hasError: !isDraftValid,
                                        })}
                                            ${listen(ViraInput.events.valueChange, ({detail}) => {
                                                updateState({
                                                    draftDays: detail,
                                                });
                                            })}
                                        ></${ViraInput}>
                                        <div class="custom-days-actions">
                                            <${ViraButton.assign({
                                                text: 'Cancel',
                                                buttonSize: ViraSize.Small,
                                            })}
                                                ${listen('click', () => {
                                                    updateState({
                                                        draftDays: undefined,
                                                    });
                                                })}
                                            ></${ViraButton}>
                                            <${ViraButton.assign({
                                                text: 'Apply',
                                                buttonSize: ViraSize.Small,
                                                isDisabled: !isDraftValid,
                                            })}
                                                ${listen('click', () => {
                                                    if (isDraftValid) {
                                                        updateState({
                                                            selectedDays: draftDayCount,
                                                            draftDays: undefined,
                                                        });
                                                    }
                                                })}
                                            ></${ViraButton}>
                                        </div>
                                    </div>
                                `,
                            )}
                        </${ViraDropdown}>
                    `;
                },
            });
        });
    },
});
