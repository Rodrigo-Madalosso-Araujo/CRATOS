/*
 * modulos/juntada.js — só CONFIGURAÇÃO.
 *
 * A juntada não é um convênio: não tem `executar`, não entra na fila do
 * orquestrador e não aparece na lista de convênios do painel. Ela existe aqui
 * apenas para ter um lugar próprio na tela de Preferências — o `catalogo()` do
 * Registro pede nome, rótulo e config, e nada mais.
 *
 * Por que não pendurar este toggle no SAB ou no INFOJUD: a juntada é do
 * PROCESSO, não de um convênio. Pendurada no lugar errado, ela seria procurada
 * onde não está — e é a mesma doença das três cópias da pasta de download.
 */
if (typeof Registro !== "undefined") {
  Registro.adicionar({
    nome: "juntada",
    rotulo: "Juntada da certidão no PJe",
    requer: [],
    config: {
      /* Decisão do Rodrigo em 20/08, implementada em 02/09 (1.1.1): o gatilho era
         automático, com Preferência para desligar.
         1.10.0 (parecer da STI de 27/11/2026, item A2): o padrão passa a "não", e
         mesmo ligado o CRATOS só PREPARA — mostra o resumo (anexos e visibilidade)
         e a minuta só é criada com o clique em "Criar minuta". O CRATOS não assina. */
      automatica: {
        tipo: "escolha",
        opcoes: [
          { valor: "sim", rotulo: "Ao terminar a fila, já mostrar o resumo da minuta para eu conferir e criar" },
          { valor: "nao", rotulo: "Não mostrar sozinho — eu uso o botão do painel" },
        ],
        padrao: "nao",
        rotulo: "Ao terminar os convênios",
      },
      /* 1.10.0 (A2) — visibilidade às partes SEM padrão de fábrica. Substitui a
         `visibilidadePartes` (multiselect com os dois polos marcados de saída), que
         deixa de ser lida: quem atualiza escolhe de novo (migração no fundo).
         Sem escolha, a primeira juntada pergunta. A escolha aparece no resumo antes
         de cada minuta e pode ser trocada ali. */
      visibilidade: {
        tipo: "escolha",
        opcoes: [
          { valor: "ambos", rotulo: "Polo ativo e polo passivo (recomendado)" },
          { valor: "ativo", rotulo: "Só o polo ativo" },
          { valor: "passivo", rotulo: "Só o polo passivo" },
          { valor: "nenhum", rotulo: "Nenhuma parte (só quem incluiu vê)" },
        ],
        padrao: null,
        rotulo: "Visibilidade dos documentos às partes",
        nota: "Os anexos dos convênios entram sigilosos no PJe. O sigilo do documento o protege de terceiros, não das " +
          "partes, a quem a lei garante o acesso (LC 105/2001, art. 3º), e é a prática das varas dar visibilidade aos " +
          "dois polos. Sem escolha aqui, o CRATOS pergunta na primeira juntada. A visibilidade aparece no resumo antes " +
          "de cada minuta, onde você pode trocá-la.",
      },
      aviso: {
        tipo: "aviso",
        texto: "Antes de criar a minuta, o CRATOS mostra um resumo (tipo do documento, anexos e " +
          "visibilidade às partes) e só cria com o seu clique. Depois PARA: conferir, anexar o que " +
          "faltar e assinar é sempre ato seu. Atenção: no PJe não existe diálogo de confirmação na " +
          "assinatura — se você já assinou algo na sessão, o clique em Assinar assina direto.",
      },
    },
  });
}
