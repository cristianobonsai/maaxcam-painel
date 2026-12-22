# Gerenciar: Integração

A aba **Integração** liga a câmera à **Carbigdata**: a cada evento de detecção de veículo (a "linha virtual" da câmera), a câmera envia uma foto para a Carbigdata. Use esta aba **somente se você contratou o serviço com a Carbigdata**. É ela quem fornece o **Device ID** e a **chave de API** que você vai informar aqui. Outras integrações poderão aparecer nesta aba no futuro.

A aba só aparece em câmera marcada com **Integração** (no cadastro ou na aba **Editar**). Para abrir, clique em **Gerenciar** na câmera e depois em **Integração**. Nas imagens, os números vermelhos indicam onde você deve olhar ou clicar.

Quem usa esta aba: o **dono da conta** e os convidados com a permissão **Editar câmeras**, nas câmeras liberadas para eles (veja **Usuários: Convidados**). Para os outros convidados, a aba só mostra um aviso de falta de permissão.

## 1. Ativar e escolher o tipo

![Chave de ativação, tipo de reconhecimento e credenciais](img:gerenciar-integracao-01-ativar)

1. **Chave de ativação** (**1**): liga e desliga a integração desta câmera. A integração exige o plano **Pro** ou **Premium**: ao salvar com a chave ligada, uma câmera do plano **Básico** passa para o **Pro**, e a tela avisa antes. Desligar o envio não volta o plano sozinho: para voltar ao Básico, desligue e salve, desmarque **Integração** na aba **Editar** e troque o plano em **Câmeras**. Convidados precisam também da permissão **Trocar plano** para ativar em uma câmera Básico.
2. **Tipo de reconhecimento** (**2**): como as fotos chegam à Carbigdata.
   - **Interno (LiveByBit):** a câmera manda as fotos por **SFTP** para o LiveByBit, e o LiveByBit reenvia para a Carbigdata.
   - **Externo (Carbigdata):** a câmera envia a foto para o LiveByBit por **webhook** (ou, na Hikvision iDS-TCM403-BI, também por **FTP**, veja a seção 9), e o LiveByBit reenvia para a Carbigdata. Não usa SFTP.
3. **Credenciais** (**3**): escolha o ambiente, **Sandbox** (de testes) ou **Produção**, e preencha o **Device ID** e a **Chave de API** desse ambiente. O **Device ID** é o código do dispositivo que a Carbigdata entregou para esta câmera: ele tem **12 caracteres, sem espaços**, e deve ser copiado e colado inteiro. Se faltar ou sobrar algum caractere, ao clicar em **Salvar** a tela avisa que o código deve ter exatamente 12 caracteres, e nada é gravado. Dois selos mostram se cada ambiente está configurado. A chave fica guardada e não aparece de novo: para trocá-la, digite a nova (o botão **Mostrar** revela o que você está digitando). Valide as fotos em **Sandbox** antes de passar para **Produção**; o cadastro de produção é feito separadamente na Carbigdata, depois da validação.

No fim da tela, o botão **Salvar** grava tudo e mostra **Alterações salvas**. Ele só aparece para quem tem permissão de editar câmeras.

**Fotos sem desenhos:** em qualquer tipo e modelo, desligue na câmera o que desenha por cima da foto, como linhas de regra, quadros, trajetórias, a faixa preta com informações no topo e o recorte ampliado no canto. A Carbigdata pede as fotos sem essas marcações.

## 2. Modo Interno: conexão SFTP

![Dados de conexão SFTP para colar na câmera](img:gerenciar-integracao-02-sftp)

No modo Interno, o quadro **Conexão SFTP** (**1**) mostra o **Host / Porta**, o **Usuário** e a **Senha** da câmera. Eles são gerados sozinhos na primeira vez que você salva com a integração ativada. Copie cada um com o botão **Copiar** e cole no menu **Local → FTP** da câmera.

## 3. Janela de envio e status

![Janela de envio e status do último envio](img:gerenciar-integracao-03-janela-status)

- **Janela de envio** (**1**), no modo Interno: define em que horário a câmera envia as fotos. **24 horas**, **Comercial** (das 07:00 às 18:30) ou **Manual**, em que você escolhe o início e o fim. A barra mostra, em azul, o período escolhido sobre as 24 horas do dia. Fora da janela, as fotos não são enviadas.
- **Status** (**2**): mostra o **último envio** e o resultado: **OK**, **Erro**, **Ignorado** ou **Pulado (fora do horário)**. Em **Erro** e **Ignorado**, o motivo aparece escrito logo abaixo. **Ignorado** quer dizer que a câmera mandou um evento que não tinha o necessário para ser enviado.

Logo abaixo, o quadro **Capturas recebidas** lista as fotos mais recentes, com filtros **Todas**, **Enviadas**, **Erro** e **Fora do horário**. As fotos enviadas com sucesso são apagadas logo depois do envio, então essa lista costuma ficar vazia. As que deram erro ficam guardadas por cerca de 1 hora, para você conferir.

## 4. Modo Externo: câmeras Hikvision

![Modelo Hikvision e campos do webhook](img:gerenciar-integracao-04-externo-webhook)

O modo Externo funciona com cinco modelos já homologados:

- **Hikvision iDS-TCM403-BI** (explicado nesta seção);
- **Hikvision iDS-2CD7A26G0/P-IZHS** (explicado nesta seção);
- **Intelbras VIP 94180** (explicado na seção 5);
- **Intelbras VIP 5460** (explicado na seção 6);
- **Dahua ITC431-RW1F-IRL8** (explicado na seção 7).

Nas duas Hikvision, a configuração é feita no menu de eventos (webhook) da própria câmera:

1. **Modelo de câmera homologado** (**1**): escolha o modelo da sua câmera. Só aparecem os modelos já validados. Depois de escolher, clique em **Salvar** no fim da tela. Enquanto você não salva, um aviso amarelo abaixo da lista lembra que o modelo ainda não está ativo (vale para os cinco modelos).
2. **Webhook** (**2**): o painel mostra os campos com os **mesmos nomes** do menu da câmera: **Host IP Address/Domain Name**, **Host Port**, **Version** e **Host URL**. Copie cada um com o botão **Copiar** e cole no campo de mesmo nome. Os outros campos da câmera ficam assim: **Authentication Mode** = None, **Upload Binary Image** = habilitado e **Output Binary Image in BMP Format** = habilitado.

O endereço do webhook só aparece depois que você salva com o modo Externo ativado. Na **Hikvision iDS-TCM403-BI**, o quadro do modelo também pergunta **Como a câmera envia**: **HTTP (webhook)**, explicado aqui, ou **FTP**, explicado na seção 9.

## 5. Modo Externo: câmera Intelbras VIP 94180

![Endereço único para a câmera Intelbras](img:gerenciar-integracao-05-externo-intelbras)

Na Intelbras VIP 94180 os campos são diferentes dos explicados acima:

1. Em **Modelo de câmera homologado** (**1**), escolha a **Intelbras VIP 94180** e clique em **Salvar**.
2. No quadro **Webhook** (**2**), copie o endereço de **Servidor da plataforma**.
3. Na câmera, abra a tela **Servidor da plataforma**, cole o endereço inteiro, ligue **Ativar** e clique em **Aplicar**. O campo **Token** pode ficar vazio.
4. No envio de imagens da câmera, marque **Imagem original**. Não é preciso montar o conteúdo enviado (JSON); se você montar, siga o aviso que aparece abaixo do endereço no painel.
5. Confira na câmera o **fuso horário de Brasília** e deixe o ajuste automático de hora (**NTP**) ligado. Com a hora errada, a Carbigdata pode recusar o envio.
6. Se a câmera tiver a opção **Exibir regras e trajetórias** (em **Informações do Snapshot**), deixe desligada e clique em **Aplicar**.
7. Se a câmera tiver a área **Opção OSD**, esvazie o quadro (botão **Limpar**) e salve.
8. Se a câmera tiver a aba **Configuração do recorte**, desmarque **Ativar** na parte de sobreposição, em **Veículo motorizado**, e clique em **Aplicar**.

Só vão para a Carbigdata as leituras completas, com 7 letras e números, em que a câmera marca na foto onde leu. As demais aparecem no **Status** como **Ignorado**.

## 6. Modo Externo: câmera Intelbras VIP 5460

![Três campos para a câmera Intelbras VIP 5460](img:gerenciar-integracao-06-externo-5460)

1. Em **Modelo de câmera homologado** (**1**), escolha a **Intelbras VIP 5460** e clique em **Salvar**.
2. Na câmera, abra a tela **Notificação PUSH**, ligue **Ativar** e deixe **Autenticação** desligada.
3. No quadro **Webhook** (**2**), copie cada campo e cole no campo de mesmo nome da câmera: **Servidor da plataforma**, **Caminho dos dados** e **Caminho Heartbeat**. Os dois caminhos são iguais.
4. Em **Tipo de dados**, marque só **Info ANPR** e deixe as **Informações** marcadas. Na **Imagem**, marque só **Imagem original**.
5. Clique em **Aplicar**. Sem isso a câmera não grava a configuração.
6. Confira o **fuso horário de Brasília** e o ajuste automático de hora (**NTP**).
7. Na aba **Informações do Snapshot**, deixe **Exibir regras e trajetórias** desligado e clique em **Aplicar**. Ligado, as linhas e os quadros saem desenhados na foto enviada.
8. Na aba **Menu OSD**, em **Opção OSD**, clique em **Limpar** para deixar o quadro vazio e salve. Isso tira a faixa preta com informações no topo da foto.
9. Na aba **Configuração do recorte**, na parte de sobreposição, desmarque **Ativar** em **Veículo motorizado** e clique em **Aplicar**. Isso tira o recorte ampliado do canto superior esquerdo.

Como na outra Intelbras, só vão para a Carbigdata as leituras completas, com 7 letras e números, e com a posição na foto. As demais aparecem no **Status** como **Ignorado**.

## 7. Modo Externo: câmera Dahua ITC431-RW1F-IRL8

![Dispositivo ID e endereço do servidor para a câmera Dahua](img:gerenciar-integracao-07-externo-dahua)

Esta câmera envia sempre para o mesmo caminho, por isso o servidor a reconhece pelo **Dispositivo ID**, que você copia da própria câmera:

1. Em **Modelo de câmera homologado** (**1**), escolha a **Dahua ITC431-RW1F-IRL8** e clique em **Salvar**.
2. Na câmera, abra a tela de envio de eventos (a que tem **Servid plataf** e **Dispositivo ID**). Copie o **Dispositivo ID** e cole no quadro **Dispositivo ID da câmera** (**2**), no painel. Ele precisa ter pelo menos 16 caracteres e não pode ser o mesmo de outra câmera. Não compartilhe esse código. Clique em **Salvar**.
3. No quadro **Webhook** (**3**), copie o endereço de **Servid plataf** e cole no mesmo campo da câmera. Deixe **Autenticação** desligada.
4. Em **Função**, marque **ANPR**. Em **Carregar info**, marque **Tempo da cópia inst.** e a opção que começa com **Nº da**.
5. Em **Config imagem**, deixe só **Imagem original** e, em **Carregando info**, **Dados e Imagens**.
6. Ligue **Ativar** e clique em **Aplicar**. Sem isso a câmera não grava a configuração.
7. Ajuste o **fuso horário da câmera para Brasília (GMT-3)**. Com a hora em UTC, a captura chega 3 horas adiantada e a Carbigdata pode recusar o envio.
8. Desligue na câmera o **texto escrito sobre a foto** (data, local e outros textos), para a foto ir limpa.

Só vão para a Carbigdata as leituras completas, com 7 letras e números, e com a posição na foto. As demais aparecem no **Status** como **Ignorado**.

## 8. Vínculo de segurança

![Câmera vinculada e botão de reset](img:gerenciar-integracao-08-externo-vinculo)

No modo Externo, o **Vínculo de segurança** (**1**) prende a chave à câmera física que a usar primeiro, para que o mesmo cadastro não seja reaproveitado em outro endereço:

- Enquanto nenhuma foto chegou, aparece **Aguardando primeira captura**. O endereço de rede (MAC) da câmera é travado automaticamente na primeira detecção. Nas Intelbras, o que fica travado é o número do dispositivo configurado na câmera (**Nº do Dispositivo** ou **Dispositivo ID**), e o painel mostra **Dispositivo** no lugar de MAC.
- Na Dahua, o vínculo é o **Dispositivo ID** que você colou: aparece **Câmera identificada** e não há botão de reset. Para trocar o equipamento, altere o Dispositivo ID no quadro **Dispositivo ID da câmera** e salve.
- Depois, aparece **Câmera vinculada**, com o MAC (ou o Dispositivo) e o **endereço cadastrado** (o da aba **Localização**).
- Se você precisar **trocar o equipamento** (defeito, queima, manutenção), use **Resetar vínculo da câmera**. O painel mostra o endereço cadastrado e avisa que a nova câmera precisa ser instalada **exatamente nesse mesmo endereço**, senão as fotos serão enviadas para o lugar errado dentro da Carbigdata. Para confirmar, marque a caixa **Confirmo que a câmera será instalada neste mesmo endereço** e clique em **Confirmar reset**.

No envio por **FTP** não existe este quadro: o que identifica a câmera é o usuário, a senha e o IP fixo do local.

## 9. Modo Externo: envio por FTP (Hikvision iDS-TCM403-BI)

![Escolha do envio por FTP e dados de conexão](img:gerenciar-integracao-09-externo-ftp)

Use o FTP quando o canal de eventos da câmera precisa ficar livre para outro serviço. Ele exige **IP público fixo** no local, e a comunicação não é criptografada, como no webhook.

1. Antes de tudo, cadastre o IP fixo na aba **Segurança**, no quadro **Envio por FTP**. Sem ele o painel não deixa salvar.
2. Em **Modelo de câmera homologado** (**1**), escolha a **Hikvision iDS-TCM403-BI**, marque **FTP** em **Como a câmera envia** e clique em **Salvar**.
3. No quadro **Conexão FTP** (**2**), copie o **Endereço do servidor**, a **Porta**, o **Usuário** e a **Senha**. Eles são gerados no primeiro salvamento.
4. Na câmera, no menu **FTP**, ligue **Enable FTP**, escolha **Server Address Type: IP** e preencha os quatro dados.
5. Ligue **Not Upload Plate Close-up**, para ir só a foto do veículo.
6. Em **Name Rule**, inclua **Time**, **License Plate Number** e **License Plate Coordinate**. Sem os três a captura não é enviada, e o **Status** avisa.
7. Clique em **Save**.

Só vão para a Carbigdata as leituras completas, com 7 letras e números. As fotos não ficam armazenadas no LiveByBit.
