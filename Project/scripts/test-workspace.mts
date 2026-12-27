import assert from "node:assert/strict";
import test from "node:test";
import type { LinkCell, LinkResult, SkillSummary } from "../src/types/ipc.ts";
import { applyFilters, coverage } from "../src/lib/skillFilter.ts";
import {
  changesFor,
  batchChanges,
  reconcile,
  failedChanges,
} from "../src/lib/changes.ts";

const cells: LinkCell[] = ["a", "b", "c", "hidden"].map((agentId, i) => ({
  skillId: "sample",
  agentId,
  state: i === 1 ? "absent" : i === 2 ? "conflict" : "valid",
  linkPath: "entry",
  targetPath: null,
  expectedTargetPath: "central",
}));
test("覆盖数只统计不同且就绪的 Agent", () => {
  assert.deepEqual(coverage(cells, []), {
    count: 0,
    total: 0,
    issue: undefined,
  });
  assert.equal(coverage(cells, ["a"]).count, 1);
  const result = coverage([...cells, cells[0]!], ["a", "b", "c", "c"]);
  assert.equal(result.total, 3);
  assert.equal(result.count, 1);
  assert.equal(result.issue?.agentId, "c");
});
test("同一批允许增减，只处理有变更且可操作的入口", () => {
  assert.deepEqual(
    changesFor("sample", cells, { a: false, b: true, c: true, hidden: true }),
    [
      { skillDirName: "sample", agentId: "a", enabled: false },
      { skillDirName: "sample", agentId: "b", enabled: true },
    ],
  );
  assert.deepEqual(batchChanges(["sample"], [], true), []);
});
test("10 × 3 的明细完整，重试只覆盖失败项", () => {
  const changes = batchChanges(
    Array.from({ length: 10 }, (_, i) => "s" + i),
    ["a", "b", "c"],
    true,
  );
  const results: LinkResult[] = changes
    .slice(0, -1)
    .map((c, i) => ({
      skillId: c.skillDirName,
      agentId: c.agentId,
      action: i === 0 ? "failed" : i === 1 ? "skipped" : "enabled",
      errorKind: null,
      linkPath: "",
      targetPath: "",
      message: null,
    }));
  const rows = reconcile(changes, results);
  assert.equal(rows.length, 30);
  assert.equal(rows[29]?.result.action, "notRun");
  const retry = failedChanges(rows);
  assert.deepEqual(retry, [changes[0]]);
  const after = reconcile(retry, [{ ...results[0]!, action: "enabled" }], rows);
  assert.equal(after.length, 30);
  assert.equal(after[1]?.result.action, "skipped");
  assert.equal(failedChanges(after).length, 0);
});
const skill: SkillSummary = {
  id: "sample",
  dirName: "sample",
  name: "sample",
  description: "review the code",
  tags: [],
  inCentralLibrary: true,
  managedCount: 1,
  centralPath: "central",
  instances: [],
  updatedAt: 0,
};
test("一份 Skill 可同时在已启用和待处理中出现，搜索不破坏该范围", () => {
  const opts = {
    sort: "name",
    search: "review code",
    sourceFilter: "all",
    cells: new Map([[skill.id, cells]]),
  } as const;
  const report = applyFilters([skill], opts);
  assert.deepEqual(report.categoryCounts, {
    all: 1,
    enabled: 1,
    abnormal: 1,
    disabled: 0,
    unmanaged: 0,
  });
  assert.equal(
    applyFilters([skill], { ...opts, search: '"review code"' }).skills.length,
    0,
  );
});
test("只有 Agent 有实体副本时显示待纳入", () => {
  const item = {
    ...skill,
    inCentralLibrary: false,
    centralPath: null,
    managedCount: 0,
    instances: [{ agentId: "a", kind: "external", isSystemGroup: false }],
  } as SkillSummary;
  const result = applyFilters([item], {
    agentId: "a",
    agentStates: new Map([["sample", "external"]]),
    sort: "name",
    search: "",
    sourceFilter: "unmanaged",
  });
  assert.equal(result.skills.length, 1);
  assert.equal(result.categoryCounts.abnormal, 0);
});
