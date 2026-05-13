module.exports = {
  packagerConfig: {
    name: 'WaysideRecorder',
    executableName: 'wayside-recorder',
    icon: './assets/icons/icon',
    asar: true,
    appBundleId: 'com.wayside.recorder',
    appCopyright: 'Copyright (C) 2026 Wayside Team',
  },
  makers: [
    {
      name: '@electron-forge/maker-squirrel',
      config: {
        name: 'wayside_recorder',
        setupExe: 'WaysideRecorder-Setup.exe',
        setupIcon: './assets/icons/icon.ico',
        noMsi: true,
      },
    },
  ],
  plugins: [
    {
      name: '@electron-forge/plugin-vite',
      config: {
        build: [
          {
            entry: 'src/renderer/index.html',
            config: 'vite.config.js',
          },
        ],
      },
    },
  ],
};
