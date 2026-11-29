import type { Lang } from "@/i18n/lang";
import { CommercialProduct } from "../experiences/CommercialProduct";
import { returnsPreview } from "../returns/copy";

export default function MysteryShowroom({lang,deferCatalog=false}:{lang:Lang;deferCatalog?:boolean}) {
  return <CommercialProduct lang={lang} kind="postal" compact deferCatalog={deferCatalog} preview={returnsPreview()}/>;
}
