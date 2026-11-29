import { caretakerShares, euros, frenchDay } from "@plafond/domain";
import type { ChargesCheck, CheckedLine, Day, Regularisation } from "@plafond/domain";

import { ResultFrame } from "./ResultFrame";

export interface ChargesResultProps
{
    regularised: Regularisation;
    check: ChargesCheck;
    on: Day;
    writable: boolean;
    onWrite?: () => void;
    onHelp?: () => void;
    onBack?: () => void;
}

export function ChargesResultStep({ regularised, check, on, writable, onWrite, onHelp, onBack }: ChargesResultProps)
{
    const balance = check.balance < 0 ? ["À vous rembourser", -check.balance] : ["Reste à payer", check.balance];

    return (
        <ResultFrame
            back={onBack !== undefined && <button type="button" className="back" onClick={onBack}>Modifier les réponses</button>}
            head={(
                <>
                    {check.wrong > 0
                        ? <h1 className="headline"><span className="amount">{euros(check.wrong)}</span> facturés à tort</h1>
                        : <h1 className="title">Ces charges sont récupérables</h1>}
                    {check.wrong > 0 && <p className="lead">{settled(check)}</p>}
                </>
            )}
            figures={(
                <dl className="figures">
                    <div className="figure">
                        <dt>Total du décompte {regularised.year}</dt>
                        <dd>{euros(check.billed)}</dd>
                    </div>
                    <div className="figure">
                        <dt>Récupérable</dt>
                        <dd>{euros(check.allowed)}</dd>
                    </div>
                    <div className="figure">
                        <dt>Provisions versées</dt>
                        <dd>{euros(check.provisions)}</dd>
                    </div>
                    <div className="figure">
                        <dt>{balance[0]}</dt>
                        <dd>{euros(balance[1] as number)}</dd>
                    </div>
                </dl>
            )}
            body={(
                <>
                    <ul className="verdicts">
                        {check.lines.map((line, index) => (
                            <li key={line.kind.id}>
                                <span>{line.kind.name}</span>
                                <span>{euros(line.billed)}, {verdict(line, regularised.lines[index]?.caretaker)}</span>
                            </li>
                        ))}
                    </ul>
                    <section className="findings">
                        {check.twelfths && check.balance > 0 && (
                            <p>
                                Le décompte vous est parvenu après la fin de l'année {regularised.year + 1}&nbsp;: vous pouvez payer le solde en
                                douze mensualités.
                            </p>
                        )}
                        {on <= check.proofsUntil
                            ? <p>Vous pouvez consulter les justificatifs de ces charges jusqu'au {frenchDay(check.proofsUntil)}.</p>
                            : <p>Le délai de six mois pour consulter les justificatifs a pris fin le {frenchDay(check.proofsUntil)}. Vous pouvez toujours en demander une copie.</p>}
                        <p>
                            Un poste de votre décompte manque ici&nbsp;? La <a href="https://www.economie.gouv.fr/node/37790">liste des charges
                            récupérables</a> le dit. Chaque décompte porte sur une année&nbsp;: refaites le calcul pour les précédentes, dans la
                            limite de trois ans.
                        </p>
                    </section>
                </>
            )}
            actions={(
                <>
                    {writable && <button type="button" className="primary" onClick={onWrite}>Préparer la lettre au propriétaire</button>}
                    {onHelp !== undefined && <button type="button" className="secondary" onClick={onHelp}>Trouver une aide gratuite</button>}
                </>
            )}
            fine="Une estimation, pas un conseil juridique."
        />
    );
}

// What the statement asks of the tenant against what the decree allows, said in the direction the money goes.
function settled(check: ChargesCheck): string
{
    const claimed = check.billed - check.provisions;
    const asked = claimed > 0
        ? `Le décompte vous demande de payer ${euros(claimed)} de plus.`
        : claimed < 0 ? `Le décompte vous rembourse ${euros(-claimed)}.` : "Le décompte s'équilibre avec vos provisions.";
    const due = check.balance > 0
        ? `vous ne devez que ${euros(check.balance)}.`
        : check.balance === 0 ? "vous ne devez rien." : `${claimed > 0 ? "c'est le propriétaire qui" : "le propriétaire"} vous doit ${euros(-check.balance)}.`;

    return `${asked} D'après le décret, ${due}`;
}

function verdict(line: CheckedLine, caretaker: keyof typeof caretakerShares | undefined): string
{
    switch (line.kind.verdict)
    {
        case "recoverable":
            return "récupérable";

        case "not-recoverable":
            return "non récupérable";

        case "caretaker":
            return `récupérable à ${caretakerShares[caretaker ?? "employee"]}\u00A0%`;
    }
}
