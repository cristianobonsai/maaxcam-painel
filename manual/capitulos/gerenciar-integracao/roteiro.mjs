// roteiro.mjs - capitulo "Gerenciar: Integração" (9 passos): a integracao com a Carbigdata, nos modos Interno e Externo.
// Camera "Entrada". Codigos, senhas, IPs e enderecos sao inventados. O nome do parceiro pode aparecer aqui porque a aba se chama assim.

const CARD = (titulo) => `section:has(h2:has-text("${titulo}"))`
const ROLAGEM = (page) => page.locator('div.h-screen.overflow-y-auto').first()   // a area que rola na tela da camera

async function abrirIntegracao({ page, loc }) {
  await (await loc({ papel: 'button', nome: 'Integração' })).click()
  await page.getByText('Detecção de Veículos').first().waitFor()
}

export default {
  id: 'gerenciar-integracao',
  titulo: 'Gerenciar: Integração',
  passos: [
    {
      id: 'ativar', titulo: 'Ativar a integração', contexto: 'logado', ir: '/painel/cameras/MAADEMO1/seguranca',
      legenda: 'Ligue a chave para ativar a integração, escolha o tipo de reconhecimento e informe as credenciais.',
      acao: async ({ page, loc, mock }) => {
        Object.assign(mock.estado().cameras[0], { usa_integracao: true })
        await page.reload()
        await abrirIntegracao({ page, loc })
      },
      destacar: [
        { por: 'css', nome: 'button[role="switch"]', numero: 'esquerda' },
        { por: 'css', nome: 'div.inline-flex.rounded-md.border >> nth=0', numero: 'direita' },
        { por: 'css', nome: CARD('Credenciais Carbigdata'), numero: 'esquerda' },
      ],
    },
    {
      id: 'sftp', titulo: 'Conexão SFTP (modo Interno)', contexto: 'logado',
      legenda: 'No modo Interno, copie o endereço, o usuário e a senha SFTP para o menu de FTP da câmera.',
      acao: async ({ page }) => {
        await page.locator(CARD('Conexão SFTP')).scrollIntoViewIfNeeded()
        await ROLAGEM(page).evaluate((el) => el.scrollBy(0, 80))
      },
      destacar: [
        { por: 'css', nome: CARD('Conexão SFTP'), numero: 'esquerda' },
      ],
    },
    {
      id: 'janela-status', titulo: 'Janela de envio e status', contexto: 'logado',
      legenda: 'Defina em que horário a câmera envia (24 horas, comercial ou manual) e acompanhe o último envio.',
      acao: async ({ page }) => {
        await page.locator(CARD('Status')).scrollIntoViewIfNeeded()
      },
      destacar: [
        { por: 'css', nome: CARD('Janela de envio'), numero: 'esquerda' },
        { por: 'css', nome: CARD('Status'), numero: 'esquerda' },
      ],
    },
    {
      id: 'externo-webhook', titulo: 'Modo Externo: modelo e webhook', contexto: 'logado',
      legenda: 'No modo Externo a câmera envia por webhook: escolha o modelo, salve e copie os campos para o menu de eventos.',
      acao: async ({ page, loc }) => {
        await ROLAGEM(page).evaluate((el) => { el.scrollTop = 0 })
        await page.getByRole('button', { name: /^Externo/ }).click()
        await page.getByText('Modelo de câmera homologado').first().waitFor()
        await page.locator(CARD('Webhook')).scrollIntoViewIfNeeded()
        await ROLAGEM(page).evaluate((el) => el.scrollBy(0, 110))
      },
      destacar: [
        { por: 'css', nome: CARD('Modelo de câmera homologado'), numero: 'esquerda' },
        { por: 'css', nome: CARD('Webhook'), numero: 'esquerda' },
      ],
    },
    {
      id: 'externo-intelbras', titulo: 'Modo Externo: câmera Intelbras', contexto: 'logado',
      legenda: 'Na Intelbras VIP 94180 o painel mostra um endereço só, para colar no Servidor da plataforma da câmera.',
      acao: async ({ page }) => {
        await page.locator(`${CARD('Modelo de câmera homologado')} select`).selectOption('intelbras_vip94180_lpr_ia_ft')
        await page.getByText('Servidor da plataforma').first().waitFor()
        await page.locator(CARD('Webhook')).scrollIntoViewIfNeeded()
        await ROLAGEM(page).evaluate((el) => el.scrollBy(0, 110))
      },
      destacar: [
        { por: 'css', nome: CARD('Modelo de câmera homologado'), numero: 'esquerda' },
        { por: 'css', nome: CARD('Webhook'), numero: 'esquerda' },
      ],
    },
    {
      id: 'externo-5460', titulo: 'Modo Externo: câmera Intelbras VIP 5460', contexto: 'logado',
      legenda: 'Na Intelbras VIP 5460 são três campos, com os mesmos nomes da tela Notificação PUSH da câmera.',
      acao: async ({ page }) => {
        await page.locator(`${CARD('Modelo de câmera homologado')} select`).selectOption('intelbras_vip5460_lpr_ia')
        await page.getByText('Caminho Heartbeat').first().waitFor()
        await page.locator(CARD('Webhook')).scrollIntoViewIfNeeded()
        await ROLAGEM(page).evaluate((el) => el.scrollBy(0, 110))
      },
      destacar: [
        { por: 'css', nome: CARD('Modelo de câmera homologado'), numero: 'esquerda' },
        { por: 'css', nome: CARD('Webhook'), numero: 'esquerda' },
      ],
    },
    {
      id: 'externo-dahua', titulo: 'Modo Externo: câmera Dahua ITC431', contexto: 'logado',
      legenda: 'Na Dahua ITC431 você cola no painel o Dispositivo ID da câmera e copia o endereço do servidor para a tela da câmera.',
      acao: async ({ page }) => {
        await page.locator(`${CARD('Modelo de câmera homologado')} select`).selectOption('dahua_itc431_rw1f_irl8')
        await page.getByText('Dispositivo ID da câmera').first().waitFor()
        await page.locator('input[placeholder^="Ex.:"]').fill('a1b2c3d4-0000-4000-8000-0123456789ab')
        await page.locator(CARD('Webhook')).scrollIntoViewIfNeeded()
        await ROLAGEM(page).evaluate((el) => el.scrollBy(0, 110))
      },
      destacar: [
        { por: 'css', nome: CARD('Modelo de câmera homologado'), numero: 'esquerda' },
        { por: 'css', nome: CARD('Dispositivo ID da câmera'), numero: 'esquerda' },
        { por: 'css', nome: CARD('Webhook'), numero: 'esquerda' },
      ],
    },
    {
      id: 'externo-vinculo', titulo: 'Vínculo de segurança', contexto: 'logado',
      legenda: 'A chave fica presa à câmera física que a usou primeiro. Só reinicie o vínculo ao trocar o equipamento.',
      acao: async ({ page }) => {
        await page.locator(`${CARD('Modelo de câmera homologado')} select`).selectOption('hikvision_ids_tcm403bi')
        await page.locator(CARD('Vínculo de segurança')).scrollIntoViewIfNeeded()
        await page.getByText('Câmera vinculada').first().waitFor()
      },
      destacar: [
        { por: 'css', nome: CARD('Vínculo de segurança'), numero: 'esquerda' },
      ],
    },
    {
      id: 'externo-ftp', titulo: 'Modo Externo: envio por FTP', contexto: 'logado',
      legenda: 'Na Hikvision iDS-TCM403-BI você pode trocar o envio para FTP: salve e copie os quatro dados para o menu FTP da câmera.',
      acao: async ({ page }) => {
        await page.getByRole('button', { name: 'FTP', exact: true }).click()
        await page.locator('button:text-is("Salvar")').click()
        await page.getByText('Endereço do servidor').first().waitFor()
        await page.locator(CARD('Modelo de câmera homologado')).scrollIntoViewIfNeeded()
        await ROLAGEM(page).evaluate((el) => el.scrollBy(0, 220))
      },
      destacar: [
        { por: 'css', nome: CARD('Modelo de câmera homologado'), numero: 'esquerda' },
        { por: 'css', nome: CARD('Conexão FTP'), numero: 'esquerda' },
      ],
    },
  ],
}
