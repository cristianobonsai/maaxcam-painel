// Modo Externo: o modelo escolhido na tela so passa a valer depois de Salvar.
export function modeloPorSalvar(modeloEscolhido, salvo) {
  if (!modeloEscolhido) return false
  return salvo.tipo_reconhecimento !== 'externo' || modeloEscolhido !== salvo.modelo_camera
}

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

// Dahua ITC431: o Dispositivo ID da camera, colado no painel, identifica de quem e cada evento.
// O servidor recusa menos de 16 caracteres (um ID curto seria facil de adivinhar).
export function dispositivoIdValido(texto) {
  return typeof texto === 'string' && texto.trim().length >= 16
}
