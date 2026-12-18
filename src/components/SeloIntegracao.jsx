// Selo do status da integracao (lista de cameras e tela Gerenciar).
const CORES = {
  verde: 'bg-emerald-900 text-emerald-300',
  vermelho: 'bg-red-900 text-red-300',
  amarelo: 'bg-amber-900 text-amber-300',
  cinza: 'bg-slate-800 text-slate-400',
}

export default function SeloIntegracao({ selo, prefixo = '' }) {
  if (!selo) return null
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${CORES[selo.cor]}`}>● {prefixo}{selo.texto}</span>
}
