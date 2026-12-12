import {assert} from '@augment-vir/assert';
import {awaitedBlockingMap} from '@augment-vir/common';
import {describe, it, testWeb} from '@augment-vir/test';
import {html} from 'element-vir';
import {ViraLink} from './vira-link.element.js';

describe(ViraLink.tagName, () => {
    it('only underlines while link styles are on', async () => {
        const textDecorations = await awaitedBlockingMap(
            [
                false,
                true,
            ],
            async (disableLinkStyles) => {
                const link = await testWeb.render(html`
                    <${ViraLink.assign({
                        link: {
                            url: 'https://example.com',
                            newTab: false,
                        },
                        disableLinkStyles,
                    })}>
                        Example
                    </${ViraLink}>
                `);

                return getComputedStyle(link).textDecorationLine;
            },
        );

        assert.deepEquals(textDecorations, [
            'underline',
            'none',
        ]);
    });
});
