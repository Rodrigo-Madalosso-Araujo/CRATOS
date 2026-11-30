/*
 * conteudo/sniper.js — content script do SNIPER (sniper.pdpj.jus.br).
 *
 * ═══ COMO ANDA ═══
 * O SNIPER é um app Angular: tudo acontece num documento só. O CRATOS
 *   1. injeta o grampo de LEITURA (conteudo/sniper-api.js), que repassa as respostas
 *      que a própria página recebe de sniper-api.pdpj.jus.br/v2/;
 *   2. espera o formulário (se pedir login, é você quem entra);
 *   3. informa o nº do processo e espera o SNIPER carregar as partes do polo passivo;
 *   3b. (1.9.7) deixa marcadas em "Pessoa Pesquisada" SÓ as partes marcadas no CRATOS, e
 *      confere opção por opção antes de seguir — divergiu, para sem iniciar nada;
 *   4. ajusta as fontes conforme as Preferências (todas, de fábrica);
 *   5. clica em "Iniciar investigação" — e mais nada;
 *   6. lê, das respostas da API, o resultado de cada fonte e fabrica o RELATÓRIO e a
 *      CERTIDÃO (dois PDFs → background fabricar_pdf → Cofre + diário + pulso).
 *
 * ═══ REGRAS QUE NÃO SE DOBRAM ═══
 *  - NADA DE CONSTRIÇÃO: todo clique passa por `clicarSeguro`, que recusa elemento que
 *    remeta a bloqueio/restrição/constrição/penhora/indisponibilidade. O relatório
 *    não leva o "ID para bloqueio".
 *  - Erro de fonte nunca vira "nada encontrado"; fonte em andamento é certificada
 *    assim (o SNIPER não devolve nada depois — Rodrigo, 21/10).
 *  - Falha técnica (botão que não habilita, investigação que não cria) = faixa, NUNCA
 *    certidão.
 *  - O cadastro da Receita de cada parte ("Mais detalhes") ENTRA no começo do relatório
 *    (1.7.1, pedido do Rodrigo: o juiz defere e espera todos os dados).
 *  - O GRAFO DE VÍNCULOS ENTRA no fim do relatório (1.9.3, pedido do Rodrigo, 10/11): o
 *    CRATOS abre a aba "Grafo", lê o que a tela recebeu (/partes/ e /grafo/node/…) e o
 *    fundo REDESENHA cada grafo numa página, mais a ficha de cada terceiro
 *    (comum/grafo-sniper.js). Grafo que não carregou = "não pôde ser obtido", NUNCA
 *    "sem vínculos"; e a falha do grafo não derruba o relatório nem a certidão.
 *  - HTML dinâmico: este script não monta HTML (só a faixa, por textContent).
 */
(function iniciarSniper() {
  if (!/(^|\.)sniper\.pdpj\.jus\.br$/i.test(location.hostname)) return;
  console.log("CRATOS/SNIPER: content script ativo em", location.pathname);

  const VALIDADE_MS = 60 * 60 * 1000;      // login pode demorar; cada passo renova
  const ESPERA_FORM_MS = 10 * 60 * 1000;   // aguardando o login / a tela montar
  const ESPERA_BOTAO_MS = 20 * 1000;
  const ESPERA_CRIAR_MS = 60 * 1000;
  const ESPERA_INICIO_PESSOA_MS = 10 * 60 * 1000;   // 1.10.0: a pessoa confere com calma
  const ESPERA_FONTES_MS = 120 * 1000;
  const FOLGA_FINAL_MS = 3000;
  const ESPERA_INFO_MS = 15 * 1000;
  const ESPERA_GRAFO_MS = 45 * 1000;       // /partes/ + /grafo/node/{uuid} de cada parte
  const ESPERA_RELACOES_MS = 8 * 1000;     // /relationships (só o tom claro/escuro)
  const PAUSA_ANTES_DE_FECHAR_MS = 2500;
  const AVISO_CORTINA = "O CRATOS está fazendo a investigação no SNIPER. Aguarde — não feche nem clique nesta aba.";
  const PASSO_MS = 500;

  /* As 8 fontes (espelho de modulos/sniper.js — content script não importa módulo). */
  const FONTES = [
    { slug: "sisbajud", rotulo: "Sisbajud (contas)", tela: "contas" },
    { slug: "renajud", rotulo: "Renajud (veículos)", tela: "veiculos" },
    { slug: "serp", rotulo: "SERP/ONR (imóveis)", tela: "imoveis" },
    { slug: "anacjud", rotulo: "AnacJud (aeronaves)", tela: "aeronaves" },
    { slug: "embarcacao", rotulo: "Tribunal Marítimo (embarcações)", tela: "embarcacoes" },
    { slug: "bem-declarado", rotulo: "TSE (bens declarados)", tela: "bens declarados" },
    { slug: "sngb", rotulo: "SNGB (bens apreendidos)", tela: "bens apreendidos" },
    { slug: "sancao", rotulo: "CGU (sanções diversas)", tela: "sancoes diversas" },
  ];
  const rotuloFonte = (slug) => (FONTES.find((f) => f.slug === slug) || { rotulo: slug }).rotulo;

  /* Campos que NUNCA vão para o relatório: identificadores internos e o de bloqueio. */
  const CAMPO_OCULTO = /^(id_para_bloqueio|id_parte|uuid|id)$/i;
  const TITULO_OCULTO = /bloque|^id\b|^id parte$/i;

  /* A trava. Texto, rótulo, título ou ícone que remeta a constrição → não clica. */
  const PROIBIDO = /bloque|bloqu|restri|constri|penhor|indisponib|\bblock|\block\b|gavel/i;

  /* Pontos de saída para o mundo — trocáveis no teste (jsdom não navega). */
  const io = {
    clicar: (el) => el.click(),
    voltar: () => history.back(),
    /* 1.7.2: fecha a aba do SNIPER (o background fecha a aba de quem pediu) */
    fecharAba: () => browser.runtime.sendMessage({ tipo: "sniper_fechar_aba" }).catch(() => {}),
    agora: () => Date.now(),
    esperar: (ms) => new Promise((r) => setTimeout(r, ms)),
  };

  /* ── O GRAMPO e o que ele ouve ───────────────────────────────────────────── */
  const capturas = [];
  /* 1.9.0 (revisão de segurança): só se GUARDA o que a API respondeu enquanto houver
     tarefa do CRATOS. Sem tarefa, o ouvido sai e a lista é esvaziada. O grampo continua
     entrando cedo (o resultado da investigação chega ao abrir a página). */
  const ouvir = (ev) => {
    try {
      const d = JSON.parse(ev.detail);
      let json = null;
      try { json = d.corpo ? JSON.parse(d.corpo) : null; } catch (e) { /* não era JSON */ }
      let enviadoJson = null;
      try { enviadoJson = d.enviado ? JSON.parse(d.enviado) : null; } catch (e) { /* idem */ }
      capturas.push({ metodo: d.metodo, url: String(d.url || ""), status: d.status, json, enviado: enviadoJson });
    } catch (e) { /* evento malformado: ignora */ }
  };
  window.addEventListener("cratos:sniper:api", ouvir);
  function pararDeOuvir() {
    window.removeEventListener("cratos:sniper:api", ouvir);
    capturas.length = 0;
  }
  function injetarGrampo() {
    try {
      const s = document.createElement("script");
      s.src = browser.runtime.getURL("conteudo/sniper-api.js");
      s.async = false;
      (document.head || document.documentElement).appendChild(s);
      s.onload = () => s.remove();
    } catch (e) {
      console.error("CRATOS/SNIPER: falha ao injetar o grampo:", e);
    }
  }
  /* 1.10.0 (parecer da STI, M5): só com a extensão ligada (ou quando for ligada). */
  Store.quandoLigada(injetarGrampo);

  Store.get("sniper_estado").then(async (est) => {
    if (!(await Store.ligada())) { console.log("CRATOS/SNIPER: extensão desligada."); pararDeOuvir(); return; }
    if (!est || !est.ativo) { pararDeOuvir(); return; }
    const idade = io.agora() - new Date(est.abertoEm || 0).getTime();
    if (idade > VALIDADE_MS) { console.log("CRATOS/SNIPER: estado antigo — ignorando."); pararDeOuvir(); return; }
    await processar(est);
  }).catch((e) => falhar(null, e));

  /* ═══ O FLUXO ═══ */
  async function processar(est) {
    try {
      /* Aba recarregada DEPOIS do clique: não clica de novo (seria outra investigação). */
      if (est.fase === "investigando") {
        await encerrarSemCertidao(est, "a aba do SNIPER recarregou depois de iniciada a investigação" +
          (est.idInvestigacao ? ` (nº ${est.idInvestigacao})` : "") + ". Para não duplicar, o CRATOS não " +
          "iniciou outra. Confira no Histórico de investigações do SNIPER e certifique à mão, se for o caso");
        return;
      }

      avisar("aguardando o formulário do SNIPER (se pedir login, entre; eu sigo sozinho)…");
      const campoProc = await aguardar(() => campoProcesso(), ESPERA_FORM_MS, () => {
        if (termosNaTela()) avisar("o SNIPER está pedindo o aceite dos Termos de Uso. O aceite é seu: aceite na tela e eu sigo.");
      });
      if (!campoProc) throw new Error("o formulário do SNIPER (Nº do processo) não apareceu.");
      await salvar(est, { fase: "formulario" });
      /* 1.7.2 (Rodrigo, 21/10): a cortina do INFOJUD — daqui em diante quem mexe na tela é
         o CRATOS. Renovada a cada fase (ela some sozinha em 3 min, por segurança). */
      cortina();

      /* 3. nº do processo → partes */
      avisar("informando o processo e esperando o SNIPER carregar as partes…");
      const alvo = formatarProcesso(est.numeroDigitos);
      const { cap: capPartes } = await informarProcesso(campoProc, alvo);
      if (!capPartes) throw new Error("o SNIPER não carregou as partes do processo depois de colar e de digitar o número " +
        "(a resposta não chegou). Confira o número na tela.");
      const numUrl = digitos((capPartes.url.match(/\/v2\/processo\/([^/]+)\/passiva/i) || [])[1]);
      if (numUrl !== est.numeroDigitos) {
        throw new Error(`a tela do SNIPER está com outro processo (${formatarProcesso(numUrl)}). Nada foi iniciado.`);
      }
      const partes = (Array.isArray(capPartes.json) ? capPartes.json : [])
        .map((p) => ({ nome: String((p && p.nome) || "").trim(), doc: digitos(p && p.documento), selecionada: !(p && p.selecionada === false) }))
        .filter((p) => p.doc.length === 11 || p.doc.length === 14);
      if (!partes.length) {
        await encerrarSemCertidao(est, "o SNIPER não trouxe nenhuma parte com CPF/CNPJ no polo passivo deste processo. " +
          "Nada foi iniciado");
        return;
      }

      /* 3b. 1.9.7 (Rodrigo, 18/11) — só as partes marcadas no CRATOS. O SNIPER traz TODO o
         polo passivo marcado; o CRATOS desmarca quem não foi marcado no painel. Parte
         marcada que o SNIPER não lista (ex.: um terceiro) segue como "não listada", como
         sempre. Nenhuma marcada na lista do SNIPER = nada a investigar: para sem iniciar. */
      const querDocs = new Set((est.docsPainel || []).map((p) => digitos(p.doc)).filter((d) => d.length === 11 || d.length === 14));
      const partesAlvo = partes.filter((p) => querDocs.has(p.doc));
      if (!partesAlvo.length) {
        await encerrarSemCertidao(est, "nenhuma das partes marcadas no CRATOS aparece no polo passivo que o SNIPER trouxe " +
          "para este processo. Nada foi iniciado");
        return;
      }
      avisar("deixando marcadas no SNIPER só as partes marcadas no CRATOS…");
      cortina();
      const selecao = await selecionarPessoas(new Set(partesAlvo.map((p) => p.doc)));
      if (!selecao.ok) throw new Error(selecao.motivo + " Nada foi iniciado.");

      /* 4. fontes */
      const marcadas = await ajustarFontes(est.config.fontes || []);

      /* 5. o clique — 1.10.0 (parecer da STI, A1): do CRATOS só com o início automático
         ligado nas Preferências; desligado (padrão), a pessoa confere e clica. */
      const botao = await aguardar(() => { const b = botaoIniciar(); return b && !b.disabled ? b : null; }, ESPERA_BOTAO_MS);
      if (!botao) throw new Error("o botão \"Iniciar investigação\" não habilitou. Nada foi iniciado.");
      const auto = !!(est.config && est.config.iniciarAuto);
      const ehPost = (c) => c.metodo === "POST" && /\/v2\/investigacao\/?(\?|$)/i.test(c.url);
      let capCriar;
      if (auto) {
        await salvar(est, { fase: "investigando", iniciadaEm: new Date(io.agora()).toISOString(), iniciadaPor: "automatico" });
        avisar("iniciando a investigação…");
        cortina();
        await Store.marco("SNIPER", est.numProcesso, "a investigação foi iniciada no SNIPER");   // 1.9.3
        clicarSeguro(botao);
        /* 6. a investigação criada */
        capCriar = await aguardar(() => capturas.find(ehPost), ESPERA_CRIAR_MS);
        if (!capCriar) throw new Error("o SNIPER não confirmou a criação da investigação (a resposta não chegou). Confira no Histórico.");
      } else {
        tirarCortina();
        await salvar(est, { fase: "aguardando_inicio" });
        CratosFaixa.mostrar("sniper", "o processo, as partes e as fontes estão marcados. Confira e clique em " +
          "INICIAR INVESTIGAÇÃO — o início é seu. Depois eu leio o resultado sozinho.", "#facc15");
        /* 1.99.2: a vez da pessoa aparece também no painel do processo. */
        try { if (globalThis.CratosVez) globalThis.CratosVez.avisar("SNIPER",
          "A página do SNIPER está liberada. O processo, as partes e as fontes estão marcados: confira e clique em Iniciar investigação. O início é seu. Depois eu leio o resultado sozinho."); } catch (e) { /* nada */ }
        /* 6. a investigação criada (pelo clique da pessoa) */
        capCriar = await aguardar(() => capturas.find(ehPost), ESPERA_INICIO_PESSOA_MS);
        try { if (globalThis.CratosVez) globalThis.CratosVez.fim("SNIPER"); } catch (e) { /* nada */ }
        if (!capCriar) throw new Error("a investigação não foi iniciada em 10 minutos. Nada foi certificado; se você " +
          "clicou em Iniciar investigação, confira no Histórico do SNIPER.");
        /* a partir daqui, recarregar a aba não pode levar a outro início */
        await salvar(est, { fase: "investigando", iniciadaEm: new Date(io.agora()).toISOString(), iniciadaPor: "servidor" });
        await Store.marco("SNIPER", est.numProcesso, "a investigação foi iniciada no SNIPER");
        cortina();
      }
      if (!(capCriar.status >= 200 && capCriar.status < 300)) {
        throw new Error(`o SNIPER recusou iniciar a investigação (HTTP ${capCriar.status}${mensagemDe(capCriar.json)}).`);
      }
      const enviado = capCriar.enviado || {};
      if (enviado.numero_processo && digitos(enviado.numero_processo) !== est.numeroDigitos) {
        throw new Error("o SNIPER registrou a investigação para outro processo. Confira no Histórico; não certifico.");
      }
      const id = String((String((capCriar.json || {}).url_investigacao || "").match(/(\d+)\/?\s*$/) || [])[1] || "");
      if (!id) throw new Error("o SNIPER criou a investigação, mas não informou o número. Confira no Histórico.");
      await salvar(est, { idInvestigacao: id });
      const enviadas = Array.isArray(enviado.sistemas) && enviado.sistemas.length ? enviado.sistemas.map(String) : marcadas;
      /* A certidão certifica QUEM O SNIPER RECEBEU (doc_partes), nunca quem se pretendia
         mandar; sem doc_partes na resposta, vale a seleção conferida na tela (1.9.7). */
      const docsEnviados = Array.isArray(enviado.doc_partes) ? enviado.doc_partes.map(digitos) : selecao.marcadas.slice();
      const esperados = partesAlvo.map((p) => p.doc);
      const divergencia = esperados.length !== docsEnviados.length ||
        esperados.some((d) => docsEnviados.indexOf(d) < 0) || docsEnviados.some((d) => esperados.indexOf(d) < 0);

      avisar(`investigação nº ${id} criada. Lendo o resultado de cada fonte…`);
      const rotaFonte = (slug) => new RegExp(`/v2/investigacao/${id}/sistemas/${slug.replace(/[-]/g, "\\-")}/?(\\?|$)`, "i");
      await aguardar(() => enviadas.every((s) => capturas.some((c) => rotaFonte(s).test(c.url))), ESPERA_FONTES_MS);
      await io.esperar(FOLGA_FINAL_MS);

      const capInfo = capturas.filter((c) => new RegExp(`/v2/investigacao/${id}/?(\\?|$)`, "i").test(c.url) && c.metodo === "GET").pop();
      if (capInfo && capInfo.json && capInfo.json.numero_processo) {
        const n16 = digitos(capInfo.json.numero_processo);
        if (n16 && est.numeroDigitos.indexOf(n16) !== 0) {
          throw new Error("a investigação aberta na tela é de outro processo. Não certifico; confira no SNIPER.");
        }
      }

      const fontes = enviadas.map((slug) => {
        const cap = capturas.filter((c) => rotaFonte(slug).test(c.url)).pop();
        return Object.assign({ slug, rotulo: rotuloFonte(slug) }, interpretarFonte(cap));
      });
      const investigadas = docsEnviados.map((d) => partes.find((p) => p.doc === d) || { nome: "", doc: d });

      /* 1.7.1 — cadastro da Receita de cada parte (o mesmo do "Mais detalhes"), pedido do
         Rodrigo (21/10): o SNIPER só o busca quando alguém abre a parte; o CRATOS abre, lê o
         que a tela recebeu (/v2/investigacao/{idParte}/info/) e volta aos resultados. */
      avisar("lendo os dados cadastrais de cada parte (Mais detalhes)…");
      cortina();
      /* 1.9.3 (11/11) — Preferências: processos e grafo podem ficar de fora (nem são buscados) */
      const querProcessos = !est.config || est.config.processos !== false;
      const querGrafo = !est.config || est.config.grafo !== false;
      const infos = await lerCadastros(investigadas.length, querProcessos);
      const cadastros = casarCadastros(investigadas, infos);
      /* 1.9.3 — o grafo de vínculos (aba "Grafo"); nunca lança */
      let grafo = { ok: false, omitido: true };
      if (querGrafo) {
        avisar("lendo o grafo de vínculos…");
        cortina();
        grafo = await lerGrafo(id, est.numProcesso || formatarProcesso(est.numeroDigitos));
      }
      const naoListadas = (est.docsPainel || []).filter((p) => !partes.some((x) => x.doc === p.doc));
      const naoConsultadas = FONTES.map((f) => f.slug).filter((s) => enviadas.indexOf(s) < 0);
      const dados = {
        numProcesso: est.numProcesso || formatarProcesso(est.numeroDigitos),
        numeroDigitos: est.numeroDigitos,
        id,
        criadaEm: capInfo && capInfo.json ? capInfo.json.created_at : null,
        consultaEm: new Date(io.agora()),
        iniciadaEm: est.iniciadaEm,
        iniciadaPor: est.iniciadaPor || "automatico",
        investigadas,
        cadastros,
        fontes,
        naoConsultadas,
        naoListadas,
        grafo,
        semProcessos: !querProcessos,
      };

      const base = `${pasta(est)}/${est.numeroDigitos}_${doisPrimeiros((investigadas[0] || {}).nome) || "parte"}`;
      const nomeRelatorio = `${base} SNIPER relatorio.pdf`.replace(/\s+/g, " ");
      const nomeCertidao = `${base} SNIPER certidao.pdf`.replace(/\s+/g, " ");
      /* 1.9.7: quem foi investigado vai ao diário (a certidão principal diz "em face de …") */
      const partesDiario = investigadas.map((p) => ({ nome: p.nome, doc: p.doc }));
      await enviarPdf(est, "RELATÓRIO DE INVESTIGAÇÃO PATRIMONIAL — SNIPER (CNJ)", montarRelatorio(dados), nomeRelatorio, "relatorio",
        grafo && grafo.ok && grafo.grafos.length ? grafo : null, montarRelatorioBlocos(dados),
        { processo: dados.numProcesso, investigacao: id, consultaEm: dados.consultaEm.toISOString() }, partesDiario);
      await enviarPdf(est, "CERTIDÃO — INVESTIGAÇÃO PATRIMONIAL (SNIPER/CNJ)", montarCertidao(dados, nomeRelatorio), nomeCertidao, "certidao",
        null, null, null, partesDiario);
      await salvar(est, { ativo: false, fase: "concluido" });
      tirarCortina();

      const resumo = fontes.map((f) => `${f.rotulo}: ${resumoCurto(f)}`).join(" · ");
      let txt = `investigação nº ${id} concluída e certificada. ${resumo}.`;
      if (naoListadas.length) {
        txt += ` Atenção: ${naoListadas.map((p) => p.nome || formatarDoc(p.doc)).join(", ")} não ` +
          `aparece(m) no polo passivo que o SNIPER trouxe, e não foi(ram) investigado(s).`;
      }
      if (divergencia) {
        txt += " Atenção: o SNIPER registrou a investigação com partes diferentes das marcadas no CRATOS; " +
          "a certidão diz quem o SNIPER de fato investigou. Confira.";
      }
      txt += " Esta aba vai fechar sozinha.";
      CratosFaixa.mostrar("sniper", txt, naoListadas.length || divergencia || fontes.some((f) => f.situacao === "erro" || f.situacao === "andamento" || f.situacao === "sem_resposta") ? "#facc15" : "#4ade80");
      /* 1.7.2 (Rodrigo, 21/10): fecha o SNIPER depois do download. Só no SUCESSO — em
         falha a aba fica aberta para conferência (por isso o SNIPER não está no
         HOST_CONVENIO do background, que o painel fecha em qualquer desfecho). */
      await io.esperar(PAUSA_ANTES_DE_FECHAR_MS);
      pararDeOuvir();
      io.fecharAba();
    } catch (e) {
      falhar(est, e);
    }
  }

  /* ═══ TELA ═══ */
  function campoProcesso() {
    return document.querySelector('input[formcontrolname="proc"]') ||
      Array.from(document.querySelectorAll("input")).find((i) => /n[ºo°]\s*do\s*processo/i.test(rotuloDe(i))) || null;
  }
  function botaoIniciar() {
    const campo = campoProcesso();
    const escopo = (campo && campo.closest("form")) || document;
    return Array.from(escopo.querySelectorAll("button")).find((b) => /iniciar\s+investiga/i.test(textoDe(b))) || null;
  }
  function termosNaTela() {
    const t = (document.body && document.body.textContent) || "";
    return /termos?\s+de\s+uso/i.test(t) && !!Array.from(document.querySelectorAll("button"))
      .find((b) => /aceit|concord|li e /i.test(textoDe(b)));
  }
  function rotuloDe(el) {
    if (!el) return "";
    const partes = [];
    if (el.id) { const l = document.querySelector(`label[for="${cssEsc(el.id)}"]`); if (l) partes.push(l.textContent); }
    const mat = el.closest("mat-checkbox, mat-form-field, label");
    if (mat) partes.push(mat.textContent);
    partes.push(el.getAttribute("aria-label") || "");
    return partes.join(" ").replace(/\s+/g, " ").trim();
  }
  function textoDe(el) {
    if (!el) return "";
    return [el.textContent, el.getAttribute && el.getAttribute("aria-label"), el.getAttribute && el.getAttribute("title"), el.value]
      .filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
  }
  const semAcento = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

  /* A TRAVA de constrição. Lança: quem chama não consegue "esquecer" de conferir. */
  function clicarSeguro(el) {
    if (!el) throw new Error("elemento ausente para clicar.");
    const alvo = el.closest ? (el.closest("button, a, [role=button], mat-checkbox") || el) : el;
    const texto = textoDe(alvo) + " " + rotuloDe(el);
    if (PROIBIDO.test(texto)) {
      throw new Error("TRAVA: o CRATOS não clica em nada que remeta a bloqueio ou constrição no SNIPER (\"" +
        texto.slice(0, 60) + "\").");
    }
    io.clicar(el);
  }

  /* 1.7.1 — campo do processo. Teste ao vivo de 21/10: o "colar" do Rodrigo (Ctrl+V) faz o
     SNIPER carregar as partes na hora; o valor posto de uma vez pelo CRATOS NÃO — só destravou
     quando ele apagou um pedaço e redigitou. Então: cada TENTATIVA imita uma pessoa, e entre
     uma e outra o CRATOS confere se as partes CHEGARAM (a resposta da API), não o .value.
       1) apagar e digitar caractere por caractere (keydown/input/keyup), com a máscara —
          a que funcionou ao vivo (1.7.2 pôs na frente);
       2) colar (ClipboardEvent com o texto, como o Ctrl+V);
       3) idem, só os dígitos (máscara que insere a pontuação sozinha). */
  /* 1.7.2: a DIGITAÇÃO pegou de primeira no teste ao vivo (Rodrigo, 21/10) — vem antes. */
  const ESTRATEGIAS = ["digitar", "colar", "digitar_digitos"];
  const ESPERA_POR_TENTATIVA_MS = 6000;
  const partesChegaram = () => capturas.find((c) => /\/v2\/processo\/[^/]+\/passiva/i.test(c.url));

  async function informarProcesso(el, valor) {
    for (const modo of ESTRATEGIAS) {
      try { await tentarPreencher(el, valor, modo); } catch (e) { console.warn("CRATOS/SNIPER: tentativa", modo, "falhou:", e.message); }
      const cap = await aguardar(partesChegaram, ESPERA_POR_TENTATIVA_MS);
      if (cap) return { cap, modo };
    }
    return { cap: partesChegaram() || null, modo: null };
  }

  function definirValor(el, v) {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, v);
  }
  function teclar(el, tipo, ch) {
    try { el.dispatchEvent(new KeyboardEvent(tipo, { bubbles: true, cancelable: true, key: ch })); } catch (e) { /* nada */ }
  }
  async function limpar(el) {
    el.focus();
    try { el.select(); } catch (e) { /* nada */ }
    if (el.value) {
      teclar(el, "keydown", "Backspace");
      definirValor(el, "");
      el.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "deleteContentBackward" }));
      teclar(el, "keyup", "Backspace");
    }
  }
  async function tentarPreencher(el, valor, modo) {
    await limpar(el);
    if (modo === "colar") {
      let tratado = false;
      try {
        const dt = new DataTransfer();
        dt.setData("text/plain", valor);
        tratado = !el.dispatchEvent(new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData: dt }));
      } catch (e) { /* ambiente sem ClipboardEvent: cai na inserção abaixo */ }
      if (!tratado || digitos(el.value) !== digitos(valor)) {
        definirValor(el, valor);
        el.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertFromPaste", data: valor }));
      }
    } else {
      const texto = modo === "digitar_digitos" ? digitos(valor) : valor;
      for (const ch of texto) {
        teclar(el, "keydown", ch);
        teclar(el, "keypress", ch);
        definirValor(el, el.value + ch);
        el.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText", data: ch }));
        teclar(el, "keyup", ch);
        await io.esperar(15);
      }
    }
    el.dispatchEvent(new Event("change", { bubbles: true }));
  }

  /* Marca/desmarca as fontes conforme as Preferências. Devolve os slugs marcados. */
  async function ajustarFontes(desejadas) {
    const caixas = Array.from(document.querySelectorAll('input[type="checkbox"]'));
    const marcadas = [];
    for (const f of FONTES) {
      const cx = caixas.find((c) => semAcento(rotuloDe(c)).indexOf("(" + f.tela + ")") >= 0);
      if (!cx) continue;
      const quer = desejadas.indexOf(f.slug) >= 0;
      if (!!cx.checked !== quer) { clicarSeguro(cx); await io.esperar(150); }
      if (cx.checked) marcadas.push(f.slug);
    }
    return marcadas;
  }

  /* ═══ PESSOA PESQUISADA (1.9.7, Rodrigo, 18/11) ═══
     O campo é um mat-select MÚLTIPLO do Angular Material (estrutura lida no SNIPER em
     18/11): <mat-form-field class="… process-person-option …"><mat-select role="combobox"
     aria-controls="mat-select-N-panel">. Aberto, o painel é um div#mat-select-N-panel
     role="listbox" no overlay (fora do campo), com:
       · a 1ª opção, uma AÇÃO (classe option-select__action-all) — não é pessoa: ignorada;
       · uma mat-option por pessoa, com aria-selected e o texto "NOME 000.000.000-00".
     A opção é casada pelo DOCUMENTO, nunca pelo nome. Cada clique alterna a pessoa (o
     painel múltiplo não fecha). Depois, CONFERE: alguma fora do lugar → mais uma volta; se
     ainda assim divergir, devolve falha e ninguém clica em "Iniciar investigação".
     Os cliques aqui NÃO passam pelo filtro de constrição do clicarSeguro: o que se clica
     é o NOME de uma pessoa (uma empresa pode ter "bloqueio" no nome). A garantia é outra:
     só se clica em mat-option DENTRO do painel ligado a este campo (aria-controls). */
  function campoPessoas() {
    const porClasse = document.querySelector("mat-form-field.process-person-option mat-select");
    if (porClasse) return porClasse;
    const campo = Array.from(document.querySelectorAll("mat-form-field"))
      .find((f) => /pessoa\s+pesquisada/i.test(semAcento((f.querySelector("mat-label, label") || {}).textContent || "")));
    return campo ? campo.querySelector("mat-select") : null;
  }
  function painelPessoas(gatilho) {
    const id = gatilho && gatilho.getAttribute("aria-controls");
    const p = id ? document.getElementById(id) : null;
    return p && p.getAttribute("role") === "listbox" ? p : null;
  }
  const RX_DOC = /\d{3}\.\d{3}\.\d{3}-\d{2}|\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}/g;
  function docDaOpcao(op) {
    const t = String(op.textContent || "");
    const fmt = t.match(RX_DOC);
    if (fmt && fmt.length) return digitos(fmt[fmt.length - 1]);
    const cru = t.match(/(?:^|\D)(\d{14}|\d{11})(?!\d)(?!.*\d)/);
    return cru ? cru[1] : "";
  }
  const opcoesPessoa = (painel) => Array.from(painel.querySelectorAll("mat-option, [role=option]"))
    .filter((o) => !o.classList.contains("option-select__action-all"));
  const selecionada = (o) => o.getAttribute("aria-selected") === "true";

  async function selecionarPessoas(querDocs) {
    const gatilho = campoPessoas();
    if (!gatilho) return { ok: false, motivo: "o campo \"Pessoa Pesquisada\" do SNIPER não apareceu." };
    if (!painelPessoas(gatilho)) io.clicar(gatilho);
    const painel = await aguardar(() => painelPessoas(gatilho), 5000);
    if (!painel) return { ok: false, motivo: "a lista do campo \"Pessoa Pesquisada\" do SNIPER não abriu." };
    let opcoes = [];
    for (let volta = 0; volta < 2; volta++) {
      opcoes = opcoesPessoa(painelPessoas(gatilho) || painel);
      if (!opcoes.length) break;
      let mexeu = false;
      for (const o of opcoes) {
        const quer = querDocs.has(docDaOpcao(o));
        if (selecionada(o) !== quer) { io.clicar(o); mexeu = true; await io.esperar(150); }
      }
      if (!mexeu) break;
      await io.esperar(300);
    }
    opcoes = opcoesPessoa(painelPessoas(gatilho) || painel);
    const marcadas = opcoes.filter(selecionada).map(docDaOpcao);
    const fora = opcoes.filter((o) => selecionada(o) !== querDocs.has(docDaOpcao(o)));
    const faltam = Array.from(querDocs).filter((d) => marcadas.indexOf(d) < 0);
    /* fecha a lista (Esc), como a pessoa faria */
    try {
      const alvoTecla = painelPessoas(gatilho) || gatilho;
      for (const t of ["keydown", "keyup"]) alvoTecla.dispatchEvent(new KeyboardEvent(t, { key: "Escape", code: "Escape", keyCode: 27, bubbles: true }));
    } catch (e) { /* nada */ }
    await aguardar(() => !painelPessoas(gatilho), 2000);
    if (!opcoes.length) return { ok: false, motivo: "a lista do campo \"Pessoa Pesquisada\" do SNIPER veio vazia." };
    if (fora.length || faltam.length) {
      return { ok: false, motivo: "não consegui deixar marcadas no SNIPER só as partes marcadas no CRATOS " +
        `(${fora.length + faltam.length} pessoa(s) fora do lugar na lista "Pessoa Pesquisada").` };
    }
    return { ok: true, marcadas };
  }

  /* ═══ GRAFO DE VÍNCULOS (1.9.3) ═══
     A aba "Grafo" pede /v2/investigacao/{id}/partes/ (as partes, com o uuid de cada uma no
     grafo), depois /v2/grafo/node/{uuid} de cada parte (o que a tela desenha: a parte e os
     vizinhos diretos) e /v2/grafo/node/{uuid}/relationships (o levantamento maior, que só
     diz se um nó tem relações não expandidas). O CRATOS clica na aba (via clicarSeguro),
     lê essas respostas e monta o MODELO; o desenho é do fundo. Se já estiverem nas
     capturas (a página às vezes carrega o grafo sozinha), nem clica. */
  function abaGrafo() {
    return Array.from(document.querySelectorAll('[role="tab"], .mat-mdc-tab, .mdc-tab, a, button'))
      .find((t) => { const x = String(t.textContent || "").replace(/\s+/g, " ").trim(); return x.length <= 30 && /(^|\s)grafo$/i.test(x); }) || null;
  }
  async function lerGrafo(id, numProcesso) {
    const meta = { processo: numProcesso, investigacao: id, consultaEm: new Date(io.agora()).toISOString() };
    const falha = (motivo) => ({ ok: false, motivo, meta });
    try {
      if (typeof CratosGrafoSniper === "undefined") return falha("o componente do grafo não carregou");
      const rxPartes = new RegExp(`/v2/investigacao/${id}/partes/?(\\?|$)`, "i");
      const rxNo = /\/v2\/grafo\/node\/([^/?#]+)\/?(\?|$)/i;
      const rxRel = /\/v2\/grafo\/node\/([^/?#]+)\/relationships\/?(\?|$)/i;
      const ok = (c) => c.metodo === "GET" && c.status >= 200 && c.status < 300 && c.json && typeof c.json === "object";
      const capPartes = () => capturas.filter((c) => ok(c) && rxPartes.test(c.url)).pop() || null;
      const uuids = () => {
        const c = capPartes();
        return c && Array.isArray(c.json) ? c.json.filter((p) => p && p.uuid && p.selecionada !== false).map((p) => String(p.uuid)) : [];
      };
      const respostas = (rx) => {
        const m = {};
        for (const c of capturas) { if (!ok(c)) continue; const k = (c.url.match(rx) || [])[1]; if (k) m[decodeURIComponent(k)] = c.json; }
        return m;
      };
      const completo = () => { const u = uuids(); const n = respostas(rxNo); return u.length && u.every((x) => n[x]) ? u : null; };
      if (!completo()) {
        const aba = abaGrafo();
        if (!aba) return falha("a aba \"Grafo\" não foi encontrada na tela do SNIPER");
        try { clicarSeguro(aba); } catch (e) { return falha("a aba \"Grafo\" não pôde ser aberta"); }
        await aguardar(completo, ESPERA_GRAFO_MS);
      }
      if (!capPartes()) return falha("o SNIPER não informou as partes do grafo (a resposta não chegou)");
      const u = uuids();
      if (u.length) await aguardar(() => { const r = respostas(rxRel); return u.every((x) => r[x]); }, ESPERA_RELACOES_MS);
      const nos = respostas(rxNo), rel = respostas(rxRel);
      const modelo = CratosGrafoSniper.montar({
        partes: u,
        nos: Object.fromEntries(u.filter((x) => nos[x]).map((x) => [x, nos[x]])),
        rel: Object.fromEntries(u.filter((x) => rel[x]).map((x) => [x, rel[x]])),
        meta,
      });
      if (!modelo.ok) return falha(modelo.motivo || "o SNIPER não carregou o grafo");
      return modelo;
    } catch (e) {
      return falha("erro ao ler o grafo (" + String((e && e.message) || e).slice(0, 120) + ")");
    }
  }

  /* ═══ CADASTRO DAS PARTES ("Mais detalhes") ═══ */
  const rxLinkParte = /investigacao-de-bens\/\d+\/parte\/(\d+)/;
  const linksParte = () => Array.from(document.querySelectorAll('a[href*="/parte/"]'))
    .filter((a) => rxLinkParte.test(String(a.getAttribute("href") || a.href || "")));
  async function lerCadastros(esperadas, querProcessos) {
    const lidos = [];
    const ids = [];
    /* os cartões das partes podem renderizar DEPOIS das respostas das fontes */
    await aguardar(() => linksParte().length >= Math.max(1, esperadas || 1), 10 * 1000);
    for (const a of linksParte()) {
      const idParte = (String(a.getAttribute("href") || a.href).match(rxLinkParte) || [])[1];
      if (idParte && ids.indexOf(idParte) < 0) ids.push(idParte);
    }
    for (const idParte of ids) {
      const rxInfo = new RegExp(`/v2/investigacao/${idParte}/info/?(\\?|$)`, "i");
      const rxProc = new RegExp(`/v2/investigacao/${idParte}/processos/?(\\?|$)`, "i");
      const acharInfo = () => capturas.find((c) => c.metodo === "GET" && rxInfo.test(c.url));
      const procs = () => capturas.filter((c) => c.metodo === "GET" && rxProc.test(c.url));
      let cap = acharInfo();
      let processos = null;
      const a = linksParte().find((x) => String(x.getAttribute("href") || x.href).indexOf(`/parte/${idParte}`) >= 0);
      if (a) {
        const urlAntes = location.href;
        let abriu = false;
        try { clicarSeguro(a); abriu = true; } catch (e) { console.warn("CRATOS/SNIPER:", e.message); }
        if (abriu) {
          if (!cap) cap = await aguardar(acharInfo, ESPERA_INFO_MS);
          /* 1.7.3 — aba "Processos" do "Mais detalhes" (pedido do Rodrigo, 21/10): ações em
             nome da parte. A aba é que dispara o /processos/. */
          if (querProcessos !== false) processos = await lerProcessos(procs);
          if (location.href !== urlAntes) {
            io.voltar();
            await aguardar(() => location.href === urlAntes && linksParte().length, 8000);
          }
        }
      }
      const info = cap && cap.status >= 200 && cap.status < 300 && cap.json && typeof cap.json === "object" ? cap.json : null;
      if (info || processos) lidos.push({ idParte, info, processos });
    }
    return lidos;
  }

  /* Aba "Processos": clica, espera o /processos/ e, se a resposta disser que há mais
     páginas NO SERVIDOR, avança a paginação da tela até juntar tudo (teto de 20). Se a
     resposta já trouxer todos (paginação só da tela — o mais provável), não clica em nada. */
  async function lerProcessos(procs) {
    const aba = Array.from(document.querySelectorAll('[role="tab"], .mat-mdc-tab, .mdc-tab'))
      .find((t) => /^\s*processos\s*$/i.test(t.textContent || ""));
    if (!aba) return null;
    const antes = procs().length;
    try { clicarSeguro(aba); } catch (e) { return null; }
    const primeira = await aguardar(() => procs()[antes] || null, ESPERA_INFO_MS);
    if (!primeira) return null;
    if (!(primeira.status >= 200 && primeira.status < 300)) return { itens: [], total: null, erro: `HTTP ${primeira.status}` };
    let pag = paginaProcessos(primeira.json);
    const itens = pag.itens.slice();
    let paginas = 1;
    while ((pag.next || (pag.total != null && itens.length < pag.total)) && paginas < 20) {
      const prox = Array.from(document.querySelectorAll("button"))
        .find((b) => /pr[oó]xima p[aá]gina|next page/i.test(b.getAttribute("aria-label") || b.textContent || ""));
      if (!prox || prox.disabled) break;
      const n = procs().length;
      try { clicarSeguro(prox); } catch (e) { break; }
      const cap = await aguardar(() => procs()[n] || null, ESPERA_INFO_MS);
      if (!cap || !(cap.status >= 200 && cap.status < 300)) break;
      pag = paginaProcessos(cap.json);
      if (!pag.itens.length) break;
      itens.push(...pag.itens);
      paginas++;
    }
    const total = pag.total != null ? pag.total : null;
    return { itens: itens.map(normalizarProcesso), total };
  }
  function paginaProcessos(j) {
    if (Array.isArray(j)) return { itens: j, total: null, next: null };
    if (!j || typeof j !== "object") return { itens: [], total: null, next: null };
    const lista = [j.results, j.result, j.items, j.data, j.processos, j.content].find(Array.isArray) || [];
    const total = [j.count, j.total, j.totalElements, j.total_items, j.totalItens].find((x) => typeof x === "number");
    return { itens: lista, total: total != null ? total : null, next: j.next || null };
  }

  /* Uma ação → { numero, tribunal, classe (último nível), assunto, movimento }. Leitura
     tolerante aos nomes dos campos (a gravação da aba ainda não existe). */
  function normalizarProcesso(it) {
    const o = it && typeof it === "object" ? it : {};
    const chave = (rx) => { const k = Object.keys(o).find((x) => rx.test(x)); return k ? o[k] : undefined; };
    const nomeDe = (v) => {
      if (v == null) return "";
      if (typeof v === "string" || typeof v === "number") return String(v);
      if (Array.isArray(v)) return v.map(nomeDe).filter(Boolean).join("; ");
      return String(v.nome || v.descricao || v.name || v.label || v.titulo || "");
    };
    const ultimoNivel = (v) => {
      if (v == null) return "";
      if (Array.isArray(v)) return ultimoNivel(v[v.length - 1]);
      if (typeof v === "object") {
        const filho = v.filho || v.filhos || v.children || v.subclasse || v.sub;
        if (filho && (!Array.isArray(filho) || filho.length)) return ultimoNivel(filho);
        return nomeDe(v);
      }
      const partes = String(v).split(/\s*(?:\n|>|›|\|)\s*/).map((x) => x.trim()).filter(Boolean);
      return partes.length ? partes[partes.length - 1] : "";
    };
    const numero = String(chave(/^(numero|numero_?processo|numeroprocesso|processo|nr_?processo)$/i) || chave(/numero/i) || "");
    let movimento = chave(/movimento/i);
    if (movimento && typeof movimento === "object" && !Array.isArray(movimento)) {
      const data = movimento.data || movimento.dataHora || movimento.data_hora;
      movimento = (data ? dataHoraDe(data) + " — " : "") + nomeDe(movimento);
    }
    return {
      numero: digitos(numero).length === 20 ? formatarProcesso(numero) : numero,
      tribunal: nomeDe(chave(/^(tribunal|sigla_?tribunal|siglatribunal|orgao_?julgador_?tribunal)$/i) || chave(/tribunal/i)),
      classe: ultimoNivel(chave(/^classe/i) || chave(/classe/i)),
      assunto: nomeDe(chave(/^assunto/i) || chave(/assunto/i)),
      movimento: nomeDe(movimento),
    };
  }

  /* Casa cada cadastro com a parte pelo CPF/CNPJ que vem nele; o que não casar vai junto
     da primeira parte sem cadastro (ordem da tela). Cada entrada traz { info, processos }. */
  function casarCadastros(investigadas, lidos) {
    const docDe = (info) => {
      for (const k of Object.keys(info || {})) if (/^(cnpj|cpf)$/i.test(k.trim())) return digitos(info[k]);
      return "";
    };
    const sobra = (lidos || []).map((x) => (x && (x.info !== undefined || x.processos !== undefined) ? x : { info: x, processos: null }));
    const saida = investigadas.map((p) => {
      const i = sobra.findIndex((x) => docDe(x.info) === p.doc);
      const e = i >= 0 ? sobra.splice(i, 1)[0] : null;
      return { parte: p, info: e ? e.info : null, processos: e ? e.processos : null };
    });
    for (const e of sobra) {
      const vaga = saida.find((x) => !x.info && !x.processos && !docDe(e.info));
      if (vaga) { vaga.info = e.info; vaga.processos = e.processos; }
      else saida.push({ parte: { nome: "", doc: docDe(e.info) }, info: e.info, processos: e.processos });
    }
    return saida;
  }

  /* ═══ LEITURA DAS RESPOSTAS ═══ */
  /* situacao: com_resultado | sem_resultado | erro | andamento | sem_resposta */
  function interpretarFonte(cap) {
    if (!cap) return { situacao: "sem_resposta", itens: [], colunas: [], mensagem: "" };
    if (!(cap.status >= 200 && cap.status < 300) || !cap.json || typeof cap.json !== "object") {
      return { situacao: "erro", itens: [], colunas: [], mensagem: `HTTP ${cap.status}${mensagemDe(cap.json)}` };
    }
    const j = cap.json;
    const itens = Array.isArray(j.result) ? j.result : [];
    const colunas = colunasDe(j.fields, itens);
    const extra = j.extra || {};
    const ed = j.extra_data || {};
    if (extra.error_msg && !itens.length) return { situacao: "erro", itens, colunas, mensagem: String(extra.error_msg) };
    if (ed.on_going && !itens.length) return { situacao: "andamento", itens, colunas, mensagem: String(ed.status_msg || "") };
    if (itens.length) {
      return { situacao: "com_resultado", itens, colunas,
        mensagem: ed.on_going ? String(ed.status_msg || "pesquisa ainda em andamento") : (extra.error_msg ? String(extra.error_msg) : "") ,
        parcial: !!(ed.on_going || extra.error_msg) };
    }
    return { situacao: "sem_resultado", itens, colunas, mensagem: "" };
  }

  function colunasDe(fields, itens) {
    let cols = (Array.isArray(fields) ? fields : [])
      .filter((f) => f && f.name && !CAMPO_OCULTO.test(f.name) && !TITULO_OCULTO.test(String(f.title || "")));
    const naTabela = cols.filter((f) => f.show_in_table);
    if (naTabela.length) cols = naTabela;
    if (!cols.length && itens.length) {
      cols = Object.keys(itens[0] || {}).filter((k) => !CAMPO_OCULTO.test(k)).map((k) => ({ name: k, title: k }));
    }
    return cols.map((f) => ({ name: String(f.name), title: String(f.title || f.name) }));
  }

  function valorTexto(v) {
    if (v == null || v === "") return "—";
    if (typeof v === "boolean") return v ? "Sim" : "Não";
    if (Array.isArray(v)) return v.length ? v.map(valorTexto).join("; ") : "—";
    if (typeof v === "object") {
      return Object.keys(v).filter((k) => !CAMPO_OCULTO.test(k)).map((k) => `${k}: ${valorTexto(v[k])}`).join(", ") || "—";
    }
    return String(v).replace(/\s+/g, " ").trim();
  }

  function mensagemDe(json) {
    if (!json || typeof json !== "object") return "";
    const m = json.detail || json.message || json.error || json.erro || json.mensagem;
    return m ? ` — "${String(typeof m === "string" ? m : JSON.stringify(m)).slice(0, 200)}"` : "";
  }

  function resumoCurto(f) {
    switch (f.situacao) {
      case "com_resultado": return `${f.itens.length} resultado${f.itens.length === 1 ? "" : "s"}${f.parcial ? " (parcial)" : ""}`;
      case "sem_resultado": return "nenhum resultado";
      case "erro": return "erro da fonte";
      case "andamento": return "em andamento";
      default: return "sem resposta";
    }
  }

  /* ═══ OS DOIS PDFs ═══ */
  function montarRelatorio(d) {
    const L = ["",
      `Processo: ${d.numProcesso}`,
      `Investigação no SNIPER: nº ${d.id}` + (d.criadaEm ? ` (criada em ${dataHoraDe(d.criadaEm)})` : ""),
      `Data e hora da consulta: ${dataBR(d.consultaEm)} ${hm(d.consultaEm)}`,
      "", `Pessoas investigadas (${d.investigadas.length}):`];
    d.investigadas.forEach((p, i) => L.push(`${i + 1}) ${p.nome ? p.nome + " - " : ""}CPF/CNPJ ${formatarDoc(p.doc)}`));
    if (d.cadastros && d.cadastros.length) {
      L.push("", d.semProcessos ? "DADOS CADASTRAIS (Receita Federal) DAS PARTES, conforme exibidos pelo SNIPER"
        : "DADOS CADASTRAIS (Receita Federal) E PROCESSOS DAS PARTES, conforme exibidos pelo SNIPER");
      d.cadastros.forEach((c, i) => {
        const p = c.parte || {};
        L.push(`${i + 1}) ${p.nome ? p.nome + " - " : ""}CPF/CNPJ ${formatarDoc(p.doc)}`);
        if (!c.info) L.push("   (dados cadastrais não obtidos do SNIPER)");
        else {
          for (const k of Object.keys(c.info)) {
            const v = c.info[k];
            if (k === "extra" && (!v || (typeof v === "object" && !Object.keys(v).length))) continue;
            L.push(`   ${k}: ${valorTexto(v)}`);
          }
        }
        if (d.semProcessos) return;
        const pr = c.processos;
        if (!pr) { L.push("   Processos em nome da parte: não obtidos do SNIPER."); return; }
        if (pr.erro) { L.push(`   Processos em nome da parte: o SNIPER retornou erro (${pr.erro}).`); return; }
        const parcial = pr.total != null && pr.itens.length < pr.total;
        L.push(`   PROCESSOS EM NOME DA PARTE (${parcial ? `${pr.itens.length} de ${pr.total}` : pr.itens.length}):`);
        if (!pr.itens.length) L.push("   nenhum.");
        pr.itens.forEach((x, k) => {
          const partes = [x.numero || "(sem número)", x.tribunal, x.classe, x.assunto ? `Assunto: ${x.assunto}` : "",
            x.movimento ? `Último movimento: ${x.movimento}` : ""].filter(Boolean);
          L.push(`   ${k + 1}) ${partes.join(" — ")}`);
        });
        if (parcial) L.push(`   (o SNIPER informou ${pr.total} processos; foram obtidos ${pr.itens.length}.)`);
      });
    }
    for (const f of d.fontes) {
      L.push("", `${f.rotulo.toUpperCase()} — ${resumoCurto(f)}`);
      if (f.situacao === "erro") L.push(`  A fonte retornou erro: ${f.mensagem || "(sem mensagem)"}.`);
      if (f.situacao === "andamento") L.push(`  Pesquisa em andamento no momento da consulta${f.mensagem ? ` ("${f.mensagem}")` : ""}.`);
      if (f.situacao === "sem_resposta") L.push("  O SNIPER não apresentou o resultado desta fonte até o momento da consulta.");
      if (f.situacao === "sem_resultado") L.push("  Nenhum registro encontrado.");
      if (f.parcial && f.mensagem) L.push(`  Observação do SNIPER: ${f.mensagem}.`);
      f.itens.forEach((it, i) => {
        f.colunas.forEach((c, k) => {
          L.push(`  ${k === 0 ? `${i + 1})` : "  "} ${c.title}: ${valorTexto(it ? it[c.name] : null)}`);
        });
        if (!f.colunas.length) L.push(`  ${i + 1}) ${valorTexto(it)}`);
      });
    }
    if (d.naoConsultadas.length) {
      L.push("", `Fontes não consultadas, por configuração do(a) usuário(a): ${d.naoConsultadas.map(rotuloFonte).join("; ")}.`);
    }
    if (d.semProcessos) L.push("", "PROCESSOS EM NOME DAS PARTES (DataJud): não incluídos, por configuração do(a) usuário(a).");
    L.push(...textoGrafoRelatorio(d));
    L.push("", "Relatório gerado pelo CRATOS a partir dos dados exibidos pelo SNIPER no momento da consulta.");
    return L;
  }

  /* 1.9.3 — o MESMO relatório em BLOCOS, para o fundo desenhar no padrão do grafo
     (comum/grafo-sniper.js → relatorio). O conteúdo é o das `linhas` acima: elas
     continuam indo junto e são o que sai se o desenho falhar. SÓ o relatório: a
     certidão segue em texto corrido (decisão do Rodrigo, 10/11). */
  const TOM_FONTE = { com_resultado: "ok", sem_resultado: "vazio", erro: "erro", andamento: "andamento", sem_resposta: "andamento" };
  const SELO_FONTE = { com_resultado: "com resultado", sem_resultado: "nenhum registro", erro: "erro da fonte", andamento: "em andamento", sem_resposta: "sem resposta" };
  function montarRelatorioBlocos(d) {
    const B = [];
    const doc = (p) => formatarDoc(p.doc);
    B.push({ t: "secao", texto: "Identificação" });
    B.push({ t: "kv", pares: [
      ["Processo", d.numProcesso],
      ["Investigação no SNIPER", `nº ${d.id}` + (d.criadaEm ? ` (criada em ${dataHoraDe(d.criadaEm)})` : "")],
      ["Data e hora da consulta", `${dataBR(d.consultaEm)} ${hm(d.consultaEm)}`],
    ].concat(d.iniciadaEm ? [["Iniciada pelo CRATOS", dataHoraDe(d.iniciadaEm)]] : []) });
    B.push({ t: "secao", texto: `Pessoas investigadas (${d.investigadas.length})` });
    B.push({ t: "tabela", colunas: [{ titulo: "#", peso: 0.5 }, { titulo: "Nome", peso: 6 }, { titulo: "CPF/CNPJ", peso: 3 }],
      linhas: d.investigadas.map((p, i) => [String(i + 1), p.nome || "—", doc(p)]) });
    B.push({ t: "secao", texto: "Resumo das fontes" });
    B.push({ t: "tabela", colunas: [{ titulo: "Fonte", peso: 5 }, { titulo: "Situação", peso: 3 }, { titulo: "Registros", peso: 1.6 }],
      linhas: d.fontes.map((f) => [f.rotulo, { texto: SELO_FONTE[f.situacao] || f.situacao, tom: TOM_FONTE[f.situacao] || "vazio" },
        f.situacao === "com_resultado" ? String(f.itens.length) + (f.parcial ? " (parcial)" : "") : "—"]) });
    if (d.naoConsultadas.length) B.push({ t: "par", tom: "nota", texto: `Fontes não consultadas, por configuração do(a) usuário(a): ${d.naoConsultadas.map(rotuloFonte).join("; ")}.` });

    if (d.cadastros && d.cadastros.length) {
      B.push({ t: "secao", texto: d.semProcessos ? "Dados cadastrais (Receita Federal) das partes" : "Dados cadastrais (Receita Federal) e processos das partes" });
      B.push({ t: "par", tom: "nota", texto: d.semProcessos
        ? "Conforme exibidos pelo SNIPER (\"Mais detalhes\" de cada parte, aba Dados). Processos em nome das partes (DataJud): não incluídos, por configuração do(a) usuário(a)."
        : "Conforme exibidos pelo SNIPER (\"Mais detalhes\" de cada parte, abas Dados e Processos)." });
      d.cadastros.forEach((c, i) => {
        const p = c.parte || {};
        B.push({ t: "sub", texto: `${i + 1}) ${p.nome || "(sem nome)"}`, nota: `CPF/CNPJ ${doc(p)}` });
        if (!c.info) B.push({ t: "par", tom: "nota", texto: "Dados cadastrais não obtidos do SNIPER." });
        else {
          B.push({ t: "kv", pares: Object.keys(c.info).filter((k) => !(k === "extra" && (!c.info[k] || (typeof c.info[k] === "object" && !Object.keys(c.info[k]).length))))
            .map((k) => [k, valorTexto(c.info[k])]) });
        }
        if (d.semProcessos) return;
        const pr = c.processos;
        if (!pr) { B.push({ t: "par", tom: "nota", texto: "Processos em nome da parte: não obtidos do SNIPER." }); return; }
        if (pr.erro) { B.push({ t: "par", tom: "alerta", texto: `Processos em nome da parte: o SNIPER retornou erro (${pr.erro}).` }); return; }
        const parcial = pr.total != null && pr.itens.length < pr.total;
        B.push({ t: "tabela", titulo: `Processos em nome da parte: ${parcial ? `${pr.itens.length} de ${pr.total}` : pr.itens.length}`, colunas: [{ titulo: "Número", peso: 3.4 }, { titulo: "Tribunal", peso: 1.3 }, { titulo: "Classe", peso: 2.6 }, { titulo: "Assunto", peso: 2.4 }, { titulo: "Último movimento", peso: 3.2 }],
          linhas: pr.itens.map((x) => [x.numero || "(sem número)", x.tribunal || "—", x.classe || "—", x.assunto || "—", x.movimento || "—"]) });
        if (parcial) B.push({ t: "par", tom: "nota", texto: `O SNIPER informou ${pr.total} processos; foram obtidos ${pr.itens.length}.` });
      });
    }

    if (d.semProcessos && !(d.cadastros && d.cadastros.length)) {
      B.push({ t: "par", tom: "nota", texto: "Processos em nome das partes (DataJud): não incluídos, por configuração do(a) usuário(a)." });
    }
    for (const f of d.fontes) {
      B.push({ t: "secao", texto: f.rotulo, selo: { texto: resumoCurto(f), tom: TOM_FONTE[f.situacao] || "vazio" } });
      if (f.situacao === "erro") { B.push({ t: "par", tom: "alerta", texto: `A fonte retornou erro: ${f.mensagem || "(sem mensagem)"}.` }); continue; }
      if (f.situacao === "andamento") { B.push({ t: "par", texto: `Pesquisa em andamento no momento da consulta${f.mensagem ? ` ("${f.mensagem}")` : ""}.` }); continue; }
      if (f.situacao === "sem_resposta") { B.push({ t: "par", texto: "O SNIPER não apresentou o resultado desta fonte até o momento da consulta." }); continue; }
      if (f.situacao === "sem_resultado") { B.push({ t: "par", texto: "Nenhum registro encontrado." }); continue; }
      if (f.parcial && f.mensagem) B.push({ t: "par", tom: "nota", texto: `Observação do SNIPER: ${f.mensagem}.` });
      if (f.colunas.length && f.colunas.length <= 4) {
        B.push({ t: "tabela", colunas: [{ titulo: "#", peso: 0.5 }].concat(f.colunas.map((c) => ({ titulo: c.title, peso: 3 }))),
          linhas: f.itens.map((it, i) => [String(i + 1)].concat(f.colunas.map((c) => valorTexto(it ? it[c.name] : null)))) });
      } else {
        f.itens.forEach((it, i) => {
          B.push({ t: "sub", texto: `Registro ${i + 1} de ${f.itens.length}` });
          B.push({ t: "kv", pares: f.colunas.length ? f.colunas.map((c) => [c.title, valorTexto(it ? it[c.name] : null)]) : [["Registro", valorTexto(it)]] });
        });
      }
    }

    const g = d.grafo;
    if (g) {
      B.push({ t: "secao", texto: "Grafo de vínculos" });
      for (const l of textoGrafoRelatorio(d).slice(2)) {
        if (/^ {2}Grafo \d+ — /.test(l) || /^ {4}\d+\) /.test(l)) continue;     // vão como tabela, abaixo
        B.push({ t: "par", texto: l.trim() });
      }
      if (g.ok) {
        for (const gr of g.grafos) {
          B.push({ t: "sub", texto: `Grafo ${gr.numero}`, nota: `Parte${gr.partes.length === 1 ? "" : "s"}: ${gr.partes.join("; ")}` });
          B.push({ t: "tabela", colunas: [{ titulo: "Terceiro vinculado", peso: 4 }, { titulo: "CPF/CNPJ", peso: 2.4 }, { titulo: "Vínculo", peso: 4.4 }],
            linhas: gr.terceiros.map((t) => [t.rotulo, t.doc ? t.doc.valor : "—",
              t.saida.map((r) => `${r.relacao} de ${r.nome}${r.data ? ` desde ${r.data}` : ""}`)
                .concat(t.entrada.map((r) => `${r.nome} é ${r.relacao}${r.data ? ` desde ${r.data}` : ""}`)).join("; ") || "—"]) });
        }
      }
    }
    B.push({ t: "espaco" });
    B.push({ t: "par", tom: "nota", texto: "Relatório gerado pelo CRATOS a partir dos dados exibidos pelo SNIPER no momento da consulta. " +
      "Nenhuma medida de constrição foi solicitada. O ID para bloqueio e os identificadores internos do SNIPER não são reproduzidos." });
    return B;
  }

  function montarCertidao(d, nomeRelatorio) {
    const quando = `${dataBR(d.consultaEm)}, às ${hm(d.consultaEm)}`;
    const L = ["",
      `Certifico e dou fé que, nesta data (${quando}), realizei investigação patrimonial no Sistema Nacional ` +
      `de Investigação Patrimonial e Recuperação de Ativos (SNIPER), do Conselho Nacional de Justiça, no ` +
      `processo nº ${d.numProcesso}, registrada no SNIPER sob o nº ${d.id}, com o resultado abaixo.`,
      "", `Pessoas investigadas (${d.investigadas.length}):`];
    d.investigadas.forEach((p, i) => L.push(`${i + 1}) ${p.nome ? p.nome + " - " : ""}CPF/CNPJ ${formatarDoc(p.doc)}`));
    L.push("", "Fontes consultadas e resultado:");
    d.fontes.forEach((f, i) => {
      let t;
      switch (f.situacao) {
        case "com_resultado":
          t = `${f.itens.length} registro${f.itens.length === 1 ? "" : "s"} encontrado${f.itens.length === 1 ? "" : "s"}` +
            (f.parcial && f.mensagem ? ` (o SNIPER indicou: "${f.mensagem}")` : "") + ".";
          break;
        case "sem_resultado": t = "nenhum registro encontrado."; break;
        case "erro":
          t = `a fonte retornou erro${f.mensagem ? ` ("${f.mensagem}")` : ""}; a consulta a esta fonte não pôde ser concluída.`;
          break;
        case "andamento":
          t = `pesquisa em andamento no momento da consulta${f.mensagem ? ` ("${f.mensagem}")` : ""}, sem resultado disponível.`;
          break;
        default: t = "o SNIPER não apresentou o resultado desta fonte até o momento da consulta.";
      }
      L.push(`${i + 1}) ${f.rotulo}: ${t}`);
    });
    if (d.naoConsultadas.length) {
      L.push("", `Fontes não consultadas, por configuração do(a) usuário(a): ${d.naoConsultadas.map(rotuloFonte).join("; ")}.`);
    }
    if (d.naoListadas.length) {
      L.push("", "Partes indicadas para a diligência que não constavam do polo passivo apresentado pelo SNIPER, e " +
        "por isso não foram investigadas: " +
        d.naoListadas.map((p) => `${p.nome ? p.nome + " - " : ""}CPF/CNPJ ${formatarDoc(p.doc)}`).join("; ") + ".");
    }
    if (d.fontes.some((f) => f.situacao === "erro" || f.situacao === "andamento" || f.situacao === "sem_resposta")) {
      L.push("", "As fontes com erro ou em andamento não tiveram resultado disponível até o momento desta certidão.");
    }
    L.push("", `O detalhamento dos registros encontrados consta do relatório anexo (${String(nomeRelatorio).split("/").pop()}), ` +
      "elaborado a partir dos dados exibidos pelo SNIPER no momento da consulta.");
    const temInfo = d.cadastros && d.cadastros.some((c) => c.info);
    const temProc = d.cadastros && d.cadastros.some((c) => c.processos && !c.processos.erro);
    if (temInfo || temProc) {
      L.push("", (temInfo && temProc
        ? "Os dados cadastrais das partes investigadas, conforme a Receita Federal, e os processos em nome delas, "
        : temInfo ? "Os dados cadastrais das partes investigadas, conforme a Receita Federal, "
          : "Os processos em nome das partes investigadas, ") +
        "tal como exibidos pelo SNIPER, também constam do relatório anexo.");
    }
    if (d.semProcessos) L.push("", "Os processos em nome das partes investigadas (DataJud) não foram incluídos, por configuração do(a) usuário(a).");
    L.push("", textoGrafoCertidao(d));
    /* 1.10.0 — quem clicou em "Iniciar investigação": a pessoa (padrão) ou o CRATOS,
       por configuração dela. */
    const quandoIni = d.iniciadaEm ? `, em ${dataHoraDe(d.iniciadaEm)}` : "";
    L.push("", (d.iniciadaPor === "servidor"
      ? `A investigação foi iniciada pelo(a) responsável por este ato, no formulário preparado pelo CRATOS${quandoIni}.`
      : `A investigação foi iniciada pelo CRATOS, a pedido do(a) responsável por este ato, que ligou o início ` +
        `automático nas Preferências${quandoIni}.`) + " Nenhuma medida de constrição foi solicitada.");
    L.push("", "Era o que me cumpria certificar.");
    return L;
  }

  /* Grafo no texto. Regra de ferro: falha técnica → "não pôde ser obtido"; só se diz
     que não há vínculo quando o SNIPER RESPONDEU e o grafo dele não tinha ligação. */
  const plural = (n, s, p) => `${n} ${n === 1 ? s : p}`;
  function textoGrafoRelatorio(d) {
    const g = d.grafo;
    if (!g) return [];
    const L = ["", "GRAFO DE VÍNCULOS (SNIPER)"];
    if (g.omitido) { L.push("  Não incluído, por configuração do(a) usuário(a)."); return L; }
    if (!g.ok) {
      L.push(`  O grafo de vínculos não pôde ser obtido do SNIPER no momento da consulta (${g.motivo || "motivo não identificado"}). ` +
        `Pode ser consultado no próprio SNIPER, investigação nº ${d.id}.`);
      return L;
    }
    if (!g.grafos.length) {
      L.push("  O grafo exibido pelo SNIPER não apresentou vínculos das partes investigadas com terceiros.");
      return L;
    }
    L.push(`  O SNIPER exibiu ${plural(g.grafos.length, "grafo", "grafos")} de vínculos, com ${plural(g.totalTerceiros, "terceiro vinculado", "terceiros vinculados")} ` +
      "às partes investigadas. Cada grafo foi redesenhado pelo CRATOS em página própria, ao final deste relatório, seguido da " +
      "ficha de cada terceiro (os \"Detalhes do objeto\" exibidos pelo SNIPER).");
    for (const gr of g.grafos) {
      const ps = gr.partes.join("; ");
      L.push(`  Grafo ${gr.numero} — parte${gr.partes.length === 1 ? "" : "s"}: ${ps}${/\.$/.test(ps) ? "" : "."}`);
      gr.terceiros.forEach((t, i) => {
        /* a direção importa: "Sócio de X" (o terceiro tem o vínculo) ≠ "X é Sócio" (X tem) */
        const desde = (r) => (r.data ? ` desde ${r.data}` : "");
        const rels = t.saida.map((r) => `${r.relacao} de ${r.nome}${desde(r)}`)
          .concat(t.entrada.map((r) => `${r.nome} é ${r.relacao}${desde(r)}`));
        L.push(`    ${i + 1}) ${t.rotulo}${t.doc ? ` - ${t.doc.tipo} ${t.doc.valor}` : ""}${rels.length ? ": " + rels.join("; ") : ""}`);
      });
    }
    if (g.semVinculos && g.semVinculos.length) {
      L.push(`  Sem vínculos no grafo do SNIPER: ${g.semVinculos.join("; ")}.`);
    }
    L.push("  Vínculos que o SNIPER não expandiu no grafo (marcados com * na impressão dele) não constam.");
    return L;
  }
  function textoGrafoCertidao(d) {
    const g = d.grafo;
    if (g && g.omitido) return "O grafo de vínculos do SNIPER não foi incluído, por configuração do(a) usuário(a).";
    if (!g || !g.ok) {
      return `O grafo de vínculos não pôde ser obtido do SNIPER no momento da consulta; pode ser consultado no próprio SNIPER, investigação nº ${d.id}.`;
    }
    if (!g.grafos.length) return "O grafo de vínculos exibido pelo SNIPER não apresentou vínculos das partes investigadas com terceiros.";
    return `O grafo de vínculos exibido pelo SNIPER (${plural(g.grafos.length, "grafo", "grafos")}, ${plural(g.totalTerceiros, "terceiro vinculado", "terceiros vinculados")}) ` +
      "foi redesenhado no relatório anexo, com a ficha de cada terceiro; vínculos não expandidos pelo SNIPER não constam.";
  }

  async function enviarPdf(est, titulo, linhas, filename, detalhe, grafoSniper, blocos, metaBlocos, partesDiario) {
    await browser.runtime.sendMessage({
      tipo: "fabricar_pdf",
      convenio: "SNIPER",
      numProcesso: est.numProcesso,
      operacao: "consulta",
      detalhe,
      titulo,
      linhas,
      filename,
      grafoSniper: grafoSniper || undefined,
      relatorioSniper: blocos || undefined,          // 1.9.3: o relatório desenhado
      relatorioSniperMeta: blocos ? metaBlocos : undefined,
      partes: Array.isArray(partesDiario) ? partesDiario : undefined,   // 1.9.7
    }).catch(() => { /* Promise rejeita no FF mesmo baixando; presunção de sucesso */ });
  }

  /* ═══ ESTADO, FAIXA, UTILITÁRIOS ═══ */
  async function aguardar(cond, ms, aCada) {
    const passos = Math.max(1, Math.ceil(ms / PASSO_MS));
    for (let i = 0; i <= passos; i++) {
      let r = null;
      try { r = cond(); } catch (e) { r = null; }
      if (r) return r;
      if (aCada && i % 10 === 0) { try { aCada(); } catch (e) { /* nada */ } }
      if (i < passos) await io.esperar(PASSO_MS);
    }
    return null;
  }
  async function salvar(est, patch) {
    const novo = Object.assign({}, est, patch, { abertoEm: new Date(io.agora()).toISOString() });
    Object.assign(est, novo);
    await Store.set("sniper_estado", novo);
    return novo;
  }
  async function encerrarSemCertidao(est, motivo) {
    await salvar(est, { ativo: false, fase: "sem_certidao", motivo });
    try {
      await Store.set("orq_conv_feito", {
        convenio: "SNIPER", numProcesso: est.numProcesso, operacao: "consulta",
        ok: false, feitos: 0, esperados: 2, motivo, em: io.agora(),
      });
    } catch (e) { /* nada */ }
    tirarCortina();
    CratosFaixa.mostrar("sniper", `${motivo}.`, "#facc15");
  }
  function falhar(est, e) {
    const msg = String((e && e.message) || e);
    pararDeOuvir();
    tirarCortina();
    CratosFaixa.parar("sniper", msg + " Nenhuma certidão foi gerada.");
    if (est) {
      Store.set("sniper_estado", Object.assign({}, est, { ativo: false, fase: "erro", erro: msg })).catch(() => {});
      Store.set("orq_conv_feito", {
        convenio: "SNIPER", numProcesso: est.numProcesso, operacao: "consulta",
        ok: false, feitos: 0, esperados: 2, motivo: msg, em: io.agora(),
      }).catch(() => {});
    }
  }
  function avisar(t) { return CratosFaixa.mostrar("sniper", t, "#facc15"); }
  function cortina() { try { if (typeof CratosOverlay !== "undefined") CratosOverlay.mostrar(AVISO_CORTINA); } catch (e) { /* nada */ } }
  function tirarCortina() { try { if (typeof CratosOverlay !== "undefined") CratosOverlay.esconder(); } catch (e) { /* nada */ } }
  /* 1.99.2: a cortina do SNIPER é a cortina inerte da 2.0 (comum/faixa.js): cobre só as
     fases automáticas e sai antes da vez da pessoa (Iniciar investigação). */

  function digitos(s) { return String(s == null ? "" : s).replace(/\D/g, ""); }
  function formatarProcesso(d) {
    const x = digitos(d);
    return x.length === 20 ? x.replace(/(\d{7})(\d{2})(\d{4})(\d)(\d{2})(\d{4})/, "$1-$2.$3.$4.$5.$6") : x;
  }
  function formatarDoc(d) {
    const x = digitos(d);
    if (x.length === 11) return x.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
    if (x.length === 14) return x.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5");
    return x || "(sem documento)";
  }
  function doisPrimeiros(nome) {
    return String(nome || "").trim().split(/\s+/).slice(0, 2).join(" ").replace(/[/\\:*?"<>|]/g, "");
  }
  function pasta(est) {
    return String(((est.config || {}).pasta) || "CRATOS").replace(/[\\:*?"<>|]/g, "").trim() || "CRATOS";
  }
  const p2 = (n) => String(n).padStart(2, "0");
  function dataBR(d) { return `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()}`; }
  function hm(d) { return `${p2(d.getHours())}:${p2(d.getMinutes())}`; }
  function dataHoraDe(iso) {
    const d = new Date(iso);
    return isNaN(d.getTime()) ? String(iso) : `${dataBR(d)} ${hm(d)}`;
  }
  function cssEsc(s) {
    return (window.CSS && CSS.escape) ? CSS.escape(s) : String(s).replace(/[^a-zA-Z0-9_-]/g, "\\$&");
  }

  /* Ganchos de teste (jsdom). */
  if (typeof window !== "undefined") {
    window.__cratosSniper = {
      io, processar, capturas, interpretarFonte, colunasDe, valorTexto, montarRelatorio, montarCertidao,
      clicarSeguro, ajustarFontes, formatarProcesso, casarCadastros, normalizarProcesso, paginaProcessos,
      lerGrafo, abaGrafo, montarRelatorioBlocos,
    };
  }
})();
