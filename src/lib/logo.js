// Logo oficial: coloque os arquivos em /public com estes nomes para substituir
// o logo provisório (desenhado em texto):
//   public/logo-vtal-branco.png  -> usado no fundo escuro
//   public/logo-vtal-preto.png   -> usado no fundo claro
// Use PNG com fundo transparente, recortado rente ao logo.

const ARQUIVOS = { branco: '/logo-vtal-branco.png', preto: '/logo-vtal-preto.png' }
export const logoOficial = { branco: null, preto: null }

export async function detectarLogos() {
  await Promise.all(Object.entries(ARQUIVOS).map(async ([k, url]) => {
    try {
      const r = await fetch(url, { cache: 'no-cache' })
      const tipo = r.headers.get('content-type') || ''
      if (r.ok && tipo.startsWith('image/')) {
        const blob = await r.blob()
        logoOficial[k] = await new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(blob) })
      }
    } catch { /* sem logo oficial: usa o provisório */ }
  }))
}
