// The repo grouping rules behind the Agents sidebar, tested as pure functions.
import { expect, test } from "bun:test";
import { repoGroups, repoRanks, reposOfSpaces } from "../mods/ids-agents/grouping.js";

const space = (id, { folder = "", machine = null, tabs = [] } = {}) => ({ id, folder, machine, tabs: tabs.map((tab) => ({ id: tab })) });
const pane = (tab, cwd) => ({ pane: `${tab}-pane`, tab, cwd });

test("a space gets the repo most of its panes work in", () => {
  const spaces = [space("s1", { folder: "/Users/j/Projects/kamino", tabs: ["t1"] })];
  const panes = [
    pane("t1", "/Users/j/Projects/home-one"),
    pane("t1", "/Users/j/Projects/home-one/apps/kanban"),
    pane("t1", "/Users/j/Projects/holocron"),
  ];
  expect(reposOfSpaces(spaces, panes).get("s1")).toBe("home-one");
});

test("a tie goes to the first pane in app order", () => {
  const spaces = [space("s1", { tabs: ["t1"] })];
  const panes = [pane("t1", "/Users/j/Projects/home-one"), pane("t1", "/Users/j/Projects/kamino")];
  expect(reposOfSpaces(spaces, panes).get("s1")).toBe("home-one");
});

test("panes with no project do not count, and the space folder is the fallback", () => {
  const spaces = [space("s1", { folder: "/Users/j/Projects/career", tabs: ["t1"] })];
  const panes = [pane("t1", "/Users/j"), pane("t1", "/tmp"), pane("t1", "/Users/j/Projects/home-one")];
  expect(reposOfSpaces(spaces, panes).get("s1")).toBe("home-one");
  const fallback = [space("s2", { folder: "/Users/j/Projects/career", tabs: ["t2"] })];
  expect(reposOfSpaces(fallback, [pane("t2", "/Users/j")]).get("s2")).toBe("career");
});

test("a space with no pane project and no folder has no repo", () => {
  expect(reposOfSpaces([space("s1")], []).get("s1")).toBe("");
});

test("a pane in a tab no space owns is ignored", () => {
  const spaces = [space("s1", { tabs: ["t1"] })];
  expect(reposOfSpaces(spaces, [pane("elsewhere", "/Users/j/Projects/home-one")]).get("s1")).toBe("");
});

test("a remote space resolves its repo from its own machine's folder", () => {
  const spaces = [space("home-one/sp1", { folder: "/home/home-one/Projects/home-one", machine: "home-one", tabs: ["home-one/tb1"] })];
  const panes = [pane("home-one/tb1", "/home/home-one/Projects/kamino")];
  expect(reposOfSpaces(spaces, panes).get("home-one/sp1")).toBe("kamino");
});

test("repos rank by the first space each holds, with no-project spaces last", () => {
  const spaces = [
    space("s1", { folder: "/Users/j/Projects/home-one" }),
    space("s2", { folder: "/Users/j/Projects/home-one" }),
    space("s3", { folder: "/Users/j/Projects/career" }),
    space("s4"),
  ];
  const repoAt = new Map([["s1", "home-one"], ["s2", "home-one"], ["s3", "career"], ["s4", ""]]);
  const ranks = repoRanks(spaces, repoAt);
  expect(ranks.rank.get("home-one")).toBe(0);
  expect(ranks.rank.get("career")).toBe(1);
  expect(ranks.other).toBe(2);
});

test("one repo section holds its spaces across machines, each with its machine", () => {
  const rows = [
    { address: "t1", space: "sp1", space_name: "brain" },
    { address: "t2", space: "sp1", space_name: "brain" },
    { address: "home-one/t3", space: "home-one/sp2", space_name: "hub" },
    { address: "t4", space: "sp3", space_name: "scratch" },
    { address: "inference1/t5", space: "inference1/sp9", space_name: "orphan" },
  ];
  const repoAt = new Map([["sp1", "home-one"], ["home-one/sp2", "home-one"], ["sp3", ""]]);
  const spaceAt = new Map([
    ["sp1", { machine: null }],
    ["home-one/sp2", { machine: "home-one" }],
    ["sp3", { machine: null }],
  ]);
  const groups = repoGroups(rows, repoAt, spaceAt);
  expect(groups.map((g) => g.label)).toEqual(["home-one", "Other"]);
  expect(groups[0].groups.map((g) => g.label)).toEqual(["brain", "hub"]);
  expect(groups[0].groups.map((g) => g.machine)).toEqual([null, "home-one"]);
  expect(groups[0].groups[0].members.map((a) => a.address)).toEqual(["t1", "t2"]);
  // A space missing from spaces() keeps the machine its address names.
  expect(groups[1].groups.at(-1).machine).toBe("inference1");
});
