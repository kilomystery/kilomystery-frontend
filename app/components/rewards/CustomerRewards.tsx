"use client";

import { useEffect, useState, type FormEvent } from "react";
import { day, edition, kg, ticketStates } from "@/app/lib/rewards/format";
import styles from "./rewards.module.css";

const endpoint = "/api/rewards/customer";
async function post(body: object) {
  return fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
}
type Ticket = { code: string; status: string; order_name: string; edition: number; prize: string; grams: number; goal: number; order_tickets: number; delivered_at?: string; accepted_at?: string };

export function CustomerRewards() {
  const [loaded, setLoaded] = useState(false);
  const [tickets, setTickets] = useState<Ticket[] | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function load(after?: string) {
    setBusy(true);
    try {
      const response = await fetch(after ? `${endpoint}?after=${encodeURIComponent(after)}` : endpoint);
      if (response.status === 401) { setTickets(null); return; }
      if (!response.ok) throw new Error();
      const data = await response.json();
      setTickets(current => after ? [...(current ?? []), ...data.tickets] : data.tickets);
      setNext(data.next);
    } catch { setStatus("Servizio temporaneamente non disponibile."); }
    finally { setBusy(false); setLoaded(true); }
  }

  useEffect(() => { void load(); }, []);
  async function request(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      const result = await post({ action: "request", email: new FormData(event.currentTarget).get("email") });
      if (!result.ok) throw new Error();
      setStatus("Se l’indirizzo è associato a un acquisto idoneo, riceverai un link di accesso.");
    } catch { setStatus("Richiesta temporaneamente non disponibile."); }
    finally { setBusy(false); }
  }

  async function logout() {
    try {
      if (!(await post({ action: "logout" })).ok) throw new Error();
      setTickets(null);
      setStatus("");
    } catch { setStatus("Uscita temporaneamente non disponibile."); }
  }

  return <div className={styles.stack}>
    {loaded && !tickets && <form className={styles.form} onSubmit={request}>
      <label>Email associata all’ordine<input name="email" type="email" required maxLength={254} autoComplete="email" /></label>
      <div><button className={styles.cta} disabled={busy}>Invia link di accesso</button></div>
    </form>}
    {tickets && <>
      <div><button className={styles.link} onClick={logout}>Esci</button></div>
      {tickets.length === 0 ? <p>Non risultano partecipazioni associate a questo indirizzo.</p> :
        <div className={styles.tableWrap}><table className={styles.table}><thead><tr><th>Edizione e premio</th><th>Ordine</th><th>Codice</th><th>Stato</th><th>Avanzamento</th></tr></thead>
          <tbody>{tickets.map(ticket => <tr key={ticket.code}>
            <td>{edition(ticket.edition)} · {ticket.prize}</td><td>{ticket.order_name} · {ticket.order_tickets} attivi</td><td><code>{ticket.code}</code></td>
            <td>{ticketStates[ticket.status]}{ticket.delivered_at ? ` · consegnato ${day(ticket.delivered_at)}` : ticket.accepted_at ? " · premio accettato" : ""}</td>
            <td>{kg(ticket.grams)} / {kg(ticket.goal)} kg</td>
          </tr>)}</tbody></table></div>}
      {next && <div><button className={styles.cta} onClick={() => void load(next)} disabled={busy}>Carica altri ticket</button></div>}
    </>}
    <p role="status">{status || (!loaded ? "Caricamento…" : "")}</p>
  </div>;
}
