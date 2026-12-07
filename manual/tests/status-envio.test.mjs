// O quadro Status da aba Integracao precisa mostrar o resultado e o motivo. Os textos sao os que o servidor grava.
import test from 'node:test'
import assert from 'node:assert/strict'
import { lerStatusEnvio } from '../../src/lib/statusEnvio.js'

test('envio com sucesso nao mostra motivo', () => {
  assert.deepEqual(lerStatusEnvio('ok (200): {"id":1}'), { tipo: 'ok', motivo: '' })
  assert.deepEqual(lerStatusEnvio('ok'), { tipo: 'ok', motivo: '' })
})

test('erro e evento ignorado mostram o motivo', () => {
  const erro = 'erro: Dispositivo da camera (X) nao bate com o Dispositivo vinculado (Y)'
  assert.deepEqual(lerStatusEnvio(erro), { tipo: 'erro', motivo: erro })
  assert.deepEqual(lerStatusEnvio('erro (400): Placa invalida'), { tipo: 'erro', motivo: 'erro (400): Placa invalida' })
  assert.deepEqual(lerStatusEnvio('evento ignorado: placa incompleta (U27)'),
    { tipo: 'ignorado', motivo: 'evento ignorado: placa incompleta (U27)' })
})

test('fora do horario e sem envio ainda', () => {
  assert.deepEqual(lerStatusEnvio('pulado (fora do horario configurado)'), { tipo: 'pulado', motivo: '' })
  assert.equal(lerStatusEnvio(null), null)
  assert.equal(lerStatusEnvio(''), null)
})
