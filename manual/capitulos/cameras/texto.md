# Câmeras

Em **Câmeras** ficam todas as câmeras da sua conta. Aqui você encontra uma câmera, vê se ela está no ar, troca o plano, exclui e abre a tela de gerenciamento. Nas imagens, os números vermelhos indicam onde você deve olhar ou clicar.

## 1. A lista de câmeras

![Lista de câmeras com resumo, filtros e busca](img:cameras-01-lista)

1. **Resumo por plano:** quantas câmeras você tem em cada plano, por exemplo "Pro: 1 · Básico: 1".
2. **Filtros:** mostram só as câmeras que interessam. **Todas**; **No ar** (enviando imagem agora); **Ativa**; **Inativa**; **YouTube** (transmitindo para o YouTube); **Grupos** (as que fazem parte de um grupo); **Ociosa** (ativa, mas sem enviar imagem).
3. **Busca:** digite parte do nome (ou do código, do local, da marca ou do projeto) para achar uma câmera.
4. **Cada câmera é uma linha.** Ao lado do nome ficam os selos: **No ar**, **YouTube**, **Ativa** ou **Inativa**, **Grupo** (com o nome do grupo), o estado da **Integração** (se a câmera usa) e o **Plano** com o valor mensal (com o valor cheio riscado quando há desconto na sua conta). Abaixo do nome aparecem o código da câmera (começa com MAA), o local e o projeto, se você preencheu.
5. **Nova câmera:** cadastra uma câmera. O passo a passo está no capítulo **Primeiros passos**.

No alto da página ficam também o botão **Mapa**, que abre o mapa das câmeras, e o botão **Atualizar**, que recarrega a lista. Quando há mais câmeras do que cabem na tela, use **Por página** e os botões **Anterior** e **Próxima**.

Os botões à direita de cada linha:

- **Gerenciar:** abre a tela da câmera, com as abas explicadas nos próximos capítulos.
- **Excluir:** apaga a câmera (veja o item 3). Só aparece para quem tem permissão de cadastrar câmeras.
- **Iniciar relay** ou **Parar relay:** liga ou desliga a transmissão da câmera para o YouTube. Só aparece em câmera Pro ou Premium que já tem a URL do YouTube salva (veja o capítulo **Gerenciar: Editar e Transmissão**).

## 2. Trocar o plano de uma câmera

![Janela com os três planos](img:cameras-02-plano)

Clique no selo **Plano** da câmera. Abre uma janela que compara os três planos, cada um com o preço por câmera por mês e o que inclui:

- **Básico:** chave RTMP, chave HLS (M3U8) e chave pública ou privada.
- **Pro:** tudo do Básico, mais código iframe para colocar no seu site, fotos a cada 15 minutos, retransmissão para o YouTube e áudio personalizado no YouTube.
- **Premium:** tudo do Pro, mais a inserção em grupos de transmissão (grupo de até 7 câmeras no YouTube, com custo adicional de R$ 59,90 por grupo por mês).

O plano atual vem marcado (**1**). Para mudar, clique em **Trocar para...** no plano que você quer (**2**). Os recursos da câmera mudam conforme o plano: no Básico, por exemplo, o iframe e o YouTube aparecem com um cadeado. A troca ajusta o valor da sua próxima fatura.

Câmera marcada com **Integração** não volta para o **Básico**: o quadro mostra **Integração exige Pro**. Para voltar, desligue o envio na aba **Integração** e desmarque **Integração** na aba **Editar**.

Fique de olho no aviso amarelo (**3**): ao colocar uma câmera Premium em um grupo, a transmissão solo dela no YouTube é interrompida na hora.

## 3. Excluir uma câmera

![Aviso de confirmação para excluir a câmera](img:cameras-03-excluir)

Ao clicar em **Excluir**, o painel pede confirmação. Leia o aviso (**1**): a exclusão **não pode ser desfeita**. A câmera, a chave de transmissão e as configurações são removidas, e as transmissões e os iframes dessa câmera deixam de funcionar.

Para desistir, clique em **Cancelar** (**2**). Só o botão vermelho **Excluir definitivamente** apaga a câmera. Se você excluir por engano, será preciso cadastrar a câmera de novo, com uma chave nova, e configurar o equipamento outra vez.

## 4. Câmeras de integração

![Lista com o resumo da integração e o estado em cada câmera](img:cameras-04-integracao)

Quando alguma câmera está marcada com **Integração**, o alto da lista mostra o resumo (**1**): quantas estão **no ar**, **com falha** e **sem comunicação**. Clique em um deles para ver só essas câmeras; clique de novo para voltar.

Em cada linha (**2**), o selo diz como está o envio das capturas:

- **No ar:** uma captura foi aceita na última hora.
- **Com falha:** chegaram capturas na última hora, mas nenhuma foi aceita.
- **Sem capturas há X h:** nada chega há mais de 1 hora (pode ser só falta de movimento).
- **Sem comunicação:** nada chega há mais de 24 horas. Confira a câmera e a internet do local.
- **Aguardando a primeira captura:** ligada, mas ainda não chegou nada.
- **Fora do horário:** a captura chegou fora do horário configurado.
- **Integração desligada:** o envio está desligado na aba **Integração**.
