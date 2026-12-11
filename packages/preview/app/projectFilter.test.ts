import { describe, expect, it } from "vitest";
import { filterProjects, groupRows, stepIndex } from "./projectFilter";

const projects = [
  { title: "About First Take", slug: "about-first-take" },
  { title: "Multi format", slug: "multi-format" },
  { title: "Nested scene", slug: "demo-nested" },
];

const titles = (query: string) =>
  filterProjects({ projects, query }).map((project) => project.title);

describe("filterProjects", () => {
  it("keeps every video for a blank query", () => {
    expect(titles("  ")).toHaveLength(3);
  });

  it("matches the title or the slug, ignoring case", () => {
    expect(titles("MULTI")).toEqual(["Multi format"]);
    expect(titles("demo")).toEqual(["Nested scene"]);
  });

  it("needs every word, in any order", () => {
    expect(titles("take about")).toEqual(["About First Take"]);
    expect(titles("take nested")).toEqual([]);
  });
});

describe("groups", () => {
  const grouped = [
    { title: "Hello", slug: "hello", group: "" },
    { title: "Mix", slug: "mix", group: "Audio" },
    { title: "Volume", slug: "volume", group: "Audio" },
  ];

  it("matches a group name", () => {
    expect(filterProjects({ projects: grouped, query: "audio" })).toHaveLength(2);
  });

  it("splits rows by heading and keeps their place in the list", () => {
    expect(
      groupRows({ projects: grouped }).map(({ group, rows }) => ({
        group,
        indexes: rows.map((row) => row.index),
      })),
    ).toEqual([
      { group: "", indexes: [0] },
      { group: "Audio", indexes: [1, 2] },
    ]);
  });
});

describe("stepIndex", () => {
  it("wraps at both ends", () => {
    expect(stepIndex({ index: 2, step: 1, count: 3 })).toBe(0);
    expect(stepIndex({ index: 0, step: -1, count: 3 })).toBe(2);
  });

  it("has no row to highlight in an empty list", () => {
    expect(stepIndex({ index: 0, step: 1, count: 0 })).toBe(-1);
  });
});
