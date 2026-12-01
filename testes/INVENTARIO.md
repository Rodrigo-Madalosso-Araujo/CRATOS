# Inventário das suítes — o que cada uma trava

⛔ **Em 21/08/2026 as suítes foram perdidas.** Elas existiram, rodaram e ficaram
verdes na 1.0.7 (18 arquivos, 497 asserções), mas viviam dentro do contêiner da
sessão do Claude e nunca foram entregues como arquivo. O contêiner foi reciclado.

Sobreviveu **uma**: `teste-cnib.js`, na versão da 0.3.0 (331 linhas, 20
asserções — hoje seriam 28), porque foi salva à mão na Área de Trabalho.

> **Regra que nasceu disto:** teste novo se entrega como ARQUIVO, nesta pasta, na
> mesma resposta em que nasce. "Rodei aqui, tudo verde" não é entrega.

Este arquivo é a **especificação de reconstrução**. Cada suíte se reescreve
quando o módulo dela for tocado, e só vale se REPROVAR a versão anterior — o
método que travou todo bug real desta lista.

---

## Situação

### As que RODAM hoje no `dev-2.0` (01/12/2026 — 1.99.2.3: as sete correções da validação ao vivo): 75 suítes, 2151 asserções

>>> 1.99.2.3 (01/12): correções da validação ao vivo da 1.99.2.
    · nova `teste-1-99-2-3.js` (34) — reprova a 1.99.2.2: cortina na montagem do INFOJUD ("n de m"); a faixa sobe
      quando cobre botão da página; INFOJUD espera até 30 s pela tabela, para sem confirmação e confere o lote antes
      do Enviar (o meio envio de 01/12); sistema fora do ar (502/503/504, "service unavailable", "serviço
      indisponível") reconhecido na entrada da CNIB, RENAJUD, SerasaJud e CENSEC, sem confundir página longa que só
      cita o erro; RENAJUD fora do ar avisa o painel com ok:false, nunca certidão; lote SAB no singular e no plural;
      "Assinar em sequência" some ao começar e dá lugar a "Nova coleta"; a aba de anexar abre pelo window.open da
      página (com vínculo), sem `noopener`.
    · ajustada: `teste-sab-respostas.js` (textos no singular/plural em vez de "(s)"; o que trava é o mesmo).


>>> 1.99.2 (30/11): merge da `release-1.10.0` no `dev-2.0` (a 1.9.7 → 1.10.0 inteira) e o que ela trouxe no
    painel novo, pelo protótipo aprovado em 30/11 (consulta a usuários: Danilo Diniz, VT de Goiatuba).
    · nova `teste-painel-1-99-2.js` (46) — reprova a 1.99.1: convênios como chaves (role=switch), grade na Incluir e
      uma por linha na Baixar; "Reordenar" (lista com ▲▼, "Pronto", seleção preservada, ordem guardada, nota do
      INFOJUD, anúncio da posição); avisos abaixo da grade (movimento 11382, MaisPJE); resumo da juntada OCUPA O
      PAINEL e devolve como estava; lote SAB com "Buscar e conferir" e o motivo do botão travado; a VEZ DA PESSOA
      (sinal `orq_vez` só para o convênio que roda, sem dado de parte, botão que traz a aba, some ao avançar; fundo
      guarda só convênio/texto/aba; INFOJUD, SNIPER e SAB avisam e encerram); cortina na fase automática da baixa
      do SAB; axe-core sem violações em chaves, lista de ordem, resumo, lote e vez.
    · ajustadas ao formato novo (os ajustes não mudam o que travam): `teste-painel-abas.js` (setas no modo
      Reordenar), `teste-convenios-uso.js` (idem), `teste-homologacao-1-10-0.js` (M3: aviso abaixo da grade),
      `teste-juntada-resumo.js` (o resumo mora no painel, não no status), `teste-primeiros-passos.js` (aviso da vara
      abaixo da grade), `teste-sab-respostas.js` e `teste-leitura-pagina.js` (shadow DOM), `teste-nacionalizacao.js`
      (partes no formulário da aba Incluir), `teste-demo.js` ("Criar no processo" passa pelo resumo).
    · as suítes da 2.0 (16–17/11), que este inventário ainda não listava: `teste-painel-shadow.js` (17),
      `teste-painel-abas.js` (65), `teste-painel-situacao.js` (29), `teste-painel-leitor.js` (27),
      `teste-cortina.js` (29), `teste-demo.js` (28), `teste-painel-partes.js` (38), `teste-situacao.js` (36),
      `teste-historico.js` (33), `teste-tema.js` (23), `teste-marca.js` (22). Detalhe em `cratos/plano-2.0.md`.

### Na linha em uso (27/11/2026 — 1.10.0: versão de homologação, parecer da STI de 27/11; ajustes de 30/11): 62 suítes, 1717 asserções

>>> 1.10.0 (27/11): quatro suítes novas (todas reprovam a 1.9.9) e onze ajustadas. As asserções novas das
    ajustadas reprovam a 1.9.9; `teste-config-io.js` e `teste-cnib.js` só tiveram o harness ajustado (chave
    nova `visibilidade`; "Diagnóstico" ligado) e passam nas duas versões.
    · nova `teste-sab-baixa-assistida.js` (15) — C2: a baixa clica em "Interromper", preenche a justificativa e
      PARA; não clica em "Confirmar"; o marco nasce quando a situação muda; sem mudança em 10 min, para e diz que
      nada foi interrompido se ninguém confirmou. 30/11 (achado no teste ao vivo): se a leitura da situação de
      referência falha, tenta de novo; sem referência, para ANTES do "Interromper" (antes, a referência vazia
      fazia a 1ª leitura boa contar como "mudou" → certidão de baixa sem interrupção). As 5 asserções novas
      reprovam a 1.10.0 de 27/11.
    · nova `teste-infojud-envio.js` (9) — A1: Preferência "Enviar os pedidos automaticamente" desligada de
      fábrica; desligada, para antes do "Enviar" (faixa + overlay fora); ligada, envia; o único clique fica atrás
      da Preferência.
    · nova `teste-juntada-resumo.js` (12) — A2: resumo antes da minuta (tipo, anexos sigilosos, visibilidade);
      sem escolha, nada marcado e "Criar minuta" travado; Cancelar não cria; a visibilidade aplicada é a
      escolhida; escolha guardada vem marcada; juntada automática desligada; migração apaga a escolha antiga.
    · nova `teste-opcoes-escolha.js` (8, 30/11) — a aba de Preferências aberta acompanha a escolha que o painel
      guarda (visibilidade da juntada) e, ao salvar, escolha sem nada marcado NÃO apaga a guardada; sem escolha
      em lugar nenhum, nada é inventado. 3 asserções reprovam a versão anterior (as outras 5 guardam o resto).
    · nova `teste-homologacao-1-10-0.js` (17) — M5 (grampos só com o interruptor ligado, e entram ao ligar), M3
      (aviso do movimento 11382 ao marcar o SAB), B4 (logs detalhados só com "Diagnóstico"), B2 (lockfile).
    · `teste-sniper.js` (+6) — A1: início pela pessoa como padrão; certidão diz quem iniciou. As seções antigas
      exercitam o início automático (ligado na config do harness).
    · `teste-canp.js` (+2) — M1: só a chave `AUTH_TOKEN` (sessão e local), token cru; outra chave não é lida.
    · `teste-primeiros-passos.js` (4a reescrita) — C1: sem update_url, sem botão, sem leitura; estrutura desligada.
    · `teste-ccs-requisicao.js` — M3: chip do CCS desligado de fábrica.
    · `teste-sab-respostas.js` (+3) — A2/J3: confirmação única do lote; cancelar não cria nada.
      30/11 (teste ao vivo), +11 (reprovam a 1.10.0 de 27/11): na confirmação, caixa por processo (marcada) e
      número como link para o processo; desmarcado fica de fora por inteiro (sem minuta, GIGS nem marca de
      juntado) e aparece no relatório; assinatura assistida: fechar a janela segue para a próxima, "assinou e
      fechou" conta como assinada, janela barrada ganha o botão "Abrir a minuta".
    · `teste-juntada-anexos.js`, `teste-seguranca-html.js`, `teste-infojud-entrada-colheita.js`,
      `teste-config-io.js`, `teste-painel-refazer.js` — visibilidade sem padrão, resumo escapado, juntada
      automática desligada, chave nova `visibilidade`, marco da baixa do SAB após a confirmação da pessoa.
    · `teste-cnib.js` — o harness liga "Diagnóstico" (a suíte usa o log como evidência).

### Até a 1.9.9 (24/11/2026 — CENSEC com data final até ontem; para quando o formulário recusa um campo): 57 suítes, 1633 asserções

>>> 1.9.9 (24/11): uma suíte nova, que reprova a 1.9.8.
    · nova `teste-censec-ontem.js` (15): períodos prontos até ONTEM (N anos exatos; 29/02 e virada do ano);
      Personalizado recusa data final = hoje; "Digite uma data válida" embaixo de um campo → a busca para na hora,
      diz campo/valor/resposta e nada é buscado; fila de partes para na primeira recusa; Preferências com as datas
      lado a lado, max = ontem na data final e salvar recusando hoje.
    · `teste-censec-periodo.js`: "hoje" do teste passa a 24/11 (períodos até ontem); janela da conferência do campo
      de data alargada (comentário novo no opcoes.js).
    · periodo.js: o "agora" é reconhecido por getTime (não por instanceof Date) — vindo de outro contexto (vm,
      outra aba), o instanceof falhava e a conta usava o relógio da máquina.

### RODARAM na 1.9.8 (23/11/2026 — juntada em qualquer TRT, CENSEC com período/teto de 300/CANP, links no lote do SAB): 56 suítes, 1618 asserções

>>> 1.9.8 (23/11): três suítes novas, que reprovam a 1.9.7.
    · nova `teste-juntada-estrutura.js` (13): estrutura do documento lida dos `parametros` (TRT3 = 95; nenhum 62);
      escolha pelo título / única padrão / para antes da minuta; sem "Documento Diverso" para antes (sem 115/"80");
      número do processo com link no relatório do lote do SAB.
    · nova `teste-censec-periodo.js` (32): CratosPeriodo (10/5/3/2/1 ano, personalizado, dividir); período no estado
      e nas Preferências; CEP simulada com teto de 300 (79 atos; 700 → refinamento completo; 6.000 → parcial em 10
      buscas); busca que não sai com o período falha; partes ato a ato com andamento; certidão (período, livro
      "(Livro de Notas)", parcial nunca "foram encontrados 300", até 300 listados, "partes não obtidas", bloco CANP
      ok/falhou/desligada, negativa só sem nada e com São Paulo resolvido); pedido à CANP pelo storage.
    · nova `teste-canp.js` (18): grampo do Signo (token do app ou da sessão, central 8, período, paginação até 300,
      token não sai da página); login com certificado (escolhe o único, nunca clica em Entrar; dois = não escolhe);
      fluxo pedido → concluído → volta ao CENSEC; fundo e manifest.
    · alteradas: `teste-censec-partes.js` (certidão recebe as partes prontas; "partes não obtidas"), `teste-juntada-anexos.js`
      (sem reserva 115), `teste-sab-respostas.js` (PJe simulado responde `parametros`), `teste-nacionalizacao.js`
      (permissão do Signo).

>>> 1.9.7 (18/11): duas suítes novas, que reprovam a 1.9.6, e `teste-sniper.js` 100 → 105.
    · nova `teste-nacionalizacao.js` (37): manifest com os 24 TRTs um por um (sem curinga amplo; demais permissões
      iguais); `basePje` (só https://pje.trtN.jus.br, N de 1 a 24); partes no formato do TRT19 (ATIVO/PASSIVO/
      TERCEIROS, 35 terceiros entram; chave desconhecida usa o polo da parte; sem polo = "indefinido", entra);
      painel no TRT19 (terceiros e polo indefinido nascem desmarcados; aviso de polo); SAB abre no PJe do processo
      (TRT19, TRT3, guardado TRT10; sem PJe = erro, nunca TRT18); disponibilidade com controle no PJe da aba;
      X-XSRF-TOKEN em toda LEITURA do PJe (o TRT19 recusa GET sem ele: 400 "SJT-004") — captura, cálculo, SAB no
      fundo e na página, juntada; sem token, o 400 é falha da captura; token nunca no storage.
    · nova `teste-leitura-pagina.js` (22): o PJe simulado só aceita a chamada feita PELA PÁGINA (o fundo recebe
      400 SJT-004, como no TRT19 ao vivo); fetchPagina (fetch da página → content.fetch → o de sempre); captura
      lida pelo painel e mandada em bruto; "pje_ler" (só caminho do PJe; erro com status); lerNaAbaPje (recolhe e
      apaga; aba muda = erro claro); cálculo e SAB do fundo pela aba. `harness-painel.js` guarda os ouvintes de
      mensagem e aceita `fetchPagina` e `cookie`.
    · nova `teste-certidao-partes.js` (18): "em face de" na abertura (partes iguais) ou por linha (diferentes),
      nas famílias realizados e cancelamento (com nada a cancelar); item antigo sem partes sai como antes; nome
      escapado; demais famílias e título intactos; diário (corte por convênio, janela de 6 h do despacho, partes
      informadas pelo SNIPER mandam); despacho registrado antes do módulo.
    · `teste-sniper.js`: harness com o mat-select "Pessoa Pesquisada" (estrutura lida em 18/11) e POST com as
      pessoas marcadas; bloco 9 (só a parte marcada no CRATOS; "Desmarcar todas" nunca clicada; nenhuma marcada
      na lista = não inicia; opção que não desmarca = não inicia; doc_partes divergente = certidão do que o SNIPER
      recebeu + aviso; módulo recusa sem parte com documento). Padrão do harness: as duas partes marcadas no painel.
    · `teste-disponibilidade.js`: o controle virou função da base (`medir(id, base)`); asserções iguais.

>>> 1.9.4 (13/11, 2ª leva): nova `teste-convenios-uso.js` (33), que reprova a 1.9.3. Regra (SAB só nos TRTs 3, 10 e 18,
    mesmo com o config "ligado"; tribunal desconhecido não esconde; nada salvo = tudo ligado), o bloco das Preferências
    (1º, logo depois do registro; carregado no PJe, Preferências e Primeiros passos), exportar/importar, painel
    (botões de coleta, disponibilidade, fila de inclusão e baixa, lote, TRT5 sem SAB, ▲▼ com o vizinho visível,
    tudo desligado), Preferências (seção acinzentada e editável, SAB escondido no TRT5) e Primeiros passos
    ("desligado" em vez de "pendente"). `harness-painel.js` carrega `convenios-uso.js` e aceita `url`.

>>> 1.9.6 (13/11): `teste-sab-respostas.js` 86 → 89 — tipo achado no catálogo (lista do processo sem ele; o ATIVO),
    duplicidade por data E hora (manhã × tarde), juntada que falha não aparece como "juntado". Reprova a 1.9.5.

>>> 1.9.5 (13/11): `teste-sab-respostas.js` 84 → 86 — transferência ENVIADA (desdobramento) é juntável e aparece como
    "transf. enviada" com valor; bloqueio sem resposta e NAO_ENVIADA ficam fora.

>>> 1.9.4 (13/11): nova `teste-sab-respostas.js` (84), que reprova a 1.9.3 (não há `comum/sab-leitura.js`).
    Puras: datas de Brasília (com e sem fuso), dia útil anterior, escolha da baixa (nenhuma/uma/várias/escolhida
    inativa), seletor da coleta (MINUTA fora, pré-marcação), índice dos autos (protocolo no título; "Sisbajud
    (transferência)" sem protocolo = possível duplicidade; inativo não conta), modelo (valores do SAB), certidão
    em blocos (aguardando = "—", não obtido = falha técnica, "verificar a garantia do juízo", nunca "juízo
    garantido"). Cliente: paginação, COM_TRANSFERENCIAS, só GET, nunca /transicoes, recusa não-PDF, filtro do SAB
    ignorado não deixa entrar outro processo. Fundo: uma certidão por grupo, fecho conforme os anexos,
    marcarJuntados só do grupo, Cofre.remover, travessão/aspas/reticências em WinAnsi. Módulo: baixa com duas
    ativas não abre nada sem escolha. Painel (jsdom, fetch falso): Coletar SAB (seletor, anexos sem duplicidade),
    escolha da baixa (nada pré-marcado, fila parada até escolher), lote (aguardando fora, rascunho pulado,
    encerrada antes do dia nem lida, minuta "Sisbajud (transferência)" no processo certo, GIGS só na obrigação
    realizada, nunca assinatura). `harness-painel.js` passa a carregar `sab-leitura.js` e aceitar `fetch`.

>>> 1.9.3 (11/11): `teste-sniper.js` 87 → 95 — chaves "Juntar os processos" e "Juntar o grafo" (ligadas de fábrica, chegam ao
    estado; desligadas: nenhuma aba aberta, "não incluído(s), por configuração" no relatório, na certidão e nos blocos,
    sem páginas de grafo; chaves independentes).

>>> 1.9.3 (10/11, 2ª leva): novas `teste-config-io.js` (31) e `teste-painel-refazer.js` (31), que reprovam a 1.9.2.
    config-io: exportar só o schema (valor efetivo), recusas inteiras (tamanho, não-JSON, marca, versão, campo extra,
    profundidade), descartes item a item (desconhecido, tipo, opções, texto longo, marcação, "../"), ida e volta,
    lotação mantida, e a tela (diferenças antes do Aplicar). refazer: fim da fila, um por convênio, ato com marco
    bloqueado (mesmo com o botão forçado), marco velho/alheio não bloqueia, consulta com marco avisa, trava da CNIB,
    diário "substituído", estado zerado, aba fechada, e o marco antes do clique em cada convênio.
    `teste-sniper-grafo.js` 36 → 45 (relatório desenhado: quebra com cabeçalho repetido, selos, rodapé paginado,
    pdfDesenhado com reserva em texto, qpdf/pdftotext). `teste-sniper.js` 81 → 87 (blocos, selos, sem ID de bloqueio,
    certidão em texto, marco do SNIPER).

>>> 1.9.3 (10/11): nova `teste-sniper-grafo.js` (36), que reprova a 1.9.2. Trava o modelo do grafo (componentes na
    ordem das partes, só vizinhos diretos, nó "*" fora, tom claro/escuro, fichas só de terceiros com data de entrada,
    parte sem ligação), a falha ("não pôde ser obtido", nunca grafo parcial), o desenho em camadas, as páginas (WinAnsi,
    parênteses escapados, ficha longa continua) e o fundo (páginas depois do texto; PDF passa no qpdf; texto legível no
    pdftotext). `teste-sniper.js` 70 → 81: harness com a aba "Grafo" (lida, já carregada, faltando /grafo/node, /partes/
    com erro) e a certidão sem a aba ("não pôde ser obtido").

>>> 1.9.3 (05/11): nova `teste-manual.js` (18), que reprova a 1.9.2. Trava o manual em HTML no pacote (estático, sem
    script, sem recurso externo, versão do manifesto), uma âncora #cfg-<nome> por convênio do Registro, a mensagem
    "abrir_manual" (âncora válida na URL; qualquer outra coisa descartada), o botão nas Preferências e nos Primeiros
    passos, o "?" por convênio e o HTML gerado do texto único (manual/conteudo.js). `teste-primeiros-passos.js`: a
    asserção da versão passa a aceitar 1.9.2 ou mais nova.

### Antes (26/10/2026 — 1.9.2 final: + CCS em branco com as duas causas): 44 suítes, 1197 asserções

>>> 1.9.2 (26/10, 14:53): `teste-ccs-entrada.js` 23 → 24. Em branco duas vezes, a mensagem cobre a instabilidade
    do BCB (abrir à mão; se vier em branco, tentar mais tarde) além do cookie, e traz `[tela: …]` sem parâmetros.
    Reprova a 1.9.1.

### Antes (26/10/2026 — 1.9.2: + padrão do INFOJUD + "Procurar atualização"): 44 suítes, 1196 asserções

>>> 1.9.2 (26/10, fim da tarde): `teste-primeiros-passos.js` 40 → 48. Cobre:
    - o padrão pós-instalação do INFOJUD (o do Rodrigo);
    - a config efetiva (sem Preferências salvas, roda com o padrão);
    - o botão "Procurar atualização": lê o updates.json, compara, descarta link fora do repositório; "Instalar agora"
      só abre a release do CRATOS; não usa a requestUpdateCheck, que o Firefox não tem.

### Antes (26/10/2026 — 1.9.2 + órgãos do RENAJUD dos 24 TRTs embutidos): 44 suítes, 1188 asserções

>>> 1.9.2 (26/10, tarde): `teste-primeiros-passos.js` 34 → 40. Cobre:
    - a lista embutida (24 TRTs, só nomes);
    - Preferências: no automático, a lista do TRT do endereço do PJe; trocar o tribunal troca a lista; "Perguntar de novo"
      limpa órgão e magistrado;
    - Primeiros passos: órgão escolhido na lista e salvo.

### Antes (26/10/2026 — 1.9.2: Primeiros passos + listas lidas das telas): 44 suítes, 1182 asserções

>>> 1.9.2 (26/10): nova `teste-primeiros-passos.js` (34), com nomes fictícios e o formato do recon do RENAJUD. Trava:
    - INFOJUD: varas lidas da tela (código sem espaços, sem "Selecione") e o "Ler as varas" (lê, avisa, fecha; pedido de
      10 min; só no e-CAC);
    - limpeza mantém as listas;
    - RENAJUD: tribunal pelo host; grampo só GET de órgãos/magistrados; só NOMES e só com tarefa; órgão aprendido na
      primeira inclusão;
    - Preferências: lista lida com data; escolha fora da lista avisada; "Automático"; notas; botões; refresh ao vivo;
    - Primeiros passos: só na instalação; situação; salva mesclando; pasta para todos; nada abre sozinho;
    - painel: aviso de INFOJUD sem vara.
    Reprova a 1.9.1. `teste-novidades.js` 18 → 19 (cartão dobrado; a janela da regex do onInstalled foi alargada).

### Antes (26/10/2026 — 1.9.1: CCS + teste da atualização automática): 43 suítes, 1147 asserções

>>> 1.9.1 (26/10): `teste-ccs-entrada.js` 20 → 23 (a tabela abaixo dizia 19, defasada): a tela desconhecida vem
    identificada pela estrutura (caminho, título, cabeçalho, tamanho), sem números; a página praticamente vazia
    dá "o CCS não está gerando a resposta agora", sem navegar, sem contar como branco e sem certidão. A 1.9.0 reprova 3.

### Antes (26/10/2026 — 1.9.0 final, assinada: PREVJUD refazendo + relatório e aviso do SerasaJUD): 43 suítes, 1143 asserções

>>> 1.9.0 (26/10): `teste-endurecimento.js` 20 → 22: hora dos "últimos passos" do relatório de problema no horário
    LOCAL (era UTC) e aviso do SerasaJUD nas Preferências descrevendo a janela de valor/data (desde a 1.5.4).

>>> 1.9.0 (ao vivo, 26/10): `teste-prevjud.js` 91 → 95. O simulador ganhou o protocolo EM USO com
    "ERROR_AO_RECEBER_PEDIDO_PDPJ" que só depois de N APLICAR vira o pedido refeito (op.erroNoAtivo): não certifica na
    hora, faz a espera curta de 5 s (até 3) e junta; se nunca refizer, certidão "em processamento" e registro em aberto.
    O pacote 1.9.0 anterior reprova 3.

### Antes (23/10/2026, tarde — 1.9.0 corrigida após o 1º teste ao vivo do Recuperar NI): 43 suítes, 1137 asserções

>>> 1.9.0 (teste ao vivo, 23/10 tarde): `teste-infojud-empresas.js` 34 → 51. As páginas agora imitam o comportamento
    real: o POST responde 302 → erro.asp?erro=<frase>, com a td.erro VAZIA (a frase é escrita por script); uma empresa
    só = detalhe direto (com e sem redirecionamento). Cobre também: motivo da falha no console sem CPF; cortina e resumo
    com iniciais; temPedidos; modo só Recuperar NI (sem abrir Registrar Solicitação, pulso ok, aba fechada,
    infojud_registro com zero); menu, vigia, fundo (ecac_aba / ecac_sou_registro) e painel (sem caixa postal sem pedido).
    O pacote 1.9.0 anterior reprova 23. `teste-infojud-entrada-colheita.js` 49 → 50 (o vigia não age em aba que não é a
    do registro; o harness responde ecac_sou_registro).

### Antes (23/10/2026, manhã — 1.9.0 com o INFOJUD "Recuperar NI – CNPJ"): 43 suítes, 1119 asserções

>>> 1.9.0 (INFOJUD empresas, 23/10): nova `teste-infojud-empresas.js` (34), páginas fictícias no formato do
    HAR. Trava: só o CPF Responsável vai preenchido (com máscara), com a sessão da página; "Nenhum registro
    encontrado." = nenhuma; "mais de 50 registros" = refaz pelas 27 UFs (UF ainda acima de 50 e UF que falhou
    duas vezes ficam registradas); detalhe de cada empresa (endereço; detalhe de outra empresa é recusado);
    ⛔ página fora do padrão/login = FALHA, nunca negativa; acentos windows-1252; certidão consolidada sem
    conclusão; gancho uma vez por execução, antes da 1ª solicitação, com interruptor; falhou para todos =
    nenhuma certidão e as solicitações seguem; Preferências (render real): no quadro CPF, abaixo do eFinanceira,
    texto ao lado da caixa, salvo em config.infojud.cpf. Reprova a 1.8.7.

### Antes do INFOJUD empresas (22/10/2026 — 1.9.0 com o endurecimento de segurança): 42 suítes, 1085 asserções

>>> 1.9.0 (endurecimento, 22/10): nova `teste-endurecimento.js` (20): dados do processo apagados ao fechar a
    aba (só dele; outra aba segura; estado ativo fica; Preferências ficam) e ao abrir o Firefox; aviso e
    confirmação ao fechar com arquivo não juntado; manifest só https://; nome/CPF nunca crus no console;
    "Ver novidades das versões" nas Preferências; "Sobre" verdadeiro; testes sem o id real do SNIPER.
    `teste-prevjud.js` 87 → 91 (escuta: canal interno, evento FORJADO ignorado, Dossiê Médico de fora, sem
    tarefa desliga); `teste-disponibilidade.js` 29 → 31 (certidão só de medição do fundo; família própria na
    juntada). Ajustados para https:// e para o canal novo: ccs-requisicao, sniper, novidades, prevjud.

### Antes do endurecimento (1.9.0 = 1.8.7 + novidades, indisponibilidade, atualização automática): 41 suítes, 1059 asserções

>>> 1.9.0: duas suítes novas, sobre `harness-painel.js` (painel REAL num jsdom, como o encadeamento):
    - `teste-novidades.js` (18): atualização mostra uma vez; instalação nova e recarga não; "Entendi" não
      volta; Preferência desliga; quem pula versões vê as que pulou; histórico; texto escapado; sem rede.
    - `teste-disponibilidade.js` (29): só 502/503/504/sem conexão/sem resposta contam; 500/401/403/404/
      redirecionamento = respondeu; PJe como controle (fora = não certifica); sem cookies/sem seguir
      redirecionamento; endereços já permitidos; certidão objetiva, sem causa, só de "indisponível";
      botão só gera no clique de confirmação; na fila, a confirmação encerra o convênio ANTES da certidão.
    As duas reprovam a 1.8.7. A 1.8.7 (PREVJUD) foi APROVADA ao vivo em 22/10.

### RODARAM na 1.8.7 (22/10/2026 — 1.8.6 + protocolo refeito pelo PREVJUD e coleta sem freio): 39 suítes, 1012 asserções

>>> 1.8.7 (ao vivo, 22/10): o protocolo devolvido no SOLICITAR veio "ERROR_AO_RECEBER_PEDIDO_PDPJ"; o PREVJUD
    refez com outro protocolo (o ativo) e concluiu em 1 min, mas o CRATOS certificou o erro e anotou o pedido
    como encerrado — o Coletar recusou ("já juntado"). Harness com o pedido refeito; coleta sem o freio de
    "já juntado" (Rodrigo). `teste-prevjud.js` 84 → 87, que reprova a 1.8.6.

### RODARAM na 1.8.6 (22/10/2026 — 1.8.5 + espera por todos os documentos e reabertura no 503): 39 suítes, 1009 asserções

>>> 1.8.6 (teste ao vivo de 22/10 — 1ª coleta que juntou!): numa parte faltaram 3 PDFs. O recon do Visualizar
    mostrou o PREVJUD respondendo 503 a documentos na 1ª abertura e entregando na reabertura. O harness avisa
    início e fim de cada pedido (nº `k`), tem documento lento e 503 nas N primeiras aberturas.
    `teste-prevjud.js` 80 → 84, que reprova a 1.8.5.

### RODARAM na 1.8.5 (22/10/2026 — 1.8.4 + repasse permitido e teste na instalação): 39 suítes, 1005 asserções

>>> 1.8.5 (teste ao vivo de 22/10): com a 1.8.4 a tela do PREVJUD parou no login ("Erro ao tentar se
    conectar ao serviço de login") — a escuta repassava a chamada com o `apply` da PÁGINA recebendo o
    `arguments` da extensão, que o Firefox barra. O harness ganhou essa barreira (`apply` das funções da
    página lança "Permission denied"): a 1.8.4 quebra nele como ao vivo. `teste-prevjud.js` 78 → 80: a escuta
    não quebra as chamadas da página; se falhar no teste da instalação, desfaz tudo e usa o método antigo.

### RODARAM na 1.8.4 (22/10/2026 — 1.8.3 + escuta do lado da extensão): 39 suítes, 1003 asserções

>>> 1.8.4 (teste ao vivo de 22/10): o grampo de página não entrava (`window.__cratosPrevjudGrampo`
    undefined). Escuta passa a ser do lado da extensão (wrappedJSObject + exportFunction, em
    document_start), com endereço relativo completado antes de comparar; grampo de página só como reserva,
    nunca os dois. `teste-prevjud.js` 72 → 78, que reprova a 1.8.3.

### RODARAM na 1.8.3 (21/10/2026 — 1.8.2 + formato real da lista do PREVJUD): 39 suítes, 997 asserções

>>> 1.8.3 (recon de 21/10, 16h38): na lista, o protocolo em uso vem em `protocoloDossieAtivo`, e "pronto"
    (CONCLUÍDO na tela) é `dataEntregaResposta` preenchida; `protocolos[]` traz OUTROS protocolos do pedido.
    O harness passou a emitir a lista nesse formato (situação do ativo que não muda; outro protocolo com
    situação de "falha"). `teste-prevjud.js` segue com 72 (uma reforçada); a 1.8.2 reprova 25 — o "não
    localizou" do teste ao vivo.

### RODARAM na 1.8.2 (21/10/2026 — 1.8.1 + lista da abertura e APLICAR): 39 suítes, 997 asserções

>>> 1.8.2 (2º teste ao vivo do PREVJUD): a coleta "não conseguiu ler a lista" — a tela busca a lista ao
    abrir, antes do grampo (document_idle), e as linhas NÃO têm botão de atualizar (só Visualizar e
    download; quem refaz a busca é o APLICAR do filtro). Fixture passa a ter a tela real. `teste-prevjud.js`
    66 → 72, que reprova a 1.8.1 (23 falhas): grampo em document_start com memória reenviada uma vez;
    ⛔ coleta lê a lista da abertura sem clicar; atualiza pelo APLICAR, ⛔ nunca pelo download; data
    ISO/UTC; empate de data → ordem da lista.

### RODARAM na 1.8.1 (21/10/2026 — 1.8.0 + ajustes do 1º teste ao vivo do PREVJUD): 39 suítes, 991 asserções

>>> 1.8.1: o PREVJUD demorou mais que a espera para devolver o protocolo (ao vivo, 21/10). `teste-prevjud.js`
    54 → 66, que reprova a 1.8.0: resposta ligada ao CPF pelo pedido (⛔ resposta atrasada do 1º CPF não trava
    nem vai para o 2º); protocolo achado pela LISTA de pedidos (só pedido feito a partir do clique); Coletar
    sem pedido anotado procura pelo processo (por CPF, o mais recente já pronto dos últimos 7 dias; ⛔ mais
    velho que 7 dias não junta; já juntado não junta de novo).

### RODARAM na 1.8.0 (21/10/2026 — 1.7.3 + módulo PREVJUD): 39 suítes, 979 asserções

>>> 1.8.0: módulo PREVJUD (Dossiê Previdenciário, CNJ/INSS). Nova `teste-prevjud.js` (54), sobre
    `fixture-prevjud.js` (tela e respostas fictícias no desenho do recon de 21/10), que reprova a 1.7.3.
    Trava: só PF com CPF; interruptor por documento; um SOLICITAR por CPF com conferência do enviado;
    abre o dossiê pelo PROTOCOLO (não o pedido antigo do mesmo CPF); PDFs oficiais como vieram;
    certidão por documento (obtido / sem resposta positiva com a mensagem do INSS, sem CPF / não
    disponibilizado / não solicitado); ⛔ falha técnica nunca vira negativa; pendente → "em
    processamento" + registro para o "Coletar PREVJUD"; ⛔ aba recarregada no meio não repete pedido;
    ⛔ Dossiê Médico e Penhora recusados.

### RODARAM na 1.7.3 (21/10/2026 — 1.7.2 + processos das partes no relatório): 38 suítes, 925 asserções

>>> 1.7.3: aba "Processos" do "Mais detalhes" (GET /v2/investigacao/{idParte}/processos/) → no relatório,
    por parte: número, tribunal, último nível da classe, assunto, último movimento (fiel). Lista inteira
    na resposta OU paginação no servidor (avança "próxima página", teto 20). `teste-sniper.js` 63 → 70,
    que reprova a 1.7.2.

### RODARAM na 1.7.2 (21/10/2026 — 1.7.1 + cortina, digitar primeiro, fechar a aba): 38 suítes, 918 asserções

>>> 1.7.2 (2º teste ao vivo do SNIPER): a digitação do nº pegou → vira a 1ª tentativa; cortina de
    "aguarde" (CratosOverlay, como no INFOJUD) enquanto o CRATOS trabalha; a aba do SNIPER fecha
    sozinha depois dos dois PDFs — só no sucesso. `teste-sniper.js` 58 → 63, que reprova a 1.7.1.

### RODARAM na 1.7.1 (21/10/2026 — 1.7.0 + ajustes do 1º teste do SNIPER): 38 suítes, 913 asserções

>>> 1.7.1: campo do processo do SNIPER (colar → redigitar → só dígitos, conferindo a resposta das
    partes) e cadastro da Receita de cada parte ("Mais detalhes") no começo do relatório.
    `teste-sniper.js` 49 → 58 (harness com campo que só aceita colar / só digitação / nunca),
    que reprova a 1.7.0 com 10 falhas.

### RODARAM na 1.7.0 (21/10/2026 — 1.6.5 + módulo SNIPER): 38 suítes, 904 asserções

>>> 1.7.0: módulo SNIPER (investigação patrimonial do CNJ). Nova `teste-sniper.js` (49), sobre
    `fixture-sniper.js` (tela e respostas fictícias no desenho do recon de 21/10), que reprova a 1.6.5.
    Trava: um clique só em "Iniciar investigação"; clicarSeguro recusa bloqueio/restrição/cadeado/martelo;
    relatório sem o ID para bloqueio; certidão separa resultado / nenhum / ERRO DA FONTE / EM ANDAMENTO /
    sem resposta; o grampo nunca repassa o token; trava de processo; aba recarregada não reinicia.

### RODARAM na 1.6.5 (19–21/10/2026 — 1.6.4 + entrada do CCS + Firefox ≥140): 37 suítes, 855 asserções

>>> 1.6.5: o CCS ficou EM BRANCO depois do login (campo, 19/10) — o CRATOS abria uma página
    interna e a volta do ADFS caía nela sem sessão. Agora abre pela ENTRADA (iniciar.do) e,
    se ainda cair em página vazia, volta UMA vez e depois para pedindo limpar os cookies do BCB.
    Nova `teste-ccs-entrada.js` (19), que reprova a 1.6.4 com 12 falhas (inclui o teto que
    faltava na coleta: tela ≠ 0801 navegava sem limite). `teste-ccs-requisicao.js` ajustada.

### RODARAM na 1.6.4 (19/10/2026 — 1.6.3 + PDF do CCS + chip): 36 suítes, 836 asserções

>>> No repositório estão de volta as três suítes da 1.4.1 que se perderam do disco
    (`teste-censec-partes.js`, `teste-infojud-recoleta.js`, `teste-opcoes-rotulo.js`)
    e o `teste-painel-liga-desliga.js` com 26 asserções (1.4.2). Todas passam na 1.6.4.

>>> 1.6.4: (a) CCSFW0802 real — nome <req>-<AAAAMMDDhhmm>-<login>.pdf, coluna só com a data;
    a 1.6.3 lia a coluna (meia-noite) e nunca aceitava o PDF. Agora serve o PDF gerado DEPOIS
    DA ÚLTIMA RESPOSTA (ou pelo clique), o mais recente; sem "documento" falso no nome.
    `teste-ccs-coleta.js` 50 → 58 (inclui o caso do print: PDF de tentativa anterior aceito).
    (b) Chip "CCS - aguardar resposta" ligado por padrão, só depois do envio confirmado;
    `teste-ccs-requisicao.js` 38 → 42. Ambas reprovam a 1.6.3.

### RODARAM na 1.6.3 (19/10/2026 — 1.6.2 + ajustes do teste de campo): 33 suítes, 783 asserções

>>> 1.6.3 (teste de campo de 19/10):
    • CCS coleta — a 0801 REAL mostra um CPF/CNPJ por vez, em tabelas aninhadas, e o status
      vem como "Não solicitado"/"Pendente"/data. `teste-ccs-coleta.js` 43 → 50: fixture da
      coleta refeito no desenho real (reprova a 1.6.2 com "não reconheci"); leitura do
      documento selecionado, visita aos demais SÓ para ler, soma, certidão agrupada por
      executado, nome do arquivo pelo executado (não pelo exequente).
    • `teste-renajud-erro-interno.js` (9, novo): erro interno do RENAJUD-WS na retirada →
      faixa orienta o RENAJUD antigo + ID de rastreabilidade; inclusão → "tente mais tarde";
      demais recusas trazem a mensagem do servidor.
    • `teste-serasajud-nomes.js` (5, novo): Autor/Réu casam ignorando pontuação ("… LTDA - ME"
      × "… LTDA ME") ou pela grafia da tabela de titulares; nada casa → não escolhe às cegas.
    • Recon 0.2.1 (pasta recon/, fora da bateria do CRATOS): link malformado não derruba a
      extração — `recon/testes/teste-recon-estrutura.js` 29 → 32.

### RODARAM na 1.6.2 (19/10/2026 — 1.6.1 + baixa sem restrição): 31 suítes, 762 asserções

>>> 1.6.2: baixa sem restrição ativa no CNIB e no RENAJUD passa a gerar certidão (relato do
    Rodrigo, 16/10; telas reais nos prints de 19/10). Nova suíte `teste-baixa-nada-a-cancelar.js`
    (35): RENAJUD "Nenhuma restrição encontrada" → certidão + pulso; aviso velho não vale;
    "Necessário informar…"/timeout e número que não fixa → faixa, nunca certidão; GET não vira
    "recusou". CNIB "não localizado" (+ popup "Não identificada") → certidão; popup com
    instituição nomeada → faixa sem certidão; "já canceladas" → certidão com protocolos.
    Consolidada de baixa separa "procedi ao cancelamento" de "não foram localizadas
    restrições ativas a cancelar". Reprova a 1.6.1.
    Achado junto: o `_faixa` do RENAJUD mandava o texto no lugar do módulo (faixas saíam
    "CRATOS — undefined"); os mocks de `teste-renajud-folha.js`/`-multiparte.js` imitavam a
    assinatura errada — alinhados à API real e com asserção nova (folha 35 → 36).
    `teste-painel-encadeamento.js`: a asserção "pulso só no concluido" passou à regra nova
    (também nada_a_cancelar/ja_canceladas; nunca sem_resposta/outra_instituicao).

### RODARAM na 1.6.1 (15/10/2026 — endurecimento HTML + CCS): 30 suítes, 726 asserções

>>> 1.6.1: módulo CCS (Cadastro de Clientes do SFN / Bacen). Três suítes novas, todas com
    telas FICTÍCIAS montadas a partir do mapa do recon (`testes/fixture-ccs.js`; o harness
    comum é `testes/harness-ccs.js` — nenhum dos dois é suíte):
      `teste-ccs-requisicao.js` (38) — módulo de fundo, 0501/0502/0801, padrões de fábrica,
        termo NÃO aceito sem a Preferência, trava de processo, sem relacionamento, fiação;
      `teste-ccs-marcacao.js` (19) — 0601: sufixo, critério todas/sem Data Fim, linha
        escondida marcada, nunca selecionarTodos(), envio só com marcação limpa, sufixo
        (com CPF) fora de faixa/console/storage;
      `teste-ccs-coleta.js` (43) — certidão de envio (LGPD, rastro, divergência), registro,
        coleta direta, arquivo só com data de geração POSTERIOR ao clique, %PDF pelos
        bytes, certidão do estado atual (quem falta), estado 1/dia, plano B em janelas de
        30 dias, background e sigilo.
    As três reprovam a 1.5.4 (sem módulo CCS). `teste-seguranca-html.js` segue 34/34 com o
    CCS dentro da varredura.

### Endurecimento HTML (15/10/2026 — entra na versão seguinte à 1.5.4): 27 suítes, 626 asserções

>>> 1.5.5 (passe de segurança pedido pela DSC, chamado interno): todo dado externo que vai
    para a tela como HTML passa por escape. Helper único `CratosHTML` em `comum/storage.js`
    (o arquivo carregado em todo contexto): `html```, que escapa toda interpolação, e
    `CratosHTML.definir(el, frag)`, o ÚNICO ponto de escrita de HTML dinâmico (monta os
    nós por DOMParser, sem innerHTML). Revisadas as 41 ocorrências de innerHTML em
    `painel.js`, `opcoes.js`, `serasajud.js` e `sab.js`; as 27 com conteúdo dinâmico
    passaram para `definir(html``)`. Eram crus na 1.5.4: polo e documento da parte, dados da
    caixa postal da Receita, data do cálculo no popup do SAB, valores salvos nas
    Preferências (o escapeAttr antigo só tratava aspas). ESLint ganhou o
    `eslint-plugin-no-unsanitized` com a configuração da Mozilla (sem escapers):
    27 → 0 achados; addons-linter: UNSAFE_VAR_ASSIGNMENT 28 → 0. Nova suíte
    teste-seguranca-html.js (34). Nenhuma outra suíte mudou de resultado.

### As que RODAM hoje (29/09/2026 — 1.5.4): 26 suítes, 592 asserções

>>> 1.5.4: SerasaJUD sem cálculo nos autos deixou de abortar — o background marca
    valorPendente/dataPendente e abre a aba; o content script mostra um popup (estilo SAB)
    pedindo valor e/ou data, com espera SEM timeout e botão "Cancelar (faço à mão)". A
    certidão registra origem manual. Nova suíte teste-serasajud-manual.js (31).

### RODARAM na 1.5.3 (28/09/2026): 25 suítes, 561 asserções

>>> 1.5.3: o eFinanceira não-pronto SEM link (linha `resultadoSolicitacao` sem lupa, só o
    texto "processamento ainda não concluído") também vira a certidão "Consolidando
    resultados" — `lerItensResultado` parou de descartar a linha assíncrona sem `<a>`, e
    `colherUmItem` emite a certidão. Mais um guarda anti-duplicação (`fabricarCertidao
    EfinPendente` checa o Cofre antes de emitir: 2 coletas no mesmo dia = 1 certidão).
    Fecha o sub-caso do link-ausente que a 1.5.2 (link-presente-corpo-vazio) não cobria.

>>> 1.5.2: (1) OVERLAY central de coleta — cortina "As certidões estão sendo baixadas"
    no CENTRO da tela do e-CAC durante a colheita (só INFOJUD, bloqueia clique, some no
    fim ou quando uma faixa de parada aparece); `CratosOverlay` vive em `comum/faixa.js`.
    (2) eFinanceira NÃO-PRONTO: quando o link da Receita devolve corpo que NÃO é zip real
    (página "em processamento" / blob vazio), o CRATOS emite a certidão "Consolidando
    resultados" em vez de salvar um `.zip` bruto — que a juntada tentava anexar e o PJe
    recusava com ARQ-041 "Arquivo deve ser PDF" (bug de campo, print do Rodrigo em 25/09).
    Regra de ferro preservada: zip real ilegível continua ERRO, nunca certidão falsa.

>>> 1.5.1 consertou DOIS bugs de campo do eFinanceira: (1) o pedido não carrega mais
    `ano` (carregava → o incluirPedido tentava o dropdown de ano do eCAC, que o
    eFinanceira não tem, e travava a solicitação); (2) a abertura do zip saiu do
    content script para o BACKGROUND — no sandbox/Xray do Firefox o DecompressionStream
    recusava o buffer ("Value could not be converted to ArrayBufferView"), erro que o
    teste em Node não pegava. Agora o unzip roda no background (mesmo ambiente do Node)
    e a lógica de nome está em `unzip.js: rotularEfinPdfs`, testável direto.

| suíte | asserções | tempo |
|---|---|---|
| `teste-baixa-nada-a-cancelar.js` | 35 | rápida |
| `teste-ccs-coleta.js` | 58 | rápida |
| `teste-ccs-entrada.js` | 24 | rápida |
| `teste-manual.js` | 18 | rápida |
| `teste-sniper.js` | 95 | rápida |
| `teste-sniper-grafo.js` | 45 | rápida |
| `teste-config-io.js` | 31 | rápida |
| `teste-sab-respostas.js` | 89 | rápida |
| `teste-convenios-uso.js` | 33 | rápida |
| `teste-painel-refazer.js` | 31 | rápida |
| `teste-prevjud.js` | 95 | rápida |
| `teste-novidades.js` | 19 | rápida |
| `teste-primeiros-passos.js` | 48 | rápida (~12 s) |
| `teste-disponibilidade.js` | 31 | rápida |
| `teste-endurecimento.js` | 22 | rápida |
| `teste-ccs-marcacao.js` | 19 | rápida |
| `teste-ccs-requisicao.js` | 42 | rápida |
| `teste-censec-partes.js` | 15 | rápida |
| `teste-cnib-detalhe.js` | 81 | rápida |
| `teste-cnib.js` | 20 | ⏳ **~5 min** (usa relógio real) |
| `teste-desligado.js` | 4 | rápida |
| `teste-ecac-aviso-encerramento.js` | 9 | rápida |
| `teste-infojud-efin-botao.js` | 8 | rápida |
| `teste-infojud-efin-pendente.js` | 21 | rápida |
| `teste-infojud-efin-zip.js` | 7 | rápida |
| `teste-infojud-empresas.js` | 51 | rápida |
| `teste-infojud-efinanceira.js` | 14 | rápida |
| `teste-infojud-entrada-colheita.js` | 50 | rápida |
| `teste-infojud-lotes.js` | 31 | rápida |
| `teste-infojud-overlay.js` | 12 | rápida |
| `teste-infojud-pulso.js` | 10 | rápida |
| `teste-infojud-recoleta.js` | 8 | rápida |
| `teste-infojud-vara.js` | 24 | rápida |
| `teste-juntada-anexos.js` | 61 | rápida |
| `teste-opcoes-rotulo.js` | 9 | rápida |
| `teste-opcoes-vara.js` | 17 | rápida |
| `teste-painel-autoscroll.js` | 3 | rápida |
| `teste-painel-encadeamento.js` | 58 | rápida |
| `teste-painel-liga-desliga.js` | 26 | rápida |
| `teste-painel-maispje.js` | 10 | rápida |
| `teste-renajud-erro-interno.js` | 9 | rápida |
| `teste-renajud-folha.js` | 36 | rápida |
| `teste-renajud-multiparte.js` | 23 | rápida |
| `teste-sab-atualizacao.js` | 23 | rápida |
| `teste-sab-conclusao-unica.js` | 4 | rápida |
| `teste-sab-marcar-partes.js` | 9 | rápida |
| `teste-seguranca-html.js` | 34 | rápida |
| `teste-serasajud-data.js` | 11 | rápida |
| `teste-serasajud-manual.js` | 31 | rápida |
| `teste-serasajud-nomes.js` | 5 | rápida |

>>> As três suítes da 1.4.1 que chegaram a se perder do disco de trabalho foram
    recuperadas do repositório e estão na tabela acima, assim como o
    `teste-painel-liga-desliga.js` com 26 asserções (checagem do ícone SVG).

>>> ⛔ Ao rodar a bateria, **confira que cada suíte imprimiu o próprio placar.**
    O `teste-cnib.js` passou meses explodindo com `ENOENT` antes da primeira
    asserção — e crash não é reprovação: não diz nada sobre o código e se
    confunde com ruído no log. Suíte que não roda é pior que suíte nenhuma,
    porque ocupa o lugar de uma que rodaria. As três causas conhecidas de morte
    silenciosa, todas já vistas neste projeto: **caminho** relativo ao diretório
    de chamada (use `CRATOS_SRC`), **namespace** velho (`carrasco:` em vez de
    `cratos:`), e arquivo de `comum/` criado depois do harness e nunca carregado
    (`faixa.js`, `relatorio.js`).
    Quarta causa, vista em 15/10/2026: **API do navegador que o jsdom não tem**.
    O `teste-cnib.js` morria no passo 1 com "CSS is not defined" (`CSS.escape`
    existe no Firefox, não no jsdom). Placar 4/20 com cara de reprovação, mas era
    crash: o harness agora faz polyfill de `CSS.escape` e voltou a 20/20.

### Ainda a refazer

| suíte | asserções | situação |
|---|---|---|
| `teste-cnib-baixa.js` | 30 | refazer |
| `teste-painel.js` | 10 | refazer |
| `teste-opcoes.js` | 31 | refazer |
| `teste-pdf.js` | 39 | refazer |
| `teste-censec.js` | 64 | refazer |
| `teste-api-pje.js` | 19 | refazer |
| `teste-serasajud.js` | 84 | refazer |
| `teste-mensagens.js` | 11 | refazer |
| `teste-relatorio.js` | 24 | refazer |
| `teste-diario.js` | 33 | refazer |
| `teste-marcacoes.js` | 21 | refazer |
| `teste-juntada.js` | 25 | refazer |
| `teste-infojud-fila.js` | 20 | refazer |
| `teste-ecac-entrada.js` | 12 | refazer |
| `teste-infojud-pedidos.js` | 14 | refazer |
| `teste-infojud-erro-ecac.js` | 21 | **prioridade** — usa `CRATOS_SRC=` |
| `teste-infojud-postback.js` | 11 | **prioridade** — usa `CRATOS_SRC=` |

---

## O que cada uma tem de pegar

**`teste-cnib.js`** — inclusão. DOM que imita Blazor: o "servidor" reescreve o
`.value` a partir do modelo, e o modelo só muda com evento `change` — quem
escrever sem disparar evento vê o valor sumir. Ids invertidos do `KnowValue`
(`#hasKnownDebit` = "Não"). Botão de incluir executado só com ícone. O campo de
CPF/CNPJ **não se limpa** entre inclusões. Overlay de queda de conexão.
*Falta na cópia atual:* o comprovante da inclusão por `fetch` same-origin (o
"Imprimir" virou `onclick` sem `href`) e o plano B do clique — os dois caminhos.

**`teste-cnib-baixa.js`** — cancelamento total. Multi-página com máquina de
estado pela rota. Ordem já cancelada volta com checkbox **marcado e travado** →
filtrar, e se todas estiverem assim avisar "nada a cancelar" em verde, não como
erro. Tabela com "Histórico da Ordem" **aninhado** — só linhas com `.orderCheck`,
lendo apenas células filhas diretas. Popup do Imprimir (não automatizar em
`window.opener`). Download do comprovante.

**`teste-painel.js`** — seleção de partes no painel do PJe.

**`teste-opcoes.js`** — tela de Preferências, protege TODOS os convênios. Além
disso: lê o `manifest.json` e, para cada ícone declarado (`icons` e
`browser_action.default_icon`), cobra o arquivo no disco **e confere
largura/altura lendo o cabeçalho do PNG** — ícone de 32 salvo com 16px de verdade
não avisa ninguém. Também lê os `src="../..."` do `opcoes.html`/`opcoes.js` e
cobra o arquivo. Uma asserção reprova se voltar a frase de privacidade do InfoJOB
("removidos automaticamente ao concluir cada operação") — aqui o estado é
sobrescrito, não apagado.

**`teste-pdf.js`** — `gerarPDFTexto`. Multi-página, margem dos **dois** lados,
linha órfã. Quebra por **largura real** (AFM das base-14), não por contagem de
caracteres: a linha de cartório do CENSEC dava 653pt numa folha de 595pt. Caixa
útil 495pt. Título comprido ENCOLHE (16→10pt) em vez de quebrar. Valida por fora
com `pypdf`.

**`teste-censec.js`** — grampo de API, fluxo do CEP, captcha, negativa, recarga
automática na primeira abertura, e o módulo (quem entra na fila) exercitado
direto, sem DOM. Pontos duros: `campoDocumento()` em cascata (formcontrolname →
máscara `000.000.000-00` → rótulo) e **nunca** id gerado pelo Angular; presença
de `<spa-captcha>` **não** é desafio ativo (detectar por geometria, e só para
ESTENDER prazo); HTTP de erro **nunca** vira certidão negativa; entram na fila as
partes marcadas de **qualquer polo**, com dedupe por documento.

**`teste-api-pje.js`** — as duas datas do PJe-Calc.

**`teste-serasajud.js`** — inclusão e baixa. Máscara por paste DE VERDADE
(ClipboardEvent + DataTransfer), botões que nascem cinza, diálogos "Entendi",
datepicker, e a PARADA. Preferência que não pôde ser aplicada (o prazo) tem de
virar faixa âmbar, não silêncio.

**`teste-mensagens.js`** — varre as mensagens de parada. Reprova vocabulário
interno ("passo 4 do wizard" — a numeração é invenção nossa, o site mostra
nomes), reprova rótulo sem saída, reprova `console.warn + return` sem faixa, e
confere que todo content script que usa `CratosFaixa` tem `comum/faixa.js`
declarado no manifesto.

**`teste-relatorio.js`** — o relatório de problema. Uma asserção reprova qualquer
`fetch`/`XHR`/`sendBeacon` dentro do arquivo: o cartão "Sobre" promete que não há
servidor nem telemetria. Máscara: CPF/CNPJ só os 2 últimos dígitos; nomes em
iniciais **guardando o sufixo societário**; número do processo **inteiro, de
propósito**. Os dois bugs que ela pegou: substituição de nomes fora de ordem
(trocar "MARIA" antes de "MARIA DA SILVA … LTDA" vaza nome de terceiro) e o
`nomesAlterados`, cujo de-para guarda o original num campo chamado `de`.

**`teste-diario.js`** — diário da sessão, instrumentado no funil do download.
Guarda NOME de arquivo, nunca bytes. `registrar` precisa de **fila de promessas**:
sem ela, downloads simultâneos (CENSEC por parte, INFOJUD em lote) fazem 5 virar
1. Duas famílias separadas: "Convênios realizados" e "Cancelamento das
restrições" — campo `familia`, não `tipo` (chave duplicada no literal fazia a
família sobrescrever o nome da mensagem).

**`teste-marcacoes.js`** — chips e GIGS. `idsEtiquetas` quer o id da **instância**
(150), não o `etiqueta.id` (126) — ambos no mesmo objeto, e o POST responde 200
com o errado.

**`teste-juntada.js`** — minuta por API. NÃO anexa, NÃO atropela rascunho
existente, NÃO crava id nenhum (os `idEstruturaDocumentoTopico` vêm na resposta
do template), e **asserção dedicada de que não chega perto de assinar** — aqui
não existe diálogo de confirmação.

**`teste-infojud-fila.js`** — os quatro bugs empilhados do orquestrador:
`ModuloInfojud` não existia (literal anônimo); assinatura posicional contra
função de um objeto; `processo.numero` onde se esperava o objeto; `.filter(Boolean)`
que não filtrava nada (corte tem de ser pelo NI, 11 ou 14 dígitos). Chamar na
forma posicional antiga e **exigir recusa**. `abrirEcacERegistrar` recusa fila
vazia e NÃO abre aba.

**`teste-ecac-entrada.js`** — a porta nova do eCAC (`Aplicacao.aspx?id=5032` →
iframe do menu → "Registrar Solicitação" → iframe `solicitacao.asp`). Três casos:
com fila clica, sem fila **não** clica, menu sem link avisa em faixa vermelha.
⚠️ Espera 20s de propósito, para provar o alarme falso do frame de topo.

**`teste-infojud-pedidos.js`** — as economias da 1.0.5. Os 6 pedidos entram, cada
um com o SEU ano, e o tipo muda 3 vezes em vez de 6. Rodar contra uma cópia com
as otimizações desligadas tem de reprovar 3 asserções.
**Velocidade que perde pedido é pior que lentidão.**

**`teste-infojud-erro-ecac.js`** — ⛔ ano pedido e não obtido ⇒ não clica, não
envia, a fila PARA. Contra a 1.0.5 reprova 19 e mostra a duplicata com o ano
herdado (`DIRPF|2026, DIRPF|2026, DITR|2026`). Também: a aba só fecha em execução
limpa (`ecac_anomalias`), o AJAX de anos reconhece a página de erro do eCAC, e o
alerta é capturado por `conteudo/ecac-grampo.js` no contexto da página — o
`window.alert` do content script **nunca funcionou** (Xray).
**Solicitação registrada errada é pior que não registrada: a errada parece certa.**

**`teste-infojud-postback.js`** — o único harness que **recarrega a página a cada
inclusão**, como o eCAC faz (7 submits para 6 pedidos). Contra a 1.0.6 reprova 3
e imprime a revisão inteira. Consulta à tabela no topo de `incluirPedido`; tipo
decidido pela TELA, não por variável de passada.
**Variável de passada não sobrevive a postback; a tela sobrevive.**

**`teste-infojud-efinanceira.js`** (1.5.0) — as opções finas do eFinanceira nas
Preferências. `gerarListaPedidos` passa Tipo de conta/relação/câmbio/extrato para
cada pedido; padrão recomendado (Todas/Todas/Sim/Contas e movimentações) mesmo em
config antiga (fallback); ano sempre a partir do ano anterior FECHADO (anoAtual-1),
nunca o corrente. Confere também que `incluirPedido` consome opcoes.conta/relacao/
cambio/extrato nos selects novoTipo* da tela. Reprova a 1.4.3 (sem gerarListaPedidos
no hook e pedido só com datas).

**`teste-infojud-efin-zip.js`** (1.5.0) — descompactar + renomear. `CratosUnzip` lê
o container zip e descomprime DEFLATE (round-trip com zlib). `colherEFinanceiraZip`
manda baixar cada PDF como "eFinanceira (<ano>)"; 2º do mesmo ano em diante ganha
índice ANTES do ano ("eFinanceira 2 (<ano>)"); anos diferentes viram rótulos
distintos (o nome interno é idêntico entre zips — não pode colidir). Zip sem PDF →
`vazioEfin`. Dados 100% sintéticos (LGPD). Reprova a 1.4.3 (sem unzip).
**Zip não anexa no PJe; o que a juntada precisa é do PDF de dentro, com nome único por ano.**

**`teste-infojud-efin-pendente.js`** (1.5.0, reforçado 1.5.2) — eFinanceira assíncrono,
dia 1. Zip vazio/sem PDF na coleta → certidão "Consolidando resultados da consulta ao
e-Financeira", que certifica o ESTADO da diligência (registrada, retorno assíncrono
pendente) e NÃO afirma resultado nem "nada consta". Zip com PDF → baixa, sem certidão
de consolidação. **1.5.2 fechou o buraco do campo:** quando o link devolve HTML "em
processamento" OU um corpo que nem é arquivo (não-PK, não-%PDF), também vira a certidão
de consolidação — antes o HTML virava erro "sem link" e o "outro" era salvo como `.zip`
cru, que a juntada tentava anexar e o PJe recusava (ARQ-041 "Arquivo deve ser PDF").
E o caso 6 trava a REGRA DE FERRO: zip REAL que estoura no inflate = erro vermelho,
NUNCA certidão falsa (tem dado, é falha de leitura). **1.5.3 (casos 7-8):** a linha do
eFinanceira SEM lupa (a Opções traz só "processamento ainda não concluído") também vira
a certidão — `lerItensResultado` parou de descartar a linha assíncrona sem `<a>` e
`colherUmItem` emite (testado de ponta a ponta via `colherTodosItens`, reprova a 1.5.2
que descartava a linha); e o guarda anti-duplicação (2 coletas no mesmo dia = 1 certidão,
via `cofre_listar`). O harness ganhou um Cofre falso acumulável. Reprova a 1.4.3 (gate),
a 1.5.1 (casos 4-5) e a 1.5.2 (casos 7-8).
**Pendência (sem dado) vira certidão de estado; dado ilegível vira erro — jamais uma certidão falsa.**

**`teste-infojud-efin-botao.js`** (1.5.0) — o botão exclusivo "Baixar só o
e-Financeira" (coleta do dia seguinte). Com `soEfin`, `colherTodosItens` colhe só o
eFinanceira e ignora DIRPF/DOI/etc.; sem item de eFinanceira, devolve `semEfin` (não
colhe os outros à toa). Confere a fiação de ponta a ponta: painel (botão) →
`coletar_tudo(soEfin)` → background (`coleta_estado.soEfin`) → content script (filtro).
Reprova a 1.4.3.

**`teste-infojud-overlay.js`** (1.5.2) — a cortina central de coleta. `CratosOverlay`
(em `comum/faixa.js`): `mostrar()` cria uma cortina FIXA cobrindo a tela (`inset:0`),
z-index bem no topo mas ABAIXO da faixa (para uma parada aparecer por cima), engolindo
clique/tecla; idempotente (chamar 2x mantém um só e atualiza o texto). `esconder()`
remove. `CratosFaixa.parar()` esconde o overlay (a parada precisa ser vista e clicável).
Fiação no INFOJUD: `iniciarColetaEcac` MOSTRA ao entrar na tela de resultado; `coleta
ColherEAvancar` ESCONDE quando a fila termina. Só INFOJUD, por ora. Rede de segurança:
some sozinho após 180s. Reprova a 1.5.1 (sem CratosOverlay nem a fiação na coleta).
**A cortina bloqueia o clique durante o download, mas some na hora de uma parada — quem parou precisa agir.**

**`teste-serasajud-manual.js`** (1.5.4) — lançamento manual de valor/data quando não há
cálculo nos autos. Bug de campo: a baixa do SerasaJUD abortava sem cálculo. Trava: o
background NÃO aborta mais (gate por fonte: some "Não achei o valor da dívida"/"A baixa
exige a Data da Dívida", entra valorPendente/dataPendente); `garantirDadosManuais` mostra
o popup pedindo só o que falta (valor+data na baixa; só data se o cálculo trouxe o valor;
só valor na inclusão); normalizadores pt-BR de valor e data (real, não futura); Confirmar
preenche o estado + origemManual; Cancelar → false + `CratosFaixa.parar`; entrada inválida
mantém o popup aberto; sem pendência segue direto; **espera SEM timeout** (só resolve por
ação do usuário). Reprova a 1.5.3 (sem `garantirDadosManuais`).
**Sem cálculo nos autos não é erro: é o usuário AFIRMAR o valor/data à mão — e a certidão registra a origem.**

**`teste-seguranca-html.js`** (1.5.5) — escape de todo dado externo que vira HTML. Cargas
fictícias (`<img onerror>`, `"><svg onload>`, `<script>`, aspas, `&`) passam pelo PAINEL
(nome, polo e documento da parte; nº da solicitação, processo e data da caixa postal;
pendências e falhas da colheita; título/convênios do diário; erro do PJe na juntada;
relatório e progresso da fila), pelas PREFERÊNCIAS (valor salvo volta intacto no campo e é
salvo igual; aviso mantém `<b>` mas não `<img>`) e pelos POPUPS do SerasaJUD e do SAB —
nenhum elemento injetado, texto literal na tela, sem escape duplo. Testa o próprio helper
(`esc`, `html```, arrays, `marcacaoLimitada`, `definir`). E VARRE `src/`: `innerHTML` só
com literal fixo; HTML com dado só por `CratosHTML.definir(el, html`…`)`; proibidos
`insertAdjacentHTML`, `outerHTML=`, `document.write` (a varredura prova a si mesma num
arquivo-isca com 5 erros). Reprova a 1.5.4 (sem `CratosHTML`; polo, caixa postal e
opções injetam elemento; 27 pontos na varredura).
**Módulo novo (CCS, SNIPER, PREVJUD…) que montar HTML fora do `definir(html``)` reprova aqui.**

**`teste-censec-partes.js`** (1.4.1) — as partes de cada ato na certidão do CEP.
Exercita o fluxo dentro da página (censec.js + censec-api.js): o grampo chama
`GET /api/busca-atos/cep/{atoId}/partes` e o content script lista nome + CPF/CNPJ
**formatado** + qualidade abaixo de cada ato. Pontos duros: **autentica só com o
cookie** (`credentials:include` + `X-Subscription`, SEM Authorization — confirmado
no ambiente real 16/09); atrás do checkbox `puxarPartes` (desligado → não lista e
NEM chama o /partes, sem round-trip extra); e **falha do /partes não derruba a
certidão** (sai sem a seção de partes). Reprova a 1.4.0: lá não há `__cratosCensec`.
**Detalhe a mais na certidão nunca pode custar a certidão.**

**`teste-infojud-recoleta.js`** (1.4.1) — rebaixar o INFOJUD com a mensagem já
lida. Até a 1.4.0 a fila de `coletarTudo` era montada só com as NÃO lidas, e uma
mensagem já aberta/colhida deixava a fila vazia. Exercita o helper puro
`filaDeSolicitacoes`: inclui as lidas, dedupe por número, descarta número curto.
A trava anti-vazamento é o **casamento do processo** (em coletarAchar), não a
leitura. Reprova a 1.4.0: lá não existe o helper (filtro `!s.lida` inline).
**O resultado no eCAC fica de pé por meses; leitura não é motivo para não rebaixar.**

**`teste-opcoes-rotulo.js`** (1.4.1) — o rótulo do checkbox nas Preferências. Roda
a IIFE de opcoes.js com um catálogo representativo e lê o DOM: toggle **solto**
(SAB, CENSEC) usa o próprio rótulo como texto do checkbox, sem "Consultar" e sem
duplicar acima; toggle em **_grupos** (INFOJUD) mantém "Consultar" + rótulo curto
acima. Reprova a 1.4.0: lá o SAB mostra "Consultar" ao lado do checkbox.
**O texto ao lado do checkbox tem de dizer o que a opção faz, não um verbo genérico.**
