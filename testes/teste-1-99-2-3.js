/*
 * teste-1-99-2-3.js — as sete correções da validação ao vivo de 01/12/2026 (1.99.2.3).
 *
 *  1. INFOJUD: a cortina cobre a montagem dos pedidos no e-CAC ("n de m").
 *  2. A faixa do CRATOS não cobre botão da página (o "Enviar" do e-CAC): se cobre, sobe.
 *  3. INFOJUD com e-CAC lento: espera até 30 s pela tabela; sem confirmação, PARA; e
 *     antes do Enviar confere que todo pedido do lote está na tabela — senão nada vai.
 *  4. Sistema fora do ar (502/503/504, "service unavailable"): CNIB, RENAJUD, SerasaJud
 *     e CENSEC param na hora, com a frase única, sem cortina e sem certidão.
 *  5. Lote SAB no singular e no plural ("Juntar no processo", "2 ordens"), sem "(s)".
 *  6. Assinatura em sequência: o botão some ao começar; no fim, "Nova coleta".
 *  7. A aba de anexar abre pelo window.open da PÁGINA (com vínculo), sem `noopener`.
 *
 * Reprova a 1.99.2.2 (84c98e0).
 */
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const { montarPainel } = require("./harness-painel.js");

const SRC = process.env.CRATOS_SRC || path.join(__dirname, "..", "src");
const oks = [], falhas = [];
const checar = (c, d) => (c ? oks : falhas).push(d);
const tick = (ms) => new Promise((r) => setTimeout(r, ms || 30));
const espera = async (fn, ms) => { const t0 = Date.now(); while (Date.now() - t0 < (ms || 3000)) { if (fn()) return true; await tick(15); } return false; };
const ler = (...p) => { try { return fs.readFileSync(path.join(SRC, ...p), "utf8"); } catch (e) { return ""; } };

const FAIXA = ler("comum", "faixa.js");
function janela(corpo, titulo) {
  const dom = new JSDOM(`<!doctype html><html><head><title>${titulo || ""}</title></head><body>${corpo}</body></html>`,
    { runScripts: "outside-only", url: "https://exemplo.jus.br/" });
  dom.window.eval(FAIXA);
  return dom.window;
}

(async () => {
  /* ── 1. cortina na montagem do INFOJUD ─────────────────────────────────── */
  {
    const ecac = ler("conteudo", "ecac-infojud.js");
    checar(/function cortinaInfojud\(/.test(ecac) && /montando os pedidos no e-CAC \(\$\{\+\+n\} de \$\{lista\.length\}\)/.test(ecac),
      "⛔ INFOJUD: cortina \"montando os pedidos no e-CAC (n de m)\" a cada pedido");
    checar(/cortinaInfojud\("preenchendo a solicitação no e-CAC"\)/.test(ecac),
      "INFOJUD: cortina também no preenchimento do cabeçalho");
  }

  /* ── 2. a faixa sai de cima do botão da página ─────────────────────────── */
  {
    const w = janela(`<button id="enviar">Enviar</button>`);
    const ret = (l, t, wd, h) => () => ({ left: l, top: t, right: l + wd, bottom: t + h, width: wd, height: h });
    w.document.getElementById("enviar").getBoundingClientRect = ret(900, 700, 100, 30);
    const orig = w.HTMLElement.prototype.getBoundingClientRect;
    w.HTMLElement.prototype.getBoundingClientRect = function () {
      return this.id === "enviar" ? ret(900, 700, 100, 30)() : (this.id && this.id.startsWith("cratos-") ? ret(600, 650, 600, 120)() : orig.call(this));
    };
    const f = w.CratosFaixa.mostrar("infojud", "teste", "#facc15");
    const el = f || w.document.querySelector('[id^="cratos-"]');
    checar(typeof w.CratosFaixa._afastar === "function" && el && el.dataset.posicao === "topo" && el.style.top === "12px",
      "⛔ faixa: cobrindo um botão da página, sobe para o topo");
    const w2 = janela(`<button id="longe">Outro</button>`);
    w2.HTMLElement.prototype.getBoundingClientRect = function () {
      return this.id === "longe" ? ret(10, 10, 80, 30)() : (this.id && this.id.startsWith("cratos-") ? ret(600, 650, 600, 120)() : { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 });
    };
    const f2 = w2.CratosFaixa.mostrar("infojud", "teste", "#facc15") || w2.document.querySelector('[id^="cratos-"]');
    checar(f2 && f2.dataset.posicao !== "topo", "faixa: sem botão por baixo, fica onde estava");
  }

  /* ── 3. INFOJUD: meio envio ────────────────────────────────────────────── */
  {
    const ecac = ler("conteudo", "ecac-infojud.js");
    checar(/for \(let t = 0; t < 60; t\+\+\)/.test(ecac) && /naoConfirmado: true/.test(ecac),
      "⛔ INFOJUD: espera até 30 s pela tabela e, sem confirmação, devolve naoConfirmado");
    checar(/Pedido j\[áa\] existente/.test(ecac), "INFOJUD: \"Pedido já existente\" conta como incluído");
    const iFaltam = ecac.indexOf("const faltam = loteAtual.filter");
    const iEnviar = ecac.indexOf("await clicarEnviar()");
    checar(iFaltam > 0 && iEnviar > iFaltam && /NADA foi enviado\. Complete à mão/.test(ecac),
      "⛔ INFOJUD: confere, ANTES do Enviar, que todo pedido do lote está na tabela — faltando, para");
  }

  /* ── 4. sistema fora do ar ─────────────────────────────────────────────── */
  {
    const casos = [
      ["<h1>503 Service Unavailable</h1><p>No server is available to handle this request.</p>", "", true, "503 Service Unavailable"],
      ["<center><h1>502 Bad Gateway</h1></center><hr><center>nginx</center>", "502 Bad Gateway", true, "502 Bad Gateway"],
      ["<h1>Gateway Timeout</h1>", "", true, "504 Gateway Timeout"],
      ["<p>Serviço temporariamente indisponível. Tente mais tarde.</p>", "", true, "Serviço indisponível"],
      ["<form><label>CPF/CNPJ</label><input><button>Pesquisar</button></form>", "CNIB", false, "página normal"],
      ["<main>" + "Ajuda: se aparecer 503 Service Unavailable, aguarde. ".repeat(60) + "</main>", "Ajuda", false, "página longa que só cita o erro"],
    ];
    for (const [corpo, tit, esperado, rot] of casos) {
      const w = janela(corpo, tit);
      const fn = w.CratosFaixa && w.CratosFaixa.foraDoAr;
      checar(typeof fn === "function" && w.CratosFaixa.foraDoAr() === esperado,
        `${esperado ? "⛔ " : ""}fora do ar: ${rot} → ${esperado ? "reconhece" : "não confunde"}`);
    }
    const w = janela("");
    const frase = w.CratosFaixa.fraseForaDoAr ? w.CratosFaixa.fraseForaDoAr("CNIB") : "";
    checar(/o CNIB está fora do ar/.test(frase) && !/certid/i.test(frase), "fora do ar: frase única, sem falar em certidão");
    for (const [arq, nome] of [["cnib.js", "CNIB"], ["renajud.js", "RENAJUD"], ["serasajud.js", "SerasaJud"], ["censec.js", "CENSEC"]]) {
      const s = ler("conteudo", arq);
      checar(new RegExp(`CratosFaixa\\.foraDoAr\\(\\)[^\\n]*\\n?[^\\n]*fraseForaDoAr\\("${nome}"\\)|fraseForaDoAr\\("${nome}"\\)`).test(s) &&
        /CratosFaixa\.foraDoAr\(\)/.test(s),
        `⛔ ${nome}: confere se o sistema está fora do ar na entrada e para na hora`);
    }
    const ren = ler("conteudo", "renajud.js");
    const bloco = ren.slice(ren.indexOf("if (CratosFaixa.foraDoAr())"), ren.indexOf("iniciarFluxo(est).catch"));
    checar(/ok: false/.test(bloco) && /fase: "erro"/.test(bloco) && !/certid/i.test(bloco.replace(/\/\*[\s\S]*?\*\//g, "")),
      "RENAJUD fora do ar: marca erro e avisa o painel com ok:false — nunca certidão");
  }

  /* ── 5 e 6. lote SAB: plural; assinatura em sequência termina em "Nova coleta" ─ */
  {
    const a = montarPainel(SRC, {
      url: "https://pje.trt18.jus.br/pjekz/processo/1/detalhe",
      responder: async () => undefined,
    });
    a.P.renderSemProcesso();
    await a.P.abrirLoteSab();
    const area = a.r.querySelector("#cx-lote-sab-area");
    const J = a.w.__cratosJuntada;

    const um = [{ numero: "00009999920265180008", idPJe: 7, itens: [{}] }];
    let pr = J.confirmarLoteSab(area, um, "resposta", "12/11/2026");
    await espera(() => area.querySelector("#cx-lote-confirmar"), 2000);
    let c = area.querySelector("#cx-lote-confirmar");
    let r = c.querySelector('input[name="cx-vis"][value="ambos"]'); r.checked = true; r.onchange();
    let ir = c.querySelector("#cx-lote-confirmar-ir");
    checar(ir.textContent.trim() === "Juntar no processo", `⛔ lote com 1 processo: "Juntar no processo" (veio "${ir.textContent.trim()}")`);
    checar(/1 processo\./.test(c.textContent) && /1 ordem com transferência/.test(c.textContent) && !/\(s\)|\(ns\)/.test(c.textContent),
      "⛔ lote com 1 processo: \"1 processo\", \"1 ordem\", sem \"(s)\"");
    c.querySelector("#cx-lote-confirmar-cancelar").onclick(); await pr;

    const dois = [um[0], { numero: "00007777720265180008", idPJe: 8, itens: [{}, {}] }];
    pr = J.confirmarLoteSab(area, dois, "resposta", "12/11/2026");
    await espera(() => area.querySelectorAll(".cx-lote-proc").length === 2, 2000);
    c = area.querySelector("#cx-lote-confirmar");
    r = c.querySelector('input[name="cx-vis"][value="ambos"]'); r.checked = true; r.onchange();
    ir = c.querySelector("#cx-lote-confirmar-ir");
    checar(ir.textContent.trim() === "Juntar nos 2 processos" && /2 ordens com transferência/.test(c.textContent) && !/\(s\)|\(ns\)/.test(c.textContent),
      "⛔ lote com 2 processos: \"Juntar nos 2 processos\", \"2 ordens\", sem \"(s)\"");
    const cb = c.querySelectorAll(".cx-lote-proc"); cb[1].checked = false; cb[1].onchange();
    checar(ir.textContent.trim() === "Juntar no processo", "lote: desmarcando um, volta ao singular");
    c.querySelector("#cx-lote-confirmar-cancelar").onclick(); await pr;

    /* relatório + assinatura assistida */
    const linha = (n, id) => ({ numero: n, idPJe: id, deixado: false, juntados: ["ordem 1"], minuta: true, obtidos: ["ordem 1"],
      ja: [], aguardando: [], conferir: [], alertas: [], gigs: null, falhas: [] });
    checar(typeof J.renderRelatorioLoteSab === "function", "gancho de teste do relatório do lote");
    if (typeof J.renderRelatorioLoteSab === "function") {
      J.renderRelatorioLoteSab("12/11/2026", [linha("00009999920265180008", 7)], [{ numero: "00009999920265180008", idPJe: 7, idMinuta: 55 }], [], 1);
      checar(/1 processo com transferência/.test(area.textContent) && !/processo\(s\)/.test(area.textContent),
        "⛔ relatório do lote: \"1 processo com transferência\"");
      const abertos = [];
      a.w.wrappedJSObject = { open: (u, alvo) => { abertos.push(["pagina", u, alvo]); return { closed: true }; } };
      a.w.open = (u, alvo, f) => { abertos.push(["extensao", u, alvo, f]); return { closed: true }; };
      const b = area.querySelector("#cx-lote-assinar");
      b.onclick();
      checar(b.hidden && area.querySelector("#cx-lote-assinar-dica").hidden,
        "⛔ assinatura: ao começar, o botão \"Assinar em sequência\" some (sem segunda fila)");
      await espera(() => area.querySelector("#cx-lote-nova"), 6000);
      const nova = area.querySelector("#cx-lote-nova");
      checar(!!nova && /Nova coleta/.test(nova.textContent) && b.hidden,
        "⛔ assinatura: no fim, \"Nova coleta\" no lugar de \"Assinar em sequência\"");
      checar(abertos.length && abertos[0][0] === "pagina" && /\/documento\/anexar$/.test(abertos[0][1]) && abertos[0][2] === "cratos-assinatura",
        "⛔ assinatura: a minuta abre pelo window.open da página (com vínculo)");
      if (nova) { nova.onclick(); await tick(60); }
      checar(!!area.querySelector("#cx-lote-ir"), "\"Nova coleta\" volta à tela de buscar e conferir");
    }

    /* 7. abrirNaPagina: prefere a página; sem ela, window.open sem noopener */
    checar(typeof J.abrirNaPagina === "function", "gancho de teste de abrirNaPagina");
    if (typeof J.abrirNaPagina === "function") {
      const vist = [];
      a.w.wrappedJSObject = undefined;
      a.w.open = (u, alvo, f) => { vist.push([u, alvo, f]); return {}; };
      J.abrirNaPagina("https://pje.trt18.jus.br/pjekz/processo/7/documento/anexar", "_blank");
      checar(vist.length === 1 && vist[0][2] === undefined, "⛔ sem a página, cai no window.open comum — e sem `noopener`");
    }
  }
  {
    const pj = ler("conteudo", "painel.js");
    checar(!/["']noopener["']\s*\)/.test(pj), "⛔ painel: nenhum window.open com \"noopener\" (a aba de anexar nasce sem vínculo)");
    checar(/abrirNaPagina\(`\$\{location\.origin\}\/pjekz\/processo\/\$\{idProcesso\}\/documento\/anexar`/.test(pj),
      "⛔ \"Abrir o documento no processo\" usa abrirNaPagina");
  }

  /* ── versão ────────────────────────────────────────────────────────────── */
  {
    const m = JSON.parse(ler("manifest.json") || "{}");
    checar(m.version === "1.99.2.3", `manifest na 1.99.2.3 (está ${m.version})`);
  }

  for (const o of oks) console.log("  ✓ " + o);
  for (const f of falhas) console.log("  ✗ " + f);
  console.log(`\n${oks.length} passaram, ${falhas.length} falharam`);
  process.exit(falhas.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
