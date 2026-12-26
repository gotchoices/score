import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/** @type {import('@sveltejs/kit').Config} */
const config = {
  preprocess: vitePreprocess(),
  kit: {
    // Static files only: the app is itself a Sereus peer, so there is nothing for a server to do.
    // `fallback` makes every address load the app, which then routes in the browser.
    adapter: adapter({ fallback: 'index.html' })
  }
};

export default config;
