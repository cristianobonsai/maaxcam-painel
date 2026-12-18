// Planos e precos da conta. A rota /api/plans/precos devolve o preco de cada item (com o desconto negociado);
// sem ela (API antiga) valem os precos de tabela.
import { lerFuncao } from './funcaoCamera.js'

const TABELA = { basico: 9.90, pro: 29.90, premium: 32.90, integracao: 29.90 }

export const PLAN_LABELS = { basico: 'Básico', pro: 'Pro', premium: 'Premium', integracao: 'Integração' }

export const PLANS = [
  {
    key: 'basico',
    nome: 'Básico',
    features: ['Chave RTMP / câmeras IP', 'Chave HLS / M3U8', 'Chave pública ou privada'],
  },
  {
    key: 'pro',
    nome: 'Pro',
    popular: true,
    features: ['Tudo do Básico', 'Código iframe para embed', 'Fotos JPG a cada 15 min', 'Retransmissão pro YouTube', 'Áudio personalizado no YouTube'],
  },
  {
    key: 'premium',
    nome: 'Premium',
    extra: '+ R$ 59,90 por grupo/mês',
    features: ['Tudo do Pro', 'Inserção em grupos', 'Grupo de até 7 câmeras no YouTube'],
  },
]

export const formatarPreco = (valor) => `R$ ${valor.toFixed(2).replace('.', ',')}`

export function precosDe(precos, chave) {
  const item = precos?.[chave]
  const tabela = TABELA[chave]
  return { preco: item?.preco ?? tabela, precoCheio: item?.preco_cheio ?? tabela }
}

export const aplicarPrecos = (precos) => PLANS.map((p) => ({ ...p, ...precosDe(precos, p.key) }))

// item de cobranca da camera: so integracao no Pro tem preco (e desconto) proprio
export function precoDaCamera(camera, precos) {
  const plano = camera?.plan || 'basico'
  const { video, integracao } = lerFuncao(camera)
  const chave = plano === 'pro' && integracao && !video ? 'integracao' : plano
  return { chave, rotulo: PLAN_LABELS[chave] || chave, ...precosDe(precos, chave) }
}

// { antes, depois } quando salvar faz a camera custar mais (para avisar na hora de marcar); senao null
export function mudancaDePreco(atual, novo, precos) {
  const antes = precoDaCamera(atual, precos)
  const depois = precoDaCamera(novo, precos)
  return antes.chave !== depois.chave && depois.preco > antes.preco ? { antes, depois } : null
}
