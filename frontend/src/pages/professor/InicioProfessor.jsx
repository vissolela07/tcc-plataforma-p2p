import { useState, useEffect } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../../context/AuthContext'
import { api } from '../../services/api'
import Alerta from '../../components/ui/Alerta'
import Cartao from '../../components/ui/Cartao'

function InicioProfessor() {
  const { utilizador } = useAuth()
  const [projetos, setProjetos] = useState([])
  const [aCarregar, setACarregar] = useState(true)
  const [erro, setErro] = useState('')

  useEffect(() => {
    async function carregar() {
      try {
        const dados = await api.get('/projetos')
        setProjetos(dados)
      } catch (e) {
        setErro(e.message || 'Não foi possível carregar os projectos.')
      } finally {
        setACarregar(false)
      }
    }
    carregar()
  }, [])

  const mediaProgresso =
    projetos.length === 0
      ? 0
      : Math.round(projetos.reduce((soma, p) => soma + p.progresso, 0) / projetos.length)

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold">Olá, {utilizador.nome}</h1>

      {aCarregar && <p>A carregar...</p>}
      {erro && <Alerta tipo="erro" mensagem={erro} />}

      {!aCarregar && !erro && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Cartao titulo="Projectos">
              <p className="text-3xl font-bold">{projetos.length}</p>
            </Cartao>
            <Cartao titulo="Progresso médio">
              <p className="text-3xl font-bold">{mediaProgresso}%</p>
            </Cartao>
          </div>

          <section className="flex flex-col gap-2">
            <h2 className="text-xl font-bold">Projectos recentes</h2>

            {projetos.length === 0 && (
              <p>
                Ainda não criou nenhum projecto.{' '}
                <Link to="/professor/projetos/novo" className="font-medium text-terracota underline">
                  Criar o primeiro
                </Link>
              </p>
            )}

            {projetos.slice(0, 3).map((p) => (
              <Link
                key={p.id}
                to={`/professor/projetos/${p.id}`}
                className="font-medium text-terracota underline"
              >
                {p.titulo} ({p.progresso}%)
              </Link>
            ))}

            {projetos.length > 0 && (
              <Link to="/professor/projetos" className="text-sm underline">
                Ver todos os projectos
              </Link>
            )}
          </section>
        </>
      )}
    </div>
  )
}

export default InicioProfessor