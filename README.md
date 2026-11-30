# CRATOS

**Central de Recursos para Automação de Tarefas e Operações Sistêmicas**
Extensão Firefox (Manifest V2) que captura os dados do processo no PJe e
**prepara** a execução de convênios (consultas e registro) para o processo em
tela, no âmbito do TRT da 18ª Região.

> Versão: **1.10.0** · Compatibilidade: Firefox 140+ (ESR 140 ou superior) · Este repositório é
> disponibilizado para fins de **homologação** pelo Tribunal.
> Última versão **homologada** pela STI: **1.6.5** (release `v1.6.5`). A **1.10.0** é a versão
> especial que responde ao parecer da STI de 27/11/2026 (avaliação da 1.9.9); o que mudou em
> cada item está em [`HOMOLOGACAO-1.10.0.md`](./HOMOLOGACAO-1.10.0.md).

---

## Princípio de escopo (o mais importante)

**O CRATOS prepara; quem confirma, assina e envia é sempre o usuário.** Em todos
os convênios, sem exceção. A extensão automatiza o trabalho repetitivo
(preencher formulários, ler respostas de API, montar certidões) e **para antes
de qualquer ato irreversível** — não clica em "Assinar", não confirma bloqueios,
não envia. O ato definitivo é sempre uma ação humana consciente.

**Consultas × atos (1.10.0).** Nos **atos** (constrição e desconstrição no SAB,
RENAJUD, CNIB e SerasaJUD; juntada e assinatura no PJe), o último clique é sempre
humano. Nas **consultas**, o envio só é automático por escolha expressa do usuário
nas Preferências — e vem **desligado**: o INFOJUD monta os pedidos e para antes do
"Enviar" do e-CAC; o SNIPER prepara o formulário e para antes de "Iniciar
investigação". Ligadas, a certidão registra que foi automático, por configuração.
O envio automático do INFOJUD vem da extensão InfoJOB, aprovada pela CSI para uso no
Tribunal (Solicitação 29898, 16/07/2026, versão 2.2.4).

> **Ressalva (CCS, desde a 1.6.1).** Duas Preferências do CCS — aceitar o Termo
> de Uso e enviar o pedido de detalhamento — podem ser **ligadas pelo próprio
> usuário**; vêm **desligadas** de fábrica. Ligadas, o envio só ocorre com a
> marcação conferida (todas as linhas pretendidas e nenhuma fora do critério), e
> a certidão de envio registra que o ato foi automático, por configuração do
> usuário, com a hora — para rastreabilidade.

## Convênios cobertos

- **INFOJUD** (eCAC / Receita Federal) — registro de solicitações e coleta das
  respostas na caixa postal; e, desde a 1.9.0, o "Recuperar NI – CNPJ": as empresas
  em que o executado pessoa física é o responsável, com certidão consolidada.
- **SAB / SISBAJUD** — inclusão (ordem de bloqueio) e baixa (interrupção); desde a 1.9.6,
  coleta e juntada das respostas com transferência, no processo e em lote.
- **RENAJUD** — inclusão e baixa de restrições de veículos.
- **CNIB** (indisponibilidade.onr.org.br) — inclusão e cancelamento total.
- **CENSEC / CEP** — consulta de escrituras e procurações.
- **SerasaJUD** — inclusão e baixa.
- **CCS** (Cadastro de Clientes do SFN / Banco Central) — requisição de
  relacionamentos, pedido de detalhamento e coleta das respostas (PDF do BCB +
  certidão do estado: quem respondeu e quem falta). Os anexos nascem sigilosos
  (LC 105/2001).
- **SNIPER** (investigação patrimonial, CNJ) — só investigação (nunca constrição):
  relatório das fontes + certidão fonte por fonte. Anexos sigilosos.
- **PREVJUD** (Dossiê Previdenciário, CNJ/INSS) — só o Dossiê Previdenciário, por CPF
  do executado pessoa física: PDFs oficiais do INSS + certidão documento por documento.
  Nunca abre o Dossiê Médico. Anexos sigilosos.

**Sistema fora do ar (desde a 1.9.0).** O botão "Verificar disponibilidade" mede o convênio
(até 3 tentativas, com o PJe como controle) e, só com a confirmação do usuário, gera
**certidão de indisponibilidade**. Falha técnica **nunca** vira certidão negativa.

Na **baixa**, quando o convênio não tem restrição ativa a retirar (RENAJUD, CNIB),
o CRATOS gera certidão desse fato em vez de terminar calado.

## Como funciona (arquitetura, em resumo)

- **Content scripts** rodam nas páginas dos sistemas (PJe e convênios) e dirigem
  a tela ou leem as respostas de API que o próprio site recebe.
- Onde o convênio tem **API JSON** (CENSEC, RENAJUD, SAB), um *grampo* injetado
  no contexto da página escuta/realiza a chamada **na mesma origem** — porque o
  content script, isolado, sairia sem a credencial de sessão. Esses grampos só
  leem o que a tela mostraria e nunca alteram requisição de terceiros.
- O **background** guarda o estado da fila de execução e monta os PDFs das
  certidões.

## Privacidade e tratamento de dados

- **Tudo acontece no navegador do próprio usuário**, dentro dos sistemas em que
  ele **já está autenticado**. As requisições são as mesmas que ele faria à mão.
- **Não há servidor do CRATOS, nem telemetria.** Nada é enviado para fora dos
  sistemas oficiais. Os dados de cada processo ficam no armazenamento local do
  Firefox **só enquanto a aba do processo estiver aberta**: ao fechá-la, são
  apagados (com confirmação, se houver certidão ainda não juntada), e o que sobrar
  é apagado quando o Firefox abre (desde a 1.9.0).
- **Sem atualização automática (desde a 1.10.0).** O `manifest.json` não tem
  `update_url`, e o botão "Procurar atualização" saiu das Preferências: a extensão
  não consulta nenhum endereço fora dos sistemas oficiais. Cada versão nova é
  homologada pela STI do TRT18 e distribuída por ela. A estrutura do mecanismo fica no
  código, desligada (`ENDERECO_ATUALIZACAO = null` em `src/background.js`), aguardando o
  repositório oficial a ser pedido no Jira do CSJT. (Da 1.9.0 à 1.9.9, o Firefox lia o
  `updates.json` deste repositório.)
- **Listas lidas das telas (desde a 1.9.2).** Para as Preferências, o CRATOS guarda
  só **nomes**: a lista de varas do e-CAC do próprio usuário (lida da tela, quando ele
  clica em "Ler as varas do meu e-CAC") e os nomes de órgãos e magistrados que o
  RENAJUD já devolve ao formulário durante uma tarefa do CRATOS. Documentos de
  magistrados não são guardados. A lista de órgãos do RENAJUD dos 24 TRTs vem
  embutida no pacote (`src/modulos/renajud-orgaos.js`, só nomes públicos de unidades).
- **Exportar/importar configurações (desde a 1.9.3).** O arquivo `.json` exportado
  pelas Preferências leva **só** as opções de configuração — nenhum dado de processo,
  de parte ou de identificação de quem exportou. A importação é uma **lista branca**
  derivada do próprio catálogo das Preferências (`src/comum/config-io.js`): arquivo
  grande, que não seja do CRATOS ou alterado fora dele é recusado inteiro; opção
  desconhecida, valor fora do previsto, texto longo ou com marcação e pasta com `../`
  são descartados; nada é gravado sem o usuário conferir as diferenças e confirmar.
- **SNIPER (desde a 1.9.3).** O relatório traz o grafo de vínculos redesenhado a partir
  das respostas que a própria tela do SNIPER recebe (o grampo é só de leitura), com a
  ficha de cada terceiro; o anexo é juntado sigiloso. Processos das partes (DataJud) e
  grafo podem ser desligados nas Preferências — aí nem são buscados (minimização), e o
  relatório e a certidão registram "não incluído, por configuração".
- **Juntada com resumo e visibilidade escolhida (desde a 1.10.0).** Antes de criar a
  minuta, o painel mostra o tipo do documento, os anexos (todos sigilosos) e a
  visibilidade às partes; nada é criado sem o clique em "Criar minuta". A visibilidade
  **não tem padrão de fábrica**: sem escolha, o CRATOS pergunta (a recomendada é "polo
  ativo e polo passivo": o sigilo dos anexos os protege de terceiros, não das partes, a
  quem a LC 105/2001, art. 3º, garante o acesso). A escolha antiga é apagada na
  atualização. O lote do SAB pede uma confirmação única, com a lista de processos.
- **Lançamentos no processo (1.10.0).** A inclusão do SAB lança o movimento 11382, que é
  o que leva o processo ao SAB (o painel avisa ao marcar o SAB). Chip e atividades no
  GIGS vêm desligados de fábrica (inclusive o chip do CCS, desde a 1.10.0).
- **"Refazer" da fila (desde a 1.9.3).** Cada convênio registra o ponto a partir do qual
  a ordem pode ter chegado ao sistema; daí em diante, nos atos de constrição, o painel
  **não** permite refazer — não há ordem em dobro.
- **SAB — respostas com transferência (desde a 1.9.6).** No processo, "Coletar SAB"
  monta uma certidão consolidada por determinação, com os relatórios de detalhamento
  das ordens com transferência anexos; o protocolo vai no título do anexo, e o que já
  está nos autos não é juntado de novo. Nas telas sem processo (Meu painel), o lote
  "Coletar respostas SAB" lê no SAB as ordens com transferência do dia útil anterior,
  junta processo a processo em minuta, mostra o relatório final e abre a assinatura
  assistida — o CRATOS nunca assina. Entra a ordem com transferência respondida ou com
  o desdobramento já enviado ao banco; bloqueio sem resposta fica de fora. Com
  remanescente R$ 0,00, o alerta diz "verificar garantia do juízo" (nunca "juízo
  garantido"), com atividade no GIGS opcional.
- **Baixa do SAB pela lista do processo (desde a 1.9.6).** Com duas ou mais
  determinações ativas, o usuário escolhe qual interromper antes da fila (nada vem
  marcado; dá para pular o SAB); sem nenhuma ativa, o painel avisa e segue.
- **Convênios em uso (desde a 1.9.6).** Primeiro bloco das Preferências: convênio
  desligado some da fila, dos botões de coleta, do lote, da disponibilidade e dos
  Primeiros passos. O SAB só aparece nos TRTs que o usam (3, 10 e 18).
- **CENSEC com período, teto de 300 e CANP (desde a 1.9.8).** A consulta à CEP tem
  período (10, 5, 3, 2 ou 1 ano até ontem, ou personalizado), escolhido nas Preferências; desde
  a 1.9.9 a data final é no máximo ontem, porque o CENSEC não aceita o dia de hoje. A CEP mostra no máximo 300 atos por
  busca: o CRATOS divide o período e busca de novo (até 10 buscas por parte) e, se não
  cobrir tudo, a certidão diz que é parcial. A CANP (atos de São Paulo, no Signo) entra
  num bloco da mesma certidão; o login no Signo é da pessoa (certificado digital).
- **Todos os TRTs (desde a 1.9.7).** O CRATOS funciona no PJe de qualquer TRT
  (`pje.trt1.jus.br` a `pje.trt24.jus.br`) e só onde o usuário tem sessão aberta no PJe
  daquele tribunal; o SAB e a verificação de disponibilidade usam o PJe da aba em que a
  pessoa está. O CSJT autorizou o TRT18 a distribuir a extensão diretamente aos demais
  tribunais, com a formalização entre eles.
- **"Em face de" na certidão de convênios (desde a 1.9.7).** A certidão consolidada
  diz contra quem cada convênio foi feito (nome e CPF/CNPJ): uma vez na abertura,
  quando as partes são as mesmas, ou em cada linha, quando diferem.
- **SNIPER só com as partes marcadas (desde a 1.9.7).** O CRATOS deixa marcadas no
  campo "Pessoa Pesquisada" só as partes marcadas no painel e confere antes de iniciar.
- A extensão **não pede, não guarda e não transmite senhas ou certificados**: o login
  (inclusive certificado digital e token por e-mail) é sempre feito pelo usuário. No
  e-CAC e no Signo, ela **reutiliza, dentro da própria página, o token da sessão** que o
  usuário já abriu (no e-CAC, a chave `tokenJWT`; no Signo, o cabeçalho que o próprio app
  envia e, na falta dele, só a chave `AUTH_TOKEN` do app), sem copiá-lo para fora dela:
  o token não vai para o storage da extensão nem para o content script.
- **Grampos só com a extensão ligada (desde a 1.10.0).** Os scripts que leem as
  respostas nas páginas dos convênios só entram com o interruptor do painel em
  "Ligado". Se um sistema oficial parar de funcionar, desligar o CRATOS e recarregar a
  página o deixa sem nenhum script da extensão.
- **Logs detalhados só sob demanda (desde a 1.10.0).** `console.log` só escreve com a
  Preferência "Diagnóstico" ligada (desligada de fábrica); avisos e erros continuam.
- Todo HTML montado com dado externo passa por `CratosHTML` (escape
  automático); `testes/teste-seguranca-html.js` varre o código-fonte e reprova
  `innerHTML` com dado.
- Dados protegidos pela **LGPD**. As permissões de host no `manifest.json`
  existem só para os domínios dos sistemas oficiais usados:

  | Host (só `https://`) | Para quê |
  |---|---|
  | `pje.trt1.jus.br` … `pje.trt24.jus.br` (os 24, um por um) | PJe e SAB do tribunal de quem usa (captura do processo, movimento, juntada) |
  | `*.receita.fazenda.gov.br` | eCAC / INFOJUD e caixa postal |
  | `renajud.pdpj.jus.br` | RENAJUD |
  | `indisponibilidade.onr.org.br` | CNIB |
  | `*.censec.org.br` | CENSEC / CEP |
  | `www.signo.org.br` | CANP — atos notariais de São Paulo (Signo/CNB-SP), desde a 1.9.8 |
  | `serasa-judicial.serasaexperian.com.br` | SerasaJUD |
  | `www3.bcb.gov.br` | CCS (Banco Central) |
  | `sniper.pdpj.jus.br` | SNIPER |
  | `previdenciario.pdpj.jus.br` | PREVJUD |

## Nota normativa (para a área avaliar)

O CRATOS é uma **automação determinística** de interface e de chamadas às APIs
dos próprios sistemas — **não é um sistema de inteligência artificial**. Assim, o
marco de IA no Judiciário (Res. CNJ 615/2025 e registro no Sinapses)
provavelmente **não se aplica**; ainda assim, a decisão sobre enquadramento e
sobre eventuais exigências de rastreabilidade cabe à área competente do Tribunal.
Para rastreabilidade, registre-se que todo ato definitivo permanece humano e que
os resultados caem em registro auditável do próprio PJe (movimentos, minutas,
certidões).

## Instalação para teste

1. Use o pacote **`.xpi` assinado** (distribuição *unlisted* na AMO), na versão
   homologada e distribuída pela STI, ou carregue-o temporariamente em
   `about:debugging` → "Este Firefox" → "Carregar extensão temporária". Desde a
   1.10.0 não há atualização automática.
2. Ao abrir um processo no PJe, o painel do CRATOS aparece; o interruptor de
   energia no cabeçalho liga/desliga a extensão.

## Testes

As suítes são de Node + jsdom, sem dependência de rede.

```bash
npm ci               # instala jsdom na versão travada do package-lock.json
cd testes
node teste-<nome>.js # roda uma suíte
```

Há **62 suítes / 1717 asserções**. A `teste-cnib.js` é lenta (~5 min, usa relógio
real); as demais são rápidas. Cada suíte imprime o próprio placar. O padrão do
projeto é que **teste novo reprove a versão anterior** — várias aceitam
`CRATOS_SRC=<pasta do .xpi descompactado>` para serem apontadas a uma versão
antiga. Ver `testes/INVENTARIO.md`.

> **Dados de teste são fictícios.** Todas as *fixtures* usam nomes, CPF/CNPJ e
> números de processo sintéticos — nenhum dado pessoal real.

## Estrutura

```
src/            código da extensão (é o que vira o .xpi)
  manifest.json
  background.js
  comum/        storage, APIs (PJe, caixa postal), faixa, relatório
  conteudo/     content scripts + grampos de API (contexto da página)
  modulos/      um por convênio (registro no catálogo + orquestração)
  opcoes/       tela de Preferências
  primeiros/    página "Primeiros passos" (abre na primeira instalação)
  icones/
testes/         suítes Node/jsdom + INVENTARIO.md
manual/         gerar-manual.js (gera o "CRATOS - Manual do Usuario.docx" da raiz)
distribuicao/   rotina da atualização automática (1.9.0–1.9.9; desligada desde a 1.10.0)
updates.json    lista de versões lida pelo Firefox até a 1.9.9 (sem entradas novas)
```

## Autoria

Rodrigo Madalosso Araujo — TRT da 18ª Região.
Contato / responsável pela homologação: `[preencher]`.

## Licença

Ver [`LICENSE`](./LICENSE).
