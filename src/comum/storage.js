/*
 * storage.js — acesso ao browser.storage.local com namespace "cratos:".
 * Carregado tanto no content script quanto no background.
 * Nenhuma chave é gravada sem o prefixo, para nunca colidir com outra extensão.
 *
 * Guard de idempotência: em páginas que casam mais de um content_script (ex.: /sab/
 * casa tanto "pje.trt18.jus.br/*" quanto "pje.trt18.jus.br/sab/*"), este arquivo pode
 * ser injetado duas vezes. O guard evita "redeclaration of const" e mantém uma única
 * instância de Store/CHAVES/CRATOS_NS.
 */
if (typeof globalThis.CRATOS_NS === "undefined") {

  globalThis.CRATOS_NS = "cratos:";
  const CRATOS_NS = globalThis.CRATOS_NS;

  const Store = {
  _k(chave) {
    return chave.startsWith(CRATOS_NS) ? chave : CRATOS_NS + chave;
  },

  async get(chave) {
    const k = this._k(chave);
    const r = await browser.storage.local.get(k);
    return r[k];
  },

  async set(chave, valor) {
    await browser.storage.local.set({ [this._k(chave)]: valor });
    return valor;
  },

  async remove(chave) {
    await browser.storage.local.remove(this._k(chave));
  },

  /* Chave global liga/desliga da extensão. Padrão LIGADO: só `false` explícito
     desliga (undefined = nunca configurado = ligado). Content scripts conferem no
     carregamento e saem de cena se estiver desligado. */
  async ligada() {
    return (await this.get("extensao_ligada")) !== false;
  },

  /* 1.10.0 (parecer da STI, M5) — os GRAMPOS (scripts que leem as respostas da página
     do convênio) só entram com a extensão LIGADA. Até a 1.9.9, cinco deles entravam em
     todo carregamento, mesmo com o interruptor em "Desligado" — e desligar não servia de
     "modo de segurança" se um site oficial parasse de funcionar. Agora: confere o
     interruptor antes de injetar e, se estiver desligado, espera ele ser LIGADO (sem
     precisar recarregar a aba). Injeta uma vez só por página. Ligado, nada muda. */
  quandoLigada(injetar) {
    let feito = false;
    const tentar = async () => {
      if (feito) return;
      let ok = false;
      try { ok = await this.ligada(); } catch (e) { ok = false; }
      if (!ok || feito) return;
      feito = true;
      try { injetar(); } catch (e) { /* o injetor registra a própria falha */ }
    };
    tentar();
    try {
      const chave = this._k("extensao_ligada");
      browser.storage.onChanged.addListener((mud) => {
        if (!feito && mud && Object.prototype.hasOwnProperty.call(mud, chave)) tentar();
      });
    } catch (e) { /* sem onChanged: vale o que foi decidido no carregamento */ }
  },

  /* MARCO IRREVERSÍVEL (1.9.3). Gravado pelo convênio no ponto a partir do qual o
     pedido PODE ter chegado ao sistema: o CRATOS vai clicar em enviar, ou entregou o
     formulário pronto para a confirmação do usuário. O painel lê para decidir o
     "Refazer": ato com marco não refaz (nada de ordem em dobro). Nunca derruba o fluxo. */
  async marco(convenio, numProcesso, oque) {
    try {
      await this.set("orq_marco", {
        convenio: String(convenio || "").toUpperCase(),
        numProcesso: String(numProcesso || ""),
        oque: String(oque || "").slice(0, 160),
        em: Date.now(),
      });
    } catch (e) { /* nada */ }
  },

  /* Escuta mudanças de UMA chave específica (já com namespace resolvido).
     Devolve uma função para cancelar a escuta. */
  onChange(chave, callback) {
    const alvo = this._k(chave);
    const handler = (mudancas, area) => {
      if (area !== "local") return;
      if (alvo in mudancas) {
        callback(mudancas[alvo].newValue, mudancas[alvo].oldValue);
      }
    };
    browser.storage.onChanged.addListener(handler);
    return () => browser.storage.onChanged.removeListener(handler);
  },
};

/* Chaves conhecidas — um lugar só, para não espalhar strings soltas. */
  const CHAVES = {
    processo: "processo",     // dados capturados do processo em tela
    execucao: "execucao",     // estado da fila de execução (motor)
    config: "config",         // configurações dos módulos
    trt: "trt",               // domínio/base do PJe detectado
  };

  // Expõe no escopo global para os demais scripts (content e background)
  globalThis.Store = Store;
  globalThis.CHAVES = CHAVES;

  if (typeof module !== "undefined") { module.exports = { Store, CHAVES, CRATOS_NS }; }

} // fim do guard de idempotência

/* ═══ LOGS DETALHADOS SÓ SOB DEMANDA (1.10.0, parecer da STI, B4) ═══════════════
 * O CRATOS escreve no console do navegador o passo a passo de cada convênio (com
 * número de processo e endereços; nomes já saem mascarados pelo CratosMascara).
 * Isso ajuda a investigar problema de campo, mas não precisa ficar ligado sempre.
 * Agora `console.log` e `console.debug` só escrevem com a Preferência "Diagnóstico →
 * Registrar mensagens detalhadas" LIGADA (desligada de fábrica). Avisos e erros
 * (`console.warn`/`console.error`) continuam sempre.
 * Só vale em contexto de extensão com página (content script, fundo, Preferências):
 * fora disso (testes em Node) não toca em nada. Melhor-esforço: se o console não
 * aceitar a troca, os logs seguem como antes. */
if (typeof globalThis.__cratosLogs === "undefined" && typeof document !== "undefined" &&
    typeof browser !== "undefined" && browser && browser.storage && browser.storage.local) {
  globalThis.__cratosLogs = { ligado: false };
  try {
    const estado = globalThis.__cratosLogs;
    const c = globalThis.console;
    const origLog = c.log, origDebug = c.debug;
    c.log = function () { if (estado.ligado) return origLog.apply(c, arguments); };
    c.debug = function () { if (estado.ligado) return origDebug.apply(c, arguments); };
    const ler = async () => {
      try {
        const r = await browser.storage.local.get("cratos:config");
        const cfg = (r && r["cratos:config"]) || {};
        const t = cfg.diagnostico && cfg.diagnostico.logsDetalhados;
        estado.ligado = !!(t && t.ativo === true);
      } catch (e) { /* fica como está */ }
    };
    ler();
    try {
      browser.storage.onChanged.addListener((mud) => { if (mud && Object.prototype.hasOwnProperty.call(mud, "cratos:config")) ler(); });
    } catch (e) { /* sem onChanged: vale a leitura inicial */ }
  } catch (e) { /* console imutável: logs seguem como antes */ }
}

/* ═══ CratosHTML — montagem SEGURA de HTML (1.5.5) ════════════════════════════
 * Endurecimento pedido na análise da Divisão de Segurança Cibernética (chamado
 * 35323): todo dado externo (nome de parte, polo, documento, mensagem de erro de
 * sistema, número de solicitação, nome de arquivo…) que vai para a tela como HTML
 * tem de passar por escape.
 *
 * Mora AQUI, no storage.js, de propósito: é o único arquivo carregado em TODOS
 * os contextos (todo content script, a tela de opções, o background e os testes).
 * Um arquivo novo exigiria mexer em cada bloco do manifest.
 *
 * Como usar (regra para código novo, inclusive módulos futuros):
 *   const html = CratosHTML.html;
 *   CratosHTML.definir(el, html`<b>${parte.nome}</b>`);    // interpolação SEMPRE escapada
 *   const linhas = partes.map((p) => html`<li>${p.nome}</li>`);
 *   CratosHTML.definir(el, html`<ul>${linhas}</ul>`);       // fragmento html`` entra cru; array junta
 *   CratosHTML.definir(el, textoSolto);                    // texto puro vira texto (escapado)
 *   el.innerHTML = "<p>fixo</p>";                           // só LITERAL fixo, sem ${} nem +
 * NUNCA atribuir HTML montado a innerHTML/outerHTML nem usar insertAdjacentHTML:
 * a suíte teste-seguranca-html.js varre src/ e reprova.
 * Só o que NASCEU de html`` (ou de confiavel/marcacaoLimitada) entra sem escape.
 * Uma string comum é sempre escapada — esquecer o escape vira texto na tela,
 * nunca HTML executável. É seguro por construção, não por disciplina.
 *
 * `confiavel(s)` é para CONSTANTE do próprio código (ex.: o SVG do botão de
 * energia). Nunca para dado que veio de fora. Cada uso deve ter comentário.
 */
if (typeof globalThis.CratosHTML === "undefined") {
  const MAPA = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;", "`": "&#96;" };
  const esc = (s) => (s === null || s === undefined) ? "" : String(s).replace(/[&<>"'`]/g, (c) => MAPA[c]);

  /* Marca de "HTML já seguro". É um String (objeto), então innerHTML, +, join e
     template literal o convertem para o texto sem nada de especial — inclusive
     através do Xray do content script do Firefox. */
  class HtmlSeguro extends String {}

  const _peca = (v) => {
    if (v instanceof HtmlSeguro) return v.valueOf();
    if (Array.isArray(v)) return v.map(_peca).join("");
    if (v === null || v === undefined || v === false) return "";
    return esc(v);
  };

  /* Tagged template: literais ficam como estão; interpolações são escapadas. */
  const html = (partes, ...valores) => {
    let s = partes[0];
    for (let i = 0; i < valores.length; i++) s += _peca(valores[i]) + partes[i + 1];
    return new HtmlSeguro(s);
  };

  /* Texto confiável do PRÓPRIO código com marcação simples (<b>, <i>, <br>…):
     escapa tudo e devolve só essas tags, sem atributos. Usado nos avisos das
     Preferências, que vêm do schema dos módulos. */
  const TAGS_OK = /&lt;(\/?)(b|i|em|strong|code|br)\s*\/?&gt;/gi;
  const marcacaoLimitada = (s) => new HtmlSeguro(esc(s).replace(TAGS_OK, "<$1$2>"));

  const confiavel = (s) => new HtmlSeguro(String(s == null ? "" : s));

  /* O ÚNICO ponto de escrita de HTML dinâmico do CRATOS. Fragmento html`` entra
     como HTML; qualquer outra coisa entra ESCAPADA (aparece como texto).
     Não usa innerHTML: monta os nós num documento à parte (DOMParser — não roda
     script nem carrega nada) e os coloca no elemento. É o caminho que a Mozilla
     recomenda para extensões, e o addons-linter não acusa "unsafe innerHTML". A
     segurança, porém, vem do html`` — o DOMParser não sanitiza nada sozinho. */
  const definir = (el, frag) => {
    if (!el) return;
    const doc = new DOMParser().parseFromString("<!doctype html><body>" + _peca(frag), "text/html");
    el.replaceChildren(...Array.from(doc.body.childNodes));
  };

  globalThis.CratosHTML = Object.freeze({ esc, attr: esc, html, confiavel, marcacaoLimitada, definir, HtmlSeguro });
  if (typeof module !== "undefined" && module.exports) module.exports.CratosHTML = globalThis.CratosHTML;
}

/* ═══ CratosMascara (1.9.0) — nome e documento de parte NUNCA vão crus para o console
 * do navegador (revisão de segurança de 22/10). Nome vira iniciais ("F.D.T."), documento
 * vira os 2 últimos dígitos ("…09"): dá para seguir o log sem expor a pessoa. */
if (typeof globalThis.CratosMascara === "undefined") {
  globalThis.CratosMascara = {
    nome(n) {
      const p = String(n == null ? "" : n).trim().split(/\s+/).filter(Boolean);
      return p.length ? p.map((x) => x[0].toUpperCase() + ".").join("") : "(sem nome)";
    },
    doc(d) {
      const x = String(d == null ? "" : d).replace(/\D/g, "");
      return x ? "…" + x.slice(-2) : "(sem documento)";
    },
  };
}

/* ═══ CratosPje — o cabeçalho das LEITURAS no PJe (1.9.7) ═════════════════════
 * O PJe do TRT19 recusa GET sem o X-XSRF-TOKEN ("SJT-004 — Token de autenticação
 * não informado", HTTP 400; console do Rodrigo, 18/11). O próprio PJe manda esse
 * cabeçalho em toda chamada, com o valor do cookie Xsrf-Token. O TRT18 ainda aceita
 * leitura só com o cookie — mas o CRATOS passa a fazer como o PJe, em todo lugar.
 * Na página, o valor vem do cookie, lido na hora; no fundo (que não vê o cookie da
 * página), vem do painel e fica só em memória. Nunca vai para o storage. */
if (!globalThis.CratosPje) {
  const xsrfDaPagina = () => {
    try {
      const c = String((typeof document !== "undefined" && document.cookie) || "").split(";")
        .map((x) => x.trim()).find((x) => x.toLowerCase().startsWith("xsrf-token="));
      return c ? c.split("=").slice(1).join("=") : "";
    } catch (e) { return ""; }
  };
  const cabecalhosLeitura = (xsrfBruto) => {
    const h = { Accept: "application/json" };
    let v = "";
    try { v = decodeURIComponent(String(xsrfBruto || "")); } catch (e) { v = String(xsrfBruto || ""); }
    if (v) h["X-XSRF-TOKEN"] = v;
    return h;
  };
  /* 1.9.7 (2ª correção, 18/11): a chamada ao PJe tem de SAIR DA PÁGINA. No TRT19 o
     cookie de sessão (access_token) não vai em requisição feita pelo fundo da
     extensão (a aba Rede mostrou: X-XSRF-TOKEN presente, Cookie ausente → 400
     SJT-004). No content script, o `fetch` comum é o da extensão; o `content.fetch`
     (Firefox) é o da página — igual ao teste no console, com cookie e origem do PJe.
     A resposta volta embrulhada: o corpo é lido como TEXTO e convertido aqui (objeto
     criado na página não atravessa direito para o script da extensão). */
  /* 2ª tentativa (18/11, ao vivo): o `content.fetch` ainda saiu SEM o cookie (a aba Rede
     mostrou o pedido no Inspecionar da extensão, não na aba do PJe). Agora a chamada usa
     o `fetch` DA PRÓPRIA PÁGINA, via `window.wrappedJSObject` — o mesmo objeto do console
     do F12 — com as opções clonadas para o escopo da página (cloneInto). Ordem: página
     (wrappedJSObject) → content.fetch → fetch da extensão. O caminho usado vai ao console
     da aba, uma vez, para o diagnóstico. */
  let _avisouCaminho = false;
  const fetchPagina = async (url, opcoes) => {
    let f = null, alvo = null, via = "fetch da extensão";
    const emPagina = typeof location !== "undefined" && location.protocol === "https:";
    if (emPagina) {
      try {
        const w = typeof window !== "undefined" && window.wrappedJSObject;
        if (w && typeof w.fetch === "function") { f = w.fetch; alvo = w; via = "fetch da página (wrappedJSObject)"; }
      } catch (e) { /* nada */ }
      if (!f) {
        try { if (typeof content !== "undefined" && content && typeof content.fetch === "function") { f = content.fetch; alvo = content; via = "content.fetch"; } } catch (e) { /* nada */ }
      }
    }
    if (!_avisouCaminho && emPagina) { _avisouCaminho = true; try { console.info("CRATOS: leituras do PJe por", via); } catch (e) { /* nada */ } }
    if (!f) return fetch(url, opcoes);      // fora de página (fundo, testes): o fetch de sempre
    let o = opcoes;
    try { if (opcoes && typeof cloneInto === "function") o = cloneInto(opcoes, typeof window !== "undefined" ? window : alvo); } catch (e) { o = opcoes; }
    const r = await f.call(alvo, String(url), o);
    return {
      ok: !!r.ok,
      status: Number(r.status),
      statusText: String(r.statusText || ""),
      text: async () => String(await r.text()),
      json: async () => JSON.parse(String(await r.text())),
      arrayBuffer: async () => {
        /* 1.99.2.2 — LEITURA BINÁRIA PELA PÁGINA (teste ao vivo, 01/12).
           Depois de uma atualização do Firefox (30/11–01/12), copiar para a extensão os
           bytes de um ArrayBuffer criado na página passou a ser barrado ("Permission
           denied to access property constructor"): o relatório do SAB, que é PDF, saía
           "não obtido", com o SAB respondendo 200. Funcionava até a véspera, na 1.9.9 e
           na 1.99.2. Correção: o PDF vira TEXTO DENTRO DA PÁGINA (FileReader da página,
           data URL em base64) e só o texto atravessa — o mesmo princípio que já faz o JSON
           funcionar desde a 1.9.7. Provado no console da aba do PJe pelo Rodrigo (01/12):
           200, application/pdf, 47438 bytes, começa com %PDF-1.
           Reserva: cópia byte a byte, sem slice/set/constructor (que é o que o Firefox
           barrou). Se as duas falharem, a mensagem diz o motivo de cada uma. O corpo da
           resposta só pode ser lido uma vez: lê como Blob e as duas vias usam o mesmo. */
        const erroDe = (e) => `${(e && e.name) || "Erro"}: ${String((e && e.message) || e).slice(0, 120)}`;
        const falhas = [];
        let blob = null;
        try { blob = await r.blob(); }
        catch (e) { throw new Error(`[${via}] a página não entregou o conteúdo — ${erroDe(e)}`); }
        try {
          const FR = alvo && alvo.FileReader;
          if (typeof FR !== "function") throw new Error("a página não oferece FileReader");
          const fr = new FR();
          fr.readAsDataURL(blob);
          /* Sem onload: uma função da extensão chamada pela página seria barrada também.
             Pergunta o estado até terminar (no máximo 30 s). */
          for (let k = 0; k < 600 && Number(fr.readyState) !== 2; k++) await new Promise((res) => setTimeout(res, 50));
          if (Number(fr.readyState) !== 2) throw new Error("o FileReader da página não terminou em 30 s");
          if (fr.error) throw new Error(String((fr.error && fr.error.name) || fr.error));
          const url = String(fr.result || "");
          const virgula = url.indexOf(",");
          if (virgula < 0) throw new Error("o FileReader da página não devolveu um data URL");
          const bin = atob(url.slice(virgula + 1));
          const out = new Uint8Array(bin.length);
          for (let k = 0; k < bin.length; k++) out[k] = bin.charCodeAt(k);
          return out.buffer;
        } catch (e) { falhas.push(`texto pela página: ${erroDe(e)}`); }
        try {
          const ab = await blob.arrayBuffer();
          const v = new Uint8Array(ab);
          const n = Number(v.length);
          const out = new Uint8Array(n);
          for (let k = 0; k < n; k++) out[k] = Number(v[k]);
          return out.buffer;
        } catch (e) { falhas.push(`cópia byte a byte: ${erroDe(e)}`); }
        throw new Error(`[${via}] não consegui trazer o binário da página — ${falhas.join(" | ")}`);
      },
    };
  };
  globalThis.CratosPje = Object.freeze({ xsrfDaPagina, cabecalhosLeitura, fetchPagina });
  if (typeof module !== "undefined" && module.exports) module.exports.CratosPje = globalThis.CratosPje;
}
