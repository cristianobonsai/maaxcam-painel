// roteiro.mjs - capitulo "Câmeras" (4 passos): a lista, a troca de plano, a exclusao (so abre o aviso) e o status da integracao.
// Dados 100 % ficticios (cliente "Padaria Exemplo"). A camera "Entrada" (Pro) ganha uma chave do YouTube para mostrar o botao de relay.

import { cameraIntegracao, envio } from '../../dados/rotas.mjs'

const LINHA = (nome) => `li:has-text("${nome}")`

export default {
  id: 'cameras',
  titulo: 'Câmeras',
  passos: [
    {
      id: 'lista', titulo: 'A lista de câmeras', contexto: 'logado', ir: '/painel/cameras',
      legenda: 'Resumo por plano, filtros, busca e uma linha por câmera, com selos de estado e botões de ação.',
      acao: async ({ page, mock }) => {
        mock.estado().cameras[0].youtube_key = 'rtmp://a.rtmp.youtube.com/live2/chave-de-exemplo'
        await page.reload()
        await page.locator('input[placeholder^="Buscar"]').waitFor()
        await page.locator(LINHA('Entrada')).first().waitFor()
      },
      destacar: [
        { por: 'texto', nome: 'Pro: 1', numero: 'acima' },
        { por: 'css', nome: 'div.mb-3.flex.flex-wrap.gap-2', numero: 'esquerda' },
        { por: 'css', nome: 'input[placeholder^="Buscar"]', numero: 'direita' },
        { por: 'css', nome: `${LINHA('Entrada')} >> nth=0`, numero: 'esquerda' },
        { papel: 'button', nome: 'Nova câmera', numero: 'abaixo' },
      ],
    },
    {
      id: 'plano', titulo: 'Trocar o plano de uma câmera', contexto: 'logado',
      legenda: 'Clique no selo "Plano" da câmera: abre a comparação dos três planos, com o atual marcado.',
      acao: async ({ page }) => {
        await page.locator(`${LINHA('Entrada')} button[title^="Ver e trocar"]`).click()
        await page.getByText('Plano da câmera').first().waitFor()
      },
      destacar: [
        { por: 'css', nome: 'div[class*="flex-col"][class*="border-blue-500"]', numero: 'acima' },
        { por: 'css', nome: 'button:has-text("Trocar para Premium")', numero: 'direita' },
        { por: 'css', nome: 'div[class*="border-amber-500/30"][class*="text-xs"]', numero: 'esquerda' },
      ],
    },
    {
      id: 'excluir', titulo: 'Excluir uma câmera', contexto: 'logado',
      legenda: 'O botão Excluir pede confirmação: a exclusão não pode ser desfeita. Para desistir, clique em Cancelar.',
      acao: async ({ page }) => {
        await page.getByRole('button', { name: 'Fechar', exact: true }).click()
        await page.locator(`${LINHA('Estacionamento')} button:has-text("Excluir")`).click()
        await page.getByText('Excluir câmera').first().waitFor()
      },
      destacar: [
        { por: 'css', nome: 'div[class*="border-red-900"] p:has-text("Esta ação")', numero: 'esquerda' },
        { por: 'css', nome: 'div[class*="border-red-900"] button:text-is("Cancelar")', numero: 'abaixo' },
      ],
    },
    {
      id: 'integracao', titulo: 'Câmeras de integração', contexto: 'logado', ir: '/painel/cameras',
      legenda: 'Com câmeras de integração, o alto da lista resume quantas estão no ar, com falha e sem comunicação, e cada linha mostra o estado.',
      acao: async ({ page, mock }) => {
        const estado = mock.estado()
        if (!estado.cameras.some((c) => c.name === 'Portaria')) {
          Object.assign(estado.cameras[0], { usa_integracao: true, integracao_status: envio('no_ar') })
          estado.cameras.push(cameraIntegracao(7, 'Portaria', 'com_falha'), cameraIntegracao(8, 'Saída de veículos', 'sem_comunicacao'))
        }
        await page.reload()
        await page.getByText('Integração:').first().waitFor()
      },
      destacar: [
        { por: 'css', nome: 'div.mb-3.flex.flex-wrap.items-center.gap-2.text-xs', numero: 'esquerda' },
        { por: 'css', nome: `${LINHA('Portaria')} >> nth=0`, numero: 'esquerda' },
      ],
    },
  ],
}
