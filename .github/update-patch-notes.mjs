import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const origin = "https://rs.runescape.com";
const feed = new URL("../latest-patch-notes.json", import.meta.url);

export function newestPatchLink(pages) {
  let newest = null;
  for (const html of pages) {
    for (const [, , href] of html.matchAll(/<a\b[^>]*\shref\s*=\s*(["'])(.*?)\1/gi)) {
      if (!href.startsWith("/news/") && !href.startsWith(origin + "/news/")) continue;
      const article = new URL(href, origin);
      const match = article.pathname.match(/^\/news\/(\d+)-([a-z0-9-]+)\/?$/i);
      if (!match || !/(?:^|-)(?:patch-notes|patch-news|patch-week|hotfix(?:es)?|coldfix(?:es)?)(?:-|$)/i.test(match[2])) continue;
      const id = Number(match[1]);
      if (!newest || id > newest.id) newest = { id, url: origin + article.pathname };
    }
  }
  return newest;
}

async function updatePatchLink() {
  const results = await Promise.allSettled(["/", "/news"].map(async path => {
    const response = await fetch(origin + path, { signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error(`RuneScape ${path} returned ${response.status}`);
    return response.text();
  }));
  const pages = results.filter(result => result.status === "fulfilled").map(result => result.value);
  const newest = newestPatchLink(pages);
  if (!newest) throw new Error("No official patch links found. The saved link was preserved.");
  const current = JSON.parse(await readFile(feed, "utf8"));
  if (newest.id > current.id) await writeFile(feed, JSON.stringify(newest, null, 2) + "\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await updatePatchLink();
}
