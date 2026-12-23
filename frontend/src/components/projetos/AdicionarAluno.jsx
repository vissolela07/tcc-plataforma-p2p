import { useState } from 'react'
import { api } from '../../services/api'
import Alerta from '../ui/Alerta'
import Botao from '../ui/Botao'
import CampoTexto from '../ui/CampoTexto'

function AdicionarAluno({ projetoId, membros, aoAdicionar }) {
  const [pesquisa, setPesquisa] = useState('')
  const [resultados, setResultados] = useState(null)
  const [aProcurar, setAProcurar] = useState(false)
  const [erro, setErro] = useState('')

  async function procurar(evento) {
    evento.preventDefault()
    setErro('')
    setAProcurar(true)

    try {
      const alunos = await api.get(`/utilizadores?pesquisa=${encodeURIComponent(pesquisa)}`)
      setResultados(alunos)
    } catch (e) {
      setErro(e.message || 'Não foi possível procurar alunos.')
    } finally {
      setAProcurar(false)
    }
  }

  async function adicionar(alunoId) {
    setErro('')

    try {
      await api.post(`/projetos/${projetoId}/membros`, { alunoId })
      await aoAdicionar()
    } catch (e) {
      setErro(e.message || 'Não foi possível adicionar o aluno.')
    }
  }

  return (
    <div className="flex max-w-lg flex-col gap-3">
      <h3 className="font-bold">Adicionar aluno</h3>

      {erro && <Alerta tipo="erro" mensagem={erro} />}

      <form onSubmit={procurar} className="flex flex-col gap-3">
        <CampoTexto
          rotulo="Nome ou email"
          nome="pesquisa"
          valor={pesquisa}
          aoMudar={setPesquisa}
        />
        <Botao
          texto={aProcurar ? 'A procurar...' : 'Procurar'}
          tipo="submit"
          desativado={aProcurar}
        />
      </form>

      {resultados !== null && resultados.length === 0 && <p>Nenhum aluno encontrado.</p>}

      {resultados !== null && resultados.length > 0 && (
        <ul className="flex flex-col gap-2">
          {resultados.map((a) => {
            const jaEMembro = membros.some((m) => m.id === a.id)
            return (
              <li key={a.id} className="flex items-center justify-between gap-3">
                <span>
                  {a.nome} <span className="text-sm">({a.email})</span>
                </span>
                {jaEMembro ? (
                  <span className="text-sm">Já é membro</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => adicionar(a.id)}
                    className="text-sm font-medium text-terracota underline"
                  >
                    Adicionar
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

export default AdicionarAluno