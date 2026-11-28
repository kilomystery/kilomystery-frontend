const { randomBytes, scryptSync } = require("node:crypto");
const { readFileSync } = require("node:fs");

if (process.stdin.isTTY) {
  console.error("Fornisci la password via stdin. Usa una lettura senza eco e invia l'impronta direttamente al gestore dei segreti.");
  process.exitCode = 1;
} else {
  const password = readFileSync(0,"utf8").replace(/\r?\n$/,"");
  if (password.length < 16 || password.length > 256) {
    console.error("La password deve avere da 16 a 256 caratteri.");
    process.exitCode = 1;
  } else {
    const salt = randomBytes(16);
    process.stdout.write(`scrypt$${salt.toString("hex")}$${scryptSync(password,salt,64).toString("hex")}\n`);
  }
}
