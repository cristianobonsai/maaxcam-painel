import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, ApiError } from '../lib/api'
import { usePermissions } from '../hooks/usePermissions'
import FuncaoCamera from '../components/FuncaoCamera'
import CartoesPlano, { Preco } from '../components/CartoesPlano'
import { estaNoAr, lerFuncao, seloIntegracao } from '../lib/funcaoCamera'
import SeloIntegracao from '../components/SeloIntegracao'
import { aplicarPrecos, formatarPreco, precoDaCamera, precosDe, PLAN_LABELS } from '../lib/planos'

const EMPTY = { name: '', brand: '', cloud: '', project: '', qualityTier: '1080p', plan: 'basico', video: true, integracao: false }

const PAGE_SIZES = [10, 20, 50, 100]

export default function Cameras() {
  const perms = usePermissions()
  const [cameras, setCameras] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('todas')

  const [mode, setMode] = useState(null)
  const [form, setForm] = useState(EMPTY)
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState('')
  const [created, setCreated] = useState(null)
  const [relayBusy, setRelayBusy] = useState(null)

  const [deleting, setDeleting] = useState(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [planBusy, setPlanBusy] = useState(null)
  const [planModalCam, setPlanModalCam] = useState(null)
  const [precos, setPrecos] = useState(null)

  const [pageSize, setPageSize] = useState(10)
  const [page, setPage] = useState(1)

  async function load() {
    setLoading(true)
    setError('')
    try {
      const data = await api.get('/api/cameras?mine=1')
      setCameras(Array.isArray(data) ? data : (data?.cameras ?? []))
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Erro ao carregar câmeras.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])
  // API antiga sem a rota: ficam os precos de tabela
  useEffect(() => { api.get('/api/plans/precos').then(setPrecos).catch(() => {}) }, [])
  useEffect(() => { setPage(1) }, [statusFilter, query, pageSize])

  function setField(k, v) { setForm((f) => ({ ...f, [k]: v })) }

  function setFuncao(campo, valor) {
    setForm((f) => {
      const novo = { ...f, [campo === 'usa_video' ? 'video' : 'integracao']: valor }
      if (novo.integracao && novo.plan === 'basico') novo.plan = 'pro'
      return novo
    })
  }

  function openCreate() {
    setMode('create'); setForm(EMPTY); setFormError(''); setCreated(null)
  }
  function closeForm() { setMode(null); setForm(EMPTY); setFormError('') }

  async function handleSubmit() {
    if (!form.name.trim()) { setFormError('O nome é obrigatório.'); return }
    if (!form.video && !form.integracao) { setFormError('Marque pelo menos uma opção.'); return }
    setSubmitting(true); setFormError('')
    try {
      const body = {
        name: form.name.trim(),
        brand: form.brand.trim(),
        cloud: form.cloud.trim(),
        project: form.project.trim(),
        quality_tier: form.video ? form.qualityTier || '1080p' : '1080p',
        plan: form.video ? form.plan || 'basico' : 'pro',
        usa_video: form.video,
        usa_integracao: form.integracao,
      }
      const resposta = await api.post('/api/cameras', body)
      setCreated({ ...resposta, usa_video: form.video, usa_integracao: form.integracao })
      closeForm()
      await load()
    } catch (e) {
      setFormError(e instanceof ApiError ? e.message : 'Erro ao salvar.')
    } finally {
      setSubmitting(false)
    }
  }

  async function confirmDelete() {
    if (!deleting) return
    setDeleteBusy(true)
    try {
      await api.del(`/api/cameras/${deleting.camera_id}`)
      setDeleting(null)
      await load()
    } catch (e) {
      alert(e instanceof ApiError ? e.message : 'Erro ao excluir.')
    } finally {
      setDeleteBusy(false)
    }
  }

  async function handleRelayStart(c) {
    const ok = window.confirm(
      `Iniciar o relay da câmera "${c.name || c.camera_id}" para o YouTube?\n\n` +
      `ATENÇÃO: o servidor tem 1 núcleo. Este comando NÃO para o grupo automaticamente. ` +
      `Se houver transmissão de grupo no ar, iniciar um relay individual pode sobrecarregar o servidor.`
    )
    if (!ok) return
    setRelayBusy(c.camera_id)
    try {
      await api.post(`/api/cameras/${c.camera_id}/relay/start`)
      await load()
    } catch (e) {
      alert(e instanceof ApiError ? e.message : 'Erro ao iniciar relay.')
    } finally {
      setRelayBusy(null)
    }
  }

  async function handleRelayStop(c) {
    setRelayBusy(c.camera_id)
    try {
      await api.post(`/api/cameras/${c.camera_id}/relay/stop`)
      await load()
    } catch (e) {
      alert(e instanceof ApiError ? e.message : 'Erro ao parar relay.')
    } finally {
      setRelayBusy(null)
    }
  }

  async function doPlanChange(c, novoPlan) {
    const planoAtual = c.plan || 'basico'
    if (novoPlan === planoAtual) { setPlanModalCam(null); return }
    setPlanBusy(c.camera_id)
    try {
      await api.put(`/api/cameras/${c.camera_id}`, { plan: novoPlan })
      setPlanModalCam(null)
      await load()
    } catch (e) {
      alert(e instanceof ApiError ? e.message : 'Erro ao mudar plano.')
    } finally {
      setPlanBusy(null)
    }
  }

  const inputCls = 'w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-blue-500'

  const q = query.trim().toLowerCase()
  const visible = cameras
    .filter((c) => {
      if (!q) return true
      return [c.name, c.camera_id, c.location, c.brand, c.cloud, c.project].some((v) => (v || '').toLowerCase().includes(q))
    })
    .filter((c) => {
      if (statusFilter === 'todas') return true
      if (statusFilter === 'no_ar') return estaNoAr(c)
      if (statusFilter.startsWith('int_')) return naSituacao(c, statusFilter.slice(4))
      if (statusFilter === 'ativa') return !!c.enabled
      if (statusFilter === 'inativa') return !c.enabled
      if (statusFilter === 'youtube') return !!c.youtube_relay_active
      if (statusFilter === 'grupos') return !!c.group_name
      if (statusFilter === 'ociosa') return !!c.enabled && !c.is_streaming && lerFuncao(c).video
      return true
    })
    .sort((a, b) => (a.name || a.camera_id).localeCompare(b.name || b.camera_id, 'pt', { sensitivity: 'base' }))

  const planCounts = cameras.reduce((acc, c) => {
    const p = precoDaCamera(c, precos).chave
    acc[p] = (acc[p] || 0) + 1
    return acc
  }, {})
  const planSummary = Object.entries(planCounts)
    .map(([p, n]) => `${PLAN_LABELS[p] || p}: ${n}`)
    .join(' · ')

  const temIntegracao = cameras.some((c) => lerFuncao(c).integracao)

  const totalPages = Math.max(1, Math.ceil(visible.length / pageSize))
  const safePage = Math.min(page, totalPages)
  const paged = visible.slice((safePage - 1) * pageSize, safePage * pageSize)

  const statusFilters = [
    { key: 'todas', label: 'Todas' },
    { key: 'no_ar', label: 'No ar' },
    { key: 'ativa', label: 'Ativa' },
    { key: 'inativa', label: 'Inativa' },
    { key: 'youtube', label: 'YouTube' },
    { key: 'grupos', label: 'Grupos' },
    { key: 'ociosa', label: 'Ociosa' },
  ]

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="flex items-center gap-4 border-b border-slate-800 px-6 py-4">
        <h1 className="text-lg font-semibold">Câmeras</h1>
        <div className="ml-auto flex gap-2">
          <Link to="/painel/mapa" className="rounded-md border border-slate-700 px-3 py-1.5 text-sm font-medium text-slate-200 hover:border-blue-500">Mapa</Link>
          <button onClick={load} className="rounded-md bg-slate-800 px-3 py-1.5 text-sm font-medium hover:bg-slate-700">Atualizar</button>
          {perms.canAddCameras && (
            <button onClick={mode === 'create' ? closeForm : openCreate} className="rounded-md bg-blue-500 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-600">
              {mode === 'create' ? 'Cancelar' : 'Nova câmera'}
            </button>
          )}
        </div>
      </header>

      <main className="px-6 py-6">
        {mode && (
          <div className="mb-6 rounded-lg border border-slate-800 bg-slate-900 p-5">
            <h2 className="mb-4 text-base font-semibold">Nova câmera</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-sm text-slate-400">Nome *</span>
                <input value={form.name} onChange={(e) => setField('name', e.target.value)} className={inputCls} placeholder="Ex.: Portão da frente" />
              </label>
              <label className="block">
                <span className="mb-1 block text-sm text-slate-400">Marca <span className="text-slate-600">(opcional)</span></span>
                <input value={form.brand} onChange={(e) => setField('brand', e.target.value)} className={inputCls} placeholder="Ex.: Intelbras, Hikvision" />
              </label>
              <label className="block">
                <span className="mb-1 block text-sm text-slate-400">Cloud <span className="text-slate-600">(opcional)</span></span>
                <input value={form.cloud} onChange={(e) => setField('cloud', e.target.value)} className={inputCls} placeholder="Ex.: iCSee, Tuya, própria" />
              </label>
              <label className="block">
                <span className="mb-1 block text-sm text-slate-400">Projeto/Cliente <span className="text-slate-600">(opcional)</span></span>
                <input value={form.project} onChange={(e) => setField('project', e.target.value)} className={inputCls} placeholder="Ex.: Condomínio X" />
              </label>
            </div>
            <div className="mt-4">
              <FuncaoCamera video={form.video} integracao={form.integracao} onChange={setFuncao} />
            </div>
            {form.video && (
              <div className="mt-4">
                <div className="mb-3 text-sm text-slate-400">Plano desta câmera *</div>
                <CartoesPlano
                  planos={aplicarPrecos(precos)}
                  marcado={form.plan}
                  seloMarcado="ESCOLHIDO"
                  botao={(p) => {
                    const bloqueado = form.integracao && p.key === 'basico'
                    return {
                      texto: form.plan === p.key ? 'Escolhido' : `Escolher ${p.nome}`,
                      desabilitado: bloqueado || form.plan === p.key,
                      motivo: bloqueado ? 'Integração exige Pro' : null,
                      onClick: () => setField('plan', p.key),
                    }
                  }}
                />
              </div>
            )}
            {!form.video && form.integracao && (
              <div className="mt-4 rounded-lg border border-blue-500 bg-blue-950/30 p-4">
                <div className="text-base font-semibold">Integração</div>
                <Preco {...precosDe(precos, 'integracao')} />
                <p className="mt-1 text-sm text-slate-400">
                  Plano Pro.{precosDe(precos, 'integracao').preco < precosDe(precos, 'integracao').precoCheio ? '' : ' Condições especiais podem ser combinadas.'}
                </p>
              </div>
            )}
            {form.video && (
              <div className="mt-4">
              <label className="block">
                <span className="mb-1 block text-sm text-slate-400">Qualidade contratada</span>
                <select value={form.qualityTier} onChange={(e) => setField('qualityTier', e.target.value)} className={inputCls}>
                  <option value="1080p">1080p ou inferior (15 fps)</option>
                  <option value="2k">2K / QHD (30 fps)</option>
                  <option value="4k">4K / UHD (30 fps)</option>
                </select>
                <span className="mt-1.5 block text-xs text-amber-300/90">
                  Qualidades acima de 1080p têm custo adicional. Sua câmera é monitorada: se enviar acima do contratado, você será avisado para ajustar ou fazer upgrade.
                </span>
              </label>
              </div>
            )}
            {form.video && (
            <div className="mt-4 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2.5 text-sm text-amber-200">
              🔊 <strong>Áudio:</strong> configure a câmera em <strong>G.711A</strong>. Evite <strong>AAC</strong> — pode causar atraso na abertura do vídeo.
            </div>
            )}
            {formError && <p className="mt-3 text-sm text-red-400">{formError}</p>}
            <div className="mt-4 flex gap-2">
              <button onClick={handleSubmit} disabled={submitting} className="rounded-md bg-blue-500 px-4 py-2 text-sm font-medium text-white hover:bg-blue-600 disabled:opacity-50">
                {submitting ? 'Salvando…' : 'Criar câmera'}
              </button>
              <button onClick={closeForm} className="rounded-md border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:border-slate-500">Cancelar</button>
            </div>
          </div>
        )}

        {created && (
          <div className="mb-6 rounded-lg border border-emerald-800 bg-emerald-950/40 p-5">
            <h2 className="mb-2 text-base font-semibold text-emerald-300">Câmera criada! ✅</h2>
            <p className="mb-3 text-sm text-slate-400">
              {lerFuncao(created).video ? 'Guarde estes dados para configurar a transmissão:' : <>Abra <Link to={`/painel/cameras/${created.camera_id}/seguranca`} className="text-blue-300 underline">Gerenciar</Link> → Integração para configurar o envio.</>}
            </p>
            <dl className="space-y-1 text-sm">
              <Row label="ID" value={created.camera_id} />
              <Row label="Nome" value={created.name} />
              {lerFuncao(created).video && (
                <>
                  <Row label="Stream key" value={created.stream_key} />
                  <Row label="RTMP" value={created.rtmp_url} />
                  <Row label="HLS" value={created.hls_url} />
                </>
              )}
            </dl>
            {lerFuncao(created).video && (
            <div className="mt-3 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2.5 text-sm text-amber-200">
              🔊 <strong>Áudio:</strong> configure a câmera em <strong>G.711A</strong>. Evite <strong>AAC</strong> — pode causar atraso na abertura do vídeo.
            </div>
            )}
            <button onClick={() => setCreated(null)} className="mt-4 rounded-md border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:border-slate-500">Fechar</button>
          </div>
        )}

        {loading && <p className="text-slate-400">Carregando…</p>}
        {error && <p className="text-red-400">{error}</p>}
        {!loading && !error && cameras.length === 0 && <p className="text-slate-400">Nenhuma câmera ainda.</p>}

        {!loading && !error && cameras.length > 0 && (
          <>
            {planSummary && (
              <p className="mb-3 text-sm text-slate-400">{planSummary}</p>
            )}

            {temIntegracao && (
              <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
                <span className="text-slate-400">Integração:</span>
                {SITUACOES.map(([estado, rotulo, cor]) => (
                  <button
                    key={estado}
                    onClick={() => setStatusFilter(statusFilter === `int_${estado}` ? 'todas' : `int_${estado}`)}
                    className={`rounded-full border px-3 py-1 font-medium transition ${statusFilter === `int_${estado}` ? 'border-blue-500 bg-blue-500 text-white' : `border-slate-700 hover:border-blue-500 ${cor}`}`}
                  >
                    {cameras.filter((c) => naSituacao(c, estado)).length} {rotulo}
                  </button>
                ))}
              </div>
            )}

            <div className="mb-3 flex flex-wrap gap-2">
              {statusFilters.map((f) => (
                <button
                  key={f.key}
                  onClick={() => setStatusFilter(f.key)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                    statusFilter === f.key
                      ? 'bg-blue-500 text-white'
                      : 'border border-slate-700 text-slate-300 hover:border-blue-500'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="mb-4 max-w-md">
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar câmera por nome…"
                className={inputCls}
              />
            </div>

            {visible.length === 0 ? (
              <p className="text-slate-400">{query ? `Nenhuma câmera encontrada para “${query}”.` : 'Nenhuma câmera neste filtro.'}</p>
            ) : (
              <>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-400">
                <span>
                  {`${(safePage - 1) * pageSize + 1}–${Math.min(safePage * pageSize, visible.length)}`} de {visible.length}
                </span>
                <label className="flex items-center gap-2">
                  <span>Por página:</span>
                  <select
                    value={pageSize}
                    onChange={(e) => setPageSize(Number(e.target.value))}
                    className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-sm text-slate-200 outline-none hover:border-blue-500"
                  >
                    {PAGE_SIZES.map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </label>
              </div>
              <ul className="space-y-2">
                {paged.map((c) => (
                  <li key={c.camera_id} className="flex flex-col gap-3 rounded-lg border border-slate-800 bg-slate-900 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">{c.name || c.camera_id}</span>
                        {c.is_streaming && <span className="rounded-full bg-red-900 px-2 py-0.5 text-xs font-medium text-red-300">● No ar</span>}
                        {lerFuncao(c).integracao && <SeloIntegracao selo={seloIntegracao(c.integracao_status)} prefixo={lerFuncao(c).video ? 'Integração: ' : ''} />}
                        {c.youtube_relay_active && <span className="rounded-full bg-purple-900 px-2 py-0.5 text-xs font-medium text-purple-300">YouTube</span>}
                        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${c.enabled ? 'bg-emerald-900 text-emerald-300' : 'bg-slate-800 text-slate-400'}`}>
                          {c.enabled ? 'Ativa' : 'Inativa'}
                        </span>
                        {c.group_name && (
                          <span className="rounded-full bg-indigo-900 px-2 py-0.5 text-xs font-medium text-indigo-300">
                            Grupo: {c.group_name}
                          </span>
                        )}
                        <button
                          onClick={() => setPlanModalCam(c)}
                          disabled={planBusy === c.camera_id}
                          title="Ver e trocar o plano desta câmera"
                          className="inline-flex items-center gap-1 rounded-full border border-blue-800 bg-blue-950/60 px-2.5 py-0.5 text-xs font-medium text-blue-200 outline-none transition hover:border-blue-500 disabled:opacity-50"
                        >
                          {planBusy === c.camera_id ? '…' : (
                            <>
                              Plano: {precoDaCamera(c, precos).rotulo}
                              <PrecoSelo {...precoDaCamera(c, precos)} />
                              <span className="text-blue-500">▾</span>
                            </>
                          )}
                        </button>
                      </div>
                      <div className="mt-0.5 text-sm text-slate-500">
                        {c.camera_id}{c.location ? ` · ${c.location}` : ''}{c.project ? ` · ${c.project}` : ''}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 sm:shrink-0 sm:justify-end">
                      {c.youtube_relay_active ? (
                        <button onClick={() => handleRelayStop(c)} disabled={relayBusy === c.camera_id}
                          className="rounded-md border border-red-700 px-3 py-1 text-xs text-red-300 hover:border-red-500 disabled:opacity-50">
                          {relayBusy === c.camera_id ? '…' : 'Parar relay'}
                        </button>
                      ) : (c.youtube_key && c.plan !== 'basico' && lerFuncao(c).video) ? (
                        <button onClick={() => handleRelayStart(c)} disabled={relayBusy === c.camera_id}
                          className="rounded-md border border-emerald-700 px-3 py-1 text-xs text-emerald-300 hover:border-emerald-500 disabled:opacity-50">
                          {relayBusy === c.camera_id ? '…' : 'Iniciar relay'}
                        </button>
                      ) : null}
                      {perms.canAddCameras && (
                        <button onClick={() => setDeleting(c)} className="rounded-md border border-slate-700 px-3 py-1 text-xs text-red-300 hover:border-red-500">Excluir</button>
                      )}
                      <Link to={`/painel/cameras/${c.camera_id}/seguranca`} className="rounded-md border border-slate-700 px-3 py-1 text-xs text-blue-300 hover:border-blue-500">Gerenciar</Link>
                    </div>
                  </li>
                ))}
              </ul>
              {totalPages > 1 && (
                <div className="mt-4 flex items-center justify-center gap-2">
                  <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={safePage <= 1} className="rounded-md border border-slate-700 px-3 py-1 text-sm text-slate-300 hover:border-blue-500 disabled:opacity-40">Anterior</button>
                  <span className="text-sm text-slate-400">Página {safePage} de {totalPages}</span>
                  <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={safePage >= totalPages} className="rounded-md border border-slate-700 px-3 py-1 text-sm text-slate-300 hover:border-blue-500 disabled:opacity-40">Próxima</button>
                </div>
              )}
              </>
            )}
          </>
        )}
      </main>

      {deleting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4" onClick={() => !deleteBusy && setDeleting(null)}>
          <div className="w-full max-w-md rounded-xl border border-red-900/60 bg-slate-900 p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-semibold text-red-300">Excluir câmera</h2>
            <p className="mt-2 text-sm text-slate-300">
              Você está prestes a excluir <b className="text-white">{deleting.name || deleting.camera_id}</b>.
            </p>
            <p className="mt-2 text-sm text-slate-400">
              Esta ação <b className="text-red-300">não pode ser desfeita</b>: a câmera, sua chave de transmissão e as configurações são removidas em definitivo. Transmissões e embeds dessa câmera deixam de funcionar.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button onClick={() => setDeleting(null)} disabled={deleteBusy} className="rounded-md border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:border-slate-500 disabled:opacity-50">Cancelar</button>
              <button onClick={confirmDelete} disabled={deleteBusy} className="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50">
                {deleteBusy ? 'Excluindo…' : 'Excluir definitivamente'}
              </button>
            </div>
          </div>
        </div>
      )}

      {planModalCam && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/60 px-4 py-8" onClick={() => planBusy === null && setPlanModalCam(null)}>
          <div className="w-full max-w-4xl rounded-xl border border-slate-700 bg-slate-900 p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-1 flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold">Plano da câmera</h2>
                <p className="mt-0.5 text-sm text-slate-400">
                  {planModalCam.name || planModalCam.camera_id} · plano atual: <span className="text-slate-200">{PLAN_LABELS[planModalCam.plan || 'basico']}</span>
                </p>
              </div>
              <button onClick={() => setPlanModalCam(null)} className="rounded-md border border-slate-700 px-2 py-1 text-sm text-slate-300 hover:border-slate-500">Fechar</button>
            </div>

            <div className="mt-4">
              <CartoesPlano
                planos={planosDaCamera(planModalCam, precos)}
                marcado={planModalCam.plan || 'basico'}
                seloMarcado="PLANO ATUAL"
                botao={(p) => {
                  const atual = (planModalCam.plan || 'basico') === p.key
                  const trocando = planBusy === planModalCam.camera_id
                  return {
                    texto: atual ? 'Plano atual' : trocando ? 'Trocando…' : `Trocar para ${p.nome}`,
                    desabilitado: atual || trocando,
                    motivo: p.key === 'basico' && !atual && lerFuncao(planModalCam).integracao ? 'Integração exige Pro' : null,
                    onClick: () => doPlanChange(planModalCam, p.key),
                  }
                }}
              />
            </div>

            <div className="mt-4 flex gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2.5 text-xs text-amber-200">
              <span>⚠️</span>
              <span>Ao inserir uma câmera Premium em um grupo, a transmissão solo dela no YouTube é interrompida imediatamente. A troca de plano ajusta o valor da próxima fatura.</span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function Row({ label, value }) {
  return (
    <div className="flex gap-2">
      <dt className="w-20 shrink-0 text-slate-500">{label}</dt>
      <dd className="break-all text-slate-200">{value}</dd>
    </div>
  )
}

// camera so de integracao: o cartao do Pro mostra o preco de integracao
function planosDaCamera(camera, precos) {
  const planos = aplicarPrecos(precos)
  if (precoDaCamera({ ...camera, plan: 'pro' }, precos).chave !== 'integracao') return planos
  return planos.map((p) => (p.key === 'pro' ? { ...p, ...precosDe(precos, 'integracao') } : p))
}

function PrecoSelo({ preco, precoCheio }) {
  const desconto = preco < precoCheio
  return (
    <span className="text-blue-400" title={desconto ? 'Desconto aplicado na sua conta' : undefined}>
      · {desconto && <s className="mr-1 text-slate-500">{formatarPreco(precoCheio)}</s>}{formatarPreco(preco)}
    </span>
  )
}

const SITUACOES = [
  ['no_ar', 'no ar', 'text-emerald-300'],
  ['com_falha', 'com falha', 'text-red-300'],
  ['sem_comunicacao', 'sem comunicação', 'text-red-300'],
]

function naSituacao(c, estado) {
  return c.enabled !== false && lerFuncao(c).integracao && c.integracao_status?.estado === estado
}
