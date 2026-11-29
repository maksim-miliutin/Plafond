import { communeActions, type CommuneReach } from "../lib/commune-actions";

// The tag and the links every commune shows in both searches.
export function CommuneChecks({ code, reach, base, className }: { code: string; reach: CommuneReach; base: string; className: string })
{
    return (
        <>
            {reach.tense && <span className="zone-tag">Zone tendue</span>}
            <ul className={className}>
                {communeActions(code, reach, base).map((action) => <li key={action.href}><a href={action.href}>{action.label}</a></li>)}
            </ul>
        </>
    );
}
