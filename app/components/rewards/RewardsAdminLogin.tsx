"use client";

import { useState, type FormEvent } from "react";
import styles from "./rewards.module.css";

export function RewardsAdminLogin({ destination }: { destination: string }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await fetch("/api/rewards/admin/session", { method:"POST", headers:{"Content-Type":"application/json"},
        body:JSON.stringify({ password:new FormData(event.currentTarget).get("password") }) });
      if (response.ok) window.location.replace(destination);
      else setMessage((await response.json().catch(() => null))?.error ?? "Accesso temporaneamente non disponibile.");
    } catch { setMessage("Accesso temporaneamente non disponibile."); }
    finally { setBusy(false); }
  }
  return <form className={styles.form} onSubmit={login}>
    <label>Password amministrativa<input type="password" autoComplete="current-password" name="password" required maxLength={256} /></label>
    <div><button className={styles.cta} disabled={busy}>Accedi</button></div>
    {message && <p role="status">{message}</p>}
  </form>;
}

export function RewardsAdminLogout({ destination }: { destination: string }) {
  const [error, setError] = useState("");
  async function logout() {
    try {
      if (!(await fetch("/api/rewards/admin/session", { method:"DELETE" })).ok) throw new Error();
      window.location.replace(destination);
    } catch { setError("Uscita temporaneamente non disponibile."); }
  }
  return <div><button onClick={() => void logout()} className={styles.link}>Esci dalla dashboard</button>{error && <p role="status">{error}</p>}</div>;
}
