/*
 * opcoes.js — tela de configurações do CRATOS.
 * Renderiza a partir do schema de cada módulo e PERSISTE em cratos:config.
 *
 * Tipos de controle suportados:
 *   toggle       -> { ativo: bool }                 (checkbox "consultar?")
 *   toggle_anos  -> { ativo: bool, anos: number }   (checkbox + seletor de anos)
 *   numero       -> number
 *   texto        -> string
 *   multiselect  -> string[]
 *   escolha      -> string (radio)
 *   select       -> string (dropdown compacto, opções fixas, com padrão)
 *   lista        -> string (select)
 *   aviso        -> NÃO é campo: só texto de orientação. Não entra no config
 *                   salvo (não tem data-tipo, então o salvar() nem o vê).
 */

(async function () {
  /* 1.5.5: todo HTML desta tela é montado com html`` (comum/storage.js): cada
     interpolação é escapada; só fragmentos html`` entram crus. Os AVISOS dos
     módulos têm <b>/<i> de propósito — passam por marcacaoLimitada(), que só
     deixa essas tags simples, sem atributo. */
  const html = CratosHTML.html;
  const alvo = document.getElementById("modulos");
  const { modulos } = await browser.runtime.sendMessage({ tipo: "catalogo" });
  const configSalva = (await Store.get(CHAVES.config)) || {};

  if (!modulos || !modulos.length) {
    alvo.innerHTML = `<p class="nota">Nenhum módulo de convênio registrado ainda.</p>`;
    renderSobre();
    return;
  }

  /* 1.9.2 — listas lidas das telas (varas do e-CAC, órgãos do RENAJUD) e o botão dos
     Primeiros passos, no topo. */
  const listas = {};
  try { listas.infojud_varas = await Store.get("infojud_varas"); } catch (e) { /* nada */ }
  try { listas.renajud_listas = await Store.get("renajud_listas"); } catch (e) { /* nada */ }
  try { listas.trt = await Store.get(CHAVES.trt); } catch (e) { /* nada */ }
  {
    const topo = document.createElement("div");
    topo.className = "campo";
    topo.id = "cx-topo-primeiros";
    CratosHTML.definir(topo, html`<button id="cx-primeiros" style="padding:7px 14px;background:#1a1a1a;color:#e8e8e8;border:1px solid #e11d1d;border-radius:7px;cursor:pointer">Abrir os Primeiros passos</button>
      <button id="cx-manual" style="padding:7px 14px;background:#1a1a1a;color:#e8e8e8;border:1px solid #444;border-radius:7px;cursor:pointer;margin-left:8px">Manual do usuário</button>
      <span class="nota">configuração guiada do essencial (vara do e-CAC, RENAJUD, pasta, juntada) · o <b>?</b> ao lado de cada convênio abre o manual na seção dele</span>`);
    alvo.appendChild(topo);
    topo.querySelector("#cx-primeiros").onclick = () => browser.runtime.sendMessage({ tipo: "abrir_primeiros" }).catch(() => {});
    topo.querySelector("#cx-manual").onclick = () => browser.runtime.sendMessage({ tipo: "abrir_manual" }).catch(() => {});
  }
  const dataBR = (ms) => { try { return new Date(Number(ms)).toLocaleDateString("pt-BR"); } catch (e) { return "?"; } };
  /* Troca as opções de um campo "lista" pela lista lida da tela, quando houver. */
  let cfgModAtual = null;
  function listaDinamica(esp) {
    if (esp.listaDinamica === "infojud_varas") {
      const l = listas.infojud_varas;
      if (l && Array.isArray(l.opcoes) && l.opcoes.length) {
        return { esp: Object.assign({}, esp, { opcoes: l.opcoes }), origem: `Lista lida do seu e-CAC em ${dataBR(l.em)} (${l.opcoes.length} varas).`, lida: true };
      }
      return { esp, origem: "Lista padrão (TRT18). Use o botão para ler a lista do seu e-CAC.", lida: false };
    }
    if (esp.listaDinamica === "renajud_orgaos") {
      const r = orgaosDoTribunal(cfgModAtual && cfgModAtual.tribunal);
      return { esp: Object.assign({}, esp, { opcoes: r.opcoes }), origem: r.origem, lida: r.opcoes.length > 0 };
    }
    return null;
  }
  /* 1.9.2 — órgãos do RENAJUD do tribunal EFETIVO: o escolhido nas Preferências; no
     "Automático", o do endereço do PJe que o CRATOS guardou; sem os dois, o da última lista
     lida. Fonte: a lista lida no uso (se for desse tribunal e mais nova) ou a embutida. */
  function orgaosDoTribunal(tribunalCfg) {
    const O = typeof CratosOrgaosRenajud !== "undefined" ? CratosOrgaosRenajud : null;
    const l = listas.renajud_listas;
    const lidaId = l && l.tribunal && l.tribunal.id;
    let id = "";
    if (tribunalCfg) id = O ? O.idDoNome(tribunalCfg) : "";
    else id = (O && O.idDoHost(listas.trt)) || lidaId || "";
    const lidaVale = l && Array.isArray(l.orgaos) && l.orgaos.length && lidaId === id &&
      (!O || Number(l.emOrgaos) >= Date.parse(O.geradoEm));
    if (lidaVale) return { id, opcoes: l.orgaos, origem: `Lista lida do RENAJUD em ${dataBR(l.emOrgaos)} (${id}, ${l.orgaos.length} órgãos).` };
    const emb = O && id ? O.orgaosDe(id) : [];
    if (emb.length) return { id, opcoes: emb, origem: `Lista do RENAJUD para ${id} (${emb.length} órgãos, coletada em ${O.geradoEm.split("-").reverse().join("/")}). Ela se atualiza sozinha a cada inclusão pelo CRATOS.` };
    return { id, opcoes: [], origem: "Escolha o tribunal acima, ou abra um processo no PJe uma vez (o CRATOS descobre o tribunal pelo endereço)." };
  }

  for (const mod of modulos) {
    const div = document.createElement("div");
    div.className = "modulo";
    div.dataset.modulo = mod.nome;
    /* 1.9.3 — "?" abre o manual na seção do convênio (âncora #cfg-<nome>, gerada pelo manual). */
    CratosHTML.definir(div, html`<h2>${mod.rotulo} <button class="cx-ajuda" data-secao="cfg-${mod.nome}" title="Ver no manual" aria-label="Ver ${mod.rotulo} no manual" style="margin-left:6px;width:22px;height:22px;padding:0;border-radius:50%;background:#1a1a1a;color:#e8e8e8;border:1px solid #555;cursor:pointer;font-size:12px;font-weight:700;vertical-align:middle">?</button></h2>`);
    div.querySelector(".cx-ajuda").onclick = (ev) => browser.runtime.sendMessage({ tipo: "abrir_manual", secao: ev.currentTarget.dataset.secao }).catch(() => {});
    const cfgMod = configSalva[mod.nome] || {};

    for (let [chave, esp] of Object.entries(mod.config || {})) {
      if (chave === "_grupos") {
        /* Grupos (INFOJUD: cpf | cnpj) vão LADO A LADO, numa faixa .grupos —
           as duas listas são espelhadas, e empilhadas obrigavam a rolar a tela
           para comparar CPF com CNPJ. O estilo mora no opcoes.html; aqui só
           montamos a estrutura. Os data-grupo continuam idênticos, então
           salvar() não muda nada. */
        const faixa = document.createElement("div");
        faixa.className = "grupos";
        for (const [nomeGrupo, grupo] of Object.entries(esp)) {
          const sub = document.createElement("div");
          sub.className = "grupo";
          sub.dataset.grupo = nomeGrupo;
          CratosHTML.definir(sub, html`<h3>${grupo.rotulo}</h3>`);
          const cfgGrupo = (cfgMod[nomeGrupo]) || {};
          for (const [ck, cesp] of Object.entries(grupo.campos)) {
            const campo = document.createElement("div");
            campo.className = "campo";
            const valor = cfgGrupo[ck] ?? cesp.padrao;
            if (cesp.tipo === "toggle" && cesp.rotuloAoLado) {
              /* 1.9.0 — opção que é uma frase (Recuperar NI): texto ao lado da caixa,
                 sem título em cima nem "Consultar". */
              CratosHTML.definir(campo, renderControle(ck, cesp, valor, { rotuloNoCheckbox: true }));
            } else {
              CratosHTML.definir(campo, html`<label>${cesp.rotulo || ck}</label>${renderControle(ck, cesp, valor)}`);
            }
            sub.appendChild(campo);
          }
          faixa.appendChild(sub);
        }
        div.appendChild(faixa);
        continue;
      }
      // aviso: bloco de orientação, sem rótulo e sem valor
      if (esp.tipo === "aviso") {
        const nota = document.createElement("div");
        nota.className = "campo";
        CratosHTML.definir(nota, renderAviso(esp));
        div.appendChild(nota);
        continue;
      }
      // campos soltos (vara, tipoProcesso, etc.)
      const campo = document.createElement("div");
      campo.className = "campo";
      /* 1.9.9 — campos com a mesma "linha" ficam lado a lado (datas do
         Personalizado do CENSEC). Só muda a moldura: os data-chave/data-tipo
         são os mesmos, então salvar() não percebe diferença. */
      if (esp.linha) {
        let faixa = div.lastElementChild;
        if (!(faixa && faixa.classList.contains("linha-campos") && faixa.dataset.linha === esp.linha)) {
          faixa = document.createElement("div");
          faixa.className = "linha-campos";
          faixa.dataset.linha = esp.linha;
          div.appendChild(faixa);
          if (esp.linhaNota) {
            const n = document.createElement("div");
            n.className = "nota linha-nota";
            n.textContent = esp.linhaNota;
            faixa.appendChild(n);
          }
        }
        faixa.insertBefore(campo, faixa.querySelector(".linha-nota"));
      }
      const valor = cfgMod[chave] ?? esp.padrao;
      /* 1.9.2 — lista lida da tela + nota explicativa do campo */
      cfgModAtual = cfgMod;
      const din = esp.listaDinamica ? listaDinamica(esp) : null;
      if (din) esp = din.esp;
      if (esp.tipo === "toggle") {
        /* Toggle solto (SAB, CENSEC): o rótulo é a própria frase da opção — ele
           vira o texto AO LADO do checkbox, sem duplicar num <label> acima. Antes,
           o checkbox mostrava um "Consultar" fixo e o rótulo aparecia por cima:
           "Aplicar o chip..." em cima, "Consultar" do lado. */
        CratosHTML.definir(campo, renderControle(chave, esp, valor, { rotuloNoCheckbox: true }));
      } else {
        CratosHTML.definir(campo, html`<label>${esp.rotulo || chave}</label>${renderControle(chave, esp, valor)}`);
      }
      if (din) {
        const n = document.createElement("div");
        n.className = "nota cx-origem-lista";
        n.dataset.lista = esp.listaDinamica;
        const salvoFora = valor && din.lida && !_resolverValorLista(valor, esp.opcoes || []);
        CratosHTML.definir(n, html`${din.origem}${salvoFora ? html` <span style="color:#f87171">A escolha salva ("${valor}") não está nesta lista: escolha de novo.</span>` : ""}`);
        campo.appendChild(n);
        if (esp.listaDinamica === "renajud_orgaos") {
          /* trocar o tribunal troca a lista de órgãos na hora */
          const selTrib = div.querySelector('select[data-chave="tribunal"]');
          const selOrg = campo.querySelector('select[data-chave="orgao"]');
          if (selTrib && selOrg) selTrib.addEventListener("change", () => {
            const r = orgaosDoTribunal(selTrib.value);
            const atual = selOrg.value;
            CratosHTML.definir(selOrg, html`<option value="">\u2014 selecione \u2014</option>${r.opcoes.map((o) =>
              html`<option value="${o}" ${o === atual ? "selected" : ""}>${o}</option>`)}`);
            n.textContent = r.origem;
          });
          /* "Perguntar de novo na próxima inclusão": limpa órgão e magistrado (quem mudou de lotação) */
          const b = document.createElement("button");
          b.id = "cx-renajud-reaprender";
          b.textContent = "Perguntar de novo na próxima inclusão";
          b.style.cssText = "margin-top:6px;padding:5px 12px;background:#1a1a1a;color:#e8e8e8;border:1px solid #444;border-radius:6px;cursor:pointer";
          b.onclick = async () => {
            try {
              const cfgT = (await Store.get(CHAVES.config)) || {};
              cfgT.renajud = Object.assign({}, cfgT.renajud || {}, { orgao: "", magistrado: "" });
              await Store.set(CHAVES.config, cfgT);
            } catch (e) { /* nada */ }
            if (selOrg) selOrg.value = "";
            const mag = div.querySelector('input[data-chave="magistrado"]');
            if (mag) mag.value = "";
            n.textContent = "Na próxima inclusão, o CRATOS pergunta o órgão e o magistrado e guarda.";
          };
          campo.appendChild(b);
        }
        if (esp.listaDinamica === "infojud_varas") {
          const b = document.createElement("button");
          b.id = "cx-ler-varas";
          b.textContent = "Ler as varas do meu e-CAC";
          b.style.cssText = "margin-top:6px;padding:5px 12px;background:#1a1a1a;color:#e8e8e8;border:1px solid #444;border-radius:6px;cursor:pointer";
          b.onclick = () => browser.runtime.sendMessage({ tipo: "infojud_ler_varas" }).catch(() => {});
          campo.appendChild(b);
        }
      }
      if (esp.nota) {
        const n = document.createElement("div");
        n.className = "nota";
        n.textContent = esp.nota;
        campo.appendChild(n);
      }
      if (!esp.linha) div.appendChild(campo);
    }
    alvo.appendChild(div);
  }
  aplicarConveniosEmUso();

  /* 1.9.4 — CONVÊNIOS EM USO (comum/convenios-uso.js). Desligado: a seção do convênio
     fica acinzentada, mas editável (a configuração continua guardada). SAB fora dos
     tribunais em que existe: nem a seção nem a chave aparecem (regra dura, 13/11). */
  function aplicarConveniosEmUso() {
    const U = globalThis.CratosConveniosUso;
    if (!U) return;
    const bloco = alvo.querySelector('.modulo[data-modulo="convenios"]');
    if (U.sabExiste(listas.trt) === false) {
      const sec = alvo.querySelector('.modulo[data-modulo="sab"]');
      if (sec) sec.style.display = "none";
      const ch = bloco && bloco.querySelector('[data-tipo="toggle"][data-chave="sab"]');
      const campo = ch && ch.closest(".campo");
      if (campo) campo.style.display = "none";
    }
    if (!bloco) return;
    const pintar = () => {
      for (const c of U.CONVENIOS) {
        const el = bloco.querySelector(`[data-tipo="toggle"][data-chave="${c.nome}"]`);
        const sec = alvo.querySelector(`.modulo[data-modulo="${c.nome}"]`);
        if (!el || !sec) continue;
        const desl = !el.checked;
        sec.classList.toggle("cx-desligado", desl);
        sec.style.opacity = desl ? "0.5" : "";
        let tag = sec.querySelector(".cx-tag-desligado");
        if (desl && !tag) {
          tag = document.createElement("span");
          tag.className = "cx-tag-desligado";
          tag.style.cssText = "margin-left:10px;font-size:12px;font-weight:400;color:#facc15";
          tag.textContent = "desligado em \"Convênios em uso\"";
          const h2 = sec.querySelector("h2");
          if (h2) h2.appendChild(tag);
        } else if (!desl && tag) tag.remove();
      }
    };
    bloco.querySelectorAll('[data-tipo="toggle"]').forEach((el) => el.addEventListener("change", pintar));
    pintar();
  }

  const barra = document.createElement("div");
  barra.style.cssText = "margin-top:20px;display:flex;gap:12px;align-items:center";
  barra.innerHTML = `
    <button id="cx-salvar" style="padding:9px 18px;background:#e11d1d;color:#fff;border:none;border-radius:7px;font-weight:600;cursor:pointer">Salvar configurações</button>
    <span id="cx-salvo" style="color:#4ade80;font-size:13px"></span>
    <span style="flex:1"></span>
    <button id="cx-exportar" type="button" class="botao-novidades" title="Salva um arquivo com as suas Preferências (backup, outro computador, colegas da unidade)">Exportar configurações</button>
    <button id="cx-importar" type="button" class="botao-novidades" title="Lê um arquivo exportado pelo CRATOS e mostra o que muda antes de aplicar">Importar configurações</button>
    <input id="cx-arquivo-config" type="file" accept=".json,application/json" style="display:none">`;
  alvo.appendChild(barra);
  document.getElementById("cx-salvar").onclick = salvar;
  /* 1.9.3 — exportar / importar (comum/config-io.js faz a lista branca) */
  document.getElementById("cx-exportar").onclick = () => exportarConfig().catch((e) => dizerIO("Não consegui exportar: " + e.message, "#ff6b6b"));
  document.getElementById("cx-importar").onclick = () => document.getElementById("cx-arquivo-config").click();
  document.getElementById("cx-arquivo-config").onchange = (ev) => {
    const f = ev.target.files && ev.target.files[0];
    ev.target.value = "";
    if (f) importarConfig(f).catch((e) => dizerIO("Não consegui importar: " + e.message, "#ff6b6b"));
  };

  /* 1.9.2 — a lista de varas chega enquanto as Preferências estão abertas (botão "Ler as
     varas do meu e-CAC"): troca as opções do menu SEM perder o que já foi escolhido aqui. */
  try {
    browser.storage.onChanged.addListener((mud) => {
      const k = mud["cratos:infojud_varas"];
      if (!k || !k.newValue || !Array.isArray(k.newValue.opcoes)) return;
      listas.infojud_varas = k.newValue;
      const sel = document.querySelector('.modulo[data-modulo="infojud"] select[data-chave="vara"]');
      if (!sel) return;
      const atual = sel.value;
      const opts = [html`<option value="">\u2014 selecione \u2014</option>`].concat(k.newValue.opcoes.map((o) =>
        html`<option value="${o.valor}" ${o.valor === atual ? "selected" : ""}>${o.rotulo}</option>`));
      CratosHTML.definir(sel, html`${opts}`);
      const n = document.querySelector('.cx-origem-lista[data-lista="infojud_varas"]');
      if (n) n.textContent = `Lista lida do seu e-CAC em ${dataBR(k.newValue.em)} (${k.newValue.opcoes.length} varas).` +
        (atual && !k.newValue.opcoes.some((o) => o.valor === atual) ? " A escolha salva não está nesta lista: escolha de novo." : "");
    });
  } catch (e) { /* nada */ }

  /* 1.10.0 (30/11): escolha gravada FORA desta aba (o painel guarda a visibilidade da
     juntada) aparece marcada aqui na hora — a aba aberta não fica mostrando o velho. */
  try {
    browser.storage.onChanged.addListener((mud) => {
      const k = mud[CRATOS_NS + CHAVES.config];
      if (!k || !k.newValue) return;
      for (const divMod of document.querySelectorAll(".modulo")) {
        const nome = divMod.dataset.modulo;
        const novo = k.newValue[nome] || {};
        const velho = (k.oldValue && k.oldValue[nome]) || {};
        for (const el of divMod.querySelectorAll('[data-tipo="escolha"]')) {
          if (el.closest(".grupo")) continue;
          const v = novo[el.dataset.chave];
          if (v == null || v === velho[el.dataset.chave]) continue;
          for (const r of el.querySelectorAll("input[type=radio]")) r.checked = r.value === v;
        }
      }
    });
  } catch (e) { /* nada */ }
  renderSobre();

  /* ═══ CARTÃO "SOBRE O CRATOS" ═══
   * Fecha a tela de Preferências dizendo, em uma olhada, o que esta coisa é e
   * o que ela faz com os dados de quem a usa.
   *
   * A versão sai do MANIFESTO, nunca de uma string escrita à mão: cartão que
   * anuncia versão errada é pior do que cartão nenhum, e é exatamente o tipo de
   * linha que se esquece de atualizar.
   *
   * O texto de privacidade é o do CRATOS, não o do InfoJOB. Aqui o estado de
   * cada convênio (cnib_estado, censec_estado, serasajud_estado…) é
   * SOBRESCRITO a cada operação, não apagado ao fim — dizer "removido
   * automaticamente ao concluir" seria mentira confortável. */
  function renderSobre() {
    let caixa = document.getElementById("sobre");
    if (!caixa) {
      caixa = document.createElement("div");
      caixa.id = "sobre";
      document.body.appendChild(caixa);
    }

    let versao = "—";
    try { versao = browser.runtime.getManifest().version; } catch (e) {}

    const pessoas = [
      { iniciais: "RM", texto: "Rodrigo Madalosso Araujo — TRT 18ª Região" },
    ];

    const linhas = [
      ["Nome", "CRATOS — Central de Recursos para Automação de Tarefas e Operações Sistêmicas"],
      ["Versão", versao],
      ["Compatibilidade", "Firefox 140 ou superior"],
      ["Desenvolvimento", pessoas.map((p) =>
        html`<div class="pessoa"><span class="iniciais">${p.iniciais}</span><span>${p.texto}</span></div>`)],
      ["Convênios", "INFOJUD (eCAC), SAB/BacenJud, RENAJUD, CNIB, CENSEC (CEP), SerasaJUD, CCS (Bacen), SNIPER e PREVJUD."],
      ["Escopo", html`O CRATOS <b>prepara</b>. Confirmar, assinar e enviar é sempre ato seu — em todos os convênios, sem exceção.`],
      ["Uso", "Exclusivo para servidores do Poder Judiciário, dentro dos sistemas em que você " +
        "já está autenticado. Dados protegidos pela LGPD."],
      ["Privacidade", "🔒 Tudo acontece no seu navegador. Os dados de cada processo ficam no " +
        "armazenamento local do Firefox SÓ enquanto a aba do processo estiver aberta: ao fechá-la, " +
        "são apagados, e o que sobrar é apagado quando o Firefox abre. Nada é enviado para servidor " +
        "do CRATOS — ele não tem servidor, nem telemetria. As requisições são as mesmas que você " +
        "faria à mão, nos sistemas oficiais."],
      /* 1.10.0 (parecer da STI, C1): sem atualização automática até haver repositório oficial. */
      ["Atualizações", html`Desativadas nesta versão. Versões novas só são instaladas depois de homologadas
        pela STI do TRT18 e distribuídas por ela. A atualização automática volta quando houver o repositório
        oficial. O CRATOS não consulta nenhum endereço para isso.`],
      ["Novidades", typeof CratosNovidades !== "undefined"
        ? html`<button class="botao-novidades" id="ver-novidades" type="button">Ver novidades das versões</button>` : "—"],
    ];

    const dl = linhas.map(([rotulo, valor]) =>
      html`<div class="linha"><dt>${rotulo}</dt><dd>${valor}</dd></div>`);
    CratosHTML.definir(caixa, html`<div class="sobre">
         <header><img src="../icones/cratos-48.png" alt="">Sobre o CRATOS</header>
         <dl>${dl}  </dl>
       </div>`);
    const bn = caixa.querySelector("#ver-novidades");
    if (bn) bn.onclick = abrirNovidades;
  }

  /* 1.9.2 (Rodrigo, 26/10): "um botãozinho nas configurações para o usuário checar se tem
     novas atualizações". 1.10.0: DESLIGADO (parecer da STI, C1) — o botão saiu do "Sobre"
     e o fundo não atende a mensagem. Fica a estrutura, aguardando o repositório oficial. */
  async function procurarAtualizacao() {
    const st = document.getElementById("atualizacao-status");
    const bu = document.getElementById("procurar-atualizacao");
    const dizer = (t, cor) => { if (st) { st.textContent = t; st.style.color = cor || "#b0b0b0"; } };
    if (bu) bu.disabled = true;
    dizer("Consultando a lista de versões…");
    let r = null;
    try { r = await browser.runtime.sendMessage({ tipo: "verificar_atualizacao" }); } catch (e) { r = null; }
    if (bu) bu.disabled = false;
    if (!r || !r.ok) return dizer("Não consegui consultar agora. Tente mais tarde.", "#facc15");
    if (r.status === "no_update") return dizer(`Você está na versão mais recente (${r.atual}).`, "#4ade80");
    if (r.status === "update_available") {
      if (!r.link) return dizer(`Versão ${r.versao} disponível. Ela chega sozinha pela atualização automática do Firefox.`, "#4ade80");
      CratosHTML.definir(st, html`<span style="color:#4ade80">Versão ${r.versao} disponível (você está na ${r.atual}).</span>
        <button class="botao-novidades" id="instalar-atualizacao" type="button" style="margin-left:8px">Instalar agora</button>
        <div style="color:#b0b0b0;margin-top:4px">O Firefox pergunta se você quer instalar e atualiza por cima, sem perder as Preferências.</div>`);
      const bi = document.getElementById("instalar-atualizacao");
      if (bi) bi.onclick = () => browser.runtime.sendMessage({ tipo: "instalar_atualizacao", link: r.link }).catch(() => {});
      return;
    }
    return dizer("Não consegui consultar agora. Tente mais tarde.", "#facc15");
  }

  /* 1.9.0: histórico das novidades numa janela (o mesmo texto do cartão do painel) */
  function abrirNovidades() {
    if (document.getElementById("janela-novidades") || typeof CratosNovidades === "undefined") return;
    const j = document.createElement("div");
    j.id = "janela-novidades";
    const blocos = CratosNovidades.VERSOES.map((e) =>
      html`<h3>${e.versao} — ${e.data}</h3><ul>${e.itens.map((t) => html`<li>${t}</li>`)}</ul>`);
    CratosHTML.definir(j, html`<div class="caixa" role="dialog" aria-label="Novidades das versões">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <strong>Novidades das versões</strong>
          <button class="botao-novidades" id="fechar-novidades" type="button">Fechar</button>
        </div>${blocos}</div>`);
    document.body.appendChild(j);
    const fechar = () => j.remove();
    j.querySelector("#fechar-novidades").onclick = fechar;
    j.onclick = (ev) => { if (ev.target === j) fechar(); };
  }

  /* ═══ EXPORTAR / IMPORTAR (1.9.3) ═══
     Exporta o que está SALVO (não o que foi mexido na tela e não salvo). Importa em
     duas etapas: lê e confere (CratosConfigIO.ler: lista branca do schema), mostra as
     diferenças e só grava com o "Aplicar". */
  function dizerIO(t, cor) {
    const el = document.getElementById("cx-salvo");
    if (!el) return;
    el.textContent = t;
    el.style.color = cor || "#4ade80";
  }
  async function exportarConfig() {
    const IO = CratosConfigIO;
    const cfg = (await Store.get(CHAVES.config)) || {};
    let versao = "";
    try { versao = browser.runtime.getManifest().version; } catch (e) { /* nada */ }
    const agora = new Date();
    const obj = IO.exportar(cfg, modulos, versao, agora.toISOString());
    const url = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" }));
    try {
      await browser.downloads.download({ url, filename: IO.nomeArquivo(agora), saveAs: true });
      dizerIO("✓ arquivo de configurações salvo");
    } catch (e) {
      if (!/cancel/i.test(String(e && e.message))) throw e;
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 60 * 1000);
    }
  }
  async function importarConfig(arquivo) {
    const IO = CratosConfigIO;
    if (arquivo.size > IO.TAMANHO_MAX) { dizerIO(`Arquivo recusado: maior que ${IO.TAMANHO_MAX / 1024} KB — não é um arquivo de configurações do CRATOS.`, "#ff6b6b"); return; }
    const texto = await arquivo.text();
    const r = IO.ler(texto, modulos);
    if (!r.ok) { dizerIO("Arquivo recusado: " + r.motivo + ". Nada foi alterado.", "#ff6b6b"); return; }
    const atual = (await Store.get(CHAVES.config)) || {};
    abrirJanelaImportacao(atual, r);
  }
  function abrirJanelaImportacao(atual, r) {
    const IO = CratosConfigIO;
    if (document.getElementById("janela-novidades")) return;
    const temLotacao = IO.lotacaoDiferente(atual, r.aceitos, modulos);
    const j = document.createElement("div");
    j.id = "janela-novidades";            // mesma moldura da janela de novidades
    const linha = (d) => html`<tr${d.lotacao ? html` class="cx-lotacao"` : ""}><td>${d.modulo}</td><td>${d.campo}</td><td>${d.de}</td><td>${d.para}</td></tr>`;
    const tabela = (difs) => difs.length
      ? html`<table style="width:100%;border-collapse:collapse;font-size:12px;margin-top:8px">
          <thead><tr style="text-align:left;color:#b0b0b0"><th>Convênio</th><th>Opção</th><th>Hoje</th><th>Fica</th></tr></thead>
          <tbody>${difs.map(linha)}</tbody></table>`
      : html`<p class="nota">Nenhuma diferença: as suas Preferências já são iguais às do arquivo.</p>`;
    const desc = r.descartados.length
      ? html`<details style="margin-top:10px"><summary style="cursor:pointer;color:#facc15">${r.descartados.length} item(ns) do arquivo descartado(s)</summary>
          <ul style="font-size:12px">${r.descartados.map((d) => html`<li>${d.rotulo || d.nome}: ${d.motivo}</li>`)}</ul></details>`
      : "";
    const origem = [r.versaoCratos ? `CRATOS ${r.versaoCratos}` : "", r.geradoEm ? `exportado em ${new Date(r.geradoEm).toLocaleString("pt-BR")}` : ""].filter(Boolean).join(", ");
    CratosHTML.definir(j, html`<div class="caixa" role="dialog" aria-label="Importar configurações">
        <strong>Importar configurações</strong>${origem ? html`<span class="nota"> — ${origem}</span>` : ""}
        <p class="nota" style="margin:6px 0 0">Só entram as opções que o CRATOS conhece, com valores válidos. Confira o que muda:</p>
        ${temLotacao ? html`<label style="display:flex;gap:8px;align-items:center;margin-top:10px;color:#e8e8e8;font-size:13px">
          <input type="checkbox" id="cx-manter-lotacao" checked> Manter os dados da minha lotação (vara do e-CAC, tribunal, órgão e magistrado do RENAJUD, órgão da CNIB)</label>` : ""}
        <div id="cx-difs"></div>${desc}
        <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:14px">
          <button class="botao-novidades" id="cx-imp-cancelar" type="button">Cancelar</button>
          <button class="botao-novidades" id="cx-imp-aplicar" type="button" style="background:#e11d1d;border-color:#e11d1d;color:#fff">Aplicar</button>
        </div></div>`);
    document.body.appendChild(j);
    const manter = () => { const c = j.querySelector("#cx-manter-lotacao"); return !!(c && c.checked); };
    const desenhar = () => CratosHTML.definir(j.querySelector("#cx-difs"),
      tabela(IO.diferencas(atual, IO.aplicar(atual, r.aceitos, modulos, { manterLotacao: manter() }), modulos)));
    desenhar();
    const cx = j.querySelector("#cx-manter-lotacao");
    if (cx) cx.onchange = desenhar;
    const fechar = () => j.remove();
    j.querySelector("#cx-imp-cancelar").onclick = () => { fechar(); dizerIO("Importação cancelada. Nada foi alterado.", "#b0b0b0"); };
    j.querySelector("#cx-imp-aplicar").onclick = async () => {
      await Store.set(CHAVES.config, IO.aplicar(atual, r.aceitos, modulos, { manterLotacao: manter() }));
      fechar();
      location.reload();
    };
  }

  function anosOptions(sel) {
    const out = [];
    for (let n = 1; n <= 5; n++) out.push(html`<option value="${n}" ${n === sel ? "selected" : ""}>${n}</option>`);
    return out;
  }

  /* Bloco de orientação. Aceita esp.texto (string) ou esp.itens (string[]).
     esp.nivel: "atencao" (padrão, âmbar) | "info" (cinza) | "risco" (vermelho). */
  function renderAviso(esp) {
    const cores = { atencao: "#facc15", info: "#9a9a9a", risco: "#e11d1d" };
    const cor = cores[esp.nivel] || cores.atencao;
    const itens = Array.isArray(esp.itens) ? esp.itens : null;
    const marc = CratosHTML.marcacaoLimitada;
    const corpo = itens
      ? html`<ul style='margin:6px 0 0;padding-left:18px'>${itens.map((i) => html`<li style="margin:3px 0">${marc(i)}</li>`)}</ul>`
      : html`<div style="margin-top:4px">${marc(esp.texto || "")}</div>`;
    return html`<div style="border-left:4px solid ${cor};background:#1a1a1a;border-radius:6px;
                 padding:10px 12px;margin:6px 0;color:#e8e8e8;font-size:13px;line-height:1.5">
              ${esp.rotulo ? html`<b style="color:${cor}">${esp.rotulo}</b>` : ""}
              ${corpo}
            </div>`;
  }

  function renderControle(chave, esp, valor, opts) {
    if (esp.tipo === "aviso") return renderAviso(esp);
    if (esp.tipo === "toggle") {
      const ativo = !!(valor && valor.ativo);
      /* Texto ao lado do checkbox. Padrão "Consultar": no INFOJUD o rótulo do
         campo ("DOI", "Informações Cadastrais") aparece ACIMA e "Consultar"
         descreve a ação. Em campos soltos (SAB, CENSEC) o chamador pede
         rotuloNoCheckbox: aí o próprio rótulo vira o texto, sem repetir acima. */
      const texto = (opts && opts.rotuloNoCheckbox) ? (esp.rotulo || chave) : "Consultar";
      return html`<label style="display:flex;gap:8px;align-items:center;color:#e8e8e8">
        <input type="checkbox" data-chave="${chave}" data-tipo="toggle" ${ativo ? "checked" : ""}> ${texto}</label>`;
    }
    if (esp.tipo === "toggle_anos") {
      const ativo = !!(valor && valor.ativo);
      const anos = (valor && valor.anos) || 3;
      return html`<div style="display:flex;gap:14px;align-items:center;color:#e8e8e8" data-chave="${chave}" data-tipo="toggle_anos">
        <label style="display:flex;gap:8px;align-items:center">
          <input type="checkbox" class="cx-ativo" ${ativo ? "checked" : ""}> Consultar</label>
        <label style="display:flex;gap:6px;align-items:center;color:#b0b0b0">
          anos: <select class="cx-anos">${anosOptions(anos)}</select></label>
      </div>`;
    }
    /* 1.9.8: data (AAAA-MM-DD; em branco permitido) — o período personalizado do CENSEC */
    if (esp.tipo === "data") {
      /* 1.9.9 — maxOntem: o CENSEC não aceita hoje como data final; o calendário
         nem oferece, e o salvar() recusa se for digitada à mão. */
      const max = esp.maxOntem ? _ontemYmd() : "";
      return html`<input type="date" value="${valor || ""}" ${max ? html`max="${max}"` : ""} data-chave="${chave}" data-tipo="data" style="background:#111;color:#e8e8e8;border:1px solid #444;padding:2px 4px">`;
    }
    if (esp.tipo === "numero") {
      return html`<input type="number" min="${esp.min ?? ""}" max="${esp.max ?? ""}" value="${valor}" data-chave="${chave}" data-tipo="numero">`;
    }
    if (esp.tipo === "multiselect") {
      return html`${esp.opcoes.map((o) =>
        html`<label style="display:inline-flex;gap:6px;margin-right:12px;color:#e8e8e8">
           <input type="checkbox" value="${o}" ${(valor || []).includes(o) ? "checked" : ""} data-chave="${chave}" data-tipo="multiselect"> ${o}
         </label>`)}`;
    }
    if (esp.tipo === "escolha") {
      const atual = valor ?? esp.padrao;
      const radios = esp.opcoes.map((o) =>
          html`<label style="display:inline-flex;gap:6px;align-items:center;cursor:pointer">
             <input type="radio" name="rad_${chave}" value="${o.valor}" ${atual === o.valor ? "checked" : ""}> ${o.rotulo}
           </label>`);
      return html`<div data-chave="${chave}" data-tipo="escolha" style="display:flex;gap:16px;flex-wrap:wrap;color:#e8e8e8">${radios}</div>`;
    }
    if (esp.tipo === "select") {
      /* Dropdown compacto de opções fixas, com padrão (sem "— selecione —" nem
         migração): usado pelas opções finas do eFinanceira. O VALOR guardado é o
         próprio texto da opção, porque o incluirPedido casa por texto na tela do
         eCAC. Aceita string[] ou {valor, rotulo}. */
      const atual = valor ?? esp.padrao ?? "";
      const opc = (esp.opcoes || []).map((o) => {
        const v = (o && typeof o === "object") ? o.valor : o;
        const r = (o && typeof o === "object") ? o.rotulo : o;
        return html`<option value="${v}" ${String(atual) === String(v) ? "selected" : ""}>${r}</option>`;
      });
      return html`<select data-chave="${chave}" data-tipo="select" style="width:100%;max-width:320px">${opc}</select>`;
    }
    if (esp.tipo === "lista") {
      const bruto = valor ?? esp.padrao ?? "";
      /* ═══ MIGRAÇÃO SILENCIOSA DO VALOR ANTIGO ═══
         A vara do eCAC era texto livre; agora é lista, e o que se guarda é o
         CÓDIGO. Quem já tinha configurado tem no storage o NOME colado à mão —
         que não casa com nenhum código, e o menu nasceria em "— selecione —".
         Isso não é só feio: se a pessoa salvar sem tocar no menu, a vara antiga
         vira VAZIO e o pedido sai sem vara. Então reconhecemos o valor antigo
         aqui e já deixamos a opção certa marcada; no próximo salvar ele vira
         código sozinho, sem ninguém saber que houve migração. */
      const atual = _resolverValorLista(bruto, esp.opcoes || []);
      /* `opcoes` aceita string (valor = rótulo, como sempre) OU
         {valor, rotulo} — que é o que a lista de varas do eCAC precisa: o que
         se GUARDA é o código ("001"), o que se MOSTRA é o nome. Guardar o nome
         seria guardar algo que a Receita reescreve (duas varas já vêm em CAIXA
         ALTA) e que no `option value` vem com espaços à direita. */
      const opts = [html`<option value="">${esp.rotuloVazio || "\u2014 selecione \u2014"}</option>`].concat(
        (esp.opcoes || []).map((o) => {
          const v = (o && typeof o === "object") ? o.valor : o;
          const r = (o && typeof o === "object") ? o.rotulo : o;
          return html`<option value="${v}" ${atual === v ? "selected" : ""}>${r}</option>`;
        }));
      return html`<select data-chave="${chave}" data-tipo="lista" style="width:100%;max-width:420px">${opts}</select>`;
    }
    return html`<input type="text" value="${valor}" data-chave="${chave}" data-tipo="texto" style="width:100%;max-width:420px">`;
  }

  function _ontemYmd() {
    const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - 1);
    const p = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }

  async function salvar() {
    /* 1.9.9 — data acima do máximo (data final do CENSEC = hoje ou depois) não salva */
    for (const el of document.querySelectorAll('[data-tipo="data"][max]')) {
      if (el.value && el.value > el.getAttribute("max")) {
        const aviso = document.getElementById("cx-salvo");
        const [a, m, d] = el.getAttribute("max").split("-");
        aviso.style.color = "#f87171";
        aviso.textContent = `\u2717 não salvei: a data final do CENSEC pode ser no máximo ontem (${d}/${m}/${a}).`;
        el.focus();
        return;
      }
    }
    /* 1.10.0 (30/11): o painel também grava Preferências (a visibilidade da juntada,
       guardada no resumo). Uma escolha sem nada marcado AQUI não apaga a guardada:
       botão de opção não se desmarca na tela, então "nada marcado" é "não escolhido
       nesta aba" — e uma aba aberta antes da escolha do painel não pode apagá-la. */
    let guardado = {};
    try { guardado = (await Store.get(CHAVES.config)) || {}; } catch (e) { guardado = {}; }
    const config = {};
    for (const divMod of document.querySelectorAll(".modulo")) {
      const nome = divMod.dataset.modulo;
      config[nome] = {};

      // 1) grupos (cpf/cnpj) → config[nome][grupo][campo]
      for (const grupoEl of divMod.querySelectorAll(".grupo")) {
        const g = grupoEl.dataset.grupo;
        config[nome][g] = {};
        for (const el of grupoEl.querySelectorAll('[data-tipo="toggle"]')) {
          config[nome][g][el.dataset.chave] = { ativo: el.checked };
        }
        for (const grp of grupoEl.querySelectorAll('[data-tipo="toggle_anos"]')) {
          config[nome][g][grp.dataset.chave] = {
            ativo: grp.querySelector(".cx-ativo").checked,
            anos: parseInt(grp.querySelector(".cx-anos").value) || 1,
          };
        }
        for (const el of grupoEl.querySelectorAll('[data-tipo="select"]')) {
          config[nome][g][el.dataset.chave] = el.value;
        }
      }

      // 2) campos soltos (fora de .grupo): vara, tipoProcesso, pasta, etc.
      for (const el of divMod.querySelectorAll('[data-tipo="texto"]')) {
        if (el.closest(".grupo")) continue;
        config[nome][el.dataset.chave] = el.value;
      }
      for (const el of divMod.querySelectorAll('[data-tipo="data"]')) {
        if (el.closest(".grupo")) continue;
        config[nome][el.dataset.chave] = /^\d{4}-\d{2}-\d{2}$/.test(el.value) ? el.value : "";
      }
      for (const el of divMod.querySelectorAll('[data-tipo="numero"]')) {
        if (el.closest(".grupo")) continue;
        config[nome][el.dataset.chave] = parseInt(el.value) || 0;
      }
      for (const el of divMod.querySelectorAll('[data-tipo="toggle"]')) {
        if (el.closest(".grupo")) continue;
        config[nome][el.dataset.chave] = { ativo: el.checked };
      }
      for (const grp of divMod.querySelectorAll('[data-tipo="toggle_anos"]')) {
        if (grp.closest(".grupo")) continue;
        config[nome][grp.dataset.chave] = {
          ativo: grp.querySelector(".cx-ativo").checked,
          anos: parseInt(grp.querySelector(".cx-anos").value) || 1,
        };
      }
      for (const el of divMod.querySelectorAll('[data-tipo="escolha"]')) {
        if (el.closest(".grupo")) continue;
        const marcado = el.querySelector("input[type=radio]:checked");
        const antes = (guardado[nome] || {})[el.dataset.chave];
        config[nome][el.dataset.chave] = marcado ? marcado.value : (antes == null ? null : antes);
      }
      for (const el of divMod.querySelectorAll('[data-tipo="lista"]')) {
        if (el.closest(".grupo")) continue;
        config[nome][el.dataset.chave] = el.value;
      }
      for (const el of divMod.querySelectorAll('[data-tipo="select"]')) {
        if (el.closest(".grupo")) continue;
        config[nome][el.dataset.chave] = el.value;
      }
      // multiselect: junta os checkboxes de mesma chave num array.
      for (const el of divMod.querySelectorAll('[data-tipo="multiselect"]')) {
        if (el.closest(".grupo")) continue;
        const ch = el.dataset.chave;
        if (!Array.isArray(config[nome][ch])) config[nome][ch] = [];
        if (el.checked) config[nome][ch].push(el.value);
      }
    }
    await Store.set(CHAVES.config, config);
    const aviso = document.getElementById("cx-salvo");
    aviso.style.color = "#4ade80";
    aviso.textContent = "\u2713 salvo";
    setTimeout(() => (aviso.textContent = ""), 2000);
  }


  /* Resolve um valor guardado contra a lista de opções, em degraus — do mais
     estrito ao mais frouxo, e o último só vale se casar UMA. Frouxidão que casa
     várias é o que fazia "Vara do Trabalho de Goiânia" virar a 1ª Vara. */
  function _resolverValorLista(bruto, opcoes) {
    const b = String(bruto || "");
    if (!b) return "";
    const par = (o) => (o && typeof o === "object") ? o : { valor: o, rotulo: o };
    const norm = (x) => String(x || "").replace(/\s+/g, " ").trim().toLowerCase();
    const lista = opcoes.map(par);

    // 1) já é o valor (código)
    if (lista.some((o) => String(o.valor) === b)) return b;
    const alvo = norm(b);
    // 2) o NOME exato — o que vem depois do travessão no rótulo
    for (const o of lista) {
      const nome = String(o.rotulo).split("—").slice(1).join("—");
      if (nome && norm(nome) === alvo) return o.valor;
    }
    // 3) o rótulo inteiro exato (quem colou "001 - 1ª Vara…")
    for (const o of lista) if (norm(o.rotulo) === alvo) return o.valor;
    // 4) contém, e SÓ se casar uma única opção
    const cand = lista.filter((o) => norm(o.rotulo).includes(alvo));
    return cand.length === 1 ? cand[0].valor : "";
  }

  /* (1.5.5) escapeAttr() saiu: só escapava aspas. html`` escapa tudo. */
})();
