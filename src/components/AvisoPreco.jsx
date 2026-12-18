// Aviso de que salvar vai mudar o que a camera paga (ligar a integracao, ligar o video).
import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { formatarPreco, mudancaDePreco } from '../lib/planos'

export default function AvisoPreco({ atual, novo }) {
  const [precos, setPrecos] = useState(null)
  useEffect(() => { api.get('/api/plans/precos').then(setPrecos).catch(() => {}) }, [])
  const m = mudancaDePreco(atual, novo, precos)
  if (!m) return null
  const nota = m.depois.preco < m.depois.precoCheio ? ', com o desconto da sua conta' : ', salvo condição negociada'
  return (
    <p className="rounded-md border border-amber-700 bg-amber-900/30 px-3 py-2 text-sm text-amber-300">
      Ao salvar, o plano desta câmera passa de <strong>{m.antes.rotulo}</strong> ({formatarPreco(m.antes.preco)}/mês) para <strong>{m.depois.rotulo}</strong> ({formatarPreco(m.depois.preco)}/mês{nota}).
    </p>
  )
}
