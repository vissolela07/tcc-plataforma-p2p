import { useState, useEffect } from 'react'
import { useAuth } from '../../context/AuthContext'
import { api } from '../../services/api'
import Alerta from '../../components/ui/Alerta'
import Cartao from '../../components/ui/Cartao'

const PAPEIS = [
  { chave: 'aluno', titulo: 'Alunos' },
  { chave: 'professor', titulo: 'Professores' },
  { chave: 'administrador', titulo: 'Administradores' },
]

function InicioAdmin() {
  const { utilizador } = useAuth()
  const [estatisticas, setEstatisticas] = useState(null)
  const [aCarregar, setACarregar] = useState(true)
  const [erro, setErro] = useState('')

  useEffect(() => {
    async function carregar() {
      try {
        const dados = await api.get('/admin/estatisticas')
        setEstatisticas(dados)
      } catch (e) {
        setErro(e.message || 'Não foi possível carregar as estatísticas.')
      } finally {
        setACarregar(false)
      }
    }
    carregar()
  }, [])

  const totalUtilizadores = estatisticas
    ? PAPEIS.reduce((soma, p) => soma + (estatisticas.utilizadores[p.chave] ?? 0), 0)
    : 0

  return (
    <section className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold">
        Administração — {utilizador?.nome || 'Administrador'}
      </h1>

      {aCarregar && <p>A carregar...</p>}
      {erro && <Alerta tipo="erro" mensagem={erro} />}

      {estatisticas && (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Cartao titulo="Utilizadores">
              <p className="text-3xl font-bold">{totalUtilizadores}</p>
            </Cartao>
            <Cartao titulo="Materiais">
              <p className="text-3xl font-bold">{estatisticas.materiais}</p>
            </Cartao>
            <Cartao titulo="Pedidos de ajuda">
              <p className="text-3xl font-bold">{estatisticas.pedidos}</p>
            </Cartao>
            <Cartao titulo="Projectos">
              <p className="text-3xl font-bold">{estatisticas.projetos}</p>
            </Cartao>
          </div>

          <Cartao titulo="Utilizadores por papel">
            <div className="flex flex-col gap-3">
              {PAPEIS.map((p) => {
                const n = estatisticas.utilizadores[p.chave] ?? 0
                const percentagem = totalUtilizadores === 0 ? 0 : Math.round((n * 100) / totalUtilizadores)
                return (
                  <div key={p.chave}>
                    <div className="flex justify-between text-sm">
                      <span>{p.titulo}</span>
                      <span>{n} ({percentagem}%)</span>
                    </div>
                    <div className="h-3 w-full rounded bg-nogueira/20">
                      <div
                        className="h-3 rounded bg-oliva"
                        style={{ width: `${percentagem}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </Cartao>
        </>
      )}
    </section>
  )
}

export default InicioAdmin