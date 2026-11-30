/*
 * teste-homologacao-1-10-0.js — itens do parecer da STI (27/11/2026) sem suíte própria.
 *
 *  M5  os grampos (scripts que leem as respostas nas páginas dos convênios) só entram
 *      com a extensão LIGADA — e entram quando ela é ligada, sem recarregar a aba;
 *  M3  marcar o SAB na INCLUSÃO mostra que o movimento 11382 será lançado;
 *  B4  `console.log`/`console.debug` só escrevem com a Preferência "Diagnóstico" ligada
 *      (desligada de fábrica); avisos e erros continuam;
 *  B2  o package-lock.json está versionado (jsdom travado).
 *
 * Os demais itens têm suíte própria: C1 (teste-primeiros-passos), C2
 * (teste-sab-baixa-assistida), A1 (teste-infojud-envio, teste-sniper), A2
 * (teste-juntada-resumo, teste-sab-respostas), M1 (teste-canp).
 *
 * Reprova a 1.9.9. Dados FICTÍCIOS. Rodar: node teste-homologacao-1-10-0.js
 * Versão antiga: CRATOS_SRC=<pasta> node teste-homologacao-1-10-0.js
 */
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const SRC = process.env.CRATOS_SRC || path.join(__dirname, "..", "src");
const NOME = "teste-homologacao-1-10-0.js";
const oks = [], falhas = [];
function checar(cond, desc) { (cond ? oks : falhas).push(desc); }
const tick = (ms) => new Promise((r) => setTimeout(r, ms || 20));
const ler = (...p) => fs.readFileSync(path.join(SRC, ...p), "utf8");

/* página de extensão com storage em memória e onChanged que dispara de verdade */
function pagina(mem0, url) {
  const dom = new JSDOM("<!doctype html><html><head></head><body></body></html>",
    { url: url || "https://renajud.pdpj.jus.br/", runScripts: "outside-only" });
  const w = dom.window;
  const mem = Object.assign({}, mem0 || {});
  const ouvintes = [];
  w.browser = {
    storage: {
      local: {
        get: async (k) => (k == null ? Object.assign({}, mem) : { [k]: mem[k] }),
        set: async (o) => { Object.assign(mem, o); const mud = {}; for (const k of Object.keys(o)) mud[k] = { newValue: o[k] }; ouvintes.forEach((f) => f(mud)); },
        remove: async (k) => { delete mem[k]; },
      },
      onChanged: { addListener: (f) => ouvintes.push(f), removeListener() {} },
    },
    runtime: { getURL: (p) => "moz-extension://x/" + p, getManifest: () => ({ version: "teste" }),
      onMessage: { addListener() {} }, sendMessage: async () => ({ ok: true }) },
  };
  return { w, mem };
}

(async () => {
  {
    const st = ler("comum", "storage.js");
    if (!/quandoLigada\(injetar\)/.test(st)) {
      console.log(`\n=== ${NOME} ===\n  FALHA  a versão em ${SRC} não tem Store.quandoLigada: os grampos entravam mesmo com a extensão desligada.\n\n0 passaram — a suíte inteira reprova nesta versão.\n`);
      process.exit(1);
    }
  }

  /* ── M5. Store.quandoLigada ─────────────────────────────────────────────── */
  {
    const { w } = pagina({ "cratos:extensao_ligada": false });
    w.eval(ler("comum", "storage.js"));
    let n = 0;
    w.Store.quandoLigada(() => { n++; });
    await tick(30);
    checar(n === 0, "⛔ M5: com o CRATOS DESLIGADO no interruptor, o grampo NÃO entra");
    await w.Store.set("extensao_ligada", true);
    await tick(30);
    checar(n === 1, "M5: ligou o interruptor com a aba aberta → o grampo entra na hora, sem recarregar");
    await w.Store.set("extensao_ligada", false);
    await w.Store.set("extensao_ligada", true);
    await tick(30);
    checar(n === 1, "M5: injeta uma vez só por página");
  }
  {
    const { w } = pagina({});
    w.eval(ler("comum", "storage.js"));
    let n = 0;
    w.Store.quandoLigada(() => { n++; });
    await tick(30);
    checar(n === 1, "M5: ligado (ou nunca configurado) → entra como antes");
  }
  /* os cinco que entravam sempre passam pela guarda; nenhuma chamada solta sobra */
  {
    const casos = [
      ["ecac-infojud.js", /Store\.quandoLigada\(injetarGrampoEcac\);/, /^injetarGrampoEcac\(\);/m],
      ["renajud.js", /Store\.quandoLigada\(function injetarGrampo\(\) \{[\s\S]*?renajud-api\.js/, /^\s*\(function injetarGrampo\(\) \{/m],
      ["serasajud.js", /Store\.quandoLigada\(injetarGrampo\);/, /^\s*injetarGrampo\(\);/m],
      ["sniper.js", /Store\.quandoLigada\(injetarGrampo\);/, /^\s*injetarGrampo\(\);/m],
      ["signo.js", /Store\.quandoLigada\(function injetar\(\) \{[\s\S]*?signo-api\.js/, /^\s*\(function injetar\(\) \{/m],
    ];
    const ruins = casos.filter(([f, bom, solto]) => { const t = ler("conteudo", f); return !bom.test(t) || solto.test(t); }).map((c) => c[0]);
    checar(!ruins.length, "⛔ M5: e-CAC, RENAJUD, SerasaJUD, SNIPER e Signo só injetam o grampo pela guarda do interruptor" +
      (ruins.length ? " — fora: " + ruins.join(", ") : ""));
  }
  /* funcional: RENAJUD desligado não põe <script> do grampo na página; ligado, põe */
  {
    const monta = async (ligada) => {
      const { w } = pagina(ligada ? {} : { "cratos:extensao_ligada": false });
      w.console.log = () => {}; w.console.warn = () => {}; w.console.error = () => {}; w.console.debug = () => {};
      let inseridos = 0;
      const orig = w.Node.prototype.appendChild;
      w.Node.prototype.appendChild = function (el) { if (el && el.tagName === "SCRIPT" && /renajud-api\.js/.test(el.src)) inseridos++; return orig.call(this, el); };
      for (const f of ["comum/storage.js", "comum/relatorio.js", "comum/faixa.js"]) w.eval(ler(...f.split("/")));
      try { w.eval(ler("conteudo", "renajud.js")); } catch (e) { /* o resto do script pode exigir a tela real */ }
      await tick(40);
      return { w, inseridos: () => inseridos };
    };
    const des = await monta(false);
    const lig = await monta(true);
    checar(des.inseridos() === 0 && lig.inseridos() === 1,
      "⛔ M5 (RENAJUD de verdade): desligado não injeta o grampo; ligado injeta um");
    await des.w.Store.set("extensao_ligada", true);
    await tick(40);
    checar(des.inseridos() === 1, "M5 (RENAJUD de verdade): ligou com a aba aberta → injeta");
  }

  /* ── M3. o movimento 11382 do SAB, declarado ao marcar ───────────────────── */
  {
    const { w } = pagina({ "cratos:config": { infojud: { colheitaAutomatica: "nao" } } }, "https://pje.trt18.jus.br/pjekz/processo/1");
    w.console.log = () => {}; w.console.warn = () => {}; w.console.error = () => {}; w.console.debug = () => {};
    for (const f of ["comum/storage.js", "comum/relatorio.js", "comum/faixa.js", "conteudo/painel.js"]) w.eval(ler(...f.split("/")));
    const P = w.__cratosPainel;
    const okHook = P && typeof P.wireAvisoMovimentoSab === "function";
    checar(okHook, "M3: o painel tem o aviso do movimento do SAB");
    if (okHook) {
      P.setModo("inclusao");
      P.corpo.innerHTML = '<div class="cx-parte" data-conv-id="SAB"><label><input type="checkbox" class="cx-sel-conv" data-id="SAB"><span>SAB</span></label></div>';
      P.wireAvisoMovimentoSab();
      const row = P.corpo.querySelector('.cx-parte[data-conv-id="SAB"]');
      const cb = row.querySelector("input");
      const linha = () => { const nx = row.nextElementSibling; return nx && nx.classList.contains("cx-sab-movimento") ? nx : null; };
      checar(!linha(), "M3: SAB desmarcado → sem aviso");
      cb.checked = true; cb.dispatchEvent(new w.Event("change", { bubbles: true }));
      checar(linha() && /movimento 11382/.test(linha().textContent) && /envia o processo ao SAB/.test(linha().textContent),
        "⛔ M3: marcar o SAB na INCLUSÃO diz que o movimento 11382 será lançado no processo");
      cb.checked = false; cb.dispatchEvent(new w.Event("change", { bubbles: true }));
      checar(!linha(), "M3: desmarcar → o aviso some");
      P.setModo("baixa");
      P.corpo.innerHTML = '<div class="cx-parte" data-conv-id="SAB"><label><input type="checkbox" class="cx-sel-conv" data-id="SAB" checked><span>SAB</span></label></div>';
      P.wireAvisoMovimentoSab();
      const r2 = P.corpo.querySelector('.cx-parte[data-conv-id="SAB"]');
      checar(!(r2.nextElementSibling && r2.nextElementSibling.classList.contains("cx-sab-movimento")), "M3: na BAIXA não há movimento, nem aviso");
    }
  }

  /* ── B4. logs detalhados só sob demanda ─────────────────────────────────── */
  {
    const saidas = [];
    const { w } = pagina({});
    w.console.log = (...a) => saidas.push(["log", a.join(" ")]);
    w.console.debug = (...a) => saidas.push(["debug", a.join(" ")]);
    w.console.warn = (...a) => saidas.push(["warn", a.join(" ")]);
    w.eval(ler("comum", "storage.js"));
    await tick(20);
    w.console.log("CRATOS/X: passo detalhado 0000001-23.2026.5.18.0008");
    w.console.debug("CRATOS/X: depuração");
    w.console.warn("CRATOS/X: aviso");
    checar(!saidas.some((s) => s[0] === "log" || s[0] === "debug") && saidas.some((s) => s[0] === "warn"),
      "⛔ B4: de fábrica, console.log/debug calados; avisos continuam");
    await w.Store.set("config", { diagnostico: { logsDetalhados: { ativo: true } } });
    await tick(20);
    w.console.log("CRATOS/X: agora sim");
    checar(saidas.some((s) => s[0] === "log" && /agora sim/.test(s[1])), "B4: com \"Diagnóstico\" ligado, as mensagens detalhadas voltam");
    const nov = ler("comum", "novidades.js");
    checar(/nome: "diagnostico"[\s\S]*?logsDetalhados:[\s\S]*?padrao: \{ ativo: false \}/.test(nov),
      "B4: Preferência \"Diagnóstico → Registrar mensagens detalhadas\" desligada de fábrica");
  }
  {
    /* fora de página de extensão (Node puro), o portão não mexe no console */
    const vm = require("vm");
    const meu = { log() {}, debug() {} };
    const antes = meu.log;
    const ctx = { console: meu, browser: { storage: { local: { get: async () => ({}) } } } };
    vm.createContext(ctx);
    vm.runInContext(ler("comum", "storage.js"), ctx);
    checar(meu.log === antes, "B4: sem página (testes em Node), o console não é tocado");
  }

  /* ── B2. lockfile ───────────────────────────────────────────────────────── */
  {
    const raiz = path.join(SRC, "..");
    let lock = null;
    try { lock = JSON.parse(fs.readFileSync(path.join(raiz, "package-lock.json"), "utf8")); } catch (e) { lock = null; }
    checar(!process.env.CRATOS_SRC ? !!(lock && lock.packages && lock.packages["node_modules/jsdom"]) : true,
      "B2: package-lock.json versionado, com o jsdom travado");
  }

  console.log(`\n=== ${NOME} ===`);
  oks.forEach((d) => console.log("  ok   " + d));
  falhas.forEach((d) => console.log("  FALHA " + d));
  console.log(`\n${oks.length} passaram, ${falhas.length} falharam (${oks.length + falhas.length} asserções)\n`);
  process.exit(falhas.length ? 1 : 0);
})().catch((e) => { console.log("FALHA geral: " + e.stack); process.exit(1); });
