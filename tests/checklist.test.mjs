import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const read = name => readFileSync(new URL("../" + name, import.meta.url), "utf8");
const app = read("app.js");

// Evaluate the production handlers without starting the DOM or service worker.
function section(start, end) {
  const from = app.indexOf(start);
  const to = app.indexOf(end, from + start.length);
  assert.ok(from >= 0 && to > from);
  return app.slice(from, to);
}

function setup({ stored, now = "2024-05-01T00:00:00Z" } = {}) {
  const elements = new Map();
  const storage = new Map();
  const events = [];
  if (stored) storage.set("rschecklist-v2", JSON.stringify(stored));
  let blockWrites = false;
  const element = id => {
    if (!elements.has(id)) elements.set(id, { hidden: true, close() {} });
    return elements.get(id);
  };
  const context = vm.createContext({
    URL, TextDecoder, TextEncoder, atob, btoa, CustomEvent,
    Date: class extends Date {
      constructor(...args) { super(...(args.length ? args : [now])); }
      static now() { return Date.parse(now); }
    },
    document: { getElementById: element },
    localStorage: {
      getItem: key => storage.get(key) ?? null,
      setItem(key, value) {
        if (blockWrites) throw new Error("Storage unavailable");
        storage.set(key, value);
      }
    },
    window: { dispatchEvent: event => events.push(event.type) },
    askConfirm: async () => true,
    snap() {},
    applyTheme() {},
    fillProf() {},
    render() {}
  });
  const run = source => vm.runInContext(source, context);
  for (const name of ["defaults.js", "note-content.js", "quick-links.js"]) run(read(name));
  run(section("const $=", "function streakOf("));
  run(section("const fixUrl=", "function celebrate("));
  run(section("function validSavedOneTime(", "let oneTimeEditor"));
  run(section("function encodeBackup(", "function syncImportInput("));
  run(section("function parseImport(", '$("defs").onclick='));
  run(section("window.RSChecklist={", "\n};") + "\n};");
  return {
    run, storage, element, events,
    blockWrites: value => { blockWrites = value; },
    snapshot: () => JSON.parse(run("JSON.stringify(window.RSChecklist.getRoot())"))
  };
}

const link = { id: "guide", name: "Guide", url: "https://example.com/guide" };
const profile = () => ({ tasks: { daily: [], weekly: [], monthly: [] }, done: { daily: {}, weekly: {}, monthly: {} }, cycle: {} });
const root = (data, quickLinks) => ({ current: "p1", profiles: { p1: { name: "Main", data } }, quickLinks });

test("loads a legacy single-character save and preserves the edit timestamp", () => {
  const data = { ...profile(), oneTime: ["Check Café"] };
  const { run, snapshot, storage } = setup({ stored: data });
  storage.set("rschecklist-v2.modified", "123");
  run("load()");
  const saved = snapshot();
  assert.equal(saved.profiles.p1.data.oneTime[0].name, "Check Café");
  assert.equal(saved.quickLinks.length, 2);
  assert.equal(storage.get("rschecklist-v2.modified"), "123");
});

test("normalizes Quick Links on local load and cloud restore", () => {
  const stored = root(profile(), [null, { ...link, url: "ftp://example.com" }, link]);
  const { run, snapshot, storage } = setup({ stored });
  run("load()");
  assert.deepEqual(snapshot().quickLinks, [link]);
  assert.deepEqual(JSON.parse(storage.get("rschecklist-v2")).quickLinks, [link]);
  run(`window.RSChecklist.setRoot(${JSON.stringify(root(profile(), [null, link]))})`);
  assert.deepEqual(snapshot().quickLinks, [link]);
  run(`window.RSChecklist.setRoot(${JSON.stringify(root(profile(), []))})`);
  assert.deepEqual(snapshot().quickLinks, []);
});

test("restores an exported backup with Unicode and filters malformed links", async () => {
  const { run, snapshot, element } = setup();
  run("load()");
  const exported = root(profile(), [null, { ...link, name: "Café 🐉" }]);
  element("imp").value = run(`encodeBackup(${JSON.stringify(exported)})`);
  await element("go").onclick();
  assert.equal(element("err").hidden, true);
  assert.deepEqual(snapshot().quickLinks, [{ ...link, name: "Café 🐉" }]);
});

test("reports a local save failure and clears it after a successful retry", () => {
  const { run, storage, element, events, blockWrites } = setup();
  run("load()");
  blockWrites(true);
  run("save()");
  assert.equal(element("localSaveError").hidden, false);
  assert.match(element("localSaveError").textContent, /Export a backup/);
  assert.deepEqual(events, ["rschecklist:save"]);
  blockWrites(false);
  run("save()");
  assert.equal(element("localSaveError").hidden, true);
  assert.ok(storage.has("rschecklist-v2"));
  assert.ok(storage.has("rschecklist-v2.modified"));
});

test("clears progress at the UTC reset boundary and preserves it just before", () => {
  const data = profile();
  const previous = { daily: "2024-04-30", weekly: "2024-04-24", monthly: "2024-04-01" };
  for (const [cycle, date] of Object.entries(previous)) {
    data.cycle[cycle] = Date.parse(date);
    data.tasks[cycle] = [{ id: "task", name: "Test task", subs: [] }];
    data.done[cycle] = { task: true };
  }
  const stored = root(data, []);
  const before = setup({ stored, now: "2024-04-30T23:59:59.999Z" });
  assert.equal(before.run("load(); checkResets()"), false);
  assert.deepEqual(before.snapshot().profiles.p1.data.done, data.done);

  const boundary = setup({ stored });
  assert.equal(boundary.run("load(); checkResets()"), true);
  assert.deepEqual(boundary.snapshot().profiles.p1.data.done, { daily: {}, weekly: {}, monthly: {} });
  assert.equal(boundary.run("checkResets()"), false);
});
