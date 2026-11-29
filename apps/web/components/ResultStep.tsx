import { dayBefore, dwellings, euros, frenchDay, letting, percent, periods, placing, rooms, squareMetres } from "@plafond/domain";
import type { Check, Claim, Complement, Day, Flat } from "@plafond/domain";

import { ComplementBars } from "./ComplementBars";
import { ContestNote } from "./ContestNote";
import { Progress } from "./Progress";
import { ResultFrame } from "./ResultFrame";

export interface ResultProps
{
    check: Check;
    claim: Claim;
    quartier: string;
    writable: boolean;
    onWrite?: () => void;
    onBack?: () => void;
    onHelp?: () => void;
}

export function ResultStep({ check, claim, quartier, writable, onWrite, onBack, onHelp }: ResultProps)
{
    const over = check.excess > 0;

    return (
        <ResultFrame
            back={onBack !== undefined && <button type="button" className="back" onClick={onBack}>Modifier le bail</button>}
            head={(
                <>
                    <Progress at={4} of={4} label="le résultat" />
                    <Headline check={check} />
                    {over && (
                        <p className="lead">
                            Votre loyer dépasse le plafond légal de ce quartier. Vous pouvez demander au propriétaire de le ramener au
                            plafond et de vous rembourser le trop-perçu.
                        </p>
                    )}
                </>
            )}
            figures={(
                <>
                    <dl className="figures">
                        <div className="figure">
                            <dt>Votre loyer de base</dt>
                            <dd>{euros(claim.rent)}</dd>
                        </div>
                        <div className="figure">
                            <dt>Plafond légal</dt>
                            <dd className="cap">{euros(check.cap)}</dd>
                        </div>
                    </dl>
                    {over && <Recovery check={check} claim={claim} />}
                </>
            )}
            body={(
                <>
                    {check.claimBy !== null && <ClaimNote claimBy={check.claimBy} on={claim.on} />}
                    {check.complement !== null && <ComplementNote complement={check.complement} on={claim.on} signedOn={claim.signedOn} />}
                    {check.rate.decree.contest !== null && <ContestNote contest={check.rate.decree.contest} city={claim.flat.city} />}
                    <Sources check={check} claim={claim} quartier={quartier} />
                </>
            )}
            actions={(
                <>
                    {writable && <button type="button" className="primary" onClick={onWrite}>Préparer la lettre au propriétaire</button>}
                    {onHelp !== undefined && <button type="button" className="secondary" onClick={onHelp}>Trouver une aide gratuite</button>}
                </>
            )}
            fine="Une estimation, pas un conseil juridique. Seuls l'arrêté préfectoral et votre bail font foi."
        />
    );
}

function Headline({ check }: { check: Check })
{
    if (check.excess === 0)
    {
        return <h1 className="title">Votre loyer de base respecte le plafond légal</h1>;
    }

    return (
        <h1 className="headline">
            <span className="amount">{euros(check.excess)}</span>
            <span className="per">de trop chaque mois</span>
        </h1>
    );
}

// While the lease is younger than three years, all of the overpayment can be claimed: one line says it, not two equal ones.
function Recovery({ check, claim }: { check: Check; claim: Claim })
{
    return (
        <dl className="recovery">
            <div className="line">
                <dt>
                    Trop-perçu depuis le début du bail
                    <span>{check.months} mois complets depuis le {frenchDay(claim.startsOn)}</span>
                </dt>
                <dd>{euros(check.sinceStart)}</dd>
            </div>
            {check.recoverable !== check.sinceStart && (
                <div className="line">
                    <dt>
                        Récupérable
                        <span>Le remboursement se limite aux trois dernières années.</span>
                    </dt>
                    <dd>{euros(check.recoverable)}</dd>
                </div>
            )}
        </dl>
    );
}

// Plafond knows only the signing day, while the year runs from when the tenant knew or should have known the excess:
// past the day counted from signing, the notice must not read as a closed door.
function ClaimNote({ claimBy, on }: { claimBy: Day; on: Day })
{
    const deadline = frenchDay(claimBy);

    return (
        <section className="note stacked">
            <h2>Délai pour agir</h2>
            {on <= claimBy
                ? (
                    <p>
                        Pour ne pas risquer la prescription, agissez au plus tard le {deadline}. Une lettre au propriétaire ne suffit
                        pas à arrêter ce délai&nbsp;: saisir la commission départementale de conciliation le suspend jusqu'à son avis.
                        Si cette date est proche, saisissez la commission sans attendre la réponse du propriétaire.
                    </p>
                )
                : (
                    <p>
                        Si vous connaissiez le dépassement dès la signature du bail, le délai pour demander la baisse du loyer a pris
                        fin le {deadline}. Il ne court pourtant qu'à partir du jour où vous avez connu ou auriez dû connaître le
                        dépassement&nbsp;: si vous l'avez découvert plus tard, la demande peut rester possible, mais le propriétaire
                        pourra soutenir que vous le connaissiez plus tôt.
                    </p>
                )}
            <p>
                Depuis la loi du 21 novembre 2026, la demande de baisse du loyer se prescrit par un an. Plafond compte ce délai
                depuis la signature du bail, ou depuis le 23 novembre 2026 pour un bail signé avant, sans dépasser les trois ans
                de l'ancienne règle.
            </p>
        </section>
    );
}

function ComplementNote({ complement, on, signedOn }: { complement: Complement; on: Day; signedOn: Day })
{
    const deadline = frenchDay(complement.contestUntil);
    const open = on <= complement.contestUntil;

    return (
        <section className="note stacked">
            <h2>Complément de loyer</h2>
            <p>
                Votre bail prévoit un complément de {euros(complement.amount)} par mois, soit {percent(complement.share)} du
                plafond. Il n'est permis que si le logement présente des caractéristiques de localisation ou de confort qui le
                justifient, par comparaison avec les logements de la même catégorie du même secteur, et c'est au propriétaire de
                le démontrer.{" "}
                <a href="../guides/complement-de-loyer/#juges">Ce que les juges ont admis ou écarté</a>
            </p>
            {complement.shortOfCap > 0 && (
                <p>
                    Un complément ne peut s'ajouter qu'à un loyer de base au moins égal au plafond. Le loyer de base de votre bail est
                    inférieur de {euros(complement.shortOfCap)} au plafond.
                </p>
            )}
            {open
                ? <p>Vous pouvez le contester devant la commission départementale de conciliation avant le {deadline}.</p>
                : <p>Le délai pour le contester devant la commission départementale de conciliation a expiré le {deadline}.</p>}
            <ComplementBars signedOn={signedOn} dpe="../dpe/" />
        </section>
    );
}

function Sources({ check, claim, quartier }: Pick<ResultProps, "check" | "claim" | "quartier">)
{
    const { decree, majored, flat } = check.rate;

    return (
        <section className="sources">
            <h2>D'où viennent ces chiffres</h2>
            <dl>
                <div>
                    <dt>{claim.flat.city === "paris" ? "Quartier" : "Commune"}</dt>
                    <dd>{quartier}</dd>
                </div>
                {placing[claim.flat.city] === "commune" && (
                    <div>
                        <dt>Secteur</dt>
                        <dd>{flat.quartier}</dd>
                    </div>
                )}
                <div>
                    <dt>Bail</dt>
                    <dd>signé le {frenchDay(claim.signedOn)}, pris effet le {frenchDay(claim.startsOn)}</dd>
                </div>
                <div>
                    <dt>Logement</dt>
                    <dd>{described(flat)}</dd>
                </div>
                <div>
                    <dt>Loyer de référence majoré</dt>
                    <dd>
                        {euros(majored)} par m². {decree.title}, applicable du {frenchDay(decree.from)} au{" "}
                        {frenchDay(dayBefore(decree.until))}. <a href={decree.url}>Voir l'arrêté</a>
                        {decree.extension !== undefined && <>. Prorogation&nbsp;: <a href={decree.extension.url}>{decree.extension.title}</a></>}
                    </dd>
                </div>
                <div>
                    <dt>Calcul du plafond</dt>
                    <dd>{euros(majored)} × {squareMetres(claim.surface)} = {euros(check.cap)} par mois</dd>
                </div>
            </dl>
        </section>
    );
}

// A house, une maison, takes the feminine.
function described(flat: Flat): string
{
    const built = `construit${flat.dwelling === "house" ? "e" : ""} ${periods[flat.period]}`;
    const what = flat.dwelling === undefined ? rooms[flat.rooms] : `${dwellings[flat.dwelling]} de ${rooms[flat.rooms]}`;

    return `${what}, ${built}, ${letting(flat.furnished, flat.dwelling)}`;
}
