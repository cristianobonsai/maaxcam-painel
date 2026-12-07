// Le o texto que o servidor grava no ultimo envio ("ok (200): ...", "erro: ...",
// "evento ignorado: ...", "pulado (...)"). O motivo so e mostrado quando ha algo a explicar.
export function lerStatusEnvio(texto) {
  if (!texto) return null
  if (texto.startsWith('ok')) return { tipo: 'ok', motivo: '' }
  if (texto.startsWith('pulado')) return { tipo: 'pulado', motivo: '' }
  if (texto.startsWith('evento ignorado')) return { tipo: 'ignorado', motivo: texto }
  return { tipo: 'erro', motivo: texto }
}
