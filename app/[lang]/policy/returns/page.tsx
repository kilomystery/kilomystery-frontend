/* eslint-disable react/no-unescaped-entities */
import { localizedAlternates } from "@/src/seo/site";
import type { Metadata } from "next";
import Image from "next/image";
import Header from "@/app/components/Header";
import Footer from "@/app/components/Footer";
import { Lang, normalizeLang } from "@/i18n/lang";

const POLICY_REVISION = "2026-11-28";
const SUPPORT_EMAIL = "sales@kilomystery.com";

const RETURNS_COPY = {
  it: {
    title: "Resi, diritto di recesso e garanzia legale",
    subtitle: "Per gli acquisti online di KiloMystery Box, Amazon Returns Box ed Explorer Edition.",
    withdrawal: "Diritto di recesso",
    scope: "Se acquisti come consumatore, puoi comunicare il recesso entro 14 giorni da quando tu o una persona da te indicata, diversa dal vettore, ricevete il prodotto. Se più beni dello stesso ordine sono consegnati separatamente, il termine decorre dalla ricezione dell’ultimo. Non devi motivare il recesso.",
    notice: "Invia una dichiarazione esplicita a sales@kilomystery.com. Puoi usare il modulo tipo qui sotto oppure scrivere con parole tue. Il numero d’ordine aiuta a individuare l’acquisto.",
    sendBack: "Restituisci i beni entro 14 giorni dalla comunicazione. I costi diretti di restituzione sono a tuo carico solo se ne sei stato informato prima dell’acquisto e il venditore non ha accettato di sostenerli.",
    refund: "Rimborsiamo i pagamenti ricevuti, inclusa la consegna standard per il recesso dall’intero ordine, entro 14 giorni dalla comunicazione. Usiamo lo stesso mezzo di pagamento, salvo tuo accordo espresso per un altro mezzo senza costi. Possiamo attendere di ricevere i beni o la prova della spedizione, a seconda di quale condizione si verifica per prima, salvo che abbiamo offerto di ritirarli.",
    handling: "L’eventuale diminuzione di valore riguarda solo le manipolazioni che vanno oltre quelle necessarie per accertare natura, caratteristiche e funzionamento dei beni, nei limiti di legge.",
    warranty: "Garanzia legale e problemi di consegna",
    claims: "Se la box non arriva, è danneggiata, ha peso errato o un bene non è conforme, contattaci. Invia il numero d’ordine e una descrizione del problema. Le foto, se disponibili, possono aiutare la verifica.",
    remedies: "Il carattere a sorpresa del contenuto lascia salvi i diritti del consumatore. In caso di difetto di conformità si applicano i rimedi previsti dalla legge, tra cui riparazione o sostituzione senza spese e, nei casi previsti, riduzione del prezzo o risoluzione del contratto.",
    model: "Modulo tipo di recesso",
    template: "Con la presente comunico il recesso dal contratto di vendita dei seguenti beni: […]. Ordinati il […] / ricevuti il […]. Nome e indirizzo del consumatore: […]. Data: […]. Firma: […] (solo su carta).",
    emailAction: "Scrivi per il recesso",
  },
  en: {
    title: "Returns, withdrawal and legal guarantee",
    subtitle: "For online purchases of KiloMystery Box, Amazon Returns Box and Explorer Edition.",
    withdrawal: "Right of withdrawal",
    scope: "Consumers may give notice of withdrawal within 14 days of receiving the goods or of a person designated by them, other than the carrier, receiving them. For several goods from one order delivered separately, the period starts when the last item is received. You do not need to give a reason.",
    notice: "Send a clear statement to sales@kilomystery.com. You can use the form below or write in your own words. Your order number helps us locate the purchase.",
    sendBack: "Return the goods within 14 days of giving notice. You pay the direct return costs only if informed before purchase and the seller has not agreed to pay them.",
    refund: "We refund payments received, including standard delivery for withdrawal from the whole order, within 14 days of notice. We use the original payment method unless you expressly agree to another method at no cost. Unless we offered to collect the goods, we may withhold the refund until we receive the goods or evidence of dispatch, whichever comes first.",
    handling: "You are only responsible for any diminished value caused by handling beyond what is necessary to establish the nature, features and functioning of the goods, within the limits of the law.",
    warranty: "Legal guarantee and delivery issues",
    claims: "Contact us if your box does not arrive, is damaged, has the wrong weight or goods are not in conformity. Provide the order number and a description. Photos can help if available.",
    remedies: "The surprise nature of the contents does not affect consumer rights. Legal remedies for lack of conformity include repair or replacement at no cost and, where applicable, a price reduction or termination of the contract.",
    model: "Model withdrawal form",
    template: "I hereby give notice that I withdraw from the contract of sale for the following goods: […]. Ordered on […] / received on […]. Consumer’s name and address: […]. Date: […]. Signature: […] (paper only).",
    emailAction: "Email us to withdraw",
  },
  es: {
    title: "Devoluciones, desistimiento y garantía legal",
    subtitle: "Para compras online de KiloMystery Box, Amazon Returns Box y Explorer Edition.",
    withdrawal: "Derecho de desistimiento",
    scope: "Si compras como consumidor, puedes comunicar el desistimiento en los 14 días siguientes a la recepción por ti o por una persona que designes distinta del transportista. Si recibes varios bienes del mismo pedido por separado, el plazo empieza con el último. No debes indicar el motivo.",
    notice: "Envía una declaración inequívoca a sales@kilomystery.com. Puedes usar el formulario de abajo o escribir con tus propias palabras. El número de pedido ayuda a localizar la compra.",
    sendBack: "Devuelve los bienes dentro de los 14 días siguientes a la comunicación. Solo asumes los costes directos de devolución si se te informó antes de comprar y el vendedor no se comprometió a pagarlos.",
    refund: "Reembolsamos los pagos recibidos, incluido el envío estándar si desistes del pedido completo, dentro de los 14 días siguientes a la comunicación. Usamos el medio de pago original, salvo que aceptes expresamente otro sin coste. A menos que hayamos ofrecido recoger los bienes, podemos esperar a recibirlos o recibir la prueba del envío, lo que ocurra antes.",
    handling: "Solo respondes por la pérdida de valor derivada de una manipulación que exceda la necesaria para comprobar la naturaleza, las características y el funcionamiento de los bienes, según la ley.",
    warranty: "Garantía legal e incidencias de entrega",
    claims: "Contáctanos si la caja no llega, está dañada, tiene un peso incorrecto o algún bien no es conforme. Indica el número de pedido y describe el problema. Si tienes fotos, pueden ayudar.",
    remedies: "El carácter sorpresa del contenido no limita los derechos del consumidor. Los remedios legales por falta de conformidad incluyen la reparación o sustitución sin coste y, cuando proceda, la reducción del precio o la resolución del contrato.",
    model: "Modelo de formulario de desistimiento",
    template: "Por la presente comunico que desisto del contrato de venta de los siguientes bienes: […]. Pedidos el […] / recibidos el […]. Nombre y dirección del consumidor: […]. Fecha: […]. Firma: […] (solo en papel).",
    emailAction: "Escríbenos para desistir",
  },
  fr: {
    title: "Retours, rétractation et garantie légale",
    subtitle: "Pour les achats en ligne de KiloMystery Box, Amazon Returns Box et Explorer Edition.",
    withdrawal: "Droit de rétractation",
    scope: "En tant que consommateur, vous pouvez notifier votre rétractation sous 14 jours à compter de la réception des biens par vous-même ou par un tiers désigné, autre que le transporteur. Pour une même commande livrée séparément, le délai court à partir de la réception du dernier bien. Aucun motif n’est requis.",
    notice: "Adressez une déclaration sans ambiguïté à sales@kilomystery.com. Vous pouvez utiliser le formulaire ci-dessous ou rédiger votre propre message. Le numéro de commande facilite l’identification de l’achat.",
    sendBack: "Renvoyez les biens sous 14 jours à compter de la notification. Les frais directs de retour sont à votre charge uniquement si vous en avez été informé avant l’achat et que le vendeur n’a pas accepté de les prendre en charge.",
    refund: "Nous remboursons les sommes reçues sous 14 jours après notification, y compris la livraison standard en cas de rétractation de toute la commande. Le remboursement utilise le moyen de paiement initial, sauf accord exprès pour un autre moyen sans frais. Sauf si nous avons proposé de récupérer les biens, nous pouvons attendre leur réception ou la preuve de leur expédition, selon le premier de ces événements.",
    handling: "Vous répondez uniquement de la dépréciation liée à des manipulations allant au-delà de celles nécessaires pour établir la nature, les caractéristiques et le fonctionnement des biens, dans les limites prévues par la loi.",
    warranty: "Garantie légale et problèmes de livraison",
    claims: "Contactez-nous si la boîte n’arrive pas, est endommagée, a un poids incorrect ou si un bien est non conforme. Indiquez le numéro de commande et décrivez le problème. Des photos peuvent être utiles si vous en disposez.",
    remedies: "Le caractère surprise ne limite pas les droits du consommateur. En cas de défaut de conformité, les recours prévus incluent la réparation ou le remplacement sans frais et, selon les cas, une réduction du prix ou la résolution du contrat.",
    model: "Modèle de formulaire de rétractation",
    template: "Je vous notifie par la présente ma rétractation du contrat de vente portant sur les biens suivants : […]. Commandés le […] / reçus le […]. Nom et adresse du consommateur : […]. Date : […]. Signature : […] (sur papier uniquement).",
    emailAction: "Écrivez-nous pour vous rétracter",
  },
  de: {
    title: "Rückgabe, Widerruf und gesetzliche Gewährleistung",
    subtitle: "Für Onlinekäufe von KiloMystery Box, Amazon Returns Box und Explorer Edition.",
    withdrawal: "Widerrufsrecht",
    scope: "Als Verbraucher können Sie innerhalb von 14 Tagen nach Erhalt durch Sie oder einen von Ihnen benannten Dritten, der nicht Beförderer ist, den Widerruf erklären. Bei getrennt gelieferten Waren einer Bestellung beginnt die Frist mit Erhalt der letzten Ware. Eine Begründung ist nicht nötig.",
    notice: "Senden Sie eine eindeutige Erklärung an sales@kilomystery.com. Verwenden Sie das folgende Muster oder formulieren Sie selbst. Die Bestellnummer erleichtert die Zuordnung.",
    sendBack: "Senden Sie die Waren innerhalb von 14 Tagen nach der Widerrufserklärung zurück. Direkte Rücksendekosten tragen Sie nur, wenn Sie vor dem Kauf darüber informiert wurden und der Verkäufer ihre Übernahme nicht zugesagt hat.",
    refund: "Wir erstatten die erhaltenen Zahlungen innerhalb von 14 Tagen nach Erklärung, bei Widerruf der gesamten Bestellung auch die Standardlieferkosten. Wir verwenden das ursprüngliche Zahlungsmittel, es sei denn, Sie stimmen ausdrücklich einer kostenfreien Alternative zu. Sofern wir keine Abholung angeboten haben, können wir die Erstattung zurückhalten, bis die Waren oder der Versandnachweis vorliegen, je nachdem, was zuerst eintritt.",
    handling: "Sie haften nur für einen Wertverlust durch Umgang mit der Ware, der zur Feststellung ihrer Art, Eigenschaften und Funktionsweise nicht notwendig war, im gesetzlichen Rahmen.",
    warranty: "Gesetzliche Gewährleistung und Lieferprobleme",
    claims: "Kontaktieren Sie uns, wenn die Box nicht ankommt, beschädigt ist, ein falsches Gewicht hat oder Waren mangelhaft sind. Geben Sie die Bestellnummer und eine Beschreibung des Problems an. Fotos können helfen, falls vorhanden.",
    remedies: "Der Überraschungscharakter schränkt die Verbraucherrechte nicht ein. Bei Mängeln bestehen die gesetzlichen Ansprüche auf kostenlose Nachbesserung oder Ersatzlieferung sowie gegebenenfalls Preisminderung oder Vertragsauflösung.",
    model: "Muster-Widerrufsformular",
    template: "Hiermit widerrufe ich den Vertrag über den Kauf der folgenden Waren: […]. Bestellt am […] / erhalten am […]. Name und Anschrift des Verbrauchers: […]. Datum: […]. Unterschrift: […] (nur auf Papier).",
    emailAction: "Widerruf per E-Mail",
  },
} satisfies Record<Lang, Record<string, string>>;

const COMPANY_DETAILS = {
  it: {
    legalTitle: "Dati aziendali e contatti",
    legalName: "Ragione sociale: KILO MYSTERY SRLS",
    legalVat: "Partita IVA: 02794550745",
    legalAddress:
      "Sede legale e operativa: P.zza Alessandro Romano 11, 72023 Mesagne (BR), Italia",
    legalEmail: "Email assistenza: sales@kilomystery.com",
    legalPhone: "Telefono: +39 353 492 3350",
    legalHours: "Orari assistenza: Lunedì–Venerdì, 09:00–18:00",
  },
  en: {
    legalTitle: "Company details & contacts",
    legalName: "Legal name: KILO MYSTERY SRLS",
    legalVat: "VAT number: 02794550745",
    legalAddress:
      "Registered and operational address: P.zza Alessandro Romano 11, 72023 Mesagne (BR), Italy",
    legalEmail: "Support email: sales@kilomystery.com",
    legalPhone: "Phone: +39 353 492 3350",
    legalHours: "Support hours: Monday–Friday, 9:00 AM–6:00 PM",
  },
  es: {
    legalTitle: "Datos de la empresa y contacto",
    legalName: "Razón social: KILO MYSTERY SRLS",
    legalVat: "Número de IVA: 02794550745",
    legalAddress:
      "Dirección legal y operativa: P.zza Alessandro Romano 11, 72023 Mesagne (BR), Italia",
    legalEmail: "Email de soporte: sales@kilomystery.com",
    legalPhone: "Teléfono: +39 353 492 3350",
    legalHours: "Horario de atención: Lunes–Viernes, 09:00–18:00",
  },
  fr: {
    legalTitle: "Informations légales et contacts",
    legalName: "Raison sociale : KILO MYSTERY SRLS",
    legalVat: "Numéro de TVA : 02794550745",
    legalAddress:
      "Adresse légale et opérationnelle : P.zza Alessandro Romano 11, 72023 Mesagne (BR), Italie",
    legalEmail: "Email du support : sales@kilomystery.com",
    legalPhone: "Téléphone : +39 353 492 3350",
    legalHours: "Horaires : Lundi–Vendredi, 09h00–18h00",
  },
  de: {
    legalTitle: "Unternehmensdaten und Kontakt",
    legalName: "Firmenname: KILO MYSTERY SRLS",
    legalVat: "USt-IdNr.: 02794550745",
    legalAddress:
      "Rechts- und Geschäftsadresse: P.zza Alessandro Romano 11, 72023 Mesagne (BR), Italien",
    legalEmail: "Support-E-Mail: sales@kilomystery.com",
    legalPhone: "Telefon: +39 353 492 3350",
    legalHours: "Supportzeiten: Montag–Freitag, 09:00–18:00",
  },
} satisfies Record<Lang, Record<string, string>>;

export async function generateMetadata(props: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const params = await props.params;
  const lang = normalizeLang(params.lang);
  return { title: RETURNS_COPY[lang].title, alternates: localizedAlternates(lang, "/policy/returns") };
}

export default async function ReturnsPage(props: { params: Promise<{ lang: string }> }) {
  const params = await props.params;
  const lang = normalizeLang(params.lang);
  const t = RETURNS_COPY[lang];
  const { legalTitle, ...details } = COMPANY_DETAILS[lang];

  return (
    <>
      <Header lang={lang} />
      <main className="container py-10 space-y-10">
        <section className="rounded-2xl border border-white/10 bg-gradient-to-b from-white/5 to-transparent p-6 md:p-8 text-center">
          <Image src="/logo.svg" alt="KiloMystery" width={260} height={150} className="mx-auto mb-6 w-56 md:w-64" priority />
          <h1 className="section-title text-3xl font-extrabold md:text-4xl">{t.title}</h1>
          <p className="mt-3 text-sm text-white/70">{t.subtitle}</p>
          <time dateTime={POLICY_REVISION} className="mt-2 block text-xs text-white/60">
            {new Intl.DateTimeFormat(lang, { dateStyle: "long", timeZone: "UTC" }).format(new Date(POLICY_REVISION))}
          </time>
        </section>

        <div className="grid items-start gap-5 md:grid-cols-2">
          <section id="recesso" className="card space-y-3">
            <h2 className="text-xl font-extrabold">{t.withdrawal}</h2>
            <p>{t.scope}</p>
            <p>{t.notice}</p>
            <a href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(t.withdrawal)}`} className="btn-link">
              {t.emailAction}
            </a>
            <p>{t.sendBack}</p>
            <p>{t.refund}</p>
            <p>{t.handling}</p>
            <details>
              <summary className="cursor-pointer font-bold">{t.model}</summary>
              <p className="mt-2">{t.template}</p>
            </details>
          </section>

          <section id="garanzia" className="card space-y-3">
            <h2 className="text-xl font-extrabold">{t.warranty}</h2>
            <p>{t.claims}</p>
            <p>{t.remedies}</p>
            <a href={`mailto:${SUPPORT_EMAIL}`} className="btn-link">{SUPPORT_EMAIL}</a>
          </section>
        </div>

        <section className="card space-y-2">
          <h2 className="text-xl font-extrabold">{legalTitle}</h2>
          <ul className="space-y-1 text-sm text-white/70">
            {Object.entries(details).map(([key, value]) => <li key={key}>{value}</li>)}
          </ul>
        </section>
      </main>
      <Footer lang={lang} />
    </>
  );
}
