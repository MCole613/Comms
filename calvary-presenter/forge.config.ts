import type { ForgeConfig } from '@electron-forge/shared-types';
import { MakerZIP } from '@electron-forge/maker-zip';
import { MakerDMG } from '@electron-forge/maker-dmg';
import { VitePlugin } from '@electron-forge/plugin-vite';
import { FusesPlugin } from '@electron-forge/plugin-fuses';
import { FuseV1Options, FuseVersion } from '@electron/fuses';

/**
 * Packaging notes
 * - Vite bundles main, preload and renderer; only `.vite/` is copied into the app.
 * - better-sqlite3's JavaScript is bundled; its prebuilt N-API binaries are
 *   shipped as an extra resource (`Resources/prebuilds`) and loaded explicitly
 *   by src/main/db/client.ts. N-API binaries are ABI-stable, so no Electron
 *   rebuild is needed.
 * - Drizzle SQL migrations ship as `Resources/drizzle`.
 */
/**
 * End-to-end test builds (CALVARY_E2E_BUILD=1) go to `out-e2e/` and keep the
 * inspector fuse enabled, because Playwright drives the main process through
 * it. Release builds (`npm run make`) never set this and keep every fuse locked.
 */
const e2eBuild = process.env.CALVARY_E2E_BUILD === '1';

const config: ForgeConfig = {
  outDir: e2eBuild ? 'out-e2e' : 'out',
  packagerConfig: {
    name: 'Calvary Presenter',
    executableName: 'calvary-presenter',
    appBundleId: 'org.calvary.presenter',
    appCategoryType: 'public.app-category.productivity',
    asar: true,
    extraResource: ['./drizzle', './node_modules/better-sqlite3/prebuilds'],
  },
  // Nothing to rebuild: better-sqlite3 ships N-API prebuilds that work in
  // Electron unchanged, so no compiler or Electron headers are needed.
  rebuildConfig: { onlyModules: [] },
  makers: [new MakerZIP({}, ['darwin', 'linux']), new MakerDMG({}, ['darwin'])],
  plugins: [
    new VitePlugin({
      build: [
        { entry: 'src/main/index.ts', config: 'vite.main.config.ts', target: 'main' },
        { entry: 'src/preload/operator.ts', config: 'vite.preload.config.ts', target: 'preload' },
        { entry: 'src/preload/output.ts', config: 'vite.preload.config.ts', target: 'preload' },
      ],
      renderer: [{ name: 'main_window', config: 'vite.renderer.config.ts' }],
    }),
    new FusesPlugin({
      version: FuseVersion.V1,
      [FuseV1Options.RunAsNode]: false,
      [FuseV1Options.EnableCookieEncryption]: true,
      [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
      [FuseV1Options.EnableNodeCliInspectArguments]: e2eBuild,
      [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
      [FuseV1Options.OnlyLoadAppFromAsar]: true,
    }),
  ],
};

export default config;
