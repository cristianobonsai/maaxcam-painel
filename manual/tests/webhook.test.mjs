// Endereco que a camera Intelbras recebe em "Servidor da plataforma": com a porta sempre escrita.
import test from 'node:test'
import assert from 'node:assert/strict'
import { modeloPorSalvar, urlComPorta } from '../../src/lib/webhook.js'

test('avisa para salvar quando o modelo escolhido ainda nao e o gravado', () => {
  const salvo = { tipo_reconhecimento: 'externo', modelo_camera: 'hikvision_ids_tcm403bi' }
  assert.equal(modeloPorSalvar('intelbras_vip5460_lpr_ia', salvo), true)
  assert.equal(modeloPorSalvar('hikvision_ids_tcm403bi', salvo), false)
  assert.equal(modeloPorSalvar('', salvo), false)
})

test('avisa tambem quando o modo Externo ainda nao foi gravado', () => {
  assert.equal(modeloPorSalvar('hikvision_ids_tcm403bi', { tipo_reconhecimento: 'interno', modelo_camera: 'hikvision_ids_tcm403bi' }), true)
  assert.equal(modeloPorSalvar('hikvision_ids_tcm403bi', { tipo_reconhecimento: null, modelo_camera: null }), true)
})

test('porta 80 aparece mesmo sendo a padrao', () => {
  assert.equal(urlComPorta('http://api.livebybit.com/api/x/MAA1/tk'), 'http://api.livebybit.com:80/api/x/MAA1/tk')
})

test('porta informada e https', () => {
  assert.equal(urlComPorta('http://1.2.3.4:8080/a'), 'http://1.2.3.4:8080/a')
  assert.equal(urlComPorta('https://api.livebybit.com/a'), 'https://api.livebybit.com:443/a')
})

test('endereco invalido ou ausente vira texto vazio', () => {
  assert.equal(urlComPorta('nada'), '')
  assert.equal(urlComPorta(null), '')
})
