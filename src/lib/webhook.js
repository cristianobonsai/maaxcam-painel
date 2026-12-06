// Endereco do webhook com a porta sempre escrita. A camera Intelbras recebe o endereco inteiro
// num campo so, e o objeto URL do navegador esconde a porta padrao (80/443).
export function urlComPorta(url) {
  try {
    const u = new URL(url)
    const porta = u.port || (u.protocol === 'https:' ? '443' : '80')
    return `${u.protocol}//${u.hostname}:${porta}${u.pathname}`
  } catch {
    return ''
  }
}
