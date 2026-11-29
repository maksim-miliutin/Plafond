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

// One frame for every result. On a phone the parts read in one column, the buttons last; on a computer the figures and the
// buttons stand in their own column beside the details and stay in sight while those scroll.
export function ResultFrame({ back, head, figures, body, actions, fine }: ResultFrameProps)
{
    return (
        <main className="screen result">
            {back}
            <div className="result-head">{head}</div>
            <div className="result-side">
                {figures}
                <div className="stack">{actions}</div>
            </div>
            <div className="result-body">{body}</div>
            <div className="grow" />
            <p className="fine">{fine}</p>
        </main>
    );
}
