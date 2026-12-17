import { useState, useEffect, useCallback } from 'react'
import { api, ApiError } from './lib/api'

// Quadro "Envio por FTP" da aba Seguranca: o IP fixo do local de onde a camera envia.
// O servidor so aceita FTP desse endereco, entao ele e obrigatorio para quem usa FTP.

const SEM_RECEBER_MS = 60 * 60 * 1000

export default function FtpIpCard({ id }) {
  const [data, setData] = useState(null)
  const [ip, setIp] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [ok, setOk] = useState(false)

  const load = useCallback(async () => {
    try {
      const d = await api.get(`/api/cameras/${id}/ftp`)
      setData(d)
      setIp(d.ip || '')
    } catch { setData(null) } // sem permissao de editar: o quadro nao aparece
  }, [id])

  useEffect(() => { load() }, [load])

  if (!data) return null

  async function salvar() {
    setSaving(true); setError(''); setOk(false)
    try {
      await api.put(`/api/cameras/${id}/ftp`, { ip: ip.trim() })
      await load()
      setOk(true)
      setTimeout(() => setOk(false), 4000)
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Erro inesperado.') }
    finally { setSaving(false) }
  }

  const emUso = data.transporte === 'ftp' && data.enabled && data.ip
  const ultimo = data.ultimo_envio_em ? new Date(data.ultimo_envio_em) : null
  const parado = emUso && (!ultimo || Date.now() - ultimo.getTime() > SEM_RECEBER_MS)

  return (
    <section className="rounded-xl border border-slate-700 bg-slate-800/60 p-4 space-y-3">
      <h2 className="font-display text-base font-semibold text-white">Envio por FTP</h2>
      <p className="text-xs text-slate-500">
        Só para câmeras que enviam as capturas por FTP (aba Integração). Informe o{' '}
        <strong className="text-slate-300">IP público fixo</strong> do local: o servidor só aceita a câmera a partir desse endereço.
        Sem IP fixo, não use FTP.
      </p>
      <div className="flex gap-2 flex-wrap">
        <input value={ip} onChange={e => setIp(e.target.value)} placeholder="Ex.: 186.249.40.60" inputMode="decimal"
          className="flex-1 min-w-[160px] rounded-md bg-slate-900 border border-slate-700 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none" />
        <button type="button" disabled={saving || !ip.trim() || ip.trim() === (data.ip || '')} onClick={salvar}
          className="rounded-md bg-blue-600 hover:bg-blue-500 disabled:opacity-50 px-4 py-2 text-sm text-white">
          {saving ? 'Salvando…' : 'Salvar IP'}
        </button>
      </div>
      {error && <p className="text-sm text-red-400">{error}</p>}
      {ok && <p className="text-sm text-emerald-400">IP salvo. A liberação no servidor vale em até 1 minuto.</p>}
      {emUso && (
        <p className="text-xs text-slate-400">
          Liberado para <code className="text-emerald-300">{data.ip}</code> · Último recebimento:{' '}
          <span className="text-white">{ultimo ? ultimo.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : 'nenhum ainda'}</span>
        </p>
      )}
      {parado && (
        <p role="status" className="rounded-md border border-amber-500/30 bg-amber-500/15 px-3 py-2 text-sm text-amber-300">
          Sem receber há mais de 1 hora. Confira se o IP do local mudou (a operadora pode ter trocado) e atualize o campo acima.
        </p>
      )}
    </section>
  )
}
