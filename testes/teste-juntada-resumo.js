/*
 * teste-juntada-resumo.js — nada nasce no processo sem o clique no resumo (1.10.0).
 *
 * Parecer da STI de 27/11/2026, item A2: a 1.9.9 criava sozinha a minuta ao fim da
 * fila e dava visibilidade aos DOIS polos por padrão, em todos os anexos sigilosos.
 * Na 1.10.0:
 *  1. a juntada automática vem desligada; ligada, só mostra o resumo;
 *  2. antes de criar a minuta, um RESUMO: tipo do documento, anexos (sigilosos) e
 *     visibilidade — sem escolha salva, nada vem marcado e "Criar minuta" fica
 *     travado; Cancelar não cria nada;
 *  3. a visibilidade aplicada é a ESCOLHIDA (não há padrão), e pode ser guardada;
 *  4. com escolha salva, ela já vem marcada no resumo (e ainda pode ser trocada).
 *
 * Reprova a 1.9.9 (lá não há resumo: acaoJuntar cria direto).
 * Dados FICTÍCIOS. Rodar: node teste-juntada-resumo.js
 * Versão antiga: CRATOS_SRC=<pasta> node teste-juntada-resumo.js
 */
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const SRC = process.env.CRATOS_SRC || path.join(__dirname, "..", "src");
const NOME = "teste-juntada-resumo.js";
const oks = [], falhas = [];
function checar(cond, desc) { (cond ? oks : falhas).push(desc); }
const tick = (ms) => new Promise((r) => setTimeout(r, ms || 30));
async function ate(cond, ms) {
  const t0 = Date.now();
  while (Date.now() - t0 < (ms || 3000)) { try { if (cond()) return true; } catch (e) { /* nada */ } await tick(10); }
  return false;
}

const TIPOS = [
  { id: 701, nomeTipoProcessoDocumento: "Certidão" },
  { id: 702, nomeTipoProcessoDocumento: "Documento Diverso" },
];

function montar(cfg) {
  const dom = new JSDOM("<!doctype html><html><body></body></html>",
    { url: "https://pje.trt18.jus.br/pjekz/processo/4321/detalhe", runScripts: "outside-only" });
  const w = dom.window;
  const mem = { "cratos:config": cfg || {} };
  w.browser = {
    storage: { local: { get: async (k) => ({ [k]: mem[k] }), set: async (o) => Object.assign(mem, o), remove: async () => {} },
      onChanged: { addListener: () => {} } },
    runtime: { sendMessage: async (m) => (m && m.tipo === "cofre_pegar" ? { ok: true, arquivos: [] } : { ok: true }),
      onMessage: { addListener: () => {} }, getURL: (p) => "moz-extension://x/" + p },
  };
  const rede = [];
  const json = (st, corpo) => ({ ok: st >= 200 && st < 300, status: st, json: async () => corpo, text: async () => JSON.stringify(corpo) });
  w.fetch = async (url, init) => {
    const u = String(url), metodo = (init && init.method) || "GET";
    let corpo = null;
    try { corpo = init && init.body ? JSON.parse(init.body) : null; } catch (e) { /* nada */ }
    rede.push({ url: u, metodo, corpo });
    if (/minuta\/A\/metadados$/.test(u) && metodo === "GET") return { ok: true, status: 204, json: async () => null, text: async () => "" };
    if (/minuta\/A\/parametros$/.test(u)) return json(200, { estruturasDocumento: [{ id: 62, titulo: "Anexar Documentos", padraoFuncionalidade: true }] });
    if (/tiposdocumentoprocesso/.test(u)) return json(200, TIPOS);
    if (/minuta\/A\/template/.test(u)) return json(200, { topicos: [{ id: 1, conteudo: "" }], minutaTipoFuncionalidade: "ANEXAR" });
    if (/minuta\/A\/metadados$/.test(u) && metodo === "POST") return json(200, { id: 5001, version: 1, md5: "m", idPessoaInclusao: 77 });
    if (/visibilidadesigilo\/\?apenasComPartePrincipal/.test(u)) {
      return json(200, { resultado: [{ idPessoa: 11, polo: "ATIVO" }, { idPessoa: 22, polo: "PASSIVO" }] });
    }
    return json(200, {});
  };
  w.console.log = () => {}; w.console.warn = () => {}; w.console.error = () => {};
  for (const f of ["comum/storage.js", "comum/relatorio.js", "comum/faixa.js", "comum/sab-leitura.js", "comum/periodo.js", "conteudo/painel.js"]) {
    const arq = path.join(SRC, f);
    if (fs.existsSync(arq)) w.eval(fs.readFileSync(arq, "utf8"));
  }
  const corpo = w.__cratosPainel && w.__cratosPainel.corpo;
  const st = w.document.createElement("div");
  st.id = "cx-juntar-status";
  if (corpo) corpo.appendChild(st);
  /* 1.99.2: o resumo OCUPA O PAINEL (#cx-resumo-area no corpo), não fica dentro do status.
     `onde` é onde procurá-lo; nas versões em que ele mora no status, é o próprio status. */
  const onde = { querySelector: (s) => st.querySelector(s) || (corpo && corpo.querySelector(s)) };
  return { w, rede, mem, st, onde, corpo };
}

const CERT = { tipo: "realizados", titulo: "Convênios realizados", html: "<p>CERTIDÃO FICTÍCIA</p>",
  arquivos: ["00000012320265180008_FULANO FICTICIO CCS.pdf", "00000012320265180008_FULANO FICTICIO INFOJUD DIRPF (2025).pdf"] };
const criouMinuta = (rede) => rede.some((x) => x.metodo === "POST" && /minuta\/A\/metadados$/.test(x.url));
const visPost = (rede) => rede.find((x) => x.metodo === "POST" && /visibilidadesigilo\?apenasPessoaComParteENaoParte=false/.test(x.url));

(async () => {
  {
    const { w } = montar();
    if (!w.__cratosJuntada || typeof w.__cratosJuntada.resumoDaJuntada !== "function") {
      console.log(`\n=== ${NOME} ===\n  FALHA  a versão em ${SRC} não tem o resumo antes da minuta: acaoJuntar criava direto.\n\n0 passaram — a suíte inteira reprova nesta versão.\n`);
      process.exit(1);
    }
  }

  /* ── 1. sem escolha salva: resumo, nada marcado, "Criar minuta" travado ── */
  {
    const { w, rede, mem, st, onde, corpo } = montar({});
    const p = w.__cratosJuntada.acaoJuntar(CERT, 4321, "0000001-23.2026.5.18.0008");
    await ate(() => onde.querySelector("#cx-resumo-juntada"));
    const r = onde.querySelector("#cx-resumo-juntada");
    const criar = r && r.querySelector("#cx-resumo-criar");
    checar(r && /Confira antes de criar a minuta/.test(r.textContent) && /Certidão/.test(r.textContent) &&
      /Anexos \(2\), todos sigilosos/.test(r.textContent) && r.textContent.includes("FULANO FICTICIO CCS.pdf"),
      "resumo: tipo do documento, título e a lista de anexos (todos sigilosos)");
    checar(!r.querySelector('input[name="cx-vis"]:checked') && criar && criar.disabled,
      "⛔ sem escolha salva, NENHUMA visibilidade vem marcada e \"Criar minuta\" fica travado");
    checar(!criouMinuta(rede), "⛔ enquanto o resumo está na tela, nada foi criado no processo");
    const rPas = r.querySelector('input[name="cx-vis"][value="passivo"]');
    rPas.checked = true; rPas.onchange();
    checar(!criar.disabled, "escolhida a visibilidade, \"Criar minuta\" libera");
    criar.onclick();
    await p;
    const vp = visPost(rede);
    const pessoas = vp ? Array.from(new Set(vp.corpo.map((x) => x.idPessoa))) : [];
    checar(criouMinuta(rede) && vp && pessoas.length === 1 && pessoas[0] === 22,
      "⛔ com o clique, cria a minuta e aplica SÓ a visibilidade escolhida (aqui, só o passivo)");
    checar(((mem["cratos:config"] || {}).juntada || {}).visibilidade === "passivo",
      "a escolha fica guardada nas Preferências (caixa \"guardar\" marcada de saída)");
  }

  /* ── 2. Cancelar: nada é criado ──────────────────────────────────────── */
  {
    const { w, rede, st, onde } = montar({});
    const p = w.__cratosJuntada.acaoJuntar(CERT, 4321, "x");
    await ate(() => onde.querySelector("#cx-resumo-cancelar"));
    onde.querySelector("#cx-resumo-cancelar").onclick();
    await p;
    checar(!criouMinuta(rede) && /Cancelado: nada foi criado/.test(st.textContent),
      "⛔ Cancelar no resumo não cria nada no processo");
  }

  /* ── 3. com escolha salva: já vem marcada; "nenhum" = nenhum POST às partes ── */
  {
    const { w, rede, st, onde } = montar({ juntada: { visibilidade: "nenhum" } });
    const p = w.__cratosJuntada.acaoJuntar(CERT, 4321, "x");
    await ate(() => onde.querySelector("#cx-resumo-juntada"));
    const r = onde.querySelector("#cx-resumo-juntada");
    const marc = r.querySelector('input[name="cx-vis"]:checked');
    checar(marc && marc.value === "nenhum" && !r.querySelector("#cx-resumo-criar").disabled && !r.querySelector("#cx-vis-guardar"),
      "com escolha salva, ela já vem marcada (e pode ser trocada ali)");
    r.querySelector("#cx-resumo-criar").onclick();
    await p;
    checar(criouMinuta(rede) && !visPost(rede), "\"Nenhuma parte\": a minuta nasce sem visibilidade às partes");
  }

  /* ── 4. a juntada ao fim da fila vem desligada (não abre o resumo sozinha) ── */
  {
    const mod = fs.readFileSync(path.join(SRC, "modulos", "juntada.js"), "utf8");
    checar(/automatica: \{[\s\S]*?padrao: "nao"/.test(mod) && /visibilidade: \{[\s\S]*?padrao: null/.test(mod) &&
      !/padrao: \["Polo ativo", "Polo passivo"\]/.test(mod),
      "⛔ Preferências: juntada automática DESLIGADA e visibilidade SEM padrão (fim dos dois polos de saída)");
    const painel = fs.readFileSync(path.join(SRC, "conteudo", "painel.js"), "utf8");
    checar(/juntarCertidao\(idProcesso, certidao, numProcesso, \{ polos: escolha\.polos \}\)/.test(painel) &&
      /juntarCertidao\(Number\(g\.idPJe\), cert, g\.numero, \{ polos: polosLote \}\)/.test(painel) &&
      !/polosDaConfig\(cfg\)\s*;\s*\n\s*if \(polos\.ativo/.test(painel),
      "⛔ a visibilidade só vem do que a pessoa confirmou (resumo ou confirmação do lote), nunca da leitura direta da Preferência");
  }

  /* ── 5. migração na atualização: a escolha antiga (dois polos de saída) sai ── */
  {
    const vm = require("vm");
    const bg = fs.readFileSync(path.join(SRC, "background.js"), "utf8");
    const fn = (bg.match(/async function migrarVisibilidadeJuntada\(\) \{[\s\S]*?\n\}/) || [""])[0];
    const mem = { config: { juntada: { automatica: "sim", visibilidadePartes: ["Polo ativo", "Polo passivo"] }, sab: { x: 1 } } };
    const ctx = { CHAVES: { config: "config" }, Store: { get: async (k) => mem[k], set: async (k, v) => { mem[k] = v; } } };
    vm.createContext(ctx);
    let mudou = null, denovo = null;
    try {
      vm.runInContext(fn + "\nglobalThis.__m = migrarVisibilidadeJuntada;", ctx);
      mudou = await ctx.__m(); denovo = await ctx.__m();
    } catch (e) { /* versão sem a migração */ }
    checar(mudou === true && denovo === false && !("visibilidadePartes" in mem.config.juntada) &&
      mem.config.juntada.automatica === "sim" && mem.config.sab.x === 1 && /reason === "update"[\s\S]{0,120}migrarVisibilidadeJuntada/.test(bg),
      "⛔ na atualização, a visibilidade antiga é apagada (uma vez só); o resto das Preferências fica");
  }

  console.log(`\n=== ${NOME} ===`);
  oks.forEach((d) => console.log("  ok   " + d));
  falhas.forEach((d) => console.log("  FALHA " + d));
  console.log(`\n${oks.length} passaram, ${falhas.length} falharam (${oks.length + falhas.length} asserções)\n`);
  process.exit(falhas.length ? 1 : 0);
})().catch((e) => { console.log("FALHA geral: " + e.stack); process.exit(1); });
