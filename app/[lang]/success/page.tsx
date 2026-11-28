import Link from "next/link";


export default function SuccessPage() {
  return (
    <main className="container py-16">
      <h1 className="text-3xl font-extrabold">Pagamento riuscito 🎉</h1>
      <p className="text-slate-300 mt-2">
        Grazie per l’ordine KiloMystery. Riceverai un’email di conferma.
      </p>

      <Link href="/" className="btn btn-primary mt-6">
        Torna alla home
      </Link>
    </main>
  );
}
