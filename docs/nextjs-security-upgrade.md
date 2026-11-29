# Aggiornamento di sicurezza Next.js

Ramo locale `security/nextjs-lts`, basato sul candidato commerciale `9c179e5`.

Nel registro npm la versione stabile `latest` verificata il 28 novembre 2026 è Next.js 16.4.6. La linea 16 è in Active LTS. Il ramo fissa Next.js e la configurazione ESLint a 16.4.6, React e React DOM a 19.3.1 e dichiara Node.js 24.x. Aggiorna i peer incompatibili con Next 16 e React 19 e conserva Webpack come compilatore di produzione. [Registro npm](https://registry.npmjs.org/next/latest) · [Politica di supporto](https://nextjs.org/support-policy) · [Guida ufficiale alla migrazione](https://nextjs.org/docs/app/guides/upgrading/version-16)

Le API di richiesta usano parametri, cookie e header asincroni. Il file proxy conserva autenticazione POPORAMA, negoziazione della lingua e rewrite UTM. La configurazione ESLint piatta mantiene i controlli Next.js e le regole React Hooks in uso nel progetto.

## Verifiche

- Build Webpack, TypeScript ed ESLint. ESLint passa con avvisi.
- Suite automatica di 47 test, compresa la fixture Meta CAPI Purchase.
- Collaudo browser del negozio, migrazione carrello, Explorer, extra kg, checkout e conferma con fixture, eventi Pixel con consenso e rete analytics bloccata, policy localizzate e assenza delle route Mega Rewards.
- Collaudi browser POPORAMA con fixture isolate per login, prodotti, listino, PDF, importazione, traduzione e autenticazione del worker.
- Risposte HTTP per area privata, redirect lingua, UTM, canonical e anti-indicizzazione nelle cinque versioni della pagina Amazon.

L’audit npm sulle dipendenze runtime non segnala advisory per Next.js al momento del controllo. Restano otto segnalazioni su altri pacchetti, cinque moderate e tre alte, da esaminare separatamente. Il ramo sicurezza resta separato. Il candidato combinato passa esclusivamente dalla Preview del ramo commerciale, con Node.js 24.x. La promozione in Production richiede autorizzazione separata e una nuova verifica degli advisory.
