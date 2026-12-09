import { PDFDocument, rgb, StandardFonts, type PDFImage } from "pdf-lib";
import QRCode from "qrcode";
import { a4ImageUrl, a4Money, a4PriceDate, type a4Card } from "./poporama-a4";

type Card=ReturnType<typeof a4Card>;
const A4:[number,number]=[595.28,841.89];
const black=rgb(.08,.08,.08), yellow=rgb(1,.83,.08), gray=rgb(.31,.31,.31);

async function loadFromImageRoute(url: string) {
  const response = await fetch(a4ImageUrl(url), { signal: AbortSignal.timeout(9500) });
  return response.ok ? new Uint8Array(await response.arrayBuffer()) : null;
}

export async function buildA4Pdf(cards: Card[], link: (pp: string) => string, progress?: (done: number) => void,
  loadImage: (url: string) => Promise<Uint8Array | null> = loadFromImageRoute) {
  const pdf=await PDFDocument.create();
  const bold=await pdf.embedFont(StandardFonts.HelveticaBold);
  const regular=await pdf.embedFont(StandardFonts.Helvetica);
  const photos=new Map<string,Promise<PDFImage|null>>();
  for (const [i,card] of cards.entries()) {
    const page=pdf.addPage(A4);
    const print=(value:string,x:number,y:number,size:number,width:number,lines=1,strong=false,color=black)=>{
      const font=strong?bold:regular;
      const clean=value.replace(/[\u00a0\u202f]/g," ").replace(/[^\x20-\x7e\xa0-\xff\u2018\u2019\u2013\u2014\u2022\u20ac\n]/g," ");
      const chunks:string[]=[];
      for(const row of clean.split("\n")) {
        let line="";
        for(const word of row.split(/\s+/)) {
          const candidate=line?line+" "+word:word;
          if(font.widthOfTextAtSize(candidate,size)<=width) line=candidate;
          else {
            if(line) chunks.push(line);
            line=word;
            while(font.widthOfTextAtSize(line,size)>width && line.length>1) {
              let cut=1;
              while(cut<line.length && font.widthOfTextAtSize(line.slice(0,cut+1),size)<=width) cut++;
              chunks.push(line.slice(0,cut)); line=line.slice(cut);
            }
          }
        }
        chunks.push(line);
      }
      chunks.slice(0,lines).forEach((line,j)=>page.drawText(line,{x,y:y-j*(size+3),size,font,color}));
    };
    page.drawRectangle({x:0,y:758,width:A4[0],height:84,color:yellow});
    print("POPORAMA",34,792,31,525,1,true);
    print("Marchi top, prezzi POP",35,771,12,520);
    print(card.article.nomeProdotto,34,733,18,527,2,true);
    const imageUrls=card.images.slice(0,3);
    const loaded=(await Promise.all(imageUrls.map(url=>{
      if(!photos.has(url)) photos.set(url,(async()=>{
        try {
          const bytes = await loadImage(url);
          return bytes ? await pdf.embedJpg(bytes) : null;
        } catch {return null;}
      })());
      return photos.get(url)!;
    }))).filter((image):image is PDFImage=>!!image);
    function placeImage(picture:PDFImage,left:number,bottom:number,width:number,height:number) {
      const size=picture.scaleToFit(width,height);
      page.drawImage(picture,{x:left+(width-size.width)/2,y:bottom+(height-size.height)/2,...size});
    }
    if(loaded[0]) placeImage(loaded[0],34,402,loaded.length>1?395:527,292);
    else print("Fotografia non disponibile",34,535,13,515,1,false,gray);
    loaded.slice(1).forEach((photo,j)=>placeImage(photo,444,553-j*145,114,128));

    print(card.dimensions?`Dimensioni: ${card.dimensions}`:"Dimensioni non disponibili",35,383,12,525,2,true);
    const stocklear=card.article.stocklear;
    const manifestDetails=[stocklear?.marca && `Marca: ${stocklear.marca}`,stocklear?.peso && `Peso da manifest: ${stocklear.peso}`].filter(Boolean).join(" · ");
    print([manifestDetails,card.features,card.description].filter(Boolean).join("\n") || "Caratteristiche non disponibili.",35,350,10,525,7);
    page.drawRectangle({x:34,y:116,width:527,height:101,color:yellow});
    print(card.retail>0?`Prezzo originale: ${a4Money(card.retail)} (${card.manual?.retail!==undefined?"manuale":"listino manifest"})`:"Prezzo originale non disponibile",45,198,12,506);
    const online=card.onlinePrice===undefined?"Prezzo online non verificato":`Online ${card.manual?.onlinePrice!==undefined?"(manuale)":"verificato"}: ${a4Money(card.onlinePrice)} · ${a4PriceDate(card.verifiedAt)}`;
    print(online,45,177,11,490);
    if(card.onlineSource) print(card.onlineSource,45,162,8,508,1,false,gray);
    print(card.article.prezzoValido===false||card.article.prezzoPoporama==null?"Prezzo POP da definire":`POP ${a4Money(card.article.prezzoPoporama)}`,45,131,25,507,1,true);
    print(`Grado ${card.article.grado}  ·  ${card.article.codicePP}`,35,96,12,430,1,true);
    print(`SKU ${card.article.stocklear?.sku || "—"}  ·  EAN ${card.article.ean || "—"}`,35,76,11,425);
    if(card.manual?.parent) print(`Cartone della scheda ${card.manual.parent}`,35,57,9,425,2);
    else if(card.manual?.cartons || card.components.length) print(`Cartoni: ${card.manual?.cartons ?? 1+card.components.length} ${card.components.length?` · PP collegati: ${card.components.join(", ")}`:""}`,35,57,9,425,2);
    const barcode=await pdf.embedPng(await QRCode.toDataURL(link(card.article.codicePP),{margin:1,width:200,errorCorrectionLevel:"M"}));
    page.drawImage(barcode,{x:486,y:29,width:72,height:72});
    progress?.(i+1);
  }
  return pdf.save();
}
