/// <reference types="vite/client" />
import { expect, test } from "vitest";

import raw from "../app/globals.css?raw";

// Git on Windows checks the stylesheet out with CRLF line ends; the rules are read the same either way.
const stylesheet = raw.replaceAll("\r\n", "\n");

// The bug this guards: the badge of the DPE class took the name .label, already the class of every form label, and turned
// each label and question into a 48 pixel square whose text spilled over the choices around it and took their taps.
test("no class is given two rules at the top of the stylesheet, so one component cannot restyle another", () =>
{
    const selectors = [...stylesheet.matchAll(/(?:^|\n)([^\s{}@][^{}]*?)\n\{/g)].map((rule) => rule[1]!.trim());
    const names = selectors.filter((selector) => /^\.[\w-]+$/.test(selector));
    const twice = names.filter((name, index) => names.indexOf(name) !== index);

    expect(names.length).toBeGreaterThan(20);
    expect(twice).toEqual([]);
});

function rule(selector: string): string
{
    const start = stylesheet.indexOf(`\n${selector}\n{`);

    return start < 0 ? "" : stylesheet.slice(start, stylesheet.indexOf("}", start));
}

const px = (block: string, property: string) => Number(new RegExp(`${property}: (\\d+)px`).exec(block)?.[1] ?? 0);

test("buttons stay a comfortable thumb's height, and cards are rounder than the fields inside them", () =>
{
    expect(px(rule(".primary,\n.secondary"), "height")).toBeGreaterThanOrEqual(54);
    expect(px(rule(".primary,\n.secondary"), "border-radius")).toBe(14);
    expect(px(rule(".field"), "border-radius")).toBe(12);
    expect(px(rule(".figures"), "border-radius")).toBe(16);
    expect(px(rule(".check"), "border-radius")).toBe(16);
});

// The bug this guards: on a computer the letter's button kept a hand's width while the help button beside it ran across
// the whole column, and the two read as unrelated.
test("on a computer the second button keeps the same width as the first", () =>
{
    const desktop = stylesheet.slice(stylesheet.indexOf("@media (min-width: 960px)\n{\n    .screen:not(.home)\n"));
    const start = desktop.indexOf("max-width: 520px;");
    const selectors = desktop.slice(desktop.lastIndexOf("}", start) + 1, desktop.lastIndexOf("{", start));

    expect(start).toBeGreaterThan(0);
    expect(selectors).toContain(".screen:not(.home) .primary");
    expect(selectors).toContain(".screen:not(.home) .secondary");
});

// On a phone the result frame melts into one column with the buttons last, as before; on a computer the figures and the
// buttons stand in their own column and stay in sight while the details scroll.
test("the result frame is one column on a phone and two on a computer, its side kept in sight", () =>
{
    const desktop = stylesheet.slice(stylesheet.indexOf("/* On a computer a result reads in two columns"));
    const block = (selector: string) => desktop.slice(desktop.indexOf(`${selector}\n    {`), desktop.indexOf("}", desktop.indexOf(`${selector}\n    {`)));

    expect(rule(".result-head,\n.result-side,\n.result-body")).toContain("display: contents;");
    expect(rule(".screen.result > .grow")).toContain("order: 1;");
    expect(rule(".result-side > .stack")).toContain("order: 2;");
    expect(rule(".screen.result > .fine")).toContain("order: 3;");
    expect(desktop.indexOf("@media (min-width: 960px)")).toBeGreaterThan(0);
    expect(block("    .screen.result")).toContain("grid-template-columns: minmax(0, 1fr) 340px;");
    expect(block("    .result-side")).toContain("position: sticky;");
});
