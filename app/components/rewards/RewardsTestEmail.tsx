"use client";

import { useEffect, useState } from "react";
import { day } from "@/app/lib/rewards/format";
import styles from "./rewards.module.css";

const endpoint = "/api/rewards/admin/test-email";
const states: Record<string, string> = { sending: "In corso", accepted: "Accettata da Resend", delivered: "Consegnata al server destinatario",
  failed: "Errore invio", bounced: "Respinta", delivery_delayed: "Consegna ritardata", complained: "Segnalata" };
type Overview = {
  configured: { api: boolean; sender: boolean; recipient: boolean; origin: boolean };
  sends: { id: string; state: string; attempts: number; created_at: string; error_code: string | null }[];
};

export function RewardsTestEmail() {
  const [view, setView] = useState<Overview>();
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const r = await fetch(endpoint, { signal: controller.signal });
        if (r.status === 404) return;
        if (!r.ok) throw new Error();
        setView(await r.json());
      } catch { if (!controller.signal.aborted) setNotice("Registro email non disponibile."); }
    }
    void load();
    return () => controller.abort();
  }, []);
  if (!view && !notice) return null;

  async function run(action: "send" | "check", id = crypto.randomUUID()) {
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, id }) });
      const body = await response.json();
      if (body.configured) setView(body);
      if (body.error) setNotice(body.error);
    } catch { setNotice("Servizio email temporaneamente non disponibile."); }
    finally { setBusy(false); }
  }
  const configured = view?.configured;
  const ready = configured && Object.values(configured).every(Boolean);
  return <section className={`${styles.card} ${styles.stack}`}>
    <h3>Email di prova</h3>
    <p>{ready ? "Resend configurato per un destinatario di prova. Ordine sintetico da 5 kg, con 10 ticket." :
      "Per abilitare la prova servono la chiave Resend, il mittente, un solo destinatario autorizzato e l’URL Preview."}</p>
    <div className={styles.actions}>
      <button type="button" className={styles.cta} disabled={!ready || busy} onClick={() => void run("send")}>Invia email di prova</button>
      {configured?.origin && <a className={styles.link} href={`${endpoint}?sample=1`} target="_blank" rel="noreferrer">Apri anteprima email</a>}
    </div>
    {notice && <p role="status">{notice}</p>}
    {!!view?.sends.length && <ul>{view.sends.map(send => <li key={send.id}>
      {day(send.created_at)} · {states[send.state]} · {send.attempts} tentativi {send.error_code && `· ${send.error_code}`}{" "}
      {["failed", "sending"].includes(send.state) && send.attempts < 3 &&
        <button type="button" className={styles.link} disabled={!ready || busy} onClick={() => void run("send", send.id)}>Riprova</button>}
      {["accepted", "delivery_delayed"].includes(send.state) &&
        <button type="button" className={styles.link} disabled={busy} onClick={() => void run("check", send.id)}>Verifica consegna</button>}
    </li>)}</ul>}
  </section>;
}
