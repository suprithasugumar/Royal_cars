import type { Config } from 'tailwindcss';
import royalCarsPreset from '../packages/ui/tailwind-preset';

const config: Config = {
  presets: [royalCarsPreset as Config],
  content: [
    './index.html',
    './src/**/*.{ts,tsx}',
    '../packages/ui/src/**/*.{ts,tsx}',
  ],
};

export default config;
