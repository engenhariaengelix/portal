/*
 * ENGELIX - ponte entre as telas no GitHub Pages e os apps do Apps Script.
 *
 * Por que existe: navegadores com mais de uma conta Google conectada não abrem apps
 * servidos direto por script.google.com ("Não foi possível abrir o arquivo", /u/1/).
 * Aqui a tela de cada app é buscada no próprio Apps Script (função __pagina do Api.gs)
 * e o google.script.run passa a ser um fetch ao doPost, sem cookies de conta Google.
 * Assim o app abre com qualquer quantidade de contas/perfis no navegador.
 *
 * Uso (página <app>/index.html):
 *   <script>window.GAS_API = 'https://script.google.com/macros/s/.../exec';</script>
 *   <script src="../gas-shim.js"></script>
 *   <script>GAS.carregar();</script>
 */
(function () {
  'use strict';
  var API = window.GAS_API;
  // Guarda os parametros (ex.: chave) e tira da barra de enderecos, para nao ficar no historico.
  var BUSCA_INICIAL = location.search;
  try { if (location.search) history.replaceState(null, '', location.pathname + location.hash); } catch (e) {}

  function chamar(fn, args) {
    return fetch(API, { method: 'POST', body: JSON.stringify({ fn: fn, args: args || [] }) })
      .then(function (r) { return r.json(); })
      .catch(function () { throw new Error('Sem conexão com o servidor. Verifique a internet e tente de novo.'); })
      .then(function (x) {
        if (!x || x.ok !== true) throw new Error((x && x.erro) || 'Erro no servidor.');
        return x.r;
      });
  }

  // Mesmo comportamento do google.script.run: withSuccessHandler / withFailureHandler / withUserObject.
  function runner(ok, falha, usuario) {
    return new Proxy({}, {
      get: function (t, nome) {
        if (nome === 'withSuccessHandler') return function (f) { return runner(f, falha, usuario); };
        if (nome === 'withFailureHandler') return function (f) { return runner(ok, f, usuario); };
        if (nome === 'withUserObject') return function (u) { return runner(ok, falha, u); };
        if (typeof nome !== 'string' || nome === 'then') return undefined;
        return function () {
          var args = Array.prototype.slice.call(arguments);
          chamar(nome, args).then(
            function (r) { if (ok) ok(r, usuario); },
            function (e) { if (falha) falha(e, usuario); else if (window.console) console.error(e); }
          );
        };
      }
    });
  }

  function localizacao() {
    var p = {}, ps = {};
    new URLSearchParams(BUSCA_INICIAL).forEach(function (v, k) {
      if (!(k in p)) p[k] = v;
      (ps[k] = ps[k] || []).push(v);
    });
    return { parameter: p, parameters: ps, hash: location.hash.replace(/^#/, '') };
  }

  window.google = window.google || {};
  window.google.script = {
    run: runner(null, null, undefined),
    url: { getLocation: function (cb) { setTimeout(function () { cb(localizacao()); }, 0); } },
    host: { close: function () {}, setHeight: function () {}, setWidth: function () {}, editor: { focus: function () {} }, origin: location.origin },
    history: { push: function () {}, replace: function () {}, setChangeHandler: function () {} }
  };

  function erroTela(msg) {
    document.body.innerHTML = '<div style="font-family:Arial,sans-serif;padding:24px;color:#1f3a5f">' +
      '<b>Não foi possível carregar o app.</b><br><br>' + String(msg).replace(/</g, '&lt;') +
      '<br><br><button onclick="location.reload()" style="padding:8px 14px">Tentar de novo</button></div>';
  }

  /* Cache da tela (A) + conferencia de versao (pedido 026).
     - Abre na hora com a ultima copia guardada quando a versao do app nao mudou.
     - A versao vem de um arquivo pequeno no GitHub (../versoes.json), lido em paralelo com a busca da tela.
     - Se a versao mudou, espera a tela nova (so esse app, uma vez) e mostra ja a nova.
     - Sem o arquivo, sem a chave do app, sem internet ou lento (mais de 2,5 s): comportamento antigo (copia guardada). */
  var CACHE_VALIDADE = 6 * 3600 * 1000;
  var ESPERA_VERSAO = 2500;
  function chaveCache() { return 'engelix_tela_' + location.pathname; }
  function nomeApp() { var m = location.pathname.replace(/\/+$/, '').split('/'); return m[m.length - 1] === 'index.html' ? m[m.length - 2] : m[m.length - 1]; }
  function preparar(html) {
    html = String(html || '');
    if (!/name=["']viewport["']/i.test(html)) {
      html = html.replace(/<head[^>]*>/i, function (m) { return m + '<meta name="viewport" content="width=device-width, initial-scale=1">'; });
    }
    return html;
  }
  function lerCacheObj() {
    try {
      var o = JSON.parse(localStorage.getItem(chaveCache()) || 'null');
      if (o && o.html && (Date.now() - o.t) < CACHE_VALIDADE) return o;
    } catch (e) {}
    return null;
  }
  function gravarCache(html, v) {
    try { localStorage.setItem(chaveCache(), JSON.stringify({ t: Date.now(), html: html, v: v || null })); } catch (e) {}
  }
  // Versao atual do app segundo o GitHub; resolve null se nao der (nunca rejeita).
  function lerVersao() {
    return new Promise(function (resolve) {
      var feito = false;
      function fim(v) { if (!feito) { feito = true; resolve(v); } }
      setTimeout(function () { fim(null); }, ESPERA_VERSAO);
      try {
        fetch('../versoes.json?t=' + Date.now(), { cache: 'no-store' })
          .then(function (r) { return r.json(); })
          .then(function (j) { var v = j && j[nomeApp()]; fim(v ? String(v) : null); })
          .catch(function () { fim(null); });
      } catch (e) { fim(null); }
    });
  }
  function mostrar(html) { document.open(); document.write(html); document.close(); }
  /* Barra de carregamento (pedido 022 item 1, aprovada em 13/12/2026): frase B, enche por etapas.
     0-15% conferindo a versao; 15-90% buscando a tela (sobe aos poucos); 100% ao abrir. Nunca passa de 90% antes de a tela chegar. */
  var BARRA = null;
  function barraIniciar(atualizando) {
    if (!document.body) return;
    document.body.innerHTML = '<div style="font-family:Arial,Helvetica,sans-serif;background:#f4f5f7;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;box-sizing:border-box">' +
      '<div style="text-align:center;width:100%;max-width:300px;color:#1f3a5f">' +
      '<p style="font-size:16px;margin:0 0 12px">Preparando tudo para você…</p>' +
      '<div style="height:8px;border-radius:4px;background:#e1e6ec;overflow:hidden"><div id="gas-fio" style="height:100%;width:0;border-radius:4px;background:#1f3a5f;transition:width .5s ease"></div></div>' +
      '<p id="gas-pct" style="color:#4f5d6b;font-size:14px;margin:8px 0 0">0%</p>' +
      '<p id="gas-et" style="color:#4f5d6b;font-size:14px;margin:2px 0 0;min-height:20px"></p></div></div>';
    BARRA = { p: 0, t0: Date.now(), atualizando: !!atualizando, timer: null };
    barraPor(5, 'Conferindo a versão…');
    BARRA.timer = setInterval(function () {
      if (!BARRA) return;
      var alvo = BARRA.p < 15 ? 15 : 90;
      barraPor(BARRA.p + (alvo - BARRA.p) * 0.12);
      if (Date.now() - BARRA.t0 > 4000) barraTexto('Está demorando um pouco mais que o normal. Já já abre.');
    }, 300);
  }
  function barraPor(p, texto) {
    if (!BARRA) return;
    BARRA.p = Math.min(p, 100);
    var f = document.getElementById('gas-fio'), c = document.getElementById('gas-pct');
    if (f) f.style.width = BARRA.p + '%';
    if (c) c.textContent = Math.round(BARRA.p) + '%';
    if (texto !== undefined) barraTexto(texto);
  }
  function barraTexto(t) { var e = document.getElementById('gas-et'); if (e) e.textContent = t; }
  function barraEtapaVersao(atualizando) {
    barraPor(15, atualizando ? 'Atualizando para a versão mais nova…' : '');
  }
  function barraFim(depois) {
    if (!BARRA) { depois(); return; }
    clearInterval(BARRA.timer);
    barraPor(100, '');
    setTimeout(function () { BARRA = null; depois(); }, 250);
  }
  function carregar() {
    var o = lerCacheObj();
    var busca = chamar('__pagina', []);
    if (!o) {
      barraIniciar(false);
      Promise.all([busca, lerVersao()]).then(function (r) {
        var html = preparar(r[0]);
        gravarCache(html, r[1]);
        barraFim(function () { mostrar(html); });
      }, function (e) { BARRA && clearInterval(BARRA.timer); BARRA = null; erroTela(e.message); });
      return;
    }
    lerVersao().then(function (v) {
      var mudou = !!(v && o.v && v !== o.v);
      if (!mudou) {
        mostrar(o.html);
        busca.then(function (html) { gravarCache(preparar(html), v || o.v); }, function () {});
        return;
      }
      barraIniciar(true);
      barraEtapaVersao(true);
      busca.then(function (html) {
        html = preparar(html);
        gravarCache(html, v);
        barraFim(function () { mostrar(html); });
      }, function () { BARRA && clearInterval(BARRA.timer); BARRA = null; mostrar(o.html); });
    });
  }

  window.GAS = { carregar: carregar, chamar: chamar };
})();
