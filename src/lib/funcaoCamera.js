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
