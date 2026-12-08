// Grouping the Agents list by repo: pure functions over the host snapshots, so
// the rules can be tested without a window.

import { projectOf } from "./abbr.js";

// The machine a terminal lives on, from its address (`box/t7`), or null here.
export const machineOf = (a) => (a.address?.includes("/") ? a.address.split("/")[0] : null);

// The repo each space is working in: the project most of its panes' folders
// belong to, else the folder its terminals start in. A space is the operational
// unit, so it gets one repo even when a stray shell sits somewhere else.
export function reposOfSpaces(spaceList, paneList) {
  const spaceOfTab = new Map(spaceList.flatMap((s) => (s.tabs ?? []).map((tab) => [tab.id, s.id])));
  const counts = new Map(spaceList.map((s) => [s.id, new Map()]));
  for (const p of paneList) {
    const space = spaceOfTab.get(p.tab);
    if (!space) continue;
    const repo = projectOf(p.cwd);
    if (!repo) continue;
    const seen = counts.get(space);
    seen.set(repo, (seen.get(repo) ?? 0) + 1);
  }
  const out = new Map();
  for (const s of spaceList) {
    let best = "";
    let bestCount = 0;
    // Strictly greater, so a tie goes to the first pane in app order.
    for (const [repo, count] of counts.get(s.id)) if (count > bestCount) { best = repo; bestCount = count; }
    out.set(s.id, best || projectOf(s.folder));
  }
  return out;
}

// Repos in the app's order: the first space each one holds. A space with no
// project is "Other", after every named repo.
export function repoRanks(spaceList, repoAt) {
  const repos = [];
  for (const s of spaceList) {
    const repo = repoAt.get(s.id);
    if (repo && !repos.includes(repo)) repos.push(repo);
  }
  return { rank: new Map(repos.map((repo, i) => [repo, i])), other: repos.length };
}

// Neighbouring rows of one repo become a repo section, then one group per space.
// The space keeps its machine: the repo is the first grouping, the machine is
// the second thing you need to know.
export function repoGroups(rows, repoAt, spaceAt) {
  const groups = [];
  for (const a of rows) {
    const repo = repoAt.get(a.space) ?? "";
    let section = groups.at(-1);
    if (!section || section.repo !== repo) {
      section = { id: `repo-group-${repo}`, label: repo || "Other", repo, repoGroup: true, groups: [] };
      groups.push(section);
    }
    const id = `sp-${a.space}`;
    let g = section.groups.at(-1);
    if (g?.id !== id) {
      const space = spaceAt.get(a.space);
      g = { id, label: a.space_name || "", status: null, machine: space ? space.machine : machineOf(a), members: [] };
      section.groups.push(g);
    }
    g.members.push(a);
  }
  return groups;
}
