// @vitest-environment jsdom
/// <reference types="vite/client" />
import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, test } from "vitest";

import { indexOf, relocationRulesOf, zoneListsOf } from "@plafond/import";

import { Relocation } from "../components/Relocation";

import sources from "../../../db/seed/zone-lists.json?raw";
import rules from "../../../db/seed/relocation-rules.json?raw";
import irl from "../../../db/seed/irl.json?raw";
import { packedRegion } from "./zone-seeds";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const given = {
    communes: packedRegion,
    lists: zoneListsOf(JSON.parse(sources)),
    capped: ["93066"],
    periods: relocationRulesOf(JSON.parse(rules)),
    index: indexOf(JSON.parse(irl)).rows,
};
const hosts: HTMLElement[] = [];

afterEach(() =>
{
    hosts.splice(0).forEach((host) => host.remove());
    // A check keeps the address it was given: each test starts on a device that remembers nothing.
    window.localStorage.clear();
    window.history.replaceState(null, "", "/");
});

async function open(search: string): Promise<HTMLElement>
{
    window.history.replaceState(null, "", `/relocation/${search}`);
    const host = document.createElement("div");
    document.body.append(host);
    hosts.push(host);
    await act(async () =>
    {
        createRoot(host).render(<Relocation rules={given} />);
    });

    return host;
}

const chosen = (host: HTMLElement) => host.querySelector<HTMLInputElement>("#commune")!.value;

test("the exported form cannot accept answers before the browser resolves the initial commune", () =>
{
    const host = document.createElement("div");
    host.innerHTML = renderToStaticMarkup(<Relocation rules={given} />);
    expect(host.querySelector<HTMLInputElement>("#commune")!.disabled).toBe(true);
    expect(host.querySelector<HTMLInputElement>("#signedOn")!.disabled).toBe(true);
    expect(host.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(true);
});

test("a remembered commune initializes the form and an explicit link takes priority", async () =>
{
    window.localStorage.setItem("plafond.logement", JSON.stringify({ commune: { code: "93066", name: "Saint-Denis" } }));
    const saved = await open("");
    expect(chosen(saved)).toBe("Saint-Denis (93)");
    expect(saved.querySelector<HTMLInputElement>("#signedOn")!.disabled).toBe(false);
    expect(chosen(await open("?commune=94080"))).toBe("Vincennes (94)");
});

test("a link naming Saint-Denis chooses it, and a code the list does not hold leaves the choice to the tenant", async () =>
{
    expect(chosen(await open("?commune=93066"))).toBe("Saint-Denis (93)");
    expect(chosen(await open("?commune=99999"))).toBe("");
});

// Typing as a person does: React hears the input event, not a value set from outside.
async function type(host: HTMLElement, id: string, value: string): Promise<void>
{
    const field = host.querySelector<HTMLInputElement>(`#${id}`)!;
    await act(async () =>
    {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(field, value);
        field.dispatchEvent(new Event("input", { bubbles: true }));
    });
}

test("the date of the lease opens the questions, with whether the decree reaches the commune that day", async () =>
{
    const host = await open("?commune=94080");

    expect(host.querySelector('input[name="first"]')).toBeNull();
    await type(host, "signedOn", "2026-09-01");
    expect(host.querySelector('input[name="first"]')).not.toBeNull();
    expect(host.textContent).toContain("À cette date, Vincennes est dans la zone tendue que vise le décret");

    await type(host, "commune", "Barbizon (77)");
    expect(host.textContent).toContain("À cette date, Barbizon n'est pas dans la zone tendue que vise le décret");
});

test("ticking a first letting takes away the questions on the last rent, and an F or G dwelling those on the decree", async () =>
{
    const host = await open("?commune=94080");
    await type(host, "signedOn", "2026-09-01");
    const tick = async (name: string, value: string) =>
    {
        await act(async () =>
        {
            host.querySelector<HTMLInputElement>(`input[name="${name}"][value="${value}"]`)!.click();
        });
    };

    await tick("first", "yes");
    expect(host.querySelector('input[name="dpe"]')).toBeNull();

    await tick("first", "no");
    await tick("dpe", "F");
    expect(host.querySelector("#lastRent")).not.toBeNull();
    expect(host.querySelector('input[name="vacancy"]')).toBeNull();
});

test("a rent over the limit leads to the address, then to the letter claiming it back", async () =>
{
    const host = await open("?commune=94080");
    const tick = async (name: string, value: string) =>
    {
        await act(async () =>
        {
            host.querySelector<HTMLInputElement>(`input[name="${name}"][value="${value}"]`)!.click();
        });
    };
    const press = async (label: string) =>
    {
        const button = [...host.querySelectorAll("button")].find((candidate) => candidate.textContent?.includes(label));
        expect(button, label).toBeDefined();
        await act(async () =>
        {
            button!.click();
        });
    };

    await type(host, "signedOn", "2026-09-01");
    await tick("first", "no");
    await tick("dpe", "D");
    await tick("vacancy", "within");
    await tick("basis", "none");
    await type(host, "lastRent", "1000");
    await tick("revised", "yes");
    await type(host, "proposed", "1080");
    await act(async () =>
    {
        host.querySelector("form")!.requestSubmit();
    });
    expect(host.querySelector("h1")?.textContent).toContain("de trop chaque mois");

    await press("Préparer la lettre au propriétaire");
    expect(host.querySelector("h1")?.textContent).toBe("La lettre au propriétaire");
    await type(host, "address", "12 Rue de Fontenay 94300 Vincennes");
    await press("Voir la lettre");
    expect(host.querySelector("article")?.textContent).toContain("je vous mets en demeure de ramener le loyer hors charges à 1");
    expect(window.localStorage.getItem("plafond.logement")).toContain("12 Rue de Fontenay 94300 Vincennes");

    // Back from the letter is to the address, filled in; a new address gives a new letter; back again, the same result.
    await press("Modifier l'adresse");
    expect(host.querySelector<HTMLInputElement>("#address")!.value).toBe("12 Rue de Fontenay 94300 Vincennes");
    await type(host, "address", "3 Avenue de Paris 94300 Vincennes");
    await press("Voir la lettre");
    expect(host.querySelector("article")?.textContent).toContain("3 Avenue de Paris");
    await press("Modifier l'adresse");
    await press("Retour au résultat");
    expect(host.querySelector("h1")?.textContent).toContain("80,00");
});

// The bug this guards: "je ne sais pas" on what justifies the rise still led to a formal demand.
test("unsure what justifies the rise, the tenant is offered a request for the grounds, not a demand", async () =>
{
    const host = await open("?commune=94080");
    const tick = async (name: string, value: string) =>
    {
        await act(async () =>
        {
            host.querySelector<HTMLInputElement>(`input[name="${name}"][value="${value}"]`)!.click();
        });
    };
    const press = async (label: string) =>
    {
        const button = [...host.querySelectorAll("button")].find((candidate) => candidate.textContent?.includes(label));
        expect(button, label).toBeDefined();
        await act(async () =>
        {
            button!.click();
        });
    };

    await type(host, "signedOn", "2026-09-01");
    await tick("first", "no");
    await tick("dpe", "D");
    await tick("vacancy", "within");
    await tick("basis", "unknown");
    await type(host, "lastRent", "1000");
    await tick("revised", "yes");
    await type(host, "proposed", "1080");
    await act(async () =>
    {
        host.querySelector("form")!.requestSubmit();
    });
    expect(host.querySelector("h1")?.textContent).toContain("d'écart par mois si aucune exception ne s'applique");

    await press("Demander des précisions au propriétaire");
    expect(host.querySelector("h1")?.textContent).toBe("La demande de précisions");
    await type(host, "address", "12 Rue de Fontenay 94300 Vincennes");
    await press("Voir la lettre");
    const letter = host.querySelector("article")?.textContent ?? "";
    expect(letter).toContain("Pourriez-vous me préciser le motif de cette hausse");
    expect(letter).not.toContain("mets en demeure");

    await press("Modifier l'adresse");
    expect(host.querySelector<HTMLInputElement>("#address")!.value).toBe("12 Rue de Fontenay 94300 Vincennes");
    await press("Retour au résultat");
    expect(host.querySelector("h1")?.textContent).toContain("d'écart par mois");
});
