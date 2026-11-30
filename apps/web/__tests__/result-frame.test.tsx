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

// One frame for every result, its parts in the order a phone shows them, so the keyboard follows the screen: the details
// and their links come before the buttons (WCAG technique C27).
test("a result reads its headline, the figures, the details, then the buttons, in the page as on a phone", () =>
{
    const at = (text: string) => page.indexOf(text);

    expect(page).toMatch(/^<main class="screen result"><button[^>]*class="back"/);
    expect(at('class="result-head"')).toBeLessThan(at('class="result-figures"'));
    expect(at('class="result-figures"')).toBeLessThan(at('class="result-body"'));
    expect(at('class="result-body"')).toBeLessThan(at('class="stack result-actions"'));
    expect(page).toMatch(/<div class="result-figures"><dl class="figures">.*<\/dl><\/div>/s);
    expect(page).toMatch(/<div class="grow"><\/div><div class="stack result-actions"><button[^>]*class="primary"[^>]*>Préparer la lettre au propriétaire<\/button><\/div><p class="fine">Une estimation, pas un conseil juridique.<\/p><\/main>$/);
});

test("a result with no figures keeps an empty place for them, and its buttons last", () =>
{
    const bare = renderToStaticMarkup(<ResultFrame head={<h1>Hors champ</h1>} actions={null} fine="Une estimation." />);

    expect(bare).toContain('<div class="result-figures"></div>');
    expect(bare).toContain('<div class="grow"></div><div class="stack result-actions"></div>');
    expect(bare).not.toContain('class="back"');
});
