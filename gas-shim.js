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
  function avisoAtualizando() {
    try { var p = document.body && document.body.querySelector('p'); if (p) p.textContent = 'Atualizando para a versão mais nova…'; } catch (e) {}
  }
  function carregar() {
    var o = lerCacheObj();
    var busca = chamar('__pagina', []);
    if (!o) {
      Promise.all([busca, lerVersao()]).then(function (r) {
        var html = preparar(r[0]);
        gravarCache(html, r[1]);
        mostrar(html);
      }, function (e) { erroTela(e.message); });
      return;
    }
    lerVersao().then(function (v) {
      var mudou = !!(v && o.v && v !== o.v);
      if (!mudou) {
        mostrar(o.html);
        busca.then(function (html) { gravarCache(preparar(html), v || o.v); }, function () {});
        return;
      }
      avisoAtualizando();
      busca.then(function (html) {
        html = preparar(html);
        gravarCache(html, v);
        mostrar(html);
      }, function () { mostrar(o.html); });
    });
  }

  window.GAS = { carregar: carregar, chamar: chamar };
})();
