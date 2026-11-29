// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, test } from "vitest";

import { HomeChoice } from "../components/HomeChoice";
import { logementKey } from "../lib/logement";
import { homeSources } from "./home-sources";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const hosts: HTMLElement[] = [];

afterEach(() =>
{
    hosts.splice(0).forEach((host) => host.remove());
    window.localStorage.clear();
});

async function open(): Promise<HTMLElement>
{
    const host = document.createElement("div");
    document.body.append(host);
    hosts.push(host);
    await act(async () =>
    {
        createRoot(host).render(<HomeChoice {...homeSources} />);
    });

    return host;
}

async function touch(host: HTMLElement, name: string): Promise<void>
{
    const shape = [...host.querySelectorAll("path[data-shape]")].find((path) => path.querySelector("title")?.textContent === name);
    expect(shape, name).toBeDefined();
    await act(async () =>
    {
        shape!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
}

async function type(host: HTMLElement, value: string): Promise<void>
{
    const field = host.querySelector<HTMLInputElement>("#logement-commune")!;
    await act(async () =>
    {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(field, value);
        field.dispatchEvent(new Event("input", { bubbles: true }));
    });
}

async function press(host: HTMLElement, name: string): Promise<void>
{
    const button = [...host.querySelectorAll("button")].find((one) => one.textContent === name);
    expect(button, name).toBeDefined();
    await act(async () =>
    {
        button!.click();
    });
}

const card = (host: HTMLElement) => host.querySelector(".logement")!;
const tags = (host: HTMLElement) => [...card(host).querySelectorAll(".logement-tags li")].map((tag) => tag.textContent);
const answers = (host: HTMLElement) => [...host.querySelectorAll(".questions a")].map((link) => [link.getAttribute("href"), link.querySelector(".answer")?.textContent ?? null]);
const kept = () => JSON.parse(window.localStorage.getItem(logementKey) ?? "null") as unknown;

test("touching Paris 11e makes it the home: the card names it, the questions answer, and the device keeps it", async () =>
{
    const host = await open();
    await touch(host, "Paris 11e");

    expect(card(host).classList.contains("chosen")).toBe(true);
    expect(card(host).querySelector(".logement-name")?.textContent).toBe("Paris 11e");
    expect(tags(host)).toEqual(["Loyer encadré", "Zone très tendue"]);
    expect(card(host).querySelector('a[href="arrondissements/paris-11e/"]')?.textContent).toBe("Les loyers de référence de Paris 11e");
    expect(answers(host)).toEqual([
        ["loyer/", "Encadré ici"],
        ["frais-agence/?commune=75056", "12,10 € par m² au plus"],
        ["preavis/?commune=75056", "1 mois pour un logement vide"],
        ["depot/", null],
        ["charges/", null],
        ["revision/", null],
        ["dpe/", null],
        ["relocation/?commune=75056", "Limitée ici"],
    ]);
    expect(kept()).toEqual({ commune: { code: "75056", name: "Paris 11e" } });
    expect(host.querySelector("path.picked title")?.textContent).toBe("Paris 11e");
});

test("before a home is chosen the map sits under the search; after, it moves below the questions", async () =>
{
    const host = await open();
    const order = () => [...host.children].map((child) => child.className);

    expect(order()).toEqual(["logement", "home-map", "questions"]);
    await touch(host, "Vincennes");
    expect(order()).toEqual(["logement chosen", "questions", "home-map"]);
});

test("the search finds the commune by its name and makes it the home, with no reference rents in Vincennes", async () =>
{
    const host = await open();
    await type(host, "vincen");
    await press(host, "Vincennes (94)");

    expect(card(host).querySelector(".logement-name")?.textContent).toBe("Vincennes");
    expect(tags(host)).toEqual(["Zone très tendue"]);
    expect(card(host).querySelector("a")).toBeNull();
    expect(answers(host)[0]).toEqual(["loyer/", "Pas encadré ici"]);
    expect(host.querySelector("path.picked title")?.textContent).toBe("Vincennes");
});

test("a name Plafond does not know points to the checks that hold everywhere", async () =>
{
    const host = await open();
    await type(host, "Marseille");

    expect(host.querySelector(".logement-found")).toBeNull();
    expect(card(host).querySelector('a[href="ailleurs/"]')?.textContent).toBe("les six vérifications");
});

test("a home kept from an earlier visit is there on arrival, and forgetting it clears the device", async () =>
{
    window.localStorage.setItem(logementKey, JSON.stringify({ commune: { code: "93048", name: "Montreuil" }, address: "1 Rue de Paris 93100 Montreuil" }));
    const host = await open();

    expect(card(host).querySelector(".logement-name")?.textContent).toBe("Montreuil");
    expect(card(host).textContent).toContain("Votre logement reste sur cet appareil jusqu'à ce que vous l'effaciez. Rien n'est envoyé à Plafond.");

    await press(host, "Oublier ce logement");
    expect(window.localStorage.getItem(logementKey)).toBeNull();
    expect(host.querySelector("#logement-commune")).not.toBeNull();
    expect(host.querySelector(".answer")).toBeNull();
});

test("changing the home keeps the old one until another is chosen, and a new commune drops the old address", async () =>
{
    window.localStorage.setItem(logementKey, JSON.stringify({ commune: { code: "93048", name: "Montreuil" }, address: "1 Rue de Paris 93100 Montreuil" }));
    const host = await open();

    await press(host, "Changer");
    expect(host.querySelector("#logement-commune")).not.toBeNull();
    await press(host, "Garder mon logement");
    expect(card(host).querySelector(".logement-name")?.textContent).toBe("Montreuil");

    await press(host, "Changer");
    await touch(host, "Vincennes");
    expect(kept()).toEqual({ commune: { code: "94080", name: "Vincennes" } });
});

test("a corrupted value on the device is no home: the search shows as on a first visit", async () =>
{
    window.localStorage.setItem(logementKey, "{not json");
    const host = await open();

    expect(card(host).classList.contains("chosen")).toBe(false);
    expect(host.querySelector("#logement-commune")).not.toBeNull();
});
