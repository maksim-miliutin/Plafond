import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";

import { LetterAddressStep } from "../components/LetterAddressStep";

const title = "La lettre à l'agence";
const lead = "L'adresse du logement figure dans la lettre, avec les honoraires facturés.";

// The letter needs the address the check did not: asked only now, filled with the one the device keeps.
test("the address is asked only for the letter, filled with the one kept on the device, under the letter's own title", () =>
{
    const page = renderToStaticMarkup(<LetterAddressStep title={title} lead={lead} address="12 Rue des Lilas 69003 Lyon" onBack={() => undefined} />);

    expect(page).toMatch(/<h1[^>]*>La lettre à l&#x27;agence<\/h1>/);
    expect(page).toContain("avec les honoraires facturés");
    expect(page).toMatch(/<label for="address"[^>]*>Adresse du logement<\/label>/);
    expect(page).toContain('value="12 Rue des Lilas 69003 Lyon"');
    expect(page).toContain("Voir la lettre");
    expect(page).toContain("Retour au résultat");
});

test("a missing address is said under the field and tied to it", () =>
{
    const page = renderToStaticMarkup(<LetterAddressStep title={title} lead={lead} address="" error="Indiquez l'adresse du logement." />);

    expect(page).toMatch(/<input[^>]*id="address"[^>]*aria-describedby="[^"]*address-error"/);
});
