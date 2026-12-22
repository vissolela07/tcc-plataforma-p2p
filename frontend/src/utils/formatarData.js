export function formatarData(texto) {
  if (!texto) return ''
  const [ano, mes, dia] = texto.split('-')
  return `${dia}/${mes}/${ano}`
}