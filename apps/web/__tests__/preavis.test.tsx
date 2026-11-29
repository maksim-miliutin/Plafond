// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, test } from "vitest";

import { Preavis } from "../components/Preavis";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const hosts: HTMLElement[] = [];

afterEach(() =>
{
    hosts.splice(0).forEach((host) => host.remove());
    // A check keeps the address it was given: each test starts on a device that remembers nothing.
    window.localStorage.clear();
});

async function open(): Promise<HTMLElement>
{
    const host = document.createElement("div");
    document.body.append(host);
    hosts.push(host);
    await act(async () =>
    {
        createRoot(host).render(<Preavis needs={{ now: () => new Date("2027-03-10T10:00:00Z") }} />);
    });

    return host;
}

async function press(host: HTMLElement, label: string): Promise<void>
{
    const button = [...host.querySelectorAll("button")].find((candidate) => candidate.textContent?.includes(label));
    expect(button, label).toBeDefined();
    await act(async () =>
    {
        button!.click();
    });
}

const heading = (host: HTMLElement) => host.querySelector("h1")?.textContent ?? "";

async function submit(host: HTMLElement): Promise<void>
{
    await act(async () =>
    {
        host.querySelector("form")!.requestSubmit();
    });
}

async function pick(host: HTMLElement, name: string, value: string): Promise<void>
{
    await act(async () =>
    {
        host.querySelector<HTMLInputElement>(`input[name="${name}"][value="${value}"]`)!.click();
    });
}

// The tenant came for a date: two answers give it, the rent comes after for the last month, the address for the letter.
test("the letting and the date give the end of the notice; the rent, then the address, come only when wanted", async () =>
{
    const host = await open();

    await pick(host, "furnished", "no");
    await pick(host, "tense", "yes");
    host.querySelector<HTMLInputElement>("#receivedOn")!.value = "2027-03-15";
    await submit(host);
    expect(heading(host)).toBe("Un mois de préavis");
    expect(host.textContent).toContain("prend fin le 15 avril 2027 à minuit, si le propriétaire reçoit votre lettre le 15 mars 2027");
    expect(host.textContent).not.toContain("Loyer et charges du dernier mois");

    host.querySelector<HTMLInputElement>("#rent")!.value = "1 200";
    await submit(host);
    expect(host.textContent).toContain("600,00\u00A0€");

    await press(host, "Préparer la lettre de congé");
    expect(heading(host)).toBe("La lettre de congé");
    expect(host.querySelector<HTMLInputElement>("#address")!.value).toBe("");
    host.querySelector<HTMLInputElement>("#address")!.value = "12 Rue des Lilas 69003 Lyon";
    await submit(host);
    expect(heading(host)).toBe("Votre lettre au propriétaire");
    expect(host.textContent).toContain("Lyon, le 10 mars 2027");
    expect(host.textContent).toContain("congé du logement");
    expect(JSON.parse(window.localStorage.getItem("plafond.logement") ?? "null")).toEqual({ address: "12 Rue des Lilas 69003 Lyon" });

    await press(host, "Retour au résultat");
    expect(host.querySelector<HTMLInputElement>("#address")!.value).toBe("12 Rue des Lilas 69003 Lyon");
    await press(host, "Retour au résultat");
    expect(host.textContent).toContain("600,00\u00A0€");
    await press(host, "Modifier les réponses");
    expect(host.querySelector<HTMLInputElement>("#receivedOn")!.value).toBe("2027-03-15");
    expect(host.querySelector<HTMLInputElement>('input[name="tense"][value="yes"]')!.checked).toBe(true);
});

test("a furnished flat needs only the date, and the letter starts from the address the device keeps", async () =>
{
    window.localStorage.setItem("plafond.logement", JSON.stringify({ address: "3 Rue du Midi 94300 Vincennes" }));
    const host = await open();

    await pick(host, "furnished", "yes");
    expect(host.querySelector('input[name="tense"]')).toBeNull();
    host.querySelector<HTMLInputElement>("#receivedOn")!.value = "2027-03-15";
    await submit(host);
    expect(heading(host)).toBe("Un mois de préavis");

    await press(host, "Préparer la lettre de congé");
    expect(host.querySelector<HTMLInputElement>("#address")!.value).toBe("3 Rue du Midi 94300 Vincennes");
});
