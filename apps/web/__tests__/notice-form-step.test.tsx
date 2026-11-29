import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";

import { NoticeFormStep } from "../components/NoticeFormStep";
import { noticeStart, type NoticeErrors, type NoticeFields } from "../lib/notice-flow";

function page(fields: Partial<NoticeFields> = {}, errors: NoticeErrors = {}): string
{
    return renderToStaticMarkup(<NoticeFormStep fields={{ ...noticeStart.fields, ...fields }} errors={errors} />);
}

// A tenant who came for a date answers two questions: the letting, then the day the landlord gets the letter.
test("the form opens on the letting and the date alone, with no address and no rent before the answer", () =>
{
    expect(page().match(/name="furnished"/g)).toHaveLength(2);
    expect(page()).toMatch(/<label for="receivedOn"/);
    expect(page().indexOf('name="furnished"')).toBeLessThan(page().indexOf('id="receivedOn"'));
    expect(page()).not.toContain('id="address"');
    expect(page()).not.toContain('id="rent"');
    expect(page().match(/<legend/g)).toHaveLength(1);
});

// A furnished flat always takes one month: the zone and the reasons concern an empty one only.
test("the zone and the reasons appear for an empty flat only, after the date", () =>
{
    expect(page()).not.toContain('name="tense"');
    expect(page({ furnished: "yes" })).not.toContain('name="tense"');
    expect(page({ furnished: "yes" })).not.toContain('name="reason"');
    expect(page({ furnished: "no" }).match(/name="tense"/g)).toHaveLength(3);
    expect(page({ furnished: "no" }).match(/<legend/g)).toHaveLength(3);
    expect(page({ furnished: "no" }).indexOf('id="receivedOn"')).toBeLessThan(page({ furnished: "no" }).indexOf('name="tense"'));
});

test("every reason the law lists besides the zone is offered, after a choice of none that starts picked", () =>
{
    const empty = page({ furnished: "no" });
    const reasons = empty.match(/<input[^>]*name="reason"[^>]*>/g) ?? [];

    expect(reasons).toHaveLength(9);
    expect(reasons[0]).toMatch(/value="none"[^>]*checked=""|checked=""[^>]*value="none"/);
    expect(empty).toContain("Mutation");
    expect(empty).toContain("Attribution d&#x27;un logement social");
    expect(empty).not.toMatch(/name="reason" value="tense"/);
});

test("the zone question says which towns are tense, and allows not knowing", () =>
{
    expect(page({ furnished: "no" })).toContain("la plupart des grandes agglomérations");
    expect(page({ furnished: "no" })).toMatch(/name="tense" value="unknown"/);
});

test("the date asked is the landlord's, and a letter not yet sent takes a planned date", () =>
{
    expect(page()).toContain("Date de réception de la lettre par le propriétaire");
    expect(page()).toContain("indiquez la date prévue");
    expect(page().match(/<input[^>]*id="receivedOn"[^>]*>/)?.[0]).toContain('type="date"');
});

test("an error sits under its own field and is tied to it", () =>
{
    expect(page({}, { receivedOn: "Indiquez la date." })).toMatch(/<input[^>]*id="receivedOn"[^>]*aria-describedby="[^"]*receivedOn-error"/);
    expect(page({ furnished: "no" }, { tense: "Indiquez la zone." })).toMatch(/<fieldset[^>]*aria-describedby="tense-error"/);
});

test("the screen says nothing leaves the phone, sends nothing anywhere and leads back home", () =>
{
    expect(page()).toContain("Votre logement reste sur cet appareil jusqu&#x27;à ce que vous l&#x27;effaciez. Rien n&#x27;est envoyé à Plafond.");
    expect(page()).toMatch(/<form[^>]*method="dialog"/);
    expect(page()).toMatch(/<a[^>]*href="\.\.\/"[^>]*>Accueil<\/a>/);
    expect(page()).toMatch(/<a[^>]*href="\.\.\/mentions\/"[^>]*>Mentions légales<\/a>/);
});
