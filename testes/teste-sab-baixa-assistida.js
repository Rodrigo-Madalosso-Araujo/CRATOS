/*
 * teste-sab-baixa-assistida.js — a baixa do SAB PARA antes do "Confirmar" (1.10.0).
 *
 * Parecer da STI de 27/11/2026, item C2: interromper a ordem de bloqueio é ato
 * judicial, e a 1.9.9 clicava sozinha em "Interromper" E em "Confirmar". Na 1.10.0:
 *  1. o CRATOS clica em "Interromper" e preenche a justificativa;
 *  2. NÃO clica em "Confirmar": a faixa pede à pessoa que confira e confirme;
 *  3. o marco contra refazer só nasce quando a situação muda no SAB;
 *  4. aí gera a certidão e segue (concluirSab), como antes.
 *  5. sem mudança em 10 minutos: para e diz que nada foi interrompido se ninguém confirmou.
 *  6. (teste ao vivo, 30/11) se a leitura da situação de referência falhar, tenta de
 *     novo; sem referência, para ANTES do "Interromper". Até a 1.9.9, a referência vazia
 *     fazia a primeira leitura boa contar como "mudou": certidão de baixa sem interrupção.
 *
 * Reprova a 1.9.9: lá o gancho __cratosSab não expõe executarBaixaAutomatica, e o
 * código clicava no "Confirmar".
 *
 * Rodar: node teste-sab-baixa-assistida.js
 * Versão antiga: CRATOS_SRC=<pasta> node teste-sab-baixa-assistida.js
 */
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const SRC = process.env.CRATOS_SRC || path.join(__dirname, "..", "src");
const falhas = [];
const oks = [];
function checar(cond, desc) { (cond ? oks : falhas).push(desc); }
const tick = (ms) => new Promise((r) => setTimeout(r, ms || 40));

const NUM = "00000012320255180008";

function montar(situacoes) {
  const dom = new JSDOM(`<!doctype html><html><body>
    <sab-botoes-fluxo-determinacao><button id="interromper"><span class="mat-button-wrapper">Interromper</span></button></sab-botoes-fluxo-determinacao>
    </body></html>`, { url: "https://pje.trt18.jus.br/sab/determinacoes/", runScripts: "outside-only" });
  const w = dom.window;
  const mem = { "cratos:sab_estado": { ativo: true, operacao: "baixa", numProcesso: NUM, justificativa: "Determinação judicial" } };
  const msgs = [];
  const faixa = { alertas: [], paradas: [] };
  const intervalos = [];
  let confirmou = 0;
  w.browser = {
    storage: { local: {
      get: async (k) => ({ [k]: mem[k] }),
      set: async (o) => Object.assign(mem, o),
      remove: async () => {},
    }, onChanged: { addListener() {} } },
    runtime: { sendMessage: async (m) => { msgs.push(m); return { ok: true }; }, onMessage: { addListener() {} }, getURL: (p) => "moz-extension://x/" + p },
    downloads: { download: async () => 1 },
  };
  w.CratosFaixa = {
    parar(mod, msg, o) { faixa.paradas.push({ msg, o }); }, alertar(mod, msg) { faixa.alertas.push(msg); },
    dizer() {}, mostrar() {},
  };
  w.CHAVES = { config: "config" };
  w.setInterval = (fn) => { intervalos.push(fn); return intervalos.length; };
  w.clearInterval = () => {};
  let leitura = 0;
  /* `null` na lista = leitura que falha (rede, sessão expirada). */
  w.fetch = async () => {
    const sit = situacoes[Math.min(leitura++, situacoes.length - 1)];
    if (sit === null) return { ok: false, status: 503, json: async () => ({}) };
    return { ok: true, status: 200, json: async () => ({ situacao: sit,
      processo: { numero: NUM }, exequente: { nome: "FULANO DE TAL" } }) };
  };
  w.console.log = () => {}; w.console.warn = () => {}; w.console.debug = () => {}; w.console.error = () => {};
  /* O "Interromper" abre o diálogo com a justificativa e o "Confirmar". */
  w.document.getElementById("interromper").addEventListener("click", () => {
    const c = w.document.createElement("mat-dialog-container");
    c.innerHTML = '<textarea class="dialogo-textarea"></textarea><button id="confirmar">Confirmar</button>';
    w.document.body.appendChild(c);
    w.document.getElementById("confirmar").addEventListener("click", () => { confirmou++; });
  });
  w.eval(fs.readFileSync(path.join(SRC, "comum", "storage.js"), "utf8"));
  w.eval(fs.readFileSync(path.join(SRC, "conteudo", "sab.js"), "utf8"));
  return { w, mem, msgs, faixa, intervalos, confirmou: () => confirmou };
}

(async () => {

{
  const { w } = montar(["MONITORAMENTO"]);
  await tick();
  if (!w.__cratosSab || typeof w.__cratosSab.executarBaixaAutomatica !== "function") {
    console.log("\n=== teste-sab-baixa-assistida.js ===");
    console.log("  FALHA  a versão em " + SRC + " não expõe executarBaixaAutomatica — e clicava sozinha em \"Confirmar\".");
    console.log("\n0 passaram — a suíte inteira reprova nesta versão.\n");
    process.exit(1);
  }
}

/* ── 1. prepara e PARA: justificativa preenchida, "Confirmar" intocado ───── */
{
  const amb = montar(["MONITORAMENTO", "MONITORAMENTO", "INTERROMPIDA"]);
  await tick();
  const est = amb.mem["cratos:sab_estado"];
  await amb.w.__cratosSab.executarBaixaAutomatica("901", est);
  await tick();
  const ta = amb.w.document.querySelector("textarea.dialogo-textarea");
  checar(ta && ta.value === "Determinação judicial", "clica em \"Interromper\" e preenche a justificativa");
  checar(amb.confirmou() === 0, "⛔ NÃO clica em \"Confirmar\": a interrupção é da pessoa (C2)");
  checar(amb.faixa.alertas.some((t) => /clique em CONFIRMAR/.test(t) && /a interrupção é sua/.test(t)),
    "a faixa pede à pessoa que confira e clique em CONFIRMAR");
  checar(!amb.mem["cratos:orq_marco"], "sem marco antes da confirmação (refazer continua possível)");

  /* 1ª leitura: situação igual (a pessoa ainda não confirmou) → nada acontece */
  await amb.intervalos[0](); await tick();
  checar(!amb.msgs.some((m) => m.tipo === "sab_certidao") && !amb.mem["cratos:orq_marco"],
    "enquanto a situação não muda, não há certidão nem marco");

  /* a pessoa confirma → a situação muda → marco + certidão + segue */
  await amb.intervalos[0](); await tick();
  const marco = amb.mem["cratos:orq_marco"];
  checar(marco && marco.convenio === "SAB" && /confirmada no SAB/.test(marco.oque),
    "situação mudou: o marco contra refazer nasce agora");
  const cert = amb.msgs.find((m) => m.tipo === "sab_certidao");
  checar(cert && cert.operacao === "baixa" && amb.msgs.some((m) => m.tipo === "sab_concluido_auto"),
    "gera a certidão de baixa e avisa a fila, como antes");
}

/* ── 2. ninguém confirma em 10 minutos: para e diz a verdade ─────────────── */
{
  const amb = montar(["MONITORAMENTO"]);
  await tick();
  const est = amb.mem["cratos:sab_estado"];
  const agoraReal = Date.now;
  await amb.w.__cratosSab.executarBaixaAutomatica("902", est);
  await tick();
  amb.w.Date.now = () => agoraReal() + 11 * 60 * 1000;
  Date.now = amb.w.Date.now;
  await amb.intervalos[0](); await tick();
  Date.now = agoraReal;
  const p = amb.faixa.paradas[0];
  checar(p && /não mudou em 10 minutos/.test(p.msg) && /nada foi interrompido/.test((p.o && p.o.cauda) || ""),
    "sem confirmação em 10 min: para e diz que, se ninguém confirmou, nada foi interrompido");
  checar(amb.confirmou() === 0 && !amb.msgs.some((m) => m.tipo === "sab_certidao"), "e não confirma nem certifica nada");
}

/* ── 4. a leitura de referência falha uma vez: tenta de novo e não certifica à toa ── */
{
  const amb = montar([null, "MONITORAMENTO", "MONITORAMENTO"]);
  await tick();
  const est = amb.mem["cratos:sab_estado"];
  await amb.w.__cratosSab.executarBaixaAutomatica("904", est);
  await tick();
  /* ninguém confirmou: a situação continua a mesma */
  if (amb.intervalos[0]) { await amb.intervalos[0](); await tick(); }
  checar(!amb.msgs.some((m) => m.tipo === "sab_certidao") && !amb.mem["cratos:orq_marco"],
    "⛔ referência falhou na 1ª leitura: sem confirmação, NÃO gera certidão de baixa (regra de ferro)");
  checar(!!amb.w.document.querySelector("textarea.dialogo-textarea") && amb.faixa.paradas.length === 0,
    "e, com a 2ª leitura boa, segue normalmente até a justificativa");
}

/* ── 5. a leitura de referência nunca dá certo: para antes do "Interromper" ──── */
{
  const amb = montar([null]);
  await tick();
  const est = amb.mem["cratos:sab_estado"];
  await amb.w.__cratosSab.executarBaixaAutomatica("905", est);
  await tick();
  checar(!amb.w.document.querySelector("mat-dialog-container"),
    "sem a situação de referência, NÃO clica em \"Interromper\"");
  const p = amb.faixa.paradas[0];
  checar(p && /não consegui ler a situação/.test(p.msg) && /Nada foi feito/.test(p.msg) && /à mão/.test(p.msg),
    "para e diz que nada foi feito e que a baixa é à mão");
  checar(!amb.msgs.some((m) => m.tipo === "sab_certidao") && amb.intervalos.length === 0,
    "e não monitora nem certifica nada");
}

/* ── 3. o código não clica mais no Confirmar (varredura do fonte) ──────────── */
{
  const src = fs.readFileSync(path.join(SRC, "conteudo", "sab.js"), "utf8");
  const corpo = (src.match(/async function executarBaixaAutomatica[\s\S]*?\n  \}\n/) || [""])[0];
  checar(corpo && !/btnConfirmar\.click\(\)/.test(corpo), "varredura: executarBaixaAutomatica não tem `btnConfirmar.click()`");
}

console.log("\n=== teste-sab-baixa-assistida.js ===");
oks.forEach((d) => console.log("  ok   " + d));
falhas.forEach((d) => console.log("  FALHA " + d));
console.log(`\n${oks.length} passaram, ${falhas.length} falharam (${oks.length + falhas.length} asserções)\n`);
process.exit(falhas.length ? 1 : 0);

})();
