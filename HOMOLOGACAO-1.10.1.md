# CRATOS 1.10.1 — hotfix sobre a 1.10.0 (01/12/2026)

A **1.10.1** corrige dois defeitos achados no uso real em 01/12/2026. Ela parte da **1.10.0** enviada à STI (commit `cd4ccfc`) e não traz convênio, funcionalidade, permissão ou endereço novo. A revisão pode se limitar ao diff abaixo.

- **Pacote assinado pela Mozilla (AMO, distribuição não listada):** `cratos-1.10.1.xpi`, SHA-256 `a518cbb752d49a4f3b7dfb4bccf7d55447108d04349e24bbb24f717ea9ede451`. O conteúdo confere arquivo por arquivo com o `src/` do commit. A única diferença é a pasta `META-INF/` da assinatura, além do `manifest.json` reformatado pela própria Mozilla, com o mesmo conteúdo JSON.
- **Diff do código distribuído (`src/`):** 5 arquivos, +98 / −15 linhas. Arquivo `diff-1.10.0-1.10.1-src.patch`, junto desta nota. Dois desses arquivos mudam só o número da versão: `manifest.json` e o carimbo do manual.
- **Testes:** 63 suítes / 1730 asserções, todas verdes (eram 62 / 1717). A suíte nova `teste-1-10-1.js` (13 asserções) **reprova a 1.10.0** (`CRATOS_SRC=<src da 1.10.0>`: 10 das 11 asserções executadas falham).
- **Scanners:** `addons-linter` 0 erros / 0 avisos / 0 notas no `src/`; no `.xpi` assinado, 0 erros e 1 aviso, `ALREADY_SIGNED` (o pacote já traz a assinatura da Mozilla, o esperado). ESLint `no-unsanitized` sem achados.
- **Permissões, hosts e CSP:** iguais aos da 1.10.0.

## 1. Relatório do SAB "não obtido" (lote "Coletar respostas SAB" e "Coletar SAB" do processo)

**Sintoma.** Desde 30/11–01/12, o relatório de cada ordem saía "não obtido", embora o SAB respondesse 200. A 1.9.9 e a 1.10.0 eram afetadas igualmente: um colega na 1.9.9 relatou que "até ontem funcionava; o Firefox atualizou".

**Causa.** Uma atualização do Firefox passou a barrar a cópia, para o script da extensão, dos bytes de um `ArrayBuffer` criado na página ("Permission denied to access property constructor"). Desde a 1.9.7, o CRATOS lê o PJe pelo `fetch` da própria página (`CratosPje.fetchPagina`, mantido na correção C1 do parecer). O JSON atravessa como texto e não foi afetado. O PDF atravessa como binário e quebrou.

**Correção** (`src/comum/storage.js`, `fetchPagina.arrayBuffer`):
- a resposta é lida como `Blob`;
- o `FileReader` **da própria página** converte o `Blob` em *data URL*, e só esse texto atravessa para a extensão, como já acontece com o JSON;
- a extensão decodifica o base64 com `atob`;
- se o `FileReader` falhar, a reserva é uma cópia byte a byte;
- se as duas vias falharem, a mensagem de erro diz o motivo de cada uma.

O endereço, a sessão e o `fetch` usados são os mesmos da 1.10.0. Não há permissão nova. Nenhuma função da extensão é entregue à página: o término da leitura é verificado por consulta ao `readyState`, sem `onload`.

**Diagnóstico** (`src/comum/sab-leitura.js`, `pdfOrdem`; `src/conteudo/painel.js`, linhas do lote e do resumo):
- cada passo da leitura do PDF diz o que quebrou: ler os bytes, reconhecer o PDF (pelo tamanho e pelo começo do conteúdo) ou converter;
- o motivo, antes guardado e nunca mostrado, aparece na linha do lote ("relatório da ordem X não obtido: motivo") e no console da aba;
- as mensagens não trazem dado de parte.

**Teste ao vivo.**
- **Na 1.10.1** (01/12, pelo autor, extensão temporária, PJe do TRT18): "Coletar respostas SAB" de 30/11 trouxe **5 processos com transferência e 5 minutas criadas**, cada uma com o relatório do SAB, sem nenhum "não obtido". Num primeiro lote, de outra vara, a ordem já estava nos autos e foi corretamente pulada.
- **Na linha de desenvolvimento, com o mesmo código** (mesmo dia): o relatório foi obtido, juntado e assinado.
- **No console da aba do PJe**, antes da correção: a mesma requisição devolveu 200, `application/pdf`, 47.438 bytes, conteúdo começando com `%PDF-1`.

## 2. Aba de anexar em branco depois da assinatura

**Sintoma.** As abas de anexar abertas pelo CRATOS são a da "Assinatura em sequência" do lote e a do botão "Abrir o documento no processo". Depois de assinar nelas, sobrava uma aba de anexar em branco, e a tela do processo não se atualizava. Com a aba aberta pelo próprio PJe, isso não acontecia.

**Causa.** O CRATOS abria essas abas com `window.open(url, "_blank", "noopener")`. A aba nascia sem `window.opener`, e o PJe, ao terminar a assinatura, não conseguia avisar a aba do processo nem fechar a própria aba. O autor conferiu isso no console em 01/12: `window.opener` é nulo na aba aberta pelo CRATOS e existe na aba aberta pelo PJe.

**Correção** (`src/conteudo/painel.js`, nova função `abrirNaPagina`):
- a aba de anexar abre pelo `window.open` **da página do PJe** (`window.wrappedJSObject.open`), como o PJe faz, e herda o vínculo;
- na falta dele, a reserva é o `window.open` comum, sem `noopener`;
- o endereço continua o mesmo, montado com `location.origin` e o id numérico do processo vindo do PJe.

Os links "abrir o processo" do relatório do lote continuam com `rel="noopener noreferrer"`. Eles não precisam de vínculo e não mudaram.

**Teste ao vivo** (01/12, na 1.10.1, sobre as 5 minutas do teste anterior):
- a "Assinatura em sequência" abriu a minuta;
- no console dessa aba, `window.opener` veio preenchido (na 1.10.0 vinha nulo): **o vínculo com a aba do processo está restabelecido**;
- fechar a aba sem assinar e "Pular" seguiram para a próxima minuta, como na 1.10.0.

O autor não assinou as minutas, porque elas são de outra vara e ficaram para a equipe de lá. Por isso, o efeito depois da assinatura (não sobrar aba em branco e a tela do processo atualizar) não foi observado nesta versão. Ele decorre do vínculo conferido acima: a aba aberta pelo próprio PJe, que sempre teve esse vínculo, nunca apresentou o defeito.

## Observação

As duas correções já estão na linha de desenvolvimento da 2.0 (`dev-2.0`, 1.99.2.2 e 1.99.2.3). Quando a STI analisar a 2.0, encontrará o mesmo código nesses pontos.
