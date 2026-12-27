// Builds the site into dist/. Usage: npm run build
import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import MarkdownIt from 'markdown-it';
import { parse as parseYaml } from 'yaml';
import site from '../site.config.mjs';
import { ecgStrip } from './ecg.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const abs = (path) => new URL(path, site.url).href;
const longDate = (iso) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const rssDate = (iso) => new Date(`${iso}T00:00:00Z`).toUTCString();

async function write(path, content) {
  const file = join(dist, path);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, content);
}

// ---------- Markdown ----------

const md = new MarkdownIt({ html: true });

// Wide tables scroll inside their own focusable region instead of the page.
md.renderer.rules.table_open = () => '<div class="scroll" role="region" aria-label="Table" tabindex="0"><table>\n';
md.renderer.rules.table_close = () => '</table></div>\n';

// Give h2 and h3 ids so sections can be linked to.
md.core.ruler.push('heading_ids', (state) => {
  const used = new Set();
  state.tokens.forEach((token, i) => {
    if (token.type !== 'heading_open' || !['h2', 'h3'].includes(token.tag)) return;
    const base =
      state.tokens[i + 1].content.toLowerCase().replace(/['’`]/g, '').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'section';
    let id = base;
    for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
    used.add(id);
    token.attrSet('id', id);
  });
});

function parsePost(filename, source) {
  const fail = (message) => {
    throw new Error(`posts/${filename}: ${message}`);
  };
  const match = source.replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!match) fail('missing front matter (a block between two --- lines at the top)');
  const meta = parseYaml(match[1]) ?? {};
  for (const key of ['title', 'date', 'description']) if (!meta[key]) fail(`front matter needs "${key}"`);

  const date = String(meta.date);
  const parsed = new Date(`${date}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(+parsed) || parsed.toISOString().slice(0, 10) !== date)
    fail(`date must be a real YYYY-MM-DD date, got "${date}"`);

  const slug = filename.replace(/\.md$/, '');
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) fail('use lowercase letters, digits and hyphens in the file name; it becomes the URL');

  // The template prints the title, so drop a leading "# Title" that repeats it.
  const title = String(meta.title);
  const body = match[2].trim().replace(/^# +(.+?) *(?:\n+|$)/, (line, text) => (text === title ? '' : line));

  const path = `/posts/${slug}/`;
  return { slug, title, date, description: String(meta.description), draft: meta.draft === true, path, url: abs(path), html: md.render(body) };
}

// ---------- Templates ----------

const css = await readFile(join(root, 'static/style.css'));
const cssHref = `/style.css?v=${createHash('sha256').update(css).digest('hex').slice(0, 8)}`;

// Runs before first paint so a saved theme never flashes the wrong colours.
const themeInit = `try{const t=localStorage.getItem('theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch{}`;

const themeToggle = `(()=>{
const root=document.documentElement,button=document.getElementById('theme'),system=matchMedia('(prefers-color-scheme: dark)');
const now=()=>root.dataset.theme||(system.matches?'dark':'light');
const other=()=>now()==='dark'?'light':'dark';
const label=()=>{button.textContent=other()==='dark'?'Dark mode':'Light mode'};
button.onclick=()=>{
const next=other(),same=next===(system.matches?'dark':'light');
if(same)delete root.dataset.theme;else root.dataset.theme=next;
try{same?localStorage.removeItem('theme'):localStorage.setItem('theme',next)}catch{}
label()};
system.addEventListener('change',label);label();button.hidden=false})()`;

function page({ title, description, path, main, type = 'website', published, before = '', noindex = false }) {
  const url = abs(path);
  return `<!DOCTYPE html>
<html lang="${site.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="author" content="${esc(site.author)}">
${noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${url}">
<meta property="og:type" content="${type}">
<meta property="og:site_name" content="${esc(site.title)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url}">
<meta name="twitter:card" content="summary">`}${published ? `
<meta property="article:published_time" content="${published}">
<meta property="article:author" content="${esc(site.author)}">` : ''}
<meta name="color-scheme" content="light dark">
<script>${themeInit}</script>
<link rel="stylesheet" href="${cssHref}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="alternate" type="application/rss+xml" title="${esc(site.title)}" href="/feed.xml">
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="wrap">
<a class="home" href="/"${path === '/' ? ' aria-current="page"' : ''}>${esc(site.title)}</a>
<nav aria-label="Site"><a href="/#writing">Writing</a> <a href="${site.github}" rel="me">GitHub</a> <button id="theme" type="button" hidden></button></nav>
</header>
${before}<main id="main" class="wrap" tabindex="-1">
${main}
</main>
<footer class="wrap"><a href="/feed.xml">RSS feed</a> <a href="${site.github}">GitHub</a></footer>
<script>${themeToggle}</script>
</body>
</html>
`;
}

const homePage = (posts) =>
  page({
    title: site.title,
    description: site.bio.join(' '),
    path: '/',
    before: `${ecgStrip()}\n`,
    main: `<h1>${esc(site.bio[0])}</h1>
<p class="lede">${esc(site.bio[1])}</p>
<section aria-labelledby="projects">
<h2 id="projects">Projects</h2>
<ul class="list">
${site.projects.map((p) => `<li><h3><a href="${p.url}">${esc(p.name)}</a></h3><p>${esc(p.description)}</p></li>`).join('\n')}
</ul>
</section>
<section aria-labelledby="writing">
<h2 id="writing">Writing</h2>
<ul class="list">
${posts.map((p) => `<li><h3><a href="${p.path}">${esc(p.title)}</a></h3><p>${esc(p.description)}</p><time datetime="${p.date}">${longDate(p.date)}</time></li>`).join('\n')}
</ul>
</section>`,
  });

const postPage = (p) =>
  page({
    title: p.title,
    description: p.description,
    path: p.path,
    type: 'article',
    published: p.date,
    main: `<article>
<h1>${esc(p.title)}</h1>
<p class="byline">${esc(site.author)}, <time datetime="${p.date}">${longDate(p.date)}</time></p>
${p.html}</article>`,
  });

// Feed readers show content away from the site, so root-relative links become absolute.
const forFeed = (post) =>
  post.html
    .replace(/(href|src)="\/(?!\/)/g, `$1="${site.url}/`)
    .replace(/href="#/g, `href="${post.url}#`)
    .replaceAll(']]>', ']]]]><![CDATA[>');

const rss = (posts) => `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:dc="http://purl.org/dc/elements/1.1/">
<channel>
<title>${esc(site.title)}</title>
<link>${abs('/')}</link>
<description>${esc(site.description)}</description>
<language>${site.lang}</language>
<atom:link href="${abs('/feed.xml')}" rel="self" type="application/rss+xml"/>
${posts.map((p) => `<item>
<title>${esc(p.title)}</title>
<link>${p.url}</link>
<guid isPermaLink="true">${p.url}</guid>
<pubDate>${rssDate(p.date)}</pubDate>
<dc:creator>${esc(site.author)}</dc:creator>
<description>${esc(p.description)}</description>
<content:encoded><![CDATA[${forFeed(p)}]]></content:encoded>
</item>`).join('\n')}
</channel>
</rss>
`;

const sitemap = (posts) => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
<url><loc>${abs('/')}</loc>${posts[0] ? `<lastmod>${posts[0].date}</lastmod>` : ''}</url>
${posts.map((p) => `<url><loc>${p.url}</loc><lastmod>${p.date}</lastmod></url>`).join('\n')}
</urlset>
`;

const llms = (posts) => `# ${site.title}

> ${site.bio.join(' ')}

Author: ${site.author} (${site.github})

## Projects

${site.projects.map((p) => `- [${p.name}](${p.url}): ${p.description}`).join('\n')}

## Posts

${posts.map((p) => `- [${p.title}](${p.url}): ${p.description} Published ${p.date}.`).join('\n')}

## Feeds

- [RSS](${abs('/feed.xml')}): Full text of every post.
- [Sitemap](${abs('/sitemap.xml')}): All page URLs.
`;

// ---------- Build ----------

const files = (await readdir(join(root, 'posts'))).filter((f) => f.endsWith('.md'));
const posts = (await Promise.all(files.map(async (f) => parsePost(f, await readFile(join(root, 'posts', f), 'utf8')))))
  .filter((p) => !p.draft)
  .sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));

await rm(dist, { recursive: true, force: true });
await cp(join(root, 'static'), dist, { recursive: true });
await write('index.html', homePage(posts));
for (const p of posts) await write(`posts/${p.slug}/index.html`, postPage(p));
await write(
  '404.html',
  page({
    title: 'Page not found',
    description: 'This page does not exist.',
    path: '/404.html',
    noindex: true,
    main: '<h1>Page not found</h1>\n<p>There is nothing at this address. The <a href="/">home page</a> lists every project and post.</p>',
  }),
);
await write('feed.xml', rss(posts));
await write('sitemap.xml', sitemap(posts));
await write('llms.txt', llms(posts));
await write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${abs('/sitemap.xml')}\n`);

console.log(`Built ${posts.length} post${posts.length === 1 ? '' : 's'} into dist/`);
