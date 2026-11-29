import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";

import { NoticeAddressStep } from "../components/NoticeAddressStep";

// The letter needs the address the notice did not: asked only now, filled with the one the device keeps.
test("the address is asked only for the letter, filled with the one kept on the device", () =>
{
    const page = renderToStaticMarkup(<NoticeAddressStep address="12 Rue des Lilas 69003 Lyon" onBack={() => undefined} />);

    expect(page).toMatch(/<label for="address"[^>]*>Adresse du logement<\/label>/);
    expect(page).toContain('value="12 Rue des Lilas 69003 Lyon"');
    expect(page).toContain("Voir la lettre");
    expect(page).toContain("Retour au résultat");
});

test("a missing address is said under the field and tied to it", () =>
{
    const page = renderToStaticMarkup(<NoticeAddressStep address="" error="Indiquez l'adresse du logement." />);

    expect(page).toMatch(/<input[^>]*id="address"[^>]*aria-describedby="[^"]*address-error"/);
});
