// Formatage des numéros de commande Vapor Lane (VL-XXXX).
// Le compteur atomique lui-même vit dans le Worker dédié vaporlane-orders-do
// (dossier local do-worker/, non commité) — Pages y accède via le binding
// Durable Object env.ORDER_COUNTER (namespace_id posé sur le projet bedeg).

/** Formate un entier en numéro de commande VL-XXXX. */
export function orderNumber(n: number): string {
  return "VL-" + String(n).padStart(4, "0");
}