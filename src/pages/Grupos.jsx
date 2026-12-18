import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext.jsx'
import { api, ApiError } from '../lib/api'
import { usePermissions } from '../hooks/usePermissions'
import AudioLinkPanel from '../components/AudioLinkPanel.jsx'
import { lerFuncao } from '../lib/funcaoCamera'

const API_URL = import.meta.env.VITE_API_URL || 'https://api.livebybit.com'
const EMPTY_FORM = { name: '', youtube_key: '', transition_seconds: 5, enabled: false, resolution_tier: '1080p' }

// [PORTEIRO-A3] Trilhos de resolução do grupo (batem com QUALITY_TIERS no backend).
const TIERS = [
  { v: '1080p', label: '1080p — Full HD (1920×1080, até 15 fps)' },
  { v: '2k', label: '2K — QHD (2560×1440, até 30 fps)' },
  { v: '4k', label: '4K — UHD (3840×2160, até 30 fps)' },
]

function minDuration(nCams) {
  if (nCams <= 4) return 6
  if (nCams <= 7) return 8
  return 10
}

function Icon({ path, className = '' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d={path} />
    </svg>
  )
}

// [CAMERA-HEALTH] Estado do grupo (g.status vem do backend). 'ok' não precisa de selo: já existe "No ar".
const GROUP_STATUS = {
  degradado: { cls: 'bg-amber-500/15 text-amber-300', dot: 'bg-amber-400', label: 'Degradado', tip: 'Alguma câmera está fora do rodízio (offline ou instável). O grupo continua no ar com as demais.' },
  manutencao: { cls: 'bg-orange-500/15 text-orange-300', dot: 'bg-orange-400', label: 'Em manutenção', tip: 'Nenhuma câmera está estável no momento. O grupo continua no ar mostrando o aviso de manutenção e volta ao normal sozinho.' },
  recuperando: { cls: 'bg-orange-500/15 text-orange-300', dot: 'bg-orange-400', label: 'Recuperando', tip: 'A conexão com o YouTube está instável. Estamos tentando restabelecer.' },
  pausado: { cls: 'bg-red-500/15 text-red-300', dot: 'bg-red-400', label: 'Pausado', tip: '' },
}

function GroupStatusBadge({ g }) {
  // 'pausado' (Guardião) sempre aparece; os demais só fazem sentido com o grupo no ar
  const s = g.status === 'pausado' ? GROUP_STATUS.pausado : (g.health_active && g.relay_active ? GROUP_STATUS[g.status] : null)
  if (!s) return null
  return (
    <span title={s.tip || g.paused_reason || ''} className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${s.cls}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />{s.label}
    </span>
  )
}

function CamHealthChip({ c, active }) {
  if (!active) return null
  if (c.health === 'instavel') {
    const min = c.health_returns_in_s != null ? Math.max(1, Math.ceil(c.health_returns_in_s / 60)) : null
    return (
      <span title={c.health_reason || 'Câmera instável'} className="shrink-0 rounded-full border border-amber-500/60 bg-amber-500/10 px-2 py-1 text-xs font-medium text-amber-300">
        Instável · fora do rodízio{min ? ` · volta em ~${min} min` : ''}
      </span>
    )
  }
  if (c.online === false) return <span className="shrink-0 rounded-full bg-slate-600/40 px-2 py-1 text-xs text-slate-300">Offline</span>
  if (c.health === 'ok') return <span className="shrink-0 text-xs text-emerald-300/80">Estável</span>
  return null
}

// [GRUPOS-COMPARTILHADOS] O que o convidado pode fazer vem da API (my_access e can); dono e admin = tudo, como sempre.
const ACCESS_LABEL = { ver: 'Ver', operar: 'Operar', editar: 'Editar' }
const canOperate = (g) => (g.can ? !!g.can.operate : true)
const canEditGroup = (g) => (g.can ? !!g.can.edit : true)
const canDeleteGroup = (g) => (g.can ? !!g.can.delete : true)
// a chave do YouTube só vem na resposta para quem pode editar; has_youtube_key diz se existe
// o dono da conta autoriza (por convidado e por grupo) quem pode ver/trocar a chave; sem isso o campo some
const canKey = (g) => (g.can ? !!g.can.youtube_key : true)
const hasKey = (g) => (g.has_youtube_key !== undefined ? !!g.has_youtube_key : !!g.youtube_key)

function SharedBadge({ g }) {
  if (!g.my_access || g.my_access === 'dono') return null
  const tip = {
    ver: 'Você pode ver o grupo, as câmeras e o estado.',
    operar: 'Você pode ver o grupo e ligar/desligar a transmissão.',
    editar: 'Você pode ver, ligar/desligar e editar o grupo (não pode excluir).',
  }[g.my_access]
  return (
    <span title={tip} className="inline-flex items-center rounded-full bg-violet-500/15 px-2.5 py-0.5 text-xs font-medium text-violet-300">
      Compartilhado com você · {ACCESS_LABEL[g.my_access] || g.my_access}
    </span>
  )
}

export default function Grupos() {
  const perms = usePermissions()
  const navigate = useNavigate()
  const { session } = useAuth()
  const [me, setMe] = useState(null)
  const [groups, setGroups] = useState([])
  const [cameras, setCameras] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [audioPend, setAudioPend] = useState({})   // { [group_id]: true } = áudio enviado, ainda não aplicado no ar

  const [editing, setEditing] = useState(null) // null | 'new' | id
  const [managingId, setManagingId] = useState(null) // null = lista simples | id = detalhe do grupo
  const [form, setForm] = useState(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const [addingTo, setAddingTo] = useState(null)
  const [addForm, setAddForm] = useState({ camera_id: '', duration_seconds: 6 })
  const [addError, setAddError] = useState('')
  const [durEdits, setDurEdits] = useState({})
  const [showPremiumGate, setShowPremiumGate] = useState(false)
  const [soloWarn, setSoloWarn] = useState(null)

  // Admin sempre pode. Cliente comum precisa do plano Premium (can_use_groups vindo do /api/me).
  const canAccessGroups = !!(me?.is_admin || me?.can_use_groups)
  const isAdmin = !!me?.is_admin
  const premiumCount = cameras.filter((c) => c.plan === 'premium').length
  const canCreateGroup = isAdmin || premiumCount >= 2

  async function load() {
    setLoading(true)
    setError('')
    try {
      const meData = await api.get('/api/me')
      setMe(meData)
      if (meData?.is_admin || meData?.can_use_groups) {
        const [g, cams] = await Promise.all([api.get('/api/groups'), api.get('/api/cameras')])
        setGroups(Array.isArray(g) ? g : [])
        setCameras(Array.isArray(cams) ? cams : (cams?.cameras ?? []))
      }
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Erro ao carregar.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  // [CAMERA-HEALTH] atualiza o estado dos grupos sozinho (sem piscar a tela nem mexer nas edições em andamento)
  useEffect(() => {
    if (!canAccessGroups) return undefined
    const t = setInterval(async () => {
      try { const g = await api.get('/api/groups'); if (Array.isArray(g)) setGroups(g) } catch { /* silencioso */ }
    }, 30000)
    return () => clearInterval(t)
  }, [canAccessGroups])

  function openNew() {
    if (!canCreateGroup) { setShowPremiumGate(true); return }
    setShowPremiumGate(false)
    setForm(EMPTY_FORM); setFormError(''); setEditing('new')
  }
  function openEdit(g) {
    setForm({ name: g.name || '', youtube_key: '', transition_seconds: g.transition_seconds ?? 5, enabled: !!g.enabled, resolution_tier: g.resolution_tier || '1080p' })
    setFormError(''); setEditing(g.id)
  }
  function closeForm() { setEditing(null); setForm(EMPTY_FORM); setFormError('') }

  async function save() {
    if (!form.name.trim()) { setFormError('O nome é obrigatório.'); return }
    const ytKey = form.youtube_key.trim()
    if (ytKey) {
      const rtmpCount = (ytKey.match(/rtmp:\/\//g) || []).length
      if (rtmpCount > 1) {
        setFormError('A chave do YouTube parece estar duplicada (endereço "rtmp://" aparece mais de uma vez). Confira se colou o texto duas vezes.')
        return
      }
      const afterLive2 = ytKey.split('/live2/')[1] || ''
      if (ytKey.includes('/live2/') && afterLive2.trim().length < 10) {
        setFormError('A chave do YouTube parece incompleta — falta o código de transmissão depois de "/live2/" (ex.: xxxx-xxxx-xxxx-xxxx-xxxx).')
        return
      }
    }
    setSaving(true); setFormError('')
    try {
      const body = { name: form.name.trim(), transition_seconds: Number(form.transition_seconds) || 5 }
      if (ytKey) body.youtube_key = ytKey
      if (editing === 'new') {
        body.resolution_tier = form.resolution_tier
        await api.post('/api/groups', body)
      } else {
        body.enabled = form.enabled
        await api.put(`/api/groups/${editing}`, body)
      }
      closeForm()
      await load()
    } catch (e) {
      setFormError(e instanceof ApiError ? e.message : 'Erro ao salvar.')
    } finally {
      setSaving(false)
    }
  }

  async function deleteGroup(g) {
    const msg = g.relay_active
      ? `Excluir "${g.name}"? Ele está NO AR — isso vai PARAR o stream no YouTube e apagar o grupo e suas câmeras.`
      : `Excluir "${g.name}"? Isso apaga o grupo e suas câmeras. Não dá pra desfazer.`
    if (!window.confirm(msg)) return
    setBusy(true); setError('')
    try {
      await api.del(`/api/groups/${g.id}`)
      await load()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Erro ao excluir.')
    } finally {
      setBusy(false)
    }
  }

  async function startRelay(g) {
    if (!hasKey(g)) { setError('Configure a YouTube key do grupo antes de iniciar.'); return }
    if ((g.cameras?.length ?? 0) === 0) { setError('Adicione ao menos uma câmera antes de iniciar.'); return }
    if (!window.confirm(`Iniciar a transmissão do grupo "${g.name}" no YouTube? Isso para os relays individuais das câmeras do grupo (exclusividade) e usa mais CPU.`)) return
    setBusy(true); setError('')
    try {
      if (!g.enabled) await api.put(`/api/groups/${g.id}`, { enabled: true })
      await api.post(`/api/groups/${g.id}/relay/start`)
      await load()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Erro ao iniciar o relay.')
    } finally {
      setBusy(false)
    }
  }

  async function stopRelay(g) {
    if (!window.confirm(`Parar a transmissão do grupo "${g.name}"? Tira o grupo do ar no YouTube e desabilita o grupo (pra o monitor não religar em até 2 min).`)) return
    setBusy(true); setError('')
    try {
      await api.put(`/api/groups/${g.id}`, { enabled: false })
      await api.post(`/api/groups/${g.id}/relay/stop`)
      await load()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Erro ao parar o relay.')
    } finally {
      setBusy(false)
    }
  }

  async function uploadAudio(g, inputEl) {
    const file = inputEl.files?.[0]
    if (!file) return
    if (!session?.access_token) { setError('Sessão expirada, faça login novamente.'); return }
    setBusy(true); setError('')
    try {
      const fd = new FormData()
      fd.append('file', file)
      const res = await fetch(`${API_URL}/api/groups/${g.id}/audio`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.access_token}` },
        body: fd,
      })
      if (!res.ok) throw new Error(`Upload falhou (HTTP ${res.status}).`)
      inputEl.value = ''
      if (g.relay_active) setAudioPend((p) => ({ ...p, [g.id]: true }))   // grupo no ar: o áudio novo só entra ao reiniciar
      await load()
    } catch (e) {
      setError(e.message || 'Erro no upload do áudio.')
    } finally {
      setBusy(false)
    }
  }

  // O áudio é lido uma vez, quando o grupo começa a transmitir; para valer no ar o grupo precisa reiniciar.
  async function applyAudio(g) {
    if (!window.confirm(`Reiniciar o grupo "${g.name}" para aplicar o áudio novo? A transmissão no YouTube cai por cerca de 1 a 2 minutos e volta sozinha.`)) return
    setBusy(true); setError('')
    try {
      await api.post(`/api/groups/${g.id}/relay/restart`)
      setAudioPend((p) => { const n = { ...p }; delete n[g.id]; return n })
      await load()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Erro ao reiniciar o grupo.')
    } finally {
      setBusy(false)
    }
  }

  function openAdd(g) {
    const resultingN = (g.cameras?.length ?? 0) + 1
    setAddForm({ camera_id: '', duration_seconds: minDuration(resultingN) })
    setAddError(''); setAddingTo(g.id)
  }

  async function addCamera(g, skipWarn = false) {
    if (!addForm.camera_id) { setAddError('Selecione uma câmera.'); return }
    if (!skipWarn) {
      const cam = cameras.find((c) => c.camera_id === addForm.camera_id)
      if (cam && cam.youtube_key) { setSoloWarn(g); return }
    }
    setSoloWarn(null)
    setBusy(true); setAddError('')
    try {
      await api.post(`/api/groups/${g.id}/cameras`, {
        camera_id: addForm.camera_id,
        duration_seconds: Number(addForm.duration_seconds) || 6,
      })
      setAddingTo(null)
      await load()
    } catch (e) {
      setAddError(e instanceof ApiError ? e.message : 'Erro ao adicionar.')
    } finally {
      setBusy(false)
    }
  }

  async function removeCamera(g, c) {
    if (!window.confirm(`Remover "${c.camera_name || c.camera_id}" do grupo?`)) return
    setBusy(true); setError('')
    try {
      await api.del(`/api/groups/${g.id}/cameras/${c.id}`)
      await load()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Erro ao remover.')
    } finally {
      setBusy(false)
    }
  }

  async function saveDuration(g, c) {
    const dur = Number(durEdits[c.id])
    if (!dur) return
    setBusy(true); setError('')
    try {
      await api.put(`/api/groups/${g.id}/cameras/${c.id}`, { duration_seconds: dur })
      setDurEdits((prev) => { const n = { ...prev }; delete n[c.id]; return n })
      await load()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Erro ao salvar duração.')
    } finally {
      setBusy(false)
    }
  }
  async function toggleCard(c) {
    setBusy(true); setError('')
    try {
      await api.put(`/api/cameras/${c.camera_id}/card/toggle`, { enabled: !c.card_enabled })
      await load()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Erro ao atualizar cartão.')
    } finally {
      setBusy(false)
    }
  }

  async function moveCamera(g, index, dir) {
    const cams = g.cameras || []
    const j = index + dir
    if (j < 0 || j >= cams.length) return
    const a = cams[index], b = cams[j]
    setBusy(true); setError('')
    try {
      await api.put(`/api/groups/${g.id}/cameras/${a.id}`, { order_index: b.order_index })
      await api.put(`/api/groups/${g.id}/cameras/${b.id}`, { order_index: a.order_index })
      await load()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Erro ao reordenar.')
    } finally {
      setBusy(false)
    }
  }

  const inputClass = 'w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none'

  return (
    <>
      <div className="bg-atmosphere" />
      <main className="mx-auto max-w-6xl px-4 sm:px-6 py-10 relative z-10">

        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold text-white">Grupos</h1>
            <p className="mt-1 text-sm text-slate-400">
              Rotação de várias câmeras numa transmissão única no YouTube{canAccessGroups ? ` · ${groups.length} grupo(s)` : ''}.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {!loading && canAccessGroups && perms.canCreateGroups && editing === null && (
              <button onClick={openNew}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-500 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-600">
                <Icon path="M12 5v14M5 12h14" className="h-4 w-4" /> Novo grupo
              </button>
            )}
          </div>
        </div>

        {!loading && canAccessGroups && (groups.length === 0 || groups.some((g) => !g.my_access || g.my_access === 'dono')) && (
          <div className="mt-4 flex items-center gap-2.5 rounded-lg border border-purple-500/30 bg-purple-500/10 px-4 py-2.5 text-sm text-purple-200">
            <Icon path="M12 22a10 10 0 100-20 10 10 0 000 20zM12 16v-4M12 8h.01" className="h-4 w-4 shrink-0" />
            <span>Cada grupo custa <strong className="font-semibold text-white">R$ 59,90/mês</strong>, somado ao valor das câmeras Premium que fazem parte dele.</span>
          </div>
        )}

        {!loading && canAccessGroups && showPremiumGate && !canCreateGroup && (
          <div className="mt-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-5">
            <div className="flex items-start gap-3">
              <Icon path="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0zM12 9v4M12 17h.01" className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
              <div className="min-w-0">
                <h2 className="font-display text-base font-semibold text-white">Você precisa de 2 câmeras Premium</h2>
                <p className="mt-1 text-sm text-slate-300">
                  Grupos reúnem câmeras <strong className="text-white">Premium</strong> numa transmissão única no YouTube. Para criar um grupo é preciso ter pelo menos <strong className="text-white">2 câmeras no plano Premium</strong> — você tem {premiumCount} no momento. Altere o plano das câmeras que quer agrupar e volte aqui.
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button onClick={() => navigate('/painel/cameras')}
                    className="inline-flex items-center gap-2 rounded-lg bg-blue-500 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-600">
                    <Icon path="M5 12h14M13 6l6 6-6 6" className="h-4 w-4" /> Ir para minhas câmeras
                  </button>
                  <button onClick={() => setShowPremiumGate(false)}
                    className="rounded-lg border border-slate-600 px-4 py-2 text-sm text-slate-300 hover:border-slate-400">
                    Fechar
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {loading && <p className="mt-8 text-slate-300">Carregando…</p>}

        {!loading && me && !canAccessGroups && (
          <div className="mt-8 rounded-xl border border-blue-500/40 bg-slate-800/60 p-6 text-center">
            <h2 className="font-display text-lg font-semibold text-white">Grupos é um recurso Premium</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-400">
              Com o plano Premium você pode reunir várias câmeras numa única transmissão no YouTube, com rotação automática entre elas.
            </p>
            <button onClick={() => navigate('/suporte')}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-blue-500 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-600">
              Fale conosco para upgrade
            </button>
          </div>
        )}

        {error && <p className="mt-4 text-sm text-red-300">{error}</p>}

        {!loading && canAccessGroups && (
          <>
            {editing !== null && (
              <div className="mt-6 rounded-xl border border-blue-500/60 bg-slate-800/80 p-4">
                <h2 className="font-display font-semibold text-white">{editing === 'new' ? 'Novo grupo' : 'Editar grupo'}</h2>
                {editing === 'new' && (
                  <div className="mt-3 rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 py-2.5 text-xs text-sky-200/90">
                    <p className="font-medium text-sky-100">Como funciona um grupo</p>
                    <p className="mt-1">Você escolhe a <strong>resolução do grupo</strong> (o trilho). Todas as câmeras do grupo precisam:</p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4">
                      <li>estar na <strong>mesma resolução</strong> do trilho;</li>
                      <li>transmitir em <strong>no máximo o FPS</strong> do trilho (1080p = 15 fps);</li>
                      <li>estar <strong>online</strong> no momento de entrar no grupo.</li>
                    </ul>
                    <p className="mt-1">Câmeras fora do padrão são recusadas na hora, com o motivo — assim a transmissão fica sempre estável e em alta qualidade.</p>
                  </div>
                )}
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs text-slate-400">Nome</label>
                    <input className={inputClass} value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Ex.: Grupo Centro" />
                  </div>
                  {(editing === 'new' || canKey(groups.find((x) => x.id === editing) || {})) && (
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs text-slate-400">
                      YouTube key{editing !== 'new' ? ' (deixe em branco para manter a atual)' : ''}
                    </label>
                    <input className={inputClass} value={form.youtube_key}
                      onChange={(e) => setForm({ ...form, youtube_key: e.target.value })}
                      placeholder={editing === 'new' ? 'opcional' : '••••••••'} />
                  </div>
                  )}
                  <div>
                    <label className="mb-1 block text-xs text-slate-400">Transição (segundos)</label>
                    <input type="number" className={inputClass} value={form.transition_seconds}
                      onChange={(e) => setForm({ ...form, transition_seconds: e.target.value })} />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-slate-400">Resolução do grupo (trilho)</label>
                    {editing === 'new' ? (
                      <select className={inputClass} value={form.resolution_tier}
                        onChange={(e) => setForm({ ...form, resolution_tier: e.target.value })}>
                        {TIERS.map((t) => <option key={t.v} value={t.v}>{t.label}</option>)}
                      </select>
                    ) : (
                      <p className="rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-2 text-sm text-slate-300">
                        {(TIERS.find((t) => t.v === form.resolution_tier)?.label) || form.resolution_tier}
                        <span className="text-slate-500"> (definido na criação)</span>
                      </p>
                    )}
                  </div>
                  {editing !== 'new' && (
                    <label className="flex items-center gap-2 self-end pb-2 text-sm text-slate-200">
                      <input type="checkbox" className="accent-blue-500" checked={form.enabled}
                        onChange={(e) => setForm({ ...form, enabled: e.target.checked })} />
                      Habilitado
                    </label>
                  )}
                </div>
                {formError && <p className="mt-3 text-sm text-red-300">{formError}</p>}
                <div className="mt-4 flex gap-3">
                  <button onClick={save} disabled={saving}
                    className="rounded-lg bg-blue-500 px-4 py-2 font-medium text-white hover:bg-blue-600 disabled:opacity-50">
                    {saving ? 'Salvando…' : 'Salvar'}
                  </button>
                  <button onClick={closeForm} disabled={saving}
                    className="rounded-lg border border-slate-600 px-4 py-2 text-slate-300 hover:border-blue-500 disabled:opacity-50">
                    Cancelar
                  </button>
                </div>
              </div>
            )}

            {managingId === null && (
              <div className="mt-6 space-y-2">
                {groups.map((g) => (
                  <div key={g.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-700 bg-slate-800/60 px-4 py-3">
                    <div className="min-w-0">
                      <div className="truncate font-display text-base font-semibold text-white">{g.name || '(sem nome)'}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        {g.relay_active ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-300"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />No ar</span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-600/40 px-2.5 py-0.5 text-xs font-medium text-slate-300"><span className="h-1.5 w-1.5 rounded-full bg-slate-400" />Parado</span>
                        )}
                        <GroupStatusBadge g={g} />
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${g.enabled ? 'bg-blue-500/20 text-blue-300' : 'bg-slate-600/40 text-slate-300'}`}>
                          {g.enabled ? 'Habilitado' : 'Desabilitado'}
                        </span>
                        <span className="text-xs text-slate-400">{(g.cameras?.length ?? 0)} câmera(s)</span>
                        <SharedBadge g={g} />
                      </div>
                    </div>
                    <button onClick={() => setManagingId(g.id)}
                      className="shrink-0 rounded-lg border border-slate-600 px-4 py-1.5 text-sm text-slate-300 hover:border-blue-500">
                      Gerenciar
                    </button>
                  </div>
                ))}
                {groups.length === 0 && !error && editing === null && <p className="text-slate-400">Nenhum grupo cadastrado.</p>}
              </div>
            )}

            {managingId !== null && (
              <div className="mt-6 space-y-4">
                <button onClick={() => setManagingId(null)}
                  className="inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-white">
                  <Icon path="M15 18l-6-6 6-6" className="h-4 w-4" /> Voltar para a lista de grupos
                </button>
                {groups.filter((g) => g.id === managingId).map((g) => {
                const cams = g.cameras || []
                const used = new Set(cams.map((c) => c.camera_id))
                const available = cameras.filter((c) => !used.has(c.camera_id) && c.plan === 'premium' && lerFuncao(c).video)
                return (
                  <div key={g.id} className="rounded-xl border border-slate-700 bg-slate-800/60 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="truncate font-display text-lg font-semibold text-white">{g.name || '(sem nome)'}</div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-2">
                          {g.relay_active ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-300"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />No ar</span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-600/40 px-2.5 py-0.5 text-xs font-medium text-slate-300"><span className="h-1.5 w-1.5 rounded-full bg-slate-400" />Parado</span>
                          )}
                          <GroupStatusBadge g={g} />
                          <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${g.enabled ? 'bg-blue-500/20 text-blue-300' : 'bg-slate-600/40 text-slate-300'}`}>
                            {g.enabled ? 'Habilitado' : 'Desabilitado'}
                          </span>
                          {!hasKey(g) && <span className="rounded-full bg-red-500/15 px-2.5 py-0.5 text-xs font-medium text-red-300">Sem YouTube key</span>}
                          <SharedBadge g={g} />
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="mr-1 text-right text-xs text-slate-400"><div>transição: {g.transition_seconds}s</div><div>{cams.length} câmera(s)</div></div>
                        {canOperate(g) && (g.relay_active ? (
                          <button onClick={() => stopRelay(g)} disabled={busy}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-red-500 px-3 py-1.5 text-sm text-red-300 hover:bg-red-500 hover:text-white disabled:opacity-50">
                            <Icon path="M7 5h3v14H7zM14 5h3v14h-3z" className="h-4 w-4" /> Parar relay
                          </button>
                        ) : (
                          <button onClick={() => startRelay(g)} disabled={busy || !hasKey(g) || cams.length === 0}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-600 disabled:opacity-50">
                            <Icon path="M6 4l14 8-14 8V4z" className="h-4 w-4" /> Iniciar relay
                          </button>
                        ))}
                        {canEditGroup(g) && (
                          <button onClick={() => openEdit(g)} disabled={busy}
                            className="rounded-lg border border-slate-600 px-3 py-1.5 text-sm text-slate-300 hover:border-blue-500 disabled:opacity-50">Editar</button>
                        )}
                        {canDeleteGroup(g) && (
                          <button onClick={() => deleteGroup(g)} disabled={busy}
                            className="rounded-lg border border-red-500 px-3 py-1.5 text-sm text-red-300 hover:bg-red-500 hover:text-white disabled:opacity-50">Excluir</button>
                        )}
                      </div>
                    </div>

                    {g.status === 'pausado' && g.paused_reason && (
                      <p className="mt-2 text-xs text-red-300">Grupo pausado automaticamente: {g.paused_reason}</p>
                    )}
                    {g.health_active && g.relay_active && GROUP_STATUS[g.status]?.tip && g.status !== 'pausado' && (
                      <p className="mt-2 text-xs text-slate-400">{GROUP_STATUS[g.status].tip}</p>
                    )}

                    {!g.relay_active && (!hasKey(g) || cams.length === 0) && (
                      <p className="mt-2 text-xs text-slate-400">
                        {!hasKey(g) && cams.length === 0
                          ? 'Configure a YouTube key e adicione câmeras para iniciar.'
                          : !hasKey(g)
                          ? 'Configure a YouTube key para iniciar.'
                          : 'Adicione câmeras para iniciar.'}
                      </p>
                    )}

                    <div className="mt-4 grid grid-cols-1 lg:grid-cols-[1.6fr_1fr] gap-4 border-t border-slate-700 pt-4 items-start">
                      <div>
                        <div className="mb-2.5 text-xs uppercase tracking-wide text-slate-400">Rotação das câmeras</div>
                        <div className="space-y-2">
                          {cams.length === 0 && <p className="text-sm text-slate-400">Nenhuma câmera neste grupo.</p>}
                          {cams.map((c, i) => {
                            const changed = durEdits[c.id] !== undefined && Number(durEdits[c.id]) !== c.duration_seconds
                            return (
                              <div key={c.id} className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900/50 px-3 py-2">
                                <span className="grid h-6 w-6 shrink-0 place-items-center rounded bg-slate-700 text-xs font-semibold text-slate-300">{i + 1}</span>
                                <span className="min-w-0 flex-1 truncate text-sm text-slate-200">{c.camera_name || c.camera_id}<span className="ml-2 text-xs text-slate-500">{c.camera_id}</span>
                                  {g.health_active && c.health === 'instavel' && c.health_reason && <span className="block truncate text-xs text-amber-300/80">{c.health_reason}</span>}
                                </span>
                                <CamHealthChip c={c} active={g.health_active} />
                                {c.visible === false ? (
                                  <span title="Esta câmera não está liberada para você; só o nome e o estado aparecem." className="shrink-0 rounded-full border border-slate-700 px-2 py-1 text-xs text-slate-500">Câmera não liberada</span>
                                ) : c.card_video_path ? (
                                  <button onClick={() => toggleCard(c)} disabled={busy}
                                    title={c.card_enabled ? 'Cartão de intervalo ativo — clique para desativar' : 'Cartão configurado, mas desativado — clique para ativar'}
                                    className={`shrink-0 rounded-full border px-2 py-1 text-xs font-medium disabled:opacity-50 ${c.card_enabled ? 'border-emerald-500 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20' : 'border-slate-600 bg-slate-800 text-slate-400 hover:bg-slate-700'}`}>
                                    Cartão {c.card_duration_seconds}s · {c.card_enabled ? 'Ativo' : 'Pausado'}
                                  </button>
                                ) : (
                                  <button onClick={() => navigate(`/painel/cameras/${c.camera_id}/seguranca`)}
                                    className="shrink-0 rounded-full border border-dashed border-slate-600 px-2 py-1 text-xs text-slate-500 hover:border-slate-400 hover:text-slate-300">
                                    Sem cartão
                                  </button>
                                )}
                                {canEditGroup(g) ? (
                                  <>
                                    <input type="number" value={durEdits[c.id] ?? c.duration_seconds}
                                      onChange={(e) => setDurEdits((prev) => ({ ...prev, [c.id]: e.target.value }))}
                                      className="w-14 rounded border border-slate-600 bg-slate-900 px-2 py-1 text-center text-sm text-white focus:border-blue-500 focus:outline-none" />
                                    <span className="text-xs text-slate-400">s</span>
                                    {changed && (
                                      <button onClick={() => saveDuration(g, c)} disabled={busy}
                                        className="rounded border border-blue-500 px-2 py-1 text-xs text-blue-200 hover:bg-blue-500 hover:text-white disabled:opacity-50">Salvar</button>
                                    )}
                                    <button onClick={() => moveCamera(g, i, -1)} disabled={busy || i === 0}
                                      className="grid h-7 w-7 place-items-center rounded border border-slate-600 text-slate-300 hover:border-blue-500 disabled:opacity-30"><Icon path="M18 15l-6-6-6 6" className="h-3.5 w-3.5" /></button>
                                    <button onClick={() => moveCamera(g, i, 1)} disabled={busy || i === cams.length - 1}
                                      className="grid h-7 w-7 place-items-center rounded border border-slate-600 text-slate-300 hover:border-blue-500 disabled:opacity-30"><Icon path="M6 9l6 6 6-6" className="h-3.5 w-3.5" /></button>
                                    <button onClick={() => removeCamera(g, c)} disabled={busy}
                                      className="grid h-7 w-7 place-items-center rounded border border-red-500/60 text-red-300 hover:bg-red-500 hover:text-white disabled:opacity-50"><Icon path="M18 6 6 18M6 6l12 12" className="h-3.5 w-3.5" /></button>
                                  </>
                                ) : (
                                  <span className="shrink-0 text-xs text-slate-400">{c.duration_seconds}s</span>
                                )}
                              </div>
                            )
                          })}
                        </div>

                        {!canEditGroup(g) ? null : addingTo === g.id ? (
                          <div className="mt-2 rounded-lg border border-blue-500 bg-slate-900 p-3">
                            <div className="flex flex-wrap items-end gap-2">
                              <div className="min-w-0 flex-1">
                                <label className="mb-1 block text-xs text-slate-400">Câmera</label>
                                <select className="w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-white focus:border-blue-500 focus:outline-none"
                                  value={addForm.camera_id} onChange={(e) => setAddForm({ ...addForm, camera_id: e.target.value })}>
                                  <option value="">Selecione…</option>
                                  {available.map((c) => (
                                    <option key={c.camera_id} value={c.camera_id}>{(c.name || c.camera_id)} — {c.camera_id}</option>
                                  ))}
                                </select>
                              </div>
                              <div className="w-24">
                                <label className="mb-1 block text-xs text-slate-400">Duração (s)</label>
                                <input type="number" className="w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-white focus:border-blue-500 focus:outline-none"
                                  value={addForm.duration_seconds} onChange={(e) => setAddForm({ ...addForm, duration_seconds: e.target.value })} />
                              </div>
                            </div>
                            <p className="mt-2 text-xs text-sky-200/80">
                              A câmera precisa estar <strong>online</strong> e no trilho do grupo (<strong>{g.resolution_tier || '1080p'}</strong>): mesma resolução e FPS dentro do limite. Fora disso, o sistema recusa e explica o porquê.
                            </p>
                            <p className="mt-2 text-xs text-slate-500">
                              Múltiplo de 2; mínimo {minDuration(cams.length + 1)}s para {cams.length + 1} câmera(s).
                            </p>
                            {available.length === 0 && <p className="mt-1 text-xs text-slate-400">Todas as câmeras já estão neste grupo.</p>}
                            {addError && <p className="mt-2 text-sm text-red-300">{addError}</p>}
                            <div className="mt-3 flex gap-2">
                              <button onClick={() => addCamera(g)} disabled={busy || !addForm.camera_id}
                                className="rounded-lg bg-blue-500 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-600 disabled:opacity-50">Adicionar</button>
                              <button onClick={() => setAddingTo(null)} disabled={busy}
                                className="rounded-lg border border-slate-600 px-3 py-1.5 text-sm text-slate-300 hover:border-blue-500 disabled:opacity-50">Cancelar</button>
                            </div>
                          </div>
                        ) : (
                          <button onClick={() => openAdd(g)} disabled={busy}
                            className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-slate-600 px-3 py-1.5 text-sm text-slate-300 hover:border-blue-500 disabled:opacity-50">
                            <Icon path="M12 5v14M5 12h14" className="h-4 w-4" /> Adicionar câmera
                          </button>
                        )}
                      </div>

                      <div className="space-y-3">
                        <div className="rounded-lg border border-slate-700 bg-slate-900/50 p-3">
                          <div className="mb-2 text-xs uppercase tracking-wide text-slate-400">Transmissão YouTube</div>
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-slate-400">Chave</span>
                            {hasKey(g) ? (
                              <span className="rounded-full bg-blue-500/20 px-2.5 py-0.5 text-xs font-medium text-blue-300">Configurada</span>
                            ) : (
                              <span className="rounded-full bg-red-500/15 px-2.5 py-0.5 text-xs font-medium text-red-300">Sem chave</span>
                            )}
                          </div>
                          {canEditGroup(g) && canKey(g) && <p className="mt-1.5 text-xs text-slate-500">Defina ou troque a chave pelo botão Editar do grupo.</p>}
                          {canEditGroup(g) && !canKey(g) && <p className="mt-1.5 text-xs text-slate-500">A troca da chave precisa de autorização do dono da conta.</p>}
                        </div>

                        <div className="rounded-lg border border-slate-700 bg-slate-900/50 p-3">
                          <div className="mb-2 text-xs uppercase tracking-wide text-slate-400">Áudio em loop</div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="min-w-0 truncate text-sm text-slate-200">{g.audio_file ? g.audio_file.split('/').pop() : 'nenhum'}</span>
                            {canEditGroup(g) && (
                              <label className="shrink-0 cursor-pointer rounded-lg border border-slate-600 px-2.5 py-1 text-xs text-slate-300 hover:border-blue-500">
                                Enviar .mp3
                                <input type="file" accept="audio/mpeg,.mp3" className="hidden" disabled={busy} onChange={(e) => uploadAudio(g, e.target)} />
                              </label>
                            )}
                          </div>
                          {g.relay_active && (
                            <div className="mt-2">
                              <p className={`text-xs ${audioPend[g.id] ? 'text-amber-300' : 'text-slate-500'}`}>
                                {audioPend[g.id] ? 'Áudio novo enviado. ' : ''}No ar, o áudio só muda quando o grupo reinicia (isso acontece sozinho a cada 11 h).
                              </p>
                              {canOperate(g) && (
                                <button onClick={() => applyAudio(g)} disabled={busy}
                                  className="mt-1.5 rounded-lg border border-amber-500/50 px-2.5 py-1 text-xs text-amber-200 hover:bg-amber-500/10 disabled:opacity-50">
                                  Aplicar áudio agora (reinicia o grupo)
                                </button>
                              )}
                            </div>
                          )}
                        </div>

                        {canEditGroup(g) && (
                          <AudioLinkPanel kind="group" id={g.id} running={!!g.relay_active}
                            onSaved={() => { if (g.relay_active) setAudioPend((p) => ({ ...p, [g.id]: true })) }} />
                        )}

                        <p className="text-xs text-slate-500"><span className="font-medium text-slate-300">Exclusividade:</span> com o grupo no ar, os relays individuais dessas câmeras ficam pausados.</p>
                      </div>
                    </div>
                  </div>
                )
              })}
              </div>
            )}
          </>
        )}
        {soloWarn && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4" onClick={() => !busy && setSoloWarn(null)}>
            <div className="w-full max-w-md rounded-xl border border-amber-500/40 bg-slate-900 p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-start gap-3">
                <Icon path="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0zM12 9v4M12 17h.01" className="mt-0.5 h-6 w-6 shrink-0 text-amber-300" />
                <div>
                  <h2 className="font-display text-base font-semibold text-white">Esta câmera tem transmissão solo no YouTube</h2>
                  <p className="mt-2 text-sm text-slate-300">
                    Ao iniciar a transmissão do grupo, o relay solo dela no YouTube será <strong className="text-white">pausado imediatamente</strong>. Enquanto estiver no grupo, a câmera não poderá transmitir sozinha.
                  </p>
                </div>
              </div>
              <div className="mt-5 flex justify-end gap-2">
                <button onClick={() => setSoloWarn(null)} disabled={busy}
                  className="rounded-lg border border-slate-600 px-4 py-2 text-sm text-slate-300 hover:border-slate-400 disabled:opacity-50">Cancelar</button>
                <button onClick={() => addCamera(soloWarn, true)} disabled={busy}
                  className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-amber-400 disabled:opacity-50">
                  {busy ? 'Adicionando…' : 'Adicionar mesmo assim'}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </>
  )
}
