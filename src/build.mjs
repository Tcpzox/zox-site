import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Run node src/build.mjs after editing the templates. Output is plain static HTML.
const src = dirname(fileURLToPath(import.meta.url));
const read = name => readFileSync(join(src, name), 'utf8').trimEnd();
const pages = [
  ['index', 'Overview', 'Roblox launcher and FastFlag manager for Windows', 'Manage FastFlags on any Windows version of Roblox, including sessions opened with third-party launchers.', ['flag', 'demo', 'snake']],
  ['features', 'Features', 'Explore all Zox features', 'Search the launcher, Flag Manager, Listfix, community board, Windows tweaks, settings and more.', ['features','gallery']],
  ['changelog', 'Changelog', 'Changelog', 'See what changed in each Zox release, from the first Windows build to the latest installer.', []],
  ['community', 'Community', 'Community and support', 'Join the Zox Discord, find support and learn about the in-app community board.', ['community']],
  ['download', 'Download', 'Download Zox for Windows', 'Compare the installer, portable and standalone versions of Zox for Windows x64.', ['download']],
];
const sprite = read('symbols.html');
const template = read('layout.html');
const wordmark = read('../assets/wordmark.svg').replace('viewBox="0 0 1945.83 648.66"', 'viewBox="-5 -3 1956 655" width="1536" height="512"');

// Keep the navigation palette in step with the feature directory.
const keywords = {
  index: 'home',
  changelog: 'release history notes versions',
  community: 'discord server invite help support',
  download: 'installer portable standalone windows',
};
const entries = [
  ['Play Snake', 'index.html#snake', 'game', 'Game', 'playground arcade'],
  ['App preview', 'index.html#app-demo', 'screen', 'Demo', 'playground sample'],
  ...pages.map(([id, label]) => [label, id + '.html', 'arrow', 'Page', keywords[id]]),
  ['Screenshots', 'features.html#screenshots', 'screen', 'Gallery'],
  ['Frequently asked questions', 'community.html#faq', 'info', 'FAQ']
];
for (const [,id,icon,name,description] of read('features.html').matchAll(/<details id="([^"]+)">\s*<summary>{{(\w+)}}<span><strong>([^<]+)<\/strong><small>([^<]+)<\/small>/g)) {
  entries.push([name, 'features.html#' + id, icon, 'Feature', description]);
}
const destinations = entries.map(([name,href,icon,kind,terms]) =>
  `<a href="${href}"${terms ? ` data-terms="${terms.replaceAll('"','&quot;')}"` : ''}>{{${icon}}}<span>${name}</span><small>${kind}</small></a>`).join('\n      ');

for (const [id, , title, description, scripts] of pages) {
  const current = item => item === id ? ' aria-current="page"' : '';
  const fields = {
    title, description, id, wordmark, sprite,
    nav: pages.slice(0,-1).map(([key,name]) =>
      `<a href="${key}.html"${current(key)}>${name}</a>`).join('\n        '),
    downloadCurrent: current('download'),
    scripts: scripts.map(s => `<script src="${s}.js" defer></script>`).join('\n  '),
    content: read(id+'.html'),
    invite: 'https://discord.gg/jedng9tkrC'
  };
  const html = template.replace('{{destinations}}',destinations).replace('{{content}}', fields.content).replace(/{{(\w+)}}/g, (_, key) => {
    if (Object.hasOwn(fields,key)) return fields[key];
    if (!sprite.includes(`id="i-${key}"`)) throw Error('Unknown icon: '+key);
    return `<svg aria-hidden="true" class="icon"><use href="#i-${key}"></use></svg>`;
  });
  writeFileSync(join(src,'..',id+'.html'), html+'\n');
}
