/*
 * teste-1-10-1.js — o hotfix 1.10.1 (01/12/2026), sobre a 1.10.0 homologada.
 *
 *  1. Relatório do SAB "não obtido": depois de uma atualização do Firefox (~30/11), o
 *     ArrayBuffer que vem da página deixou de poder ser copiado para a extensão
 *     ("Permission denied to access property constructor"). A leitura binária pela
 *     página (fetchPagina) passa a trazer o conteúdo como TEXTO (data URL do
 *     FileReader da página), com a cópia byte a byte como reserva.
 *  2. Diagnóstico: cada passo da leitura do PDF diz o que quebrou, e o motivo aparece
 *     na linha do lote e no console da aba (sem dado de parte).
 *  3. A aba de anexar (lote SAB e "Abrir o documento no processo") abre pelo
 *     window.open da PÁGINA, com vínculo, e nunca com `noopener` — a aba aberta pela
 *     extensão nascia sem window.opener e sobrava em branco depois da assinatura.
 *
 * Reprova a 1.10.0 (cd4ccfc). Rodar: node teste-1-10-1.js
 */
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { montarPainel } = require("./harness-painel.js");

const SRC = process.env.CRATOS_SRC || path.join(__dirname, "..", "src");
const NOME = "teste-1-10-1.js";
const oks = [], falhas = [];
const checar = (c, d) => (c ? oks : falhas).push(d);
const ler = (...p) => { try { return fs.readFileSync(path.join(SRC, ...p), "utf8"); } catch (e) { return ""; } };

(async () => {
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

  /* ── 10. aba de anexar com vínculo ─────────────────────────────────────── */
  {
    const a = montarPainel(SRC, { url: "https://pje.trt18.jus.br/pjekz/processo/1/detalhe", responder: async () => undefined });
    const J = a.w.__cratosJuntada || {};
    checar(typeof J.abrirNaPagina === "function", "gancho de teste de abrirNaPagina");
    if (typeof J.abrirNaPagina === "function") {
      const vist = [];
      a.w.wrappedJSObject = { open: (u, alvo) => { vist.push(["pagina", u, alvo]); return {}; } };
      a.w.open = (u, alvo, f) => { vist.push(["extensao", u, alvo, f]); return {}; };
      J.abrirNaPagina("https://pje.trt18.jus.br/pjekz/processo/7/documento/anexar", "cratos-assinatura");
      checar(vist.length === 1 && vist[0][0] === "pagina" && vist[0][2] === "cratos-assinatura",
        "⛔ a aba de anexar abre pelo window.open da página (com vínculo)");
      vist.length = 0;
      a.w.wrappedJSObject = undefined;
      J.abrirNaPagina("https://pje.trt18.jus.br/pjekz/processo/7/documento/anexar", "_blank");
      checar(vist.length === 1 && vist[0][0] === "extensao" && vist[0][3] === undefined,
        "⛔ sem a página, cai no window.open comum — e sem `noopener`");
    }
    const pj = ler("conteudo", "painel.js");
    checar(!/["']noopener["']\s*\)/.test(pj), "⛔ painel: nenhum window.open com \"noopener\"");
    checar(/const abrir = \(\) => abrirNaPagina\(url, "cratos-assinatura"\)/.test(pj) &&
      /abrirNaPagina\(`\$\{location\.origin\}\/pjekz\/processo\/\$\{idProcesso\}\/documento\/anexar`/.test(pj),
      "⛔ assinatura do lote e \"Abrir o documento no processo\" usam abrirNaPagina");
  }

  /* ── versão ──────────────────────────────────────────────────────────────── */
  {
    const m = JSON.parse(ler("manifest.json") || "{}");
    checar(m.version === "1.10.1", `manifest na 1.10.1 (está ${m.version})`);
  }

  console.log(`\n=== ${NOME} ===`);
  oks.forEach((d) => console.log("  ok   " + d));
  falhas.forEach((d) => console.log("  FALHA " + d));
  console.log(`\n${oks.length} passaram, ${falhas.length} falharam (${oks.length + falhas.length} asserções)\n`);
  process.exit(falhas.length ? 1 : 0);
})().catch((e) => { console.log("FALHA geral: " + (e && e.stack || e)); console.log(`\n${oks.length} passaram, ${falhas.length + 1} falharam\n`); process.exit(1); });
