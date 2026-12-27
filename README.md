# ward-abdelhafez.github.io

Engineering notes and open-source projects by Ward, served at <https://ward-abdelhafez.github.io/>.

A small Node script turns Markdown into static HTML. The site uses system fonts and loads nothing from other hosts. Its only JavaScript is the light/dark toggle.

## Run it locally

You need Node.js 20 or newer.

```bash
npm ci
npm start        # builds, then serves http://localhost:4000
```

`npm run build` writes the site to `dist/` without serving it. After an edit, run `npm start` again.

## Add a post

Create `posts/my-post.md`. The file name becomes the URL: `/posts/my-post/`.

```markdown
---
title: "My post"
date: 2027-01-31
description: "One sentence for the home page, feed, and link previews."
---

The post starts here, in Markdown.
```

- Add `draft: true` to keep a post out of the build.
- Put images in `static/` and link to them from the site root, for example `![Block diagram](/diagram.png)`.
- The home page, RSS feed, sitemap, and `llms.txt` update themselves.

The bio and project list are in `site.config.mjs`.

## Deployment

Every push to `main` runs `.github/workflows/deploy.yml`, which builds the site and publishes `dist/` to GitHub Pages.

One-time setup: in the repository, open **Settings > Pages** and set **Source** to **GitHub Actions**. To publish again without a new commit, open **Actions > Deploy to GitHub Pages** and choose **Run workflow**.

## Layout

| Path | Contents |
| --- | --- |
| `posts/` | Posts, one Markdown file each |
| `site.config.mjs` | Bio, projects, and site details |
| `static/` | Files copied as they are, including `style.css` |
| `scripts/build.mjs` | Page templates, feed, sitemap, and `llms.txt` |
| `scripts/ecg.mjs` | The ECG strip on the home page |
| `scripts/serve.mjs` | Local preview server |
