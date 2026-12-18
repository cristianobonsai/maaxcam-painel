// Tipo da camera (video / integracao): abas que aparecem e preco da conta.
import test from 'node:test'
import assert from 'node:assert/strict'
import { abasDaCamera, estaNoAr, lerFuncao, precisaDeAcao, seloIntegracao } from '../../src/lib/funcaoCamera.js'
import { aplicarPrecos, formatarPreco, mudancaDePreco, precoDaCamera } from '../../src/lib/planos.js'

const SO_VIDEO = { usa_video: true, usa_integracao: false }
const SO_INTEGRACAO = { usa_video: false, usa_integracao: true }
const AS_DUAS = { usa_video: true, usa_integracao: true }
const DESCONTO = {
  basico: { preco: 9.9, preco_cheio: 9.9 }, pro: { preco: 29.9, preco_cheio: 29.9 },
  premium: { preco: 32.9, preco_cheio: 32.9 }, integracao: { preco: 19.9, preco_cheio: 29.9 },
}

test('camera sem os campos (API antiga) e de video', () => {
  assert.deepEqual(lerFuncao({}), { video: true, integracao: false })
  assert.deepEqual(abasDaCamera({}), abasDaCamera(SO_VIDEO))
})

test('abas de cada tipo de camera', () => {
  assert.deepEqual(abasDaCamera(SO_VIDEO), ['edit', 'stream', 'security', 'local', 'monitor', 'cartao'])
  assert.deepEqual(abasDaCamera(SO_INTEGRACAO), ['edit', 'security', 'local', 'monitor', 'integracao'])
  assert.deepEqual(abasDaCamera(AS_DUAS), ['edit', 'stream', 'security', 'local', 'monitor', 'cartao', 'integracao'])
})

test('sem a rota de precos vale a tabela', () => {
  const planos = aplicarPrecos(null)
  assert.deepEqual(planos.map((p) => [p.key, p.preco, p.precoCheio]),
    [['basico', 9.9, 9.9], ['pro', 29.9, 29.9], ['premium', 32.9, 32.9]])
})

test('desconto de Pro aparece no cartao do Pro', () => {
  const pro = aplicarPrecos({ pro: { preco: 19.9, preco_cheio: 29.9 } }).find((p) => p.key === 'pro')
  assert.deepEqual([pro.preco, pro.precoCheio], [19.9, 29.9])
})

test('camera so de integracao no Pro usa o item Integracao', () => {
  assert.deepEqual(precoDaCamera({ ...SO_INTEGRACAO, plan: 'pro' }, DESCONTO),
    { chave: 'integracao', rotulo: 'Integração', preco: 19.9, precoCheio: 29.9 })
  assert.equal(precoDaCamera({ ...AS_DUAS, plan: 'pro' }, DESCONTO).preco, 29.9)
  assert.equal(precoDaCamera({ ...SO_INTEGRACAO, plan: 'basico' }, DESCONTO).chave, 'basico')
  assert.equal(precoDaCamera({ plan: null }, null).rotulo, 'Básico')
})

test('preco no formato brasileiro', () => {
  assert.equal(formatarPreco(19.9), 'R$ 19,90')
})

const AGORA = new Date('2026-12-17T12:00:00-03:00')
const st = (estado, desde = null) => ({ estado, desde })

test('texto e cor de cada estado da integracao', () => {
  const casos = {
    no_ar: ['No ar', 'verde'], com_falha: ['Com falha', 'vermelho'], sem_comunicacao: ['Sem comunicação', 'vermelho'],
    aguardando: ['Aguardando a primeira captura', 'cinza'], fora_do_horario: ['Fora do horário', 'cinza'],
    desligada: ['Integração desligada', 'cinza'],
  }
  for (const [estado, [texto, cor]] of Object.entries(casos)) {
    assert.deepEqual(seloIntegracao(st(estado), AGORA), { texto, cor }, estado)
  }
  assert.equal(seloIntegracao(undefined, AGORA), null)
})

test('sem capturas mostra ha quantas horas', () => {
  assert.deepEqual(seloIntegracao(st('sem_capturas', '2026-12-17T08:30:00-03:00'), AGORA), { texto: 'Sem capturas há 3 h', cor: 'amarelo' })
  assert.equal(seloIntegracao(st('sem_capturas', '2026-12-17T11:40:00-03:00'), AGORA).texto, 'Sem capturas há 1 h')
})

test('no ar: video pela transmissao, so integracao pela captura', () => {
  assert.equal(estaNoAr({ ...SO_VIDEO, is_streaming: true }), true)
  assert.equal(estaNoAr({ ...AS_DUAS, is_streaming: false, integracao_status: st('no_ar') }), false)
  assert.equal(estaNoAr({ ...SO_INTEGRACAO, integracao_status: st('no_ar') }), true)
  assert.equal(estaNoAr({ ...SO_INTEGRACAO, integracao_status: st('com_falha') }), false)
})

test('precisa de acao: com falha ou sem comunicacao, so camera ativa', () => {
  const cam = (estado, extra = {}) => ({ ...SO_INTEGRACAO, enabled: true, integracao_status: st(estado), ...extra })
  assert.equal(precisaDeAcao(cam('com_falha')), true)
  assert.equal(precisaDeAcao(cam('sem_comunicacao')), true)
  assert.equal(precisaDeAcao(cam('sem_capturas')), false)
  assert.equal(precisaDeAcao(cam('com_falha', { enabled: false })), false)
  assert.equal(precisaDeAcao({ ...SO_VIDEO, enabled: true, integracao_status: st('com_falha') }), false)
})

test('avisa antes de salvar quando a camera passa a custar mais', () => {
  const resumo = (m) => m && [m.antes.rotulo, m.antes.preco, m.depois.rotulo, m.depois.preco]
  const basico = { plan: 'basico', ...SO_VIDEO }
  assert.deepEqual(resumo(mudancaDePreco(basico, { plan: 'pro', ...AS_DUAS }, DESCONTO)), ['Básico', 9.9, 'Pro', 29.9])
  assert.deepEqual(resumo(mudancaDePreco({ plan: 'pro', ...SO_INTEGRACAO }, { plan: 'pro', ...AS_DUAS }, DESCONTO)),
    ['Integração', 19.9, 'Pro', 29.9])
})

test('sem aviso quando o valor nao sobe', () => {
  assert.equal(mudancaDePreco({ plan: 'pro', ...AS_DUAS }, { plan: 'pro', ...SO_INTEGRACAO }, DESCONTO), null)
  assert.equal(mudancaDePreco({ plan: 'pro', ...SO_INTEGRACAO }, { plan: 'pro', ...AS_DUAS }, null), null)
  assert.equal(mudancaDePreco({ plan: 'premium', ...SO_VIDEO }, { plan: 'premium', ...AS_DUAS }, DESCONTO), null)
})
