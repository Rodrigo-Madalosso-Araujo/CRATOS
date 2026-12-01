/*
 * teste-painel-1-99-2.js — o que a 1.10.0 trouxe, desenhado no painel novo (1.99.2).
 *
 * Protótipo aprovado pelo Rodrigo em 30/11/2026, com a consulta a usuários do mesmo dia
 * (Danilo Diniz, diretor da VT de Goiatuba):
 *  1. Convênios como CHAVES (checkbox nativo, role="switch"): grade de duas colunas na
 *     Incluir; uma por linha na Baixar (o mesmo padrão nas duas abas).
 *  2. "Reordenar": a grade vira lista numerada com ▲▼; "Pronto" volta; a seleção não se
 *     perde; a ordem fica guardada; a nota diz que o INFOJUD roda primeiro; o anúncio
 *     diz a posição nova.
 *  3. Avisos abaixo da grade: movimento 11382 (SAB, só na inclusão) e MaisPJE (RENAJUD).
 *  4. Resumo da juntada OCUPA O PAINEL: abas escondidas enquanto ele está na tela, foco
 *     no título, o motivo do botão travado escrito, e o painel volta como estava.
 *  5. Lote SAB: "Buscar e conferir"; a legenda conta os marcados; sem processo marcado,
 *     o botão trava e diz por quê.
 *  6. A VEZ DA PESSOA: o sinal `orq_vez` aparece na fila só para o convênio que está
 *     rodando ("Sua vez no X", texto sem dado de parte, botão que traz a aba); some ao
 *     avançar. O fundo guarda só convênio, texto e aba; INFOJUD, SNIPER e SAB avisam e
 *     encerram a vez; a cortina cobre a fase automática da baixa do SAB.
 *  7. axe-core sem violações: chaves, lista de ordem, resumo e vez.
 * Reprova a 1.99.1 (32af3e7).
 */
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { montarPainel } = require("./harness-painel.js");

const SRC = process.env.CRATOS_SRC || path.join(__dirname, "..", "src");
const NOME = "teste-painel-1-99-2.js";
const oks = [], falhas = [];
const checar = (c, d) => (c ? oks : falhas).push(d);
const tick = (ms) => new Promise((r) => setTimeout(r, ms || 30));
const espera = async (fn, ms) => { const t0 = Date.now(); while (Date.now() - t0 < (ms || 3000)) { if (fn()) return true; await tick(15); } return false; };
const ler = (...p) => { try { return fs.readFileSync(path.join(SRC, ...p), "utf8"); } catch (e) { return ""; } };
const NUM = "0000001-23.2025.5.18.0008";
const PROC = { id: 1, numero: NUM, partes: [{ nome: "EMPRESA EXEMPLO LTDA", cpfcnpj: "11222333000181", polo: "passivo" }] };
const DADO = /\d{3}\.\d{3}\.\d{3}-\d{2}|\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}|\d{11,}|R\$/;

let AXE = null;
try { AXE = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8"); } catch (e) { AXE = null; }

function abrir(op) {
  return montarPainel(SRC, Object.assign({
    url: "https://pje.trt18.jus.br/pjekz/processo/1/detalhe",
    responder: async (m) => (m.tipo === "capturar" ? { ok: true, processo: PROC } : undefined),
  }, op || {}));
}
const fala = (a) => { const el = a.r.querySelector("#cx-anuncio"); return el ? el.textContent : ""; };
async function axe(a, rotulo) {
  if (!AXE) { checar(false, "axe-core instalado no ambiente de teste (npm i axe-core)"); return; }
  if (!a.w.axe) a.w.eval(AXE);
  const host = a.d.querySelector("cratos-raiz");
  const r = await a.w.axe.run(host, { rules: { "color-contrast": { enabled: false } } });
  const v = r.violations.map((x) => x.id + " (" + x.nodes.map((n) => [].concat(n.target).join(" > ")).slice(0, 2).join(", ") + ")");
  checar(v.length === 0, `⛔ axe-core sem violações: ${rotulo}${v.length ? " → " + v.join("; ") : ""}`);
}

(async () => {
  /* ── 1. chaves ─────────────────────────────────────────────────────────── */
  {
    const a = abrir();
    a.r.querySelector("cratos-painel").setAttribute("aberto", "");
    a.P.renderProcesso(PROC);
    a.P.irAba("incluir");
    const p = a.r.getElementById("cx-p-incluir");
    const grade = p.querySelector("ul.cx-chaves");
    const cbs = Array.from(p.querySelectorAll(".cx-sel-conv"));
    checar(!!grade && !grade.classList.contains("cx-chaves-baixa") && cbs.length > 3 &&
      cbs.every((c) => c.type === "checkbox" && c.getAttribute("role") === "switch" && c.closest("label.cx-chave")),
      "⛔ Incluir: convênios como chaves (checkbox nativo com role=switch) numa grade");
    const ren = p.querySelector('.cx-sel-conv[data-id="RENAJUD"]');
    ren.checked = true; ren.dispatchEvent(new a.w.Event("change", { bubbles: true }));
    checar(ren.closest(".cx-chave").classList.contains("cx-chave-on"), "chave ligada: o cartão muda de aparência");
    const partesAntes = p.querySelector(".cx-sel-parte");
    checar(partesAntes && (partesAntes.compareDocumentPosition(grade) & 4), "as partes continuam antes dos convênios (decisão de 17/11)");
    await axe(a, "Incluir com chaves");

    a.P.irAba("baixar");
    const pb = a.r.getElementById("cx-p-baixar");
    const gb = pb.querySelector("ul.cx-chaves.cx-chaves-baixa");
    checar(!!gb && Array.from(gb.querySelectorAll(".cx-sel-conv")).every((c) => c.getAttribute("role") === "switch"),
      "⛔ Baixar: o MESMO padrão de chaves, uma por linha (consulta a usuários, 30/11)");
    await axe(a, "Baixar com chaves");
  }

  /* ── 2. Reordenar ──────────────────────────────────────────────────────── */
  {
    const a = abrir();
    a.r.querySelector("cratos-painel").setAttribute("aberto", "");
    a.P.renderProcesso(PROC);
    a.P.irAba("incluir");
    const p = a.r.getElementById("cx-p-incluir");
    p.querySelector('.cx-sel-conv[data-id="CNIB"]').checked = true;
    p.querySelector('.cx-sel-conv[data-id="CNIB"]').dispatchEvent(new a.w.Event("change", { bubbles: true }));
    const b = p.querySelector("#cx-reordenar");
    checar(b && b.getAttribute("aria-pressed") === "false" && /Reordenar/.test(b.textContent), "botão \"Reordenar\" (aria-pressed=false)");
    b.click();
    const lista = p.querySelector("ol.cx-ord-lista");
    const b2 = p.querySelector("#cx-reordenar");
    checar(lista && !p.querySelector(".cx-chaves") && b2.getAttribute("aria-pressed") === "true" && /Pronto/.test(b2.textContent) && a.r.activeElement === b2,
      "⛔ Reordenar: a grade vira lista numerada; o botão vira \"Pronto\" (pressionado) e mantém o foco");
    const nota = p.querySelector("#cx-ord-nota");
    checar(nota && /todos os processos/.test(nota.textContent) && /INFOJUD/.test(nota.textContent) && lista.getAttribute("aria-describedby") === "cx-ord-nota",
      "a lista explica: a ordem vale para todos os processos e o INFOJUD roda primeiro");
    const ids = () => Array.from(p.querySelectorAll(".cx-ord-lista .cx-conv")).map((li) => li.dataset.convId);
    const antes = ids();
    const desce = p.querySelectorAll(".cx-ord-down")[0];
    checar(/Mover .+ para baixo, posição 1 de \d+/.test(desce.getAttribute("aria-label") || ""), "▼ diz o convênio e a posição");
    desce.click();
    await tick(90);
    const depois = ids();
    checar(depois[0] === antes[1] && depois[1] === antes[0], "▼ troca com o vizinho");
    checar(/posição 2 de/.test(fala(a)) && a.P.ordem.indexOf(antes[0]) > a.P.ordem.indexOf(antes[1]), "⛔ o anúncio diz a posição nova, e a ordem fica guardada");
    await axe(a, "lista de ordem");
    p.querySelector("#cx-reordenar").click();
    checar(!!p.querySelector(".cx-chaves") && p.querySelector('.cx-sel-conv[data-id="CNIB"]').checked,
      "⛔ \"Pronto\" volta às chaves sem perder o que estava ligado");
    const ordGrade = Array.from(p.querySelectorAll(".cx-chaves .cx-conv")).map((li) => li.dataset.convId);
    checar(ordGrade[0] === antes[1] && ordGrade[1] === antes[0], "a grade aparece na ordem nova");
    a.P.irAba("situacao"); a.P.irAba("incluir");
    checar(!a.P.reordenando && !!a.r.getElementById("cx-p-incluir").querySelector(".cx-chaves"), "trocar de aba sai do modo Reordenar");
  }

  /* ── 3. avisos abaixo da grade ─────────────────────────────────────────── */
  {
    const a = abrir();
    a.P.renderProcesso(PROC);
    a.P.irAba("incluir");
    const p = a.r.getElementById("cx-p-incluir");
    const sab = p.querySelector('.cx-sel-conv[data-id="SAB"]');
    const aviso = () => p.querySelector("#cx-sab-mov");
    checar(aviso() && aviso().hidden, "SAB desligado: o aviso do movimento fica escondido");
    sab.checked = true; sab.dispatchEvent(new a.w.Event("change", { bubbles: true }));
    checar(!aviso().hidden && /movimento 11382/.test(aviso().textContent) && (p.querySelector(".cx-chaves").compareDocumentPosition(aviso()) & 4),
      "⛔ SAB ligado: o aviso do movimento 11382 aparece logo abaixo da grade");
    a.P.irAba("baixar");
    const pb = a.r.getElementById("cx-p-baixar");
    checar(!pb.querySelector("#cx-sab-mov") || pb.querySelector("#cx-sab-mov").hidden, "na baixa, nada de aviso do movimento");

    const b = abrir();
    b.d.body.appendChild(b.d.createElement("menumaispje"));      // como o MaisPJE se mostra na página
    const presente = b.P.maisPjePresente();
    b.P.renderProcesso(PROC);
    b.P.irAba("incluir");
    const pr = b.r.getElementById("cx-p-incluir");
    const rj = pr.querySelector('.cx-sel-conv[data-id="RENAJUD"]');
    rj.checked = true; rj.dispatchEvent(new b.w.Event("change", { bubbles: true }));
    const mp = pr.querySelector("#cx-maispje");
    checar(presente && (mp && !mp.hidden && /MaisPJE/.test(mp.textContent)),
      "aviso do MaisPJE no RENAJUD segue funcionando na grade (abaixo dela)");
  }

  /* ── 4. resumo da juntada ocupa o painel ───────────────────────────────── */
  {
    const a = abrir();
    a.r.querySelector("cratos-painel").setAttribute("aberto", "");
    a.P.renderProcesso(PROC);
    a.P.irAba("coletar");
    const abas = a.r.querySelector(".cx-abas");
    const CERT = { tipo: "realizados", titulo: "Convênios realizados", html: "<p>x</p>", arquivos: ["A.pdf", "B.pdf"] };
    const pr = a.w.__cratosJuntada.acaoJuntar(CERT, 1, NUM, a.r.getElementById("cx-p-coletar"));
    await espera(() => a.r.querySelector("#cx-resumo-area"), 2000);
    const area = a.r.querySelector("#cx-resumo-area");
    checar(area && abas.hidden && a.r.getElementById("cx-p-coletar").hidden && area.getAttribute("aria-labelledby") === "cx-h-resumo",
      "⛔ o resumo OCUPA O PAINEL: abas e conteúdo escondidos enquanto ele está na tela");
    checar(a.r.activeElement && a.r.activeElement.id === "cx-h-resumo", "o foco vai para o título do resumo");
    const falta = area.querySelector("#cx-resumo-falta"), criar = area.querySelector("#cx-resumo-criar");
    checar(falta && !falta.hidden && criar.disabled && criar.getAttribute("aria-describedby") === "cx-resumo-falta",
      "⛔ \"Criar minuta\" travado com o motivo escrito ao lado (e ligado ao botão)");
    checar(area.querySelector("fieldset legend") && /Visibilidade às partes/.test(area.querySelector("fieldset legend").textContent),
      "a visibilidade é um grupo com legenda");
    await tick(90);
    checar(/Confira antes de criar a minuta/.test(fala(a)) && !DADO.test(fala(a)), "o leitor de tela anuncia o resumo, sem dado de parte");
    await axe(a, "resumo da juntada");
    const r = area.querySelector('input[name="cx-vis"][value="ambos"]');
    r.checked = true; r.onchange();
    checar(!criar.disabled && falta.hidden, "escolhida a visibilidade, o botão libera e o motivo some");
    area.querySelector("#cx-resumo-cancelar").onclick();
    await pr;
    checar(!a.r.querySelector("#cx-resumo-area") && !abas.hidden && !a.r.getElementById("cx-p-coletar").hidden && a.r.getElementById("cx-p-situacao").hidden,
      "⛔ ao sair, o painel volta exatamente como estava (a aba aberta continua a mesma)");
  }

  /* ── 5. lote SAB ───────────────────────────────────────────────────────── */
  {
    const a = abrir();
    a.P.renderSemProcesso();
    await a.P.abrirLoteSab();
    checar(/Buscar e conferir/.test((a.r.querySelector("#cx-lote-ir") || {}).textContent || ""), "lote: o primeiro botão é \"Buscar e conferir\"");
    const area = a.r.querySelector("#cx-lote-sab-area");
    const grupos = [{ numero: "00009999920265180008", idPJe: 7, itens: [{}] }, { numero: "00007777720265180008", idPJe: 8, itens: [{}, {}] }];
    const pr = a.w.__cratosJuntada.confirmarLoteSab(area, grupos, "resposta", "12/11/2026");
    await espera(() => area.querySelector("#cx-lote-confirmar"), 2000);
    const c = area.querySelector("#cx-lote-confirmar");
    const leg = c.querySelector("legend");
    checar(leg && /2 de 2 marcados/.test(leg.textContent), "lote: a legenda conta os processos marcados");
    const r = c.querySelector('input[name="cx-vis"][value="ambos"]');
    r.checked = true; r.onchange();
    c.querySelectorAll(".cx-lote-proc").forEach((x) => { x.checked = false; x.onchange(); });
    const ir = c.querySelector("#cx-lote-confirmar-ir"), falta = c.querySelector("#cx-lote-falta");
    checar(ir.disabled && !falta.hidden && /Marque pelo menos um processo/.test(falta.textContent) && /0 de 2/.test(leg.textContent),
      "⛔ lote: sem processo marcado, o botão trava e diz por quê");
    await axe(a, "confirmação do lote");
    c.querySelector("#cx-lote-confirmar-cancelar").onclick();
    checar((await pr) === null, "lote: cancelar não segue");
  }

  /* ── 6. a vez da pessoa ────────────────────────────────────────────────── */
  {
    const a = abrir();
    a.r.querySelector("cratos-painel").setAttribute("aberto", "");
    a.P.renderProcesso(PROC);
    a.P.irAba("incluir");
    const p = a.r.getElementById("cx-p-incluir");
    p.querySelector('.cx-sel-conv[data-id="SNIPER"]').checked = true;
    p.querySelector("#cx-executar-selecionados").click();
    await espera(() => a.P.filaRodando && a.P.fila.length && a.r.querySelector("#cx-vez"), 2000);
    const Store = a.w.eval("Store");
    const vez = () => a.r.querySelector("#cx-vez");
    checar(vez() && vez().hidden, "fila rodando sem sinal: nada de \"sua vez\"");
    await Store.set("orq_vez", { convenio: "INFOJUD", texto: "outro convênio", tabId: 5, em: 1 });
    await tick(40);
    checar(vez().hidden, "⛔ a vez de OUTRO convênio não aparece (só a do que está rodando)");
    await Store.set("orq_vez", { convenio: "SNIPER", texto: "A página do SNIPER está liberada. Confira e clique em Iniciar investigação.", tabId: 5, em: 2 });
    await tick(120);
    const sec = vez().querySelector(".cx-vez");
    checar(!vez().hidden && sec && /Sua vez no SNIPER/.test(sec.textContent) && /Iniciar investigação/.test(sec.textContent),
      "⛔ \"Sua vez no SNIPER\" aparece na fila, com o que conferir e em que clicar");
    checar(/SNIPER: sua vez/.test(fala(a)) && !DADO.test(fala(a)), "o leitor de tela anuncia a vez, sem dado de parte");
    vez().querySelector("#cx-vez-ir").click();
    await tick(40);
    checar(a.msgs.some((m) => m.tipo === "orq_vez_ir"), "\"Ir para a aba do SNIPER\" pede ao fundo para trazer a aba");
    await axe(a, "vez da pessoa");
    a.P.limparVez();
    await tick(40);
    checar(vez().hidden && (await Store.get("orq_vez")) == null, "⛔ ao avançar, a vez some (e a chave é limpa)");
  }

  /* ── 7. o fundo, os convênios e a cortina do SAB ───────────────────────── */
  {
    const bg = ler("background.js");
    const pega = (nome) => (bg.match(new RegExp("async function " + nome + "\\([^)]*\\) \\{[\\s\\S]*?\\n\\}")) || [""])[0];
    const mem = {};
    const abas = [];
    const ctx = {
      Store: { get: async (k) => mem[k], set: async (k, v) => { mem[k] = v; } },
      browser: { tabs: { update: async (id, o) => { abas.push([id, o]); } }, windows: { update: async () => {} } },
    };
    vm.createContext(ctx);
    let ok = false;
    try {
      vm.runInContext((bg.match(/const VEZ_CONVENIOS = .*;/) || [""])[0] + "\n" + pega("registrarVez") + "\n" + pega("encerrarVez") + "\n" + pega("irParaAbaDaVez") +
        "\nglobalThis.__f = { registrarVez, encerrarVez, irParaAbaDaVez };", ctx);
      const r1 = await ctx.__f.registrarVez({ convenio: "sniper", texto: "t" }, { tab: { id: 9, windowId: 2 } });
      const r2 = await ctx.__f.registrarVez({ convenio: "RENAJUD", texto: "t" }, { tab: { id: 3 } });
      ok = r1.ok && !r2.ok && mem.orq_vez && mem.orq_vez.convenio === "SNIPER" && mem.orq_vez.tabId === 9 &&
        Object.keys(mem.orq_vez).sort().join() === "convenio,em,tabId,texto,windowId";
      await ctx.__f.irParaAbaDaVez();
      ok = ok && abas.length === 1 && abas[0][0] === 9 && abas[0][1].active === true;
      await ctx.__f.encerrarVez({ convenio: "INFOJUD" });
      ok = ok && !!mem.orq_vez;
      await ctx.__f.encerrarVez({ convenio: "SNIPER" });
      ok = ok && mem.orq_vez === null;
    } catch (e) { ok = false; }
    checar(ok && /case "orq_vez":/.test(bg) && /case "orq_vez_fim":/.test(bg) && /case "orq_vez_ir":/.test(bg),
      "⛔ fundo: guarda só convênio (INFOJUD, SNIPER, SAB), texto e aba; traz a aba; a vez só é encerrada pelo próprio convênio");

    const fx = ler("comum", "faixa.js");
    checar(/globalThis\.CratosVez/.test(fx) && /tipo: "orq_vez"/.test(fx) && /tipo: "orq_vez_fim"/.test(fx), "faixa.js: CratosVez avisa e encerra a vez pelo fundo");
    const ec = ler("conteudo", "ecac-infojud.js"), sn = ler("conteudo", "sniper.js"), sb = ler("conteudo", "sab.js");
    const aviso = (src, conv) => (src.match(new RegExp('CratosVez\\.avisar\\("' + conv + '",\\s*"([^"]*)"')) || [])[1];
    const tI = aviso(ec, "INFOJUD"), tS = aviso(sn, "SNIPER"), tB = aviso(sb, "SAB");
    checar(tI && /Enviar/.test(tI) && tS && /Iniciar investigação/.test(tS) && tB && /Confirmar/.test(tB),
      "⛔ INFOJUD, SNIPER e SAB avisam a vez da pessoa com o clique que cabe a ela");
    checar([tI, tS, tB].every((x) => x && !/\$\{/.test(x)), "o texto da vez é fixo (nunca nome, CPF, CNPJ ou valor)");
    checar(/CratosVez\.fim\("INFOJUD"\)/.test(ec) && /CratosVez\.fim\("SNIPER"\)/.test(sn) && (sb.match(/CratosVez\.fim\("SAB"\)/g) || []).length >= 2,
      "cada convênio encerra a vez quando a pessoa age (ou o tempo acaba)");
    const iCort = sb.indexOf('CratosOverlay.mostrar("SAB:'), iInt = sb.indexOf('// 1) Botão "Interromper"'), iVez = sb.indexOf('CratosVez.avisar("SAB"');
    const entre = iCort > 0 && iVez > 0 ? sb.slice(iCort, iVez) : "";
    checar(iCort > 0 && iCort < iInt && /CratosOverlay\.esconder\(\)/.test(entre.slice(entre.lastIndexOf("CratosFaixa.alertar"))),
      "⛔ a cortina cobre a fase automática da baixa do SAB e sai antes da vez da pessoa");
  }

  /* ── 8. 1.99.2.1 — diagnóstico do relatório do SAB "não obtido" (teste ao vivo, 01/12) ── */
  {
    const fonte = ler("comum", "sab-leitura.js");
    const ctx = { console: { log() {}, warn() {}, info() {} }, btoa: (s) => Buffer.from(s, "binary").toString("base64"), location: { origin: "https://x" } };
    ctx.globalThis = ctx;
    vm.createContext(ctx);
    let L = null;
    try { vm.runInContext(fonte, ctx); L = ctx.CratosSabLeitura; } catch (e) { L = null; }
    const resp = (corpo) => ({ ok: true, status: 200, arrayBuffer: corpo });
    const erroDe = async (corpo) => {
      if (!L) return "";
      const cli = L.cliente({ base: "https://x", fetch: async () => resp(corpo), xsrf: "" });
      try { await cli.pdfOrdem(1); return "(sem erro)"; } catch (e) { return String(e.message || e); }
    };
    const e1 = await erroDe(async () => { throw new TypeError("Permission denied to access object"); });
    checar(/200/.test(e1) && /não consegui ler os bytes do PDF/.test(e1) && /TypeError: Permission denied/.test(e1),
      "⛔ diagnóstico: falha ao LER os bytes diz o passo e o erro (o SAB respondeu 200)");
    const e2 = await erroDe(async () => new TextEncoder().encode("<!DOCTYPE html><html>").buffer);
    checar(/não devolveu um PDF/.test(e2) && /\d+ bytes/.test(e2) && /começa com "<!DOCTYPE html>/.test(e2),
      "⛔ diagnóstico: conteúdo que não é PDF diz o tamanho e como começa");
    const e3 = await erroDe(async () => new TextEncoder().encode("%PDF-1.4 x").buffer);
    checar(e3 === "(sem erro)", "um PDF de verdade segue sem erro");
    const pn = ler("conteudo", "painel.js");
    checar(/relatório da ordem \$\{p\} não obtido\$\{r\.motivos/.test(pn) && /console\.warn\(`CRATOS\/SAB: relatório da ordem/.test(pn),
      "⛔ o motivo aparece na linha do lote e vai ao console da aba");
    const st = ler("comum", "storage.js");
    checar(/texto pela página/.test(st) && /cópia byte a byte/.test(st) && /\[\$\{via\}\]/.test(st),
      "a leitura binária pela página diz qual das vias falhou e por qual caminho");
  }

  /* ── 9. 1.99.2.2 — o binário da página atravessa como TEXTO (correção de 01/12) ──
     Simula o Firefox depois da atualização: o ArrayBuffer que vem da página não pode
     ser copiado ("Permission denied to access property constructor"). A página entrega
     o conteúdo como Blob, e o FileReader DA PÁGINA o transforma em data URL (texto). */
  {
    let JSDOM = null;
    try { ({ JSDOM } = require("jsdom")); } catch (e) { JSDOM = null; }
    const pagina = JSDOM ? new JSDOM("<!doctype html><p>pje</p>", { url: "https://pje.trt18.jus.br/" }).window : null;
    const PDF = "%PDF-1.4\n" + "x".repeat(70000) + "\n%%EOF";          // maior que um pedaço de 32 KB
    const barrado = () => new Proxy({}, { get() { throw new Error('Permission denied to access property "constructor"'); } });
    const montar = (comFileReader) => {
      const W = {
        fetch: async () => ({
          ok: true, status: 200, statusText: "OK",
          arrayBuffer: async () => barrado(),
          blob: async () => {
            const bl = new pagina.Blob([PDF], { type: "application/pdf" });
            bl.arrayBuffer = async () => barrado();          // a reserva também é barrada aqui
            return bl;
          },
          text: async () => "",
        }),
      };
      if (comFileReader) W.FileReader = pagina.FileReader;
      const ctx = {
        console: { log() {}, warn() {}, info() {}, debug() {}, error() {} },
        setTimeout, clearTimeout, atob: (s) => Buffer.from(s, "base64").toString("binary"),
        location: { protocol: "https:", origin: "https://pje.trt18.jus.br" },
        window: { wrappedJSObject: W },
        document: { cookie: "" },
        browser: { storage: { local: { get: async () => ({}), set: async () => {}, remove: async () => {} }, onChanged: { addListener() {} } }, runtime: { sendMessage: async () => ({}), onMessage: { addListener() {} } } },
      };
      ctx.globalThis = ctx;
      vm.createContext(ctx);
      vm.runInContext(ler("comum", "storage.js"), ctx);
      return ctx;
    };
    if (!pagina) checar(false, "jsdom instalado no ambiente de teste (FileReader da página)");
    else {
      let ok = false, det = "";
      try {
        const ctx = montar(true);
        const r = await ctx.CratosPje.fetchPagina("https://pje.trt18.jus.br/sab-api/api/ordens/1/relatorio-detalhamento-sisbajud", { headers: {} });
        const ab = await r.arrayBuffer();
        const u8 = new Uint8Array(ab);
        const txt = Buffer.from(u8).toString("binary");
        ok = u8.length === PDF.length && txt.startsWith("%PDF-1.4") && txt.endsWith("%%EOF");
        det = `${u8.length} bytes`;
      } catch (e) { det = String(e.message || e); }
      checar(ok, `⛔ com a cópia barrada pelo Firefox, o PDF atravessa como texto, inteiro (${det})`);

      let msg = "";
      try {
        const ctx = montar(false);
        const r = await ctx.CratosPje.fetchPagina("https://pje.trt18.jus.br/x", { headers: {} });
        await r.arrayBuffer();
        msg = "(sem erro)";
      } catch (e) { msg = String(e.message || e); }
      checar(/não consegui trazer o binário da página/.test(msg) && /texto pela página/.test(msg) && /cópia byte a byte/.test(msg) && /Permission denied/.test(msg),
        "⛔ se as duas vias falharem, a mensagem diz o motivo de cada uma (nunca vira \"nada\")");
    }
  }

  console.log(`\n=== ${NOME} ===`);
  oks.forEach((d) => console.log("  ok   " + d));
  falhas.forEach((d) => console.log("  FALHA " + d));
  console.log(`\n${oks.length} passaram, ${falhas.length} falharam (${oks.length + falhas.length} asserções)\n`);
  process.exit(falhas.length ? 1 : 0);
})().catch((e) => { console.log("FALHA geral: " + (e && e.stack || e)); console.log(`\n${oks.length} passaram, ${falhas.length + 1} falharam\n`); process.exit(1); });
