import { a4PrintHref } from "@/app/lib/poporama-a4";

export function PoporamaA4PrintLink({ articleId, lang, className }: {
  articleId: string; lang: string; className?: string;
}) {
  return <a href={a4PrintHref(articleId, lang)} target="_blank" rel="noopener noreferrer"
    className={className ?? "inline-flex rounded-lg border border-yellow-500/40 px-3 py-2 text-xs font-bold text-yellow-400"}>
    Stampa scheda A4
  </a>;
}
