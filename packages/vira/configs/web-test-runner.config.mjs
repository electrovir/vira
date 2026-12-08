import {defineConfig} from '@virmator/test/configs/web-test-runner.config.base.mjs';
import {dirname} from 'path';
import {fileURLToPath, pathToFileURL} from 'url';

const baseConfig = defineConfig({
    coveragePercent: 0,
    packageRootDirPath: dirname(dirname(fileURLToPath(import.meta.url))),
    extraScreenshotOptions: {},
});

const browserStopTimeoutMs = 60_000;

/**
 * Stops waiting on a browser that won't close. Web-test-runner exits only once every browser's
 * `stop()` resolves, and on Windows CI one of them sometimes never does, hanging the job after all
 * tests passed. Playwright force-kills its browsers when the process exits, so giving up here is
 * safe.
 *
 * Replaces the one method rather than wrapping the launcher in a new object, because plugins reach
 * for launcher methods beyond the documented interface.
 */
function withStopTimeout(launcher) {
    const stop = launcher.stop?.bind(launcher);
    if (!stop) {
        return launcher;
    }

    launcher.stop = async () => {
        let timeoutId;
        const timedOut = new Promise((resolve) => {
            timeoutId = setTimeout(() => {
                console.warn(
                    `${launcher.name} did not close within ${browserStopTimeoutMs / 1000}s; no longer waiting for it (Playwright kills it on exit).`,
                );
                resolve();
            }, browserStopTimeoutMs);
        });

        try {
            await Promise.race([
                stop(),
                timedOut,
            ]);
        } finally {
            clearTimeout(timeoutId);
        }
    };

    return launcher;
}

/** @type {import('@web/test-runner').TestRunnerConfig} */
const webTestRunnerConfig = {
    ...baseConfig,
    browsers: baseConfig.browsers.map(withStopTimeout),
    port: 8103,
    concurrency: 1,
};

export default webTestRunnerConfig;

/** Log the full config if this file file is run directly as a script, for debugging. */
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
    console.info(JSON.stringify(webTestRunnerConfig, null, 4));
}
