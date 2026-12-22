import ListaProjetos from '../../components/projetos/ListaProjetos'

function ProjetosAluno() {
  return (
    <ListaProjetos
      caminhoBase="/aluno/projetos"
      textoVazio="Ainda não tem projectos."
    />
  )
}

export default ProjetosAluno