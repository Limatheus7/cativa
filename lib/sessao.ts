const CHAVE = "cativa:saiu";

/** Protótipo sem autenticação: "sair" só marca o aparelho, os registros ficam. */
export function marcarSaida() {
  try { localStorage.setItem(CHAVE, "1"); } catch {}
}
export function limparSaida() {
  try { localStorage.removeItem(CHAVE); } catch {}
}
export function saiu(): boolean {
  try { return localStorage.getItem(CHAVE) === "1"; } catch { return false; }
}
