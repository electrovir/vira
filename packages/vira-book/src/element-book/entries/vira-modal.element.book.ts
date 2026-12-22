import {defineBookPage} from 'element-book';
import {css, html, listen} from 'element-vir';
import {viraFormCssVars, ViraModal} from 'vira';
import {elementsBookPage} from '../top-level-pages.js';

export const viraModalBookPage = defineBookPage({
    title: ViraModal.tagName,
    parent: elementsBookPage,
    defineExamples({defineExample}) {
        defineExample({
            title: 'basic',
            state() {
                return {
                    modalOpen: false,
                };
            },
            render({state, updateState}) {
                return html`
                    <button
                        ${listen('click', () => {
                            updateState({
                                modalOpen: true,
                            });
                        })}
                    >
                        Show Modal
                    </button>
                    <${ViraModal.assign({
                        open: state.modalOpen,
                        modalTitle: 'Modal title',
                        modalSubtitle: 'Modal subtitle',
                    })}
                        ${listen(ViraModal.events.modalClose, () => {
                            updateState({
                                modalOpen: false,
                            });
                        })}
                    >
                        Modal Content
                    </${ViraModal}>
                `;
            },
        });
        defineExample({
            title: 'long title',
            state() {
                return {
                    modalOpen: false,
                };
            },
            render({state, updateState}) {
                return html`
                    <button
                        ${listen('click', () => {
                            updateState({
                                modalOpen: true,
                            });
                        })}
                    >
                        Show Modal
                    </button>
                    <${ViraModal.assign({
                        open: state.modalOpen,
                        modalTitle:
                            'This is a really long modal title that should be truncated instead of pushing the close button around',
                        modalSubtitle:
                            'This subtitle is also very long to test how the layout handles overflow in the header text wrapper area',
                    })}
                        ${listen(ViraModal.events.modalClose, () => {
                            updateState({
                                modalOpen: false,
                            });
                        })}
                    >
                        Modal Content
                    </${ViraModal}>
                `;
            },
        });
        defineExample({
            title: 'customized',
            state() {
                return {
                    modalOpen: false,
                };
            },
            styles: css`
                ${ViraModal} {
                    min-width: 500px;
                    border-radius: 4px;
                    ${ViraModal.cssVars['vira-modal-max-width'].name}: 500px;
                    ${viraFormCssVars['vira-form-modal-backdrop-color']
                        .name}: rgba(255, 255, 255, 0.4);
                }
            `,
            render({state, updateState}) {
                return html`
                    <button
                        ${listen('click', () => {
                            updateState({
                                modalOpen: true,
                            });
                        })}
                    >
                        Show Modal
                    </button>
                    <${ViraModal.assign({
                        open: state.modalOpen,
                        modalTitle: 'Modal title',
                        modalSubtitle:
                            'This long subtitle wraps because the modal max width css var caps the modal width.',
                    })}
                        ${listen(ViraModal.events.modalClose, () => {
                            updateState({
                                modalOpen: false,
                            });
                        })}
                    >
                        Modal Content
                    </${ViraModal}>
                `;
            },
        });
        defineExample({
            title: 'no content padding',
            state() {
                return {
                    modalOpen: false,
                };
            },
            render({state, updateState}) {
                return html`
                    <button
                        ${listen('click', () => {
                            updateState({
                                modalOpen: true,
                            });
                        })}
                    >
                        Show Modal
                    </button>
                    <${ViraModal.assign({
                        open: state.modalOpen,
                        modalTitle: 'Modal title',
                        noContentPadding: true,
                    })}
                        ${listen(ViraModal.events.modalClose, () => {
                            updateState({
                                modalOpen: false,
                            });
                        })}
                    >
                        Modal Content
                    </${ViraModal}>
                `;
            },
        });
        defineExample({
            title: 'prevent dismissal',
            state() {
                return {
                    modalOpen: false,
                };
            },
            render({state, updateState}) {
                return html`
                    <button
                        ${listen('click', () => {
                            updateState({
                                modalOpen: true,
                            });
                        })}
                    >
                        Show Modal
                    </button>
                    <${ViraModal.assign({
                        open: state.modalOpen,
                        modalTitle: 'Modal title',
                        preventDismissal: true,
                    })}>
                        <button
                            ${listen('click', () => {
                                updateState({
                                    modalOpen: false,
                                });
                            })}
                        >
                            Finish
                        </button>
                    </${ViraModal}>
                `;
            },
        });
    },
});
