// Tipo da camera: transmissao de video, integracao (envio de capturas) ou as duas.
// API antiga (sem os campos) = camera so de video.

export function lerFuncao(camera) {
  return { video: camera?.usa_video !== false, integracao: camera?.usa_integracao === true }
}

// chaves das abas da tela Gerenciar, na ordem em que aparecem
export function abasDaCamera(camera) {
  const { video, integracao } = lerFuncao(camera)
  return ['edit', 'stream', 'security', 'local', 'monitor', 'cartao', 'integracao'].filter((aba) => {
    if (aba === 'stream' || aba === 'cartao') return video
    if (aba === 'integracao') return integracao
    return true
  })
}

const SELOS = {
  no_ar: ['No ar', 'verde'],
  com_falha: ['Com falha', 'vermelho'],
  sem_capturas: ['Sem capturas', 'amarelo'],
  sem_comunicacao: ['Sem comunicação', 'vermelho'],
  aguardando: ['Aguardando a primeira captura', 'cinza'],
  fora_do_horario: ['Fora do horário', 'cinza'],
  desligada: ['Integração desligada', 'cinza'],
}

// status = camera.integracao_status ({ estado, desde }) -> { texto, cor } | null
export function seloIntegracao(status, agora = new Date()) {
  const selo = SELOS[status?.estado]
  if (!selo) return null
  let [texto] = selo
  if (status.estado === 'sem_capturas' && status.desde) {
    const horas = Math.max(1, Math.floor((agora - new Date(status.desde)) / 3600e3))
    texto = `${texto} há ${horas} h`
  }
  return { texto, cor: selo[1] }
}

export function estaNoAr(camera) {
  return lerFuncao(camera).video ? !!camera.is_streaming : camera.integracao_status?.estado === 'no_ar'
}

export function precisaDeAcao(camera) {
  return camera.enabled !== false && lerFuncao(camera).integracao &&
    ['com_falha', 'sem_comunicacao'].includes(camera.integracao_status?.estado)
}
