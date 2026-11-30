import type { ReactNode } from "react";

// What a finding gives the frame: a screen picks them by the case it found.
export interface ResultParts
{
    head: ReactNode;
    figures?: ReactNode;
    body?: ReactNode;
}

export interface ResultFrameProps
{
    back?: ReactNode;
    head: ReactNode;  // what the check found: the headline and the sentence under it
    figures?: ReactNode;  // the sums the finding rests on
    body?: ReactNode;  // the details, the rule and the sources
    actions: ReactNode;  // the letter and the free help
    fine: ReactNode;
}

// One frame for every result, its parts in the order a phone shows them so the keyboard follows the screen: the headline, the
// figures, the details with their links, then the buttons. On a computer the figures stand beside the headline and the
// buttons beside the details, kept in sight while those scroll.
export function ResultFrame({ back, head, figures, body, actions, fine }: ResultFrameProps)
{
    return (
        <main className="screen result">
            {back}
            <div className="result-head">{head}</div>
            <div className="result-figures">{figures}</div>
            <div className="result-body">{body}</div>
            <div className="grow" />
            <div className="stack result-actions">{actions}</div>
            <p className="fine">{fine}</p>
        </main>
    );
}
