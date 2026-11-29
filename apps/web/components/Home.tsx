import { cityCopy } from "../lib/city-copy";
import { Brand } from "./Brand";
import { HomeChoice, type HomeSources } from "./HomeChoice";

export function Home(sources: HomeSources)
{
    return (
        <main className="screen home">
            <Brand />
            <h1 className="title">Qu'est-ce qui vous arrive&nbsp;?</h1>
            <p className="lead">
                Sept vérifications gratuites pour les locataires. Quand votre cas le justifie, Plafond prépare la lettre au propriétaire ou à l'agence.
            </p>
            <HomeChoice {...sources} />
            {/* A commune on the map is picked with a pointer only, and a crawler finds no link in it: the city pages, the communes
                of the region and the rest of France stay one plain link away. */}
            <nav className="elsewhere" aria-label="Villes">
                Sans passer par la carte&nbsp;: <a href="paris/">{cityCopy.paris.name}</a>, <a href="lyon/">{cityCopy.lyon.name}</a>,{" "}
                <a href="ile-de-france/">les communes d'Île-de-France</a> ou <a href="ailleurs/">une autre ville en&nbsp;France</a>.
            </nav>
            <div className="grow" />
            <p className="fine">
                Le calcul se fait sur votre appareil, sans compte. Une estimation, pas un conseil juridique.{" "}
                <a href="mentions/">Mentions légales</a>
            </p>
        </main>
    );
}
