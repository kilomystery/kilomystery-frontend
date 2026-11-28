import { kg, ticketStates } from "./format";

export const escapeMail = (value: unknown) => String(value).replace(/[&<>"']/g, character =>
  ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[character]!);

export function rewardsEmail(title: string, body: string) {
  return `<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeMail(title)}</title></head>
  <body style="margin:0;background:#150e1e;font:16px/1.6 Arial,sans-serif;color:#fff">
    <table role="presentation" width="100%" style="background:#150e1e"><tr><td align="center" style="padding:24px 12px">
      <table role="presentation" width="100%" style="max-width:580px;background:#241436;border:1px solid #674586;border-radius:16px;color:#fff">
        <tr><td style="padding:28px 28px 14px;background:#322047;border-radius:16px 16px 0 0">
          <img width="132" src="https://www.kilomystery.com/logo.png" alt="KiloMystery" style="display:block;max-width:100%;height:auto">
          <p style="margin:12px 0 4px;color:#d3fb65;font-size:13px;font-weight:bold;letter-spacing:1px">KILOMYSTERY REWARDS</p>
          <h1 style="margin:0;color:#fff;font-size:27px;line-height:1.2">${escapeMail(title)}</h1>
        </td></tr><tr><td style="padding:18px 28px;color:#f7effd">${body}</td></tr>
        <tr><td style="padding:14px 28px 25px;border-top:1px solid #674586;color:#e1d1ee;font-size:13px">Messaggio di servizio KiloMystery Rewards.</td></tr>
      </table>
    </td></tr></table>
  </body></html>`;
}

export function mailButton(label: string, url: string) {
  return `<a href="${escapeMail(url)}" style="display:inline-block;padding:11px 16px;border-radius:8px;background:#d0fa60;color:#201332;font-weight:bold;text-decoration:none">${escapeMail(label)}</a>`;
}

type TicketReceipt = {
  prize: string;
  order: string;
  grams: number;
  boxes: { label: string; quantity: number }[];
  codes: { code: string; status: "provisional" | "valid" | "winning" | "revoked" }[];
  ticketsUrl: string;
  rulesUrl: string;
  demo?: boolean;
};

export function ticketReceipt(data: TicketReceipt) {
  const current = data.codes.filter(ticket => ticket.status !== "revoked");
  const revoked = data.codes.filter(ticket => ticket.status === "revoked");
  const list = (tickets: TicketReceipt["codes"]) => `<ul>${tickets.map(ticket =>
    `<li style="overflow-wrap:anywhere"><strong>${escapeMail(ticket.code)}</strong> · ${ticketStates[ticket.status]}</li>`).join("")}</ul>`;
  return rewardsEmail(data.prize, `
    ${data.demo ? '<p style="color:#d3fb65">Invio dimostrativo. I codici di prova non danno diritto a partecipare.</p>' : ""}
    <p style="color:#d3fb65;font-weight:bold">Ordine ${escapeMail(data.order)}</p>
    <table role="presentation" width="100%" style="background:#322047;color:#fff;border-radius:8px">
      <tr><td style="padding:14px"><strong>${kg(data.grams)} kg</strong><br>Peso utile dell’ordine</td>
      <td style="padding:14px"><strong>${current.length}</strong><br>Partecipazioni attuali</td></tr>
    </table>
    ${data.boxes.length ? `<ul>${data.boxes.map(box => `<li>${escapeMail(box.label)} × ${box.quantity}</li>`).join("")}</ul>` : ""}
    ${current.length ? `<h2 style="font-size:18px">I tuoi codici di partecipazione</h2>${list(current)}` : "<p>Nessun ticket attivo per questo ordine.</p>"}
    ${revoked.length ? `<h2 style="font-size:18px">Codici revocati</h2>${list(revoked)}` : ""}
    <p>${mailButton("Apri l’area privata dei ticket", data.ticketsUrl)}</p>
    <p><a style="color:#d0fa60" href="${escapeMail(data.rulesUrl)}">${data.demo ? "Consulta le condizioni dimostrative" : "Consulta il regolamento ufficiale"}</a></p>`);
}
