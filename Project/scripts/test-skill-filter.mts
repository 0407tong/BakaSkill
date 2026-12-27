// 在 Project 下运行 node --experimental-strip-types --test scripts/test-skill-filter.mts
import assert from "node:assert/strict";
import test from "node:test";

import { applyFilters, parseQuery, tagQuery } from "../src/lib/skillFilter.ts";
import type { LinkState, SkillSummary } from "../src/types/ipc.ts";
import type { SourceFilter } from "../src/store/skillStore.ts";

function skill(
  id: string,
  overrides: Partial<SkillSummary> = {},
): SkillSummary {
  return {
    id,
    dirName: id,
    name: id,
    description: "",
    tags: [],
    instances: [],
    managedCount: 0,
    inCentralLibrary: true,
    updatedAt: null,
    centralPath: null,
    ...overrides,
  };
}

test("标签页生成的筛选条件保留空格、引号和反斜杠", () => {
  const tags = ["code review", '书名 "摘要"', "one\\two", "UI"];
  const query = parseQuery(tagQuery(tags));
  assert.deepEqual(
    query.tags,
    tags.map((t) => t.toLowerCase()),
  );
  assert.equal(query.keywords, "");
  assert.deepEqual(query.malformed, []);
});

test("搜索和 Agent 筛选后的各分类数字与逐项点击的结果一致", () => {
  const rows = [
    "valid",
    "absent",
    "conflict",
    "foreignLink",
    "foreignSymlink",
    "dangling",
  ] as const;
  const skills = rows.map((id) => skill(id, { tags: ["code review"] }));
  skills.push(skill("excluded"), skill("other", { tags: ["文档"] }));
  const states = new Map<string, LinkState>(rows.map((id) => [id, id]));
  const expected = {
    all: 6,
    enabled: 1,
    disabled: 1,
    unmanaged: 0,
    abnormal: 4,
  };
  for (const sourceFilter of Object.keys(expected) as SourceFilter[]) {
    const result = applyFilters(skills, {
      sort: "name",
      search: 'tag:"Code Review"',
      sourceFilter,
      agentId: "codex",
      agentStates: states,
    });
    assert.deepEqual(result.categoryCounts, expected);
    assert.equal(result.skills.length, expected[sourceFilter]);
  }
});

test("缺少矩阵数据时，不把未知状态计入未启用", () => {
  const result = applyFilters([skill("a")], {
    sort: "name",
    search: "",
    sourceFilter: "disabled",
    agentId: "codex",
  });
  assert.equal(result.categoryCounts.all, 1);
  assert.equal(result.skills.length, 0);
});

test("全文搜索按命中结果计数并保留摘要", () => {
  const result = applyFilters([skill("a"), skill("b")], {
    sort: "name",
    search: "正文",
    sourceFilter: "all",
    fullText: new Map([["a", "正文中的一行"]]),
  });
  assert.equal(result.categoryCounts.all, 1);
  assert.equal(result.snippets.get("a"), "正文中的一行");
});
