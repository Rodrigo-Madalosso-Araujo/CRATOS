# CRATOS 1.10.0 — o que mudou em resposta ao parecer da STI (27/11/2026)

O parecer avaliou a **1.9.9** (commit `93a2e0a`) e concluiu **NÃO APTO**, com cinco condições (C1, C2, A1, A2, A3) e recomendações (M1 a M5, B1 a B6). A **1.10.0** é a versão especial de homologação: estas correções sobre a 1.9.9, mais três ajustes achados no teste ao vivo de 30/11/2026 (marcados como tais nos itens C2 e A2). Nada de convênio ou funcionalidade nova.

- **Pacote assinado pela Mozilla (AMO, distribuição não listada):** `cratos-1.10.0.xpi`, SHA-256 `b349e5526e5a8e97f159d91da9006079887160ac40cb3ec908ed1ccffff353eb`. O conteúdo confere arquivo por arquivo com o `src/` do commit. A única diferença é a pasta `META-INF/` da assinatura, além do `manifest.json` reformatado pela própria Mozilla, com o mesmo conteúdo JSON.
- **Diff do código distribuído (`src/`, o que vai no `.xpi`):** 18 arquivos, +603 / −157 linhas. Arquivo `diff-1.9.9-1.10.0-src.patch`, junto desta nota.
- **Testes:** 62 suítes / 1717 asserções, todas verdes (eram 57 / 1633). As cinco suítes novas e as asserções novas das suítes ajustadas **reprovam a 1.9.9** (`CRATOS_SRC=<src da 1.9.9>`). Lista em `testes/INVENTARIO.md`.
- **Scanners:** `addons-linter --self-hosted` 0 erros / 0 avisos / 0 notas (no `src/` e no `.xpi`); ESLint `no-unsanitized` sem achados.
- **Permissões e hosts:** iguais aos da 1.9.9. Nenhuma permissão nova, nenhum endereço novo. O único endereço que **saiu** é o do GitHub (atualização).

Os números de linha abaixo são da 1.10.0.

## Teste ao vivo (30/11/2026)

O autor rodou a 1.10.0 no PJe do TRT18, como extensão temporária, antes da assinatura, seguindo um roteiro só com os fluxos alterados. Os ajustes que esse teste motivou entraram no pacote enviado e estão descritos nos itens C2 e A2.

| Fluxo | Item do parecer | Resultado |
|---|---|---|
| Preferências: padrões desligados, sem botão de atualização | C1, A1, A2, M3, B4 | Conferido ao vivo |
| Baixa do SAB: para antes do "Confirmar"; aviso aos 10 minutos sem confirmação | C2 | Conferido ao vivo numa determinação real, sem confirmar. A confirmação em si (certidão, fechamento da aba, sequência da fila) ficou na bateria, por falta de determinação que pudesse ser de fato interrompida |
| Inclusão do SAB: aviso do movimento 11382 | M3 | Conferido ao vivo |
| INFOJUD: para antes do "Enviar"; com a Preferência ligada, envia como antes | A1 | Conferido ao vivo (as duas situações) |
| SNIPER: para antes de "Iniciar investigação"; a certidão diz quem iniciou | A1 | Conferido ao vivo |
| Juntada: resumo antes da minuta, visibilidade sem padrão, escolha guardada, resumo ao fim da fila | A2 | Conferido ao vivo |
| Lote "Coletar respostas SAB": confirmação, caixas, link, cancelar, processo deixado de fora | A2/J3 | Conferido ao vivo. A assinatura em sequência ficou na bateria, porque não havia minuta nova no dia testado |
| Preferências abertas não apagam a visibilidade guardada pelo painel | A2 | Conferido ao vivo |
| CANP/Signo: token só da chave `AUTH_TOKEN`; sem sessão, pede o login | M1 | Conferido ao vivo (as duas situações) |
| Interruptor: desligado, nenhum script na página do convênio; religado, a inclusão funciona | M5 | Conferido ao vivo no RENAJUD. No e-CAC, o mecanismo é o mesmo e foi conferido só pela bateria |

**Conferido depois da assinatura (30/11/2026), com o pacote assinado instalado:**
- **C1:** em `about:addons`, "Procurar atualizações" responde "Nenhuma atualização encontrada". A versão é 1.10.0.
- **Novidades:** o cartão da 1.10.0 aparece com os seus itens.
- **A2:** em Preferências → Juntada, a visibilidade às partes aparece sem nada marcado, e "Ao terminar os convênios" está em "Não mostrar sozinho". A remoção da chave antiga na atualização é coberta também pela bateria (`teste-juntada-resumo.js`, migração).


---

## Condições para homologar

### C1 — Atualização automática pelo repositório pessoal → DESLIGADA
- `src/manifest.json`: **sem `update_url`**. O Firefox não procura versão nova sozinho.
- `src/background.js:318`: `ENDERECO_ATUALIZACAO = null` e `LINK_RELEASE = null`. As mensagens `verificar_atualizacao` e `instalar_atualizacao` **não são atendidas**. A estrutura fica no código, desligada, aguardando o repositório oficial (a ser pedido no Jira do CSJT). Fora de comentários, `src/` não tem nenhum endereço do GitHub.
- `src/opcoes/opcoes.js:350`: o cartão "Sobre" perdeu o botão "Procurar atualização" e diz que as versões são homologadas e distribuídas pela STI.
- Nenhuma entrada nova no `updates.json`.
- **A combinar com a STI:** como a 1.10.0 chega a quem já está na 1.9.x. Uma opção é ela ser a **última** entrada do `updates.json` atual: como não tem `update_url`, as máquinas que a receberem param de consultar o GitHub. A outra é a reinstalação manual.
- Teste: `teste-primeiros-passos.js` (seção 4a).

### C2 — A baixa do SAB confirmava a interrupção sozinha → o "Confirmar" é do servidor
- `src/conteudo/sab.js:173` (`executarBaixaAutomatica`): o CRATOS clica em "Interromper", preenche a justificativa e **para**, com uma faixa pedindo que o servidor confira e clique em **Confirmar** (l. 213). Não existe mais `btnConfirmar.click()`.
- Depois do clique do servidor, o CRATOS monitora a mudança de situação por até 10 minutos. O marco contra repetição nasce só quando a interrupção aparece no SAB (l. 258), e então a certidão é gerada ("procedi à interrupção", em nome do servidor).
- Sem mudança em 10 minutos, o CRATOS para e diz que, se ninguém confirmou, nada foi interrompido.
- **Achado no teste ao vivo (30/11/2026), corrigido nesta versão.** O defeito vinha das versões anteriores. Para saber que a interrupção foi confirmada, o CRATOS compara a situação da determinação com a lida antes de clicar em "Interromper". Até aqui, se essa primeira leitura falhasse, a referência ficava vazia e a primeira leitura boa do monitoramento contava como "mudou": sairia certidão de baixa sem interrupção nenhuma. Agora o CRATOS tenta a leitura até 3 vezes; se não conseguir, **para antes de clicar em "Interromper"** e avisa que nada foi feito e que a baixa é à mão (l. 182-199).
- Teste: `teste-sab-baixa-assistida.js` (novo, 15 asserções). As 5 asserções do achado de 30/11 reprovam também a 1.10.0 de 27/11.
- **Teste ao vivo (30/11):** a parada antes do "Confirmar" e a faixa foram conferidas numa determinação real. A confirmação (certidão, fechamento da aba e sequência da fila) não foi exercitada ao vivo, por falta de determinação que pudesse de fato ser interrompida, e ficou coberta pela bateria.

### A1 — INFOJUD incluía e enviava sozinho → o envio passa a ser opcional e vem DESLIGADO
- `src/modulos/infojud.js:185`: nova Preferência **"Enviar os pedidos automaticamente"**, `padrao: { ativo: false }`.
- `src/conteudo/ecac-infojud.js:1128`: o único clique em "Enviar" fica atrás dessa Preferência. Desligada (padrão), o CRATOS monta os pedidos e **para** (l. 268, `aguardarEnvioDaPessoa`). O servidor confere e clica em Enviar, e o CRATOS segue para o próximo lote ou a próxima parte, como seguia antes.
- **Precedente:** o envio automático vem da extensão **InfoJOB**, aprovada pela CSI para uso no Tribunal (**Solicitação 29898**, encerrada em 16/07/2026, versão 2.2.4). O InfoJOB inclui e envia os pedidos sozinho, inclusive em lote de vários processos a partir de planilha (`content/content.js`, l. 102-186 e 1072-1076, conferido na 2.2.5). No CRATOS esse comportamento deixa de ser padrão e só vale por escolha expressa do usuário.
- **SNIPER, com o mesmo tratamento, embora o parecer não o tenha apontado:** `src/modulos/sniper.js:162` cria a Preferência **"Iniciar a investigação automaticamente"**, desligada de fábrica. Em `src/conteudo/sniper.js:187`, o CRATOS prepara processo, partes e fontes e **para** antes de "Iniciar investigação". A certidão diz quem iniciou: o servidor, ou o CRATOS por configuração dele (l. 974).
- Testes: `teste-infojud-envio.js` (novo) e `teste-sniper.js` (seção 10).

### A2 — Juntada automática e visibilidade dos anexos sigilosos aos dois polos por padrão
- `src/modulos/juntada.js:24`: "Ao terminar os convênios" passa a ter padrão **"não"**. Mesmo ligada, a opção só faz o **resumo** aparecer sozinho.
- `src/modulos/juntada.js:38`: a visibilidade às partes **não tem padrão de fábrica** (`padrao: null`). A chave antiga (`visibilidadePartes`, com os dois polos marcados de saída) deixa de ser lida e é **apagada na atualização** (`src/background.js:1893`). Assim, cada servidor escolhe de novo e nenhuma visibilidade em vigor vem de padrão.
- `src/conteudo/painel.js:2453` (`resumoDaJuntada`) e `:2605` (`acaoJuntar`): **antes de criar a minuta**, um resumo mostra o tipo do documento, os anexos (todos sigilosos) e a visibilidade.
  - Sem escolha salva, nenhuma visibilidade vem marcada e "Criar minuta" fica travado.
  - "Cancelar" não cria nada no processo.
  - **Nada é criado sem o clique em "Criar minuta".**
- `src/conteudo/painel.js:2391`: a visibilidade aplicada é **só** a que o servidor confirmou no resumo. Nunca é lida direto de uma Preferência.
- Lote "Coletar respostas SAB" (`painel.js:1053` e `:1133`): **confirmação única** antes de qualquer minuta, com a lista de processos, o tipo de documento e a visibilidade. Isso também responde ao J3: o lote é declarado e confirmado.
- **Melhorias achadas no teste ao vivo (30/11/2026), na mesma linha do A2/J3:**
  - Na confirmação do lote, cada processo tem a sua **caixa de marcar** (já marcada) e o número vira **link para o processo no PJe** (nova aba). O servidor pode abrir o processo, conferir a ordem no SISBAJUD e deixar de fora o processo que não deve receber juntada agora. O desmarcado é pulado **por inteiro**: sem minuta, sem GIGS e sem marca de "juntado", e volta na próxima coleta daquele dia. O relatório final o lista como "deixado de fora por escolha do servidor" (`painel.js:1072` e `:1149`).
  - Na **assinatura assistida** (que só abre as minutas; quem assina é o servidor), **fechar a janela** de uma minuta passa a seguir para a próxima, sem travar a fila. Antes de seguir, uma última leitura separa "assinou e fechou" de "fechou sem assinar", e o resumo final aponta as minutas que ficaram no processo sem assinatura. Se o Firefox barrar a janela, o painel oferece o botão "Abrir a minuta" (`painel.js:1226`).
  - Teste: `teste-sab-respostas.js` (+11 asserções, que reprovam também a 1.10.0 de 27/11).
- **Defeito achado na revisão do teste ao vivo (30/11/2026), corrigido:** a visibilidade guardada pelo painel podia ser apagada por uma aba de Preferências aberta antes dela. A tela de Preferências grava o formulário inteiro ao salvar, e a aba antiga mostrava a visibilidade vazia. Agora a aba aberta acompanha a escolha feita no painel (`src/opcoes/opcoes.js:310`), e, ao salvar, uma escolha sem nada marcado não apaga a guardada (l. 625 em diante). Continua sem padrão de fábrica: se nada foi escolhido em lugar nenhum, nada é gravado. Teste: `teste-opcoes-escolha.js` (novo, 8 asserções; reprova a versão anterior).
- Testes: `teste-juntada-resumo.js` (novo), `teste-sab-respostas.js` e `teste-juntada-anexos.js`.

**Esclarecimento sobre o sigilo.** O parecer trata a visibilidade às partes como "publicar o que nasceu sigiloso". São dois institutos diferentes: o **segredo de justiça do processo** e o **sigilo de um documento** dentro de um processo público (Res. CSJT 185/2017, art. 22).
- O sigilo do documento o protege de **terceiros**, não das partes.
- A própria LC 105/2001, art. 3º, determina que as informações bancárias requisitadas pelo Judiciário sejam prestadas "preservado o seu caráter sigiloso mediante acesso restrito às partes".
- No PJe, o sigilo de documento oculta o documento de todos, inclusive da parte contrária. A tela de visibilidade é o meio de devolver o acesso a quem a lei garante.
- Dar visibilidade aos dois polos é a prática das unidades. Por isso a 1.10.0 a **recomenda** na pergunta, sem a aplicar por padrão.
- A minuta, além disso, não é ato: a visibilidade só produz efeito com a assinatura, que é sempre do servidor.

### A3 — Alcance declarado
- A nova justificativa declara **todos** os sistemas, com o que o CRATOS faz em cada um (consulta × ato) e quem dá o último clique (tabela abaixo). Também anuncia os hosts que virão em versões futuras: SERP-JUD e RECEITAJUD.
- **TRTs:** o manifest mantém o PJe dos 24 TRTs. O CRATOS só funciona onde o servidor tem sessão aberta no PJe daquele tribunal. O CSJT autorizou o TRT18 a distribuir a extensão diretamente aos demais tribunais, com a formalização entre eles. O Diretor da SPDTI, Murilo de Barros Carneiro, apresentará essa orientação por escrito.
- **Autorização de cada convênio:** a extensão não cria acesso. Ela age na sessão que o servidor credenciado já abriu e reproduz os cliques que ele faria. Senha, certificado e termos de uso continuam com o servidor, salvo a exceção do CCS (M2).

| Sistema | Host | Natureza | O que o CRATOS faz | Último clique |
|---|---|---|---|---|
| PJe (24 TRTs) | `pje.trtN.jus.br` | — | captura o processo; lança o movimento 11382 (SAB); prepara a minuta da certidão | servidor: "Criar minuta" e assinatura |
| INFOJUD | `*.receita.fazenda.gov.br` | consulta | monta os pedidos | servidor ("Enviar"), salvo Preferência |
| SAB/SISBAJUD — inclusão | PJe (`/sab`) | ato | lança o movimento 11382; abre a minuta e preenche valor e opções | servidor (autorização no SAB) |
| SAB/SISBAJUD — baixa | PJe (`/sab`) | ato | "Interromper" + justificativa | servidor ("Confirmar") |
| RENAJUD | `renajud.pdpj.jus.br` | ato | prepara a restrição ou a retirada | servidor |
| CNIB | `indisponibilidade.onr.org.br` | ato | prepara a ordem | servidor (envio e assinatura) |
| SerasaJUD | `serasa-judicial.serasaexperian.com.br` | ato | preenche e abre o diálogo de inclusão/baixa | servidor |
| CENSEC/CEP | `*.censec.org.br` | consulta | busca os atos e emite a certidão | CRATOS (consulta) |
| CANP (Signo/CNB-SP), dentro do CENSEC | `www.signo.org.br`, `backend.signo.org.br` | consulta | lê os atos pela API do próprio app, com o login do servidor | CRATOS (consulta); login do servidor |
| CCS (Banco Central) | `www3.bcb.gov.br` | consulta | preenche a requisição; depois, marca o detalhamento | servidor (aceite do Termo + "Requisitar Consulta"; envio do detalhamento), salvo Preferências desligadas de fábrica (M2) |
| SNIPER | `sniper.pdpj.jus.br` | consulta | prepara processo, partes e fontes | servidor ("Iniciar investigação"), salvo Preferência |
| PREVJUD | `previdenciario.pdpj.jus.br` | consulta | solicita o Dossiê Previdenciário (nunca o Dossiê Médico) e baixa os PDFs do INSS | CRATOS (consulta); login do servidor |

---

## Recomendações

| Item | Situação na 1.10.0 |
|---|---|
| **M1** token de sessão | **Acatado.** O README diz o que acontece: o CRATOS reutiliza, dentro da própria página, o token da sessão já aberta, sem copiá-lo para fora (a própria STI confirmou que o token não sai da página). No Signo, deixou de varrer o armazenamento e lê **só a chave do app**, `AUTH_TOKEN` (`src/conteudo/signo-api.js:67`), conferida ao vivo em 27/11. O cabeçalho enviado pelo app continua como fonte principal. Teste: `teste-canp.js`. |
| **M2** CCS: aceite do Termo e envio automáticos | Continuam **desligados de fábrica**, como o parecer reconheceu. A opção de aceitar o Termo automaticamente será levada à validação da **SGJ e da Corregedoria**. Até lá, é exceção declarada, registrada na certidão quando ligada. |
| **M3** movimento, etiqueta e GIGS | O movimento **11382** é o que leva o processo ao SAB, o lançamento que o servidor faria à mão. Ao marcar o SAB na inclusão, o painel passa a dizer isso (`painel.js:2823`). Chip e atividades do GIGS já vinham desligados de fábrica; o **chip do CCS**, único ligado, passa a vir **desligado** (`src/modulos/ccs.js:55` e `:237`). |
| **M4** PDFs na pasta Downloads | **Não acatado.** O CRATOS reproduz o comportamento padrão dos próprios convênios, que salvam os documentos na pasta de downloads do navegador. Quem decide o destino desses arquivos é o servidor, como no uso manual dos sistemas. Eles servem para refazer a juntada se o servidor desistir dela e para controles internos da unidade. A guarda de arquivos na estação de trabalho e a eventual sincronização seguem a política geral de segurança do Tribunal para qualquer download. As certidões geradas pelo CRATOS substituem o que o servidor salvaria ou imprimiria à mão. |
| **M5** grampos | **Acatado.** Cinco grampos (e-CAC, RENAJUD, SerasaJUD, SNIPER, Signo) entravam em todo carregamento, **mesmo com o CRATOS desligado no interruptor**. Agora só entram com a extensão ligada, e entram na hora em que ela é ligada, sem recarregar (`src/comum/storage.js:49`, `Store.quandoLigada`). CENSEC e PREVJUD já eram assim. O manual orienta: se um sistema parar de funcionar, desligue o CRATOS no interruptor e recarregue a página. Teste: `teste-homologacao-1-10-0.js`. |
| **B1** Manifest V2 | Migração para o MV3 em avaliação. O Firefox mantém o MV2. |
| **B2** lockfile | **Acatado.** `package-lock.json` versionado (jsdom 30.1.3). |
| **B3** arquivos grandes | A divisão entra em estudo depois da reformulação visual e da adaptação para leitor de tela (2.0). Não foi feita agora para manter o diff desta versão pequeno. |
| **B4** `console.log` em produção | **Acatado.** `console.log`/`console.debug` só escrevem com a nova Preferência "Diagnóstico → Registrar mensagens detalhadas", desligada de fábrica (`src/comum/storage.js:124`; Preferência em `src/comum/novidades.js:149`). Avisos e erros continuam. |
| **B5** licença e contato | Será acatado depois de definidos o contato e o e-mail próprios para isso. |
| **B6** CENSEC e captcha | Em análise. |

## Manual e documentação
- O manual dentro da extensão (`src/manual/manual.html`) foi regerado do texto único (`manual/conteudo.js`) com as mudanças acima. Há uma seção nova, 6.12 "Diagnóstico".
- O README e `distribuicao/LEIA-ME.md` foram atualizados.
