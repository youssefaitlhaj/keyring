import { fdate, t } from '@keyring/shared';

declare const __APP_VERSION__: string, __APP_COMMIT__: string, __APP_BUILT__: string;

/** "Version 1.2.0 (3b0aeb4), 19 Dec 2026": which build this is, to tell apart what runs here and what is deployed. */
export const versionText = () => typeof __APP_VERSION__ === 'undefined' ? '' // a test run outside Vite
  : t('Version {v}', { v: __APP_COMMIT__ ? `${__APP_VERSION__} (${__APP_COMMIT__})` : __APP_VERSION__ }) + `, ${fdate(__APP_BUILT__)}`;
