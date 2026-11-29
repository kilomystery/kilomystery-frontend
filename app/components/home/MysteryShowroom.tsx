import type { Lang } from "@/i18n/lang";
import { CommercialProduct } from "../experiences/CommercialProduct";
import { returnsPreview } from "../returns/copy";

export default function MysteryShowroom({lang,deferCatalog=false,homepage=false}:{lang:Lang;deferCatalog?:boolean;homepage?:boolean}) {
  return <CommercialProduct lang={lang} kind="postal" compact homepage={homepage} deferCatalog={deferCatalog} preview={returnsPreview()}/>;
}
