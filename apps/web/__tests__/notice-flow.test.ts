import { expect, test } from "vitest";

import { nextNotice, noticeStart, type NoticeEvent, type NoticeFields, type NoticeStep } from "../lib/notice-flow";

const world = { on: "2027-03-10" };
const filled: NoticeFields = {
    furnished: "no",
    tense: "yes",
    reason: "none",
    receivedOn: "2027-03-15",
};
const address = "12 Rue des Lilas 69003 Lyon";

function walk(...events: NoticeEvent[]): NoticeStep
{
    return events.reduce<NoticeStep>((step, event) => nextNotice(step, event, world), noticeStart);
}

// The tenant came for a date: the form asks only what the date needs, the rent and the address come when they are wanted.
test("the check starts on a form that asks only what the end date needs, with no reason picked", () =>
{
    expect(noticeStart).toMatchObject({ at: "form", errors: {} });
    expect(noticeStart.fields).toEqual({ furnished: "", tense: "", reason: "none", receivedOn: "" });
});

test("each missing answer is asked for under its own field", () =>
{
    const missing = walk({ type: "answered", fields: { ...filled, receivedOn: "", tense: "" } });

    expect(missing).toMatchObject({ at: "form", errors: { receivedOn: expect.any(String), tense: expect.any(String) } });
    expect(missing.at === "form" && Object.keys(missing.errors).sort()).toEqual(["receivedOn", "tense"]);
});

test("a furnished flat needs neither the zone nor a reason", () =>
{
    expect(walk({ type: "answered", fields: { ...filled, furnished: "yes", tense: "", reason: "" } })).toMatchObject({
        at: "result",
        check: { months: 1, furnished: true, endsOn: "2027-04-15" },
    });
});

test("an empty flat in a tense zone gets one month, with no rent asked for yet", () =>
{
    expect(walk({ type: "answered", fields: filled })).toMatchObject({
        at: "result",
        check: { months: 1, reason: { id: "tense" }, endsOn: "2027-04-15" },
        ifTense: null,
        rent: "",
        lastMonth: null,
    });
});

// April has 30 days: a notice ending on the 15th owes half of the month.
test("the last month's share is asked on the result, and what is not a rent is refused there", () =>
{
    const result = walk({ type: "answered", fields: filled });

    expect(nextNotice(result, { type: "priced", rent: "1 200" }, world)).toMatchObject({ at: "result", rent: "1 200", lastMonth: { days: 15, of: 30, owed: 60000 } });
    expect(nextNotice(result, { type: "priced", rent: "douze" }, world)).toMatchObject({ at: "result", rent: "douze", lastMonth: null, rentError: expect.any(String) });
    expect(nextNotice(result, { type: "priced", rent: "0" }, world)).toMatchObject({ lastMonth: null, rentError: expect.any(String) });
});

test("the letter asks for the address first, starting from the one kept on the device, and the letter says why", () =>
{
    const result = walk({ type: "answered", fields: filled });
    const asking = nextNotice(result, { type: "wrote", address }, world);

    expect(asking).toMatchObject({ at: "address", address });
    expect(nextNotice(result, { type: "wrote" }, world)).toMatchObject({ at: "address", address: "" });
    expect(nextNotice(asking, { type: "addressed", address: "  " }, world)).toMatchObject({ at: "address", addressError: expect.any(String) });

    const letter = nextNotice(asking, { type: "addressed", address }, world);
    expect(letter.at).toBe("letter");
    expect(letter.at === "letter" && letter.letter.closing.join(" ")).toContain("zone tendue");
    expect(letter.at === "letter" && letter.letter.opening.join(" ")).toContain("12 Rue des Lilas");
});

test("a reason picked shortens the notice even outside a tense zone", () =>
{
    expect(walk({ type: "answered", fields: { ...filled, tense: "no", reason: "transfer" } })).toMatchObject({
        at: "result",
        check: { months: 1, reason: { id: "transfer" } },
    });
});

test("a tenant unsure of the zone sees the three months and what one month would give", () =>
{
    expect(walk({ type: "answered", fields: { ...filled, tense: "unknown" } })).toMatchObject({
        at: "result",
        check: { months: 3, reason: null, endsOn: "2027-06-15" },
        ifTense: { months: 1, endsOn: "2027-04-15" },
    });
    expect(walk({ type: "answered", fields: { ...filled, tense: "unknown", reason: "health" } })).toMatchObject({ ifTense: null });
    expect(walk({ type: "answered", fields: { ...filled, tense: "no" } })).toMatchObject({ check: { months: 3 }, ifTense: null });
    expect(walk({ type: "answered", fields: { ...filled, furnished: "yes", tense: "unknown" } })).toMatchObject({ check: { months: 1 }, ifTense: null });
});

test("an answer outside the choices offered is refused", () =>
{
    expect(walk({ type: "answered", fields: { ...filled, reason: "holiday" } })).toMatchObject({ at: "form", errors: { reason: expect.any(String) } });
    expect(walk({ type: "answered", fields: { ...filled, reason: "tense" } })).toMatchObject({ at: "form", errors: { reason: expect.any(String) } });
});

test("going back keeps what was typed at each step, and free help returns to the same result", () =>
{
    const result = nextNotice(walk({ type: "answered", fields: filled }), { type: "priced", rent: "1 200" }, world);
    const asking = nextNotice(result, { type: "wrote", address }, world);
    const letter = nextNotice(asking, { type: "addressed", address }, world);
    const help = nextNotice(result, { type: "helped" }, world);

    expect(nextNotice(letter, { type: "back" }, world)).toMatchObject({ at: "address", address });
    expect(nextNotice(asking, { type: "back" }, world)).toEqual(result);
    expect(nextNotice(result, { type: "back" }, world)).toMatchObject({ at: "form", fields: filled, errors: {} });
    expect(nextNotice(help, { type: "back" }, world)).toBe(result);
});
