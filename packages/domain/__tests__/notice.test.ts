import { expect, test } from "vitest";

import { lastMonthOf, notice, noticeReasons, type Leaving } from "../src/notice.js";

// Loi du 6 juillet 1989, article 15: three months for an empty flat, one month in a tense zone or for the reasons
// listed in 2° to 6°; article 25-8: one month for a furnished flat. Counted by hand.
const leaving: Leaving = {
    furnished: false,
    reasons: [],
    receivedOn: "2027-03-15",
};
const rent = 120000;

// The notice ends on a day whatever the rent: the date is the answer, the last month's share only a sum on request.
test("the end of the notice needs no rent, and the check carries none", () =>
{
    expect("lastMonth" in notice(leaving)).toBe(false);
});

test("an empty flat with no reason to shorten it takes three months from the day the landlord gets the letter", () =>
{
    expect(notice(leaving)).toMatchObject({ months: 3, reason: null, furnished: false, endsOn: "2027-06-15" });
});

test("a furnished flat takes one month, whatever else is true", () =>
{
    expect(notice({ ...leaving, furnished: true, reasons: ["health"] })).toMatchObject({ months: 1, reason: null, furnished: true, endsOn: "2027-04-15" });
});

test("each reason the law lists shortens an empty flat's notice to one month", () =>
{
    for (const reason of noticeReasons)
    {
        expect(notice({ ...leaving, reasons: [reason.id] }), reason.id).toMatchObject({ months: 1, endsOn: "2027-04-15" });
    }
});

test("the law's six cases are all there: the tense zone, work, health, benefits, social housing and protection", () =>
{
    expect(noticeReasons.map((reason) => reason.id)).toEqual(
        ["tense", "first-job", "transfer", "job-loss", "new-job", "health", "benefits", "social-housing", "protection"],
    );
});

test("only the tense zone needs no proof sent with the letter", () =>
{
    for (const reason of noticeReasons)
    {
        expect(reason.proof === null, reason.id).toBe(reason.id === "tense");
        expect(reason.label.length, reason.id).toBeGreaterThan(5);
        expect(reason.motive.length, reason.id).toBeGreaterThan(5);
    }
});

// Service-public, fiche F1168: who each case covers, and what makes it hold.
test("each reason says who it covers and what makes it hold, as service-public words it", () =>
{
    const said = (id: string) => noticeReasons.find((reason) => reason.id === id)!;

    expect(said("transfer").label).toContain("salarié ou fonctionnaire");
    expect(said("transfer").condition).toContain("proche de l'envoi du congé");
    expect(said("job-loss").label).toContain("rupture conventionnelle ou fin de CDD");
    expect(said("job-loss").condition).toContain("précéder l'envoi du congé");
    expect(said("new-job").condition).toContain("au cours de ce bail");
    expect(said("first-job").condition).toContain("CDD transformé en CDI");
    expect(said("first-job").proof).toContain("affiliation à la sécurité sociale");
    expect(said("health").condition).toContain("compatible avec votre état de santé");
    expect(said("benefits").condition).toContain("percevoir");
    expect(said("protection").proof).toContain("juge aux affaires familiales");
    expect(said("protection").proof).toContain("moins de six mois");
    expect(said("protection").condition).toContain("recommandée avec accusé de réception");
    expect(said("tense").condition).toBeNull();
});

test("of several reasons, the letter names the tense zone first, since it needs no proof", () =>
{
    expect(notice({ ...leaving, reasons: ["health", "tense"] }).reason?.id).toBe("tense");
    expect(notice({ ...leaving, reasons: ["social-housing", "health"] }).reason?.id).toBe("health");
});

// Code de procédure civile, articles 641 and 642: a delay in months ends on the same date of the last month, or on that
// month's last day when it has no such date, at midnight.
test("a notice received on a date the last month lacks ends on that month's last day", () =>
{
    expect(notice({ ...leaving, reasons: ["tense"], receivedOn: "2027-01-31" }).endsOn).toBe("2027-02-28");
    expect(notice({ ...leaving, receivedOn: "2027-11-30" }).endsOn).toBe("2028-02-29");
});

// Service-public, fiche F1168, vérifiée le 16 avril 2026: its own examples. Received on 5 September, one month runs to
// 5 October at midnight and three to 5 December; begun on 30 January, it ends on 28 February, or 29 in a leap year.
test("the notice ends where service-public's own examples end", () =>
{
    expect(notice({ ...leaving, reasons: ["tense"], receivedOn: "2026-09-05" }).endsOn).toBe("2026-10-05");
    expect(notice({ ...leaving, receivedOn: "2026-09-05" }).endsOn).toBe("2026-12-05");
    expect(notice({ ...leaving, reasons: ["tense"], receivedOn: "2027-01-30" }).endsOn).toBe("2027-02-28");
    expect(notice({ ...leaving, reasons: ["tense"], receivedOn: "2028-01-30" }).endsOn).toBe("2028-02-29");
});

// Same page: a notice ending on the 5th of a month of 30 days owes 5/30 of the monthly rent.
test("a last month cut short is owed by its days, as service-public counts it", () =>
{
    expect(lastMonthOf(notice({ ...leaving, reasons: ["tense"], receivedOn: "2027-05-05" }).endsOn, rent)).toEqual({ days: 5, of: 30, owed: 20000 });
});

test("rent and charges are owed until the end, the last month by its days", () =>
{
    expect(lastMonthOf(notice(leaving).endsOn, rent)).toEqual({ days: 15, of: 30, owed: 60000 });
    expect(lastMonthOf(notice({ ...leaving, reasons: ["tense"], receivedOn: "2027-01-31" }).endsOn, rent)).toEqual({ days: 28, of: 28, owed: 120000 });
    expect(lastMonthOf(notice({ ...leaving, furnished: true, receivedOn: "2027-05-10" }).endsOn, 95000)).toEqual({ days: 10, of: 30, owed: 31667 });
});

test("the last month's share is rounded half up, the one rule for money", () =>
{
    expect(lastMonthOf(notice({ ...leaving, reasons: ["tense"], receivedOn: "2027-06-14" }).endsOn, 77777).owed).toBe(35125);
    expect(lastMonthOf(notice({ ...leaving, reasons: ["tense"], receivedOn: "2027-06-15" }).endsOn, 81234).owed).toBe(39307);
});
