# CRATOS — Atualização automática pelo GitHub (1.9.0 a 1.9.9)

> **DESLIGADA desde a 1.10.0** (parecer da STI de 27/11/2026, item C1). A 1.10.0 não tem
> `update_url`, e o botão "Procurar atualização" saiu das Preferências. As versões passam a
> ser homologadas e distribuídas pela STI do TRT18. O mecanismo volta, com outro endereço,
> quando houver o repositório oficial (a pedir no Jira do CSJT). Nenhuma entrada nova entra
> no `updates.json` deste repositório sem acerto com a STI. O texto abaixo é o histórico.

A partir da 1.9.0, o `manifest.json` traz:

```
"update_url": "https://raw.githubusercontent.com/Rodrigo-Madalosso-Araujo/CRATOS/main/updates.json"
```

O Firefox consulta esse arquivo cerca de uma vez por dia. Também dá para forçar em `about:addons` → engrenagem → "Procurar atualizações". Quando o arquivo lista uma versão maior que a instalada, o Firefox baixa o xpi do `update_link`, confere o `update_hash` e instala.

- **Quem está na 1.8.7 ou antes instala a 1.9.0 à mão, uma vez.** As anteriores não têm o `update_url`.
- **Assinatura na AMO:** sempre **"Por conta própria" (On your own / unlisted)**. Em extensão listada na loja, a Mozilla não aceita `update_url`. No validador local, use `addons-linter --self-hosted`.
- **O repositório tem de ficar PÚBLICO.** O Firefox lê o `updates.json` sem login.
- **Só entra no `updates.json` a versão que o Rodrigo decidir distribuir** (combinado em 21/10: versão homologada). Esse arquivo é o portão: o que não estiver nele não chega a ninguém.

## Rotina a cada versão nova (ex.: 1.9.1)

1. **Assinar** a versão na AMO ("Por conta própria") e salvar o xpi assinado em `assinados\` com o nome **`cratos-X.Y.Z.xpi`, tudo em minúsculas** (convenção desde 26/10). É o mesmo nome que vai na release, e o GitHub diferencia maiúsculas: o arquivo segue direto, sem renomear. Avisar o Claude.
2. O Claude calcula o SHA-256 e prepara um **PR** que acrescenta a entrada no `updates.json` (na raiz do repositório). Ele **não** faz o merge.
   ```json
   { "version": "1.9.1",
     "update_link": "https://github.com/Rodrigo-Madalosso-Araujo/CRATOS/releases/download/v1.9.1/cratos-1.9.1.xpi",
     "update_hash": "sha256:<64 hexadecimais>",
     "browser_specific_settings": { "gecko": { "strict_min_version": "140.0" } } }
   ```
3. O Rodrigo **cria a release** `v1.9.1` no GitHub e anexa o xpi assinado com o nome **exato** `cratos-1.9.1.xpi` (o proxy da sessão não deixa o Claude criar release nem tag).
4. **Só depois** o Rodrigo faz o merge do PR. Nessa ordem, ninguém recebe link quebrado.
5. Conferir: em `about:addons` → "Procurar atualizações", numa máquina com a versão anterior.

Ao trocar de hospedagem (ex.: a STI passa a hospedar), muda-se o `update_url` numa versão seguinte, distribuída ainda pelo endereço antigo. A partir dela, vale o endereço novo.

## Primeira vez (antes de distribuir a 1.9.0)

Pôr `updates.json` na raiz do `main` do repositório. Pode ir vazio (`"updates": []`), porque a 1.9.0 é instalada à mão. Enquanto o arquivo não existir, o Firefox só registra um erro silencioso e nada acontece.

## Histórico de publicações

| versão | data | xpi assinado (SHA-256) | PR do updates.json | release |
|---|---|---|---|---|
| 1.9.1 | 26/10/2026 | `1e08a9d171c4d1f54283dfdd79552106f1752ae019b791617f2f2c3c9a06f2a1` | #3 (junto com src/testes/manual da 1.9.1) | `v1.9.1` — a criar pelo Rodrigo, antes do merge |
| 1.9.2 | 05/11/2026 | `322156532640c154682f6542c6b7e9e0a5305ea941fce2e1953bca4bba09f465` | #4 (junto com src/testes/manual da 1.9.2) | `v1.9.2` — a criar pelo Rodrigo, antes do merge |
| 1.9.3 | 11/11/2026 | `3093f079068ae11e8773f9fe2f3a808c049769464058138d94a1bab5aa041181` | #5 (junto com src/testes/manual da 1.9.3) | `v1.9.3` — a criar pelo Rodrigo, antes do merge |
| 1.9.6 | 16/11/2026 | `f0e5131a93b767fde2c86be7336d7e02969e31d532fec5df18725bc89105d398` | #6 (junto com src/testes/manual da 1.9.6) | `v1.9.6` — antes do merge |
| 1.9.7 | 18/11/2026 | `b427fe147ecc1f50177aff5311831f5df0278d0c9abc7d4cd5529683da49f49c` | junto com src/testes da 1.9.7 | `v1.9.7` — antes do merge |
| 1.9.9 | 24/11/2026 | `ffcec198fb5d9537863d55180e6253455d64d78462bb0c66fcf9bf0b3218fc8c` | junto com src/testes da 1.9.8 e da 1.9.9 | `v1.9.9` — antes do merge |

A 1.9.1 é a primeira versão entregue pela atualização automática. Ela foi publicada para testar o mecanismo, com só o Rodrigo na 1.9.0. Daqui em diante vale o portão: versão homologada.

A 1.9.2 foi publicada completa por decisão do Rodrigo (05/11), antes da homologação pela STI, para acompanhar o curso de operação; eventuais correções seguem em versões seguintes.

A 1.9.3 também foi publicada completa por decisão do Rodrigo (11/11), antes da homologação pela STI e sem o teste ao vivo de todos os itens (o "Refazer" depende de casos raros); o teste fica com os colegas das varas, no uso, com retorno ao Rodrigo.

A 1.9.4 e a 1.9.5 foram assinadas e **não publicadas** (números queimados): a 1.9.4 não juntava a transferência já enviada ao banco, e a 1.9.5 não tinha as correções do primeiro lote real.

A 1.9.6 também foi publicada por decisão do Rodrigo (13/11, confirmada em 16/11), antes da homologação pela STI, depois do teste ao vivo do lote "Coletar respostas SAB" de 12/11 (três processos juntados, sem falhas). É a versão que substitui a extensão SABRe nas varas.

A 1.9.7 (18/11) leva o CRATOS ao PJe dos 24 TRTs. O uso nos demais tribunais está autorizado pelo CSJT, por requisição direta entre as presidências (informado pelo Rodrigo em 18/11). Como a lista de hosts muda, o Firefox pede a quem atualizar que autorize as permissões novas.

A 1.9.7 também foi publicada por decisão do Rodrigo (18/11), antes da homologação pela STI, depois do teste ao vivo no TRT19 (captura, terceiros, SAB ausente) e no TRT18 (certidão com "em face de", SNIPER só com a parte marcada, SAB na inclusão e na baixa, verificação de disponibilidade). Sem manual em PDF nesta versão: o manual não mudou, só o carimbo de versão.

A **1.9.8 foi assinada (24/11) mas não publicada**: logo depois, o Rodrigo achou que o CENSEC recusa a data final igual a hoje, e a consulta ficava parada. A correção saiu como 1.9.9, que leva tudo o que a 1.9.8 trazia (juntada em qualquer TRT, CENSEC com período, teto de 300 e CANP, links no lote do SAB). O número 1.9.8 fica queimado; quem atualiza da 1.9.7 vai direto para a 1.9.9. Como a 1.9.9 pede uma permissão nova (`www.signo.org.br`, da CANP), o Firefox pede a quem atualizar que autorize.

A 1.9.9 foi publicada por decisão do Rodrigo (24/11), antes da homologação pela STI, depois do teste ao vivo do CENSEC com CEP e CANP no TRT18 e da juntada aprovada no TRT3 por um servidor de lá. No mesmo teste, o servidor do TRT3 relatou o INFOJUD parado depois do 10º registro; o código do INFOJUD não muda desde a 1.9.6. Resolvido sem código: o servidor limpou o cache do navegador e funcionou (24/11).

A **1.10.0** (27/11) é a versão especial de homologação, em resposta ao parecer da STI de 27/11/2026 (avaliação da 1.9.9). Não tem `update_url` e **não entra no `updates.json`** por decisão própria: como chega a quem já está na 1.9.x (última entrada do `updates.json`, com o aval da STI, ou reinstalação manual) é ponto a combinar com a STI. O que mudou, item por item: [`HOMOLOGACAO-1.10.0.md`](../HOMOLOGACAO-1.10.0.md).
