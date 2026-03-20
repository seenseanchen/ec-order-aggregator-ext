import { defineManifest } from '@crxjs/vite-plugin';

const supportedMatches = [
  '*://*.pchome.com.tw/*',
  '*://*.momo.com.tw/*',
  '*://*.shopee.tw/*',
  '*://tw.buy.yahoo.com/*',
];

export default defineManifest({
  manifest_version: 3,
  name: 'EC Order Aggregator',
  description: '整合台灣電商訂單紀錄，於 Side Panel 統一檢視。',
  version: '0.1.6',
  permissions: ['storage', 'activeTab', 'sidePanel', 'scripting'],
  host_permissions: supportedMatches,
  action: {
    default_title: 'EC Order Aggregator',
  },
  background: {
    service_worker: 'src/background/index.ts',
    type: 'module',
  },
  side_panel: {
    default_path: 'src/sidepanel/index.html',
  },
  content_scripts: [
    {
      matches: supportedMatches,
      js: ['src/content/index.ts'],
      run_at: 'document_idle',
    },
  ],
});
