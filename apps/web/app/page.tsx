import { Home } from "../components/Home";
import { checkedCommunesFromDisk, feeCapsFromDisk, homeMapsFromDisk, metropoleFromDisk, zoneListsFromDisk } from "../lib/disk";
import { packRegion } from "../lib/region";
import { pageMetadata, siteUrl } from "../lib/site";

export const metadata = pageMetadata("");

export default function Start()
{
    const { grandParis, lyon } = homeMapsFromDisk(0.7);
    const { communes, capped } = checkedCommunesFromDisk();

    const site = {
        "@context": "https://schema.org",
        "@type": "WebSite",
        name: "Plafond",
        url: `${siteUrl}/`,
    };

    return (
        <>
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(site).replace(/</g, "\\u003c") }} />
            <Home
                maps={{ "grand-paris": grandParis, lyon }}
                communes={packRegion(communes, metropoleFromDisk())}
                capped={capped}
                lists={zoneListsFromDisk()}
                fees={feeCapsFromDisk()}
            />
        </>
    );
}
