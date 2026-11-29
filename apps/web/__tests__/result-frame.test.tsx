import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";

import { ResultFrame } from "../components/ResultFrame";

const page = renderToStaticMarkup(
    <ResultFrame
        back={<button type="button" className="back">Modifier les réponses</button>}
        head={<h1 className="headline">80,00 € de trop chaque mois</h1>}
        figures={<dl className="figures"><div className="figure"><dt>Loyer</dt><dd>1 080,00 €</dd></div></dl>}
        body={<section className="findings"><p>Le dernier loyer.</p></section>}
        actions={<button type="button" className="primary">Préparer la lettre au propriétaire</button>}
        fine="Une estimation, pas un conseil juridique."
    />,
);

// One frame for every result: what it says, then the figures with the buttons beside it on a computer, then the details.
test("a result reads its headline, then the figures and the buttons together, then the details", () =>
{
    const at = (text: string) => page.indexOf(text);

    expect(page).toMatch(/^<main class="screen result"><button[^>]*class="back"/);
    expect(at('class="result-head"')).toBeLessThan(at('class="result-side"'));
    expect(at('class="result-side"')).toBeLessThan(at('class="result-body"'));
    expect(page).toMatch(/<div class="result-side"><dl class="figures">.*<\/dl><div class="stack"><button[^>]*class="primary"/s);
    expect(page).toMatch(/<div class="grow"><\/div><p class="fine">Une estimation, pas un conseil juridique.<\/p><\/main>$/);
});

test("a result with no figures keeps its buttons in the side", () =>
{
    const bare = renderToStaticMarkup(<ResultFrame head={<h1>Hors champ</h1>} actions={null} fine="Une estimation." />);

    expect(bare).toContain('<div class="result-side"><div class="stack"></div></div>');
    expect(bare).not.toContain('class="back"');
});
