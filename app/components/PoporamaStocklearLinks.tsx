/* eslint-disable @next/next/no-img-element -- Images are served by the authenticated, resizing Poporama endpoint. */
import { a4ImageUrl, a4Url } from "@/app/lib/poporama-a4";
import { stocklearLink, stocklearSearch, type StocklearMedia } from "@/app/lib/poporama-stocklear-media";

export function PoporamaStocklearLinks({media,ean,name,large=false}:{media:StocklearMedia;ean:string;name:string;large?:boolean}) {
  const links=[stocklearLink(media.immagineProdotto || media.packing?.picture),stocklearLink(media.immagineSecondaria)];
  const original=stocklearLink(media.linkProdotto || media.packing?.source);
  const commercial = { sku: media.sku || media.packing?.salesSku, ean: ean || media.packing?.salesEan };
  const external={target:"_blank",rel:"noopener noreferrer"};
  return <div className="mt-2 space-y-2">
    {links.some(Boolean) && <div className="flex flex-wrap gap-2">
      {links.map((link,index)=>link && <a key={index} href={link} {...external} aria-label={index?"Apri fotografia secondaria":"Apri fotografia originale"}>
        <img src={a4Url(link)?a4ImageUrl(link):link} loading="lazy"
          alt={index?`Fotografia secondaria di ${name}`:`Fotografia originale di ${name}`}
          className={`rounded border border-zinc-600 bg-white object-contain ${large?"h-28 w-28":"h-16 w-16"}`} />
      </a>)}
    </div>}
    {media.packing && large && <div className="text-xs text-zinc-300">
      <p>SKU commerciale {media.packing.salesSku} · EAN commerciale {media.packing.salesEan}</p>
      <ul className="mt-1 space-y-0.5">
        {media.packing.cartons.map(carton => <li key={JSON.stringify([carton.sku, carton.ean, carton.type])}>
          {[carton.sku && `SKU cartone ${carton.sku}`, carton.ean && `EAN cartone ${carton.ean}`, carton.type, `Qtà ${carton.quantity}`].filter(Boolean).join(" · ")}
        </li>)}
      </ul>
    </div>}
    <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs font-bold">
      {original && <a className="text-yellow-400 underline" href={original} {...external}>Apri pagina originale</a>}
      <a className="text-yellow-400 underline" href={stocklearSearch({...commercial,name,italy:true})} {...external}>Cerca su vidaXL Italia</a>
      <a className="text-yellow-400 underline" href={stocklearSearch({...commercial,name,italy:false})} {...external}>Cerca su Google</a>
    </div>
    {original && <p className="max-w-[26rem] break-all text-[11px] text-zinc-400">Fonte manifest: {original}</p>}
  </div>;
}
