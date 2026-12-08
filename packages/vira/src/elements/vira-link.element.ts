import {assertWrap} from '@augment-vir/assert';
import {type PartialWithUndefined, type RequireExactlyOne} from '@augment-vir/common';
import {
    attributes,
    css,
    html,
    ifDefined,
    listen,
    type AttributeValues,
    type CSSResult,
} from 'element-vir';
import {type SpaRoute, type SpaRouter} from 'spa-router-vir';
import {listenTo} from 'typed-event-target';
import {viraTheme} from '../styles/vira-color-theme.js';
import {defineViraElement} from '../util/define-vira-element.js';

/**
 * The route properties required for using {@link ViraLink} with a route.
 *
 * @category Internal
 */
export type ViraLinkRoute = Readonly<{
    route: SpaRoute<any, any, any>;
    router: {
        /** Creates the link's `href` from `route`. */
        createRouteUrl: SpaRouter<any, any, any>['createRouteUrl'];
        /**
         * Navigates to `route` on a plain click and returns whether it did. Other clicks, such as
         * opening the link in a new tab, are left to the browser.
         */
        setRouteOnDirectNavigation: SpaRouter<any, any, any>['setRouteOnDirectNavigation'];
    };
    scrollToTop?: boolean;
}>;

/**
 * A hyperlink wrapper element that can be configured to emit route change events rather than just
 * being a raw link.
 *
 * @category Link
 * @category Elements
 * @see https://electrovir.github.io/vira/book/elements/vira-link
 */
export const ViraLink = defineViraElement<
    RequireExactlyOne<{
        /**
         * A full raw URL link that will navigate the current window away or open a new tab. If this
         * property is provided for the inputs, don't provide a route property.
         */
        link: {
            url: string;
            newTab: boolean;
        };
        /**
         * A route that'll change that current page without navigating the window. If this property
         * is provided for the inputs, don't provide a link property.
         */
        route: ViraLinkRoute;
    }> &
        PartialWithUndefined<{
            /** Styles that will be applied directly to the inner elements. */
            stylePassthrough: Readonly<PartialWithUndefined<{a: CSSResult}>>;
            /** Attributes that will be applied directly to the inner elements. */
            attributePassthrough: Readonly<PartialWithUndefined<{a: AttributeValues}>>;
            /** If set to true, internal link styles are not applied. */
            disableLinkStyles: boolean;
        }>
>()({
    tagName: 'vira-link',
    state() {
        return {
            /** Removes event listeners registered during init. */
            cleanupListeners: undefined as undefined | (() => void),
        };
    },
    hostClasses: {
        'vira-link-link-styles'({inputs}) {
            return !inputs.disableLinkStyles;
        },
    },
    styles({hostClasses}) {
        return css`
            :host {
                display: inline;
            }

            a {
                /**
                 * Lays out the link's contents however the host is set to, such as a flex host
                 * centering an icon and label. A plain inline anchor around block content (such as
                 * rotated text) leaves Safari sizing the host smaller than what it paints.
                 */
                display: inherit;
            }

            a,
            a:visited,
            a:active,
            a:link,
            a:hover {
                color: inherit;
                text-decoration: inherit;
                white-space: inherit;
            }

            ${hostClasses['vira-link-link-styles'].selector} {
                text-decoration: underline;

                &:hover a,
                & a:hover {
                    color: ${viraTheme.colors['vira-blue-foreground-non-body'].foreground.value};
                }

                &:active a,
                & a:active {
                    color: ${viraTheme.colors['vira-blue-foreground-body'].foreground.value};
                }
            }
        `;
    },
    init({state, updateState, host}) {
        state.cleanupListeners?.();

        let propagating = false;

        const listenerRemovers = [
            listenTo(host, 'click', (event) => {
                if (propagating) {
                    return;
                }

                const anchorElement = assertWrap.instanceOf(
                    host.shadowRoot.querySelector('a'),
                    HTMLAnchorElement,
                );

                if (event.composedPath().includes(anchorElement)) {
                    return;
                }

                event.preventDefault();
                event.stopPropagation();
                propagating = true;
                anchorElement.dispatchEvent(new MouseEvent(event.type, event));
                propagating = false;
            }),
        ];

        updateState({
            cleanupListeners() {
                listenerRemovers.forEach((remover) => remover());
            },
        });
    },
    cleanup({state, updateState}) {
        state.cleanupListeners?.();
        updateState({
            cleanupListeners: undefined,
        });
    },
    render({inputs}) {
        function clickCallback(event: MouseEvent) {
            if (!inputs.route) {
                return;
            }

            const routed = inputs.route.router.setRouteOnDirectNavigation(
                inputs.route.route,
                event,
            );

            if (routed && inputs.route.scrollToTop) {
                window.scrollTo({
                    left: 0,
                    top: 0,
                    behavior: 'instant',
                });
            }
        }

        if (inputs.link?.newTab) {
            /** Noopener and noreferrer are needed for security reasons, do not remove! */
            return html`
                <a
                    href=${inputs.link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    ${attributes(inputs.attributePassthrough?.a)}
                    style=${ifDefined(inputs.stylePassthrough?.a)}
                >
                    <slot></slot>
                </a>
            `;
        } else {
            const linkUrl: string = inputs.link
                ? inputs.link.url
                : inputs.route.router.createRouteUrl(inputs.route.route).url;

            /** Noopener and noreferrer are needed for security reasons, do not remove! */
            return html`
                <a
                    href=${linkUrl}
                    rel="noopener noreferrer"
                    ${attributes(inputs.attributePassthrough?.a)}
                    style=${ifDefined(inputs.stylePassthrough?.a)}
                    ${listen('click', clickCallback)}
                >
                    <slot></slot>
                </a>
            `;
        }
    },
});
