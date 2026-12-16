import { defineConfig } from 'astro/config';
import { satteri } from '@astrojs/markdown-satteri';
import { satteriFlowchart } from './scripts/remark-flowchart.mjs';

export default defineConfig({
  site: 'https://helix128.github.io',
  base: '/hyperai',
  trailingSlash: 'always',
  markdown: { processor: satteri({ mdastPlugins: [satteriFlowchart] }) },
});
