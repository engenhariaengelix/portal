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
  try { if (API && location.search) history.replaceState(null, '', location.pathname + location.hash); } catch (e) {}

  /* ---------- MOD-20 e MOD-33: rede, avisos e barra de "salvando" ---------- */
  var SEM_REDE = 'Você está sem internet. Confira a conexão e tente de novo.';
  var SERVIDOR = 'Não conseguimos concluir agora. Tente de novo em instantes. Se continuar, avise a gerência.';
  var DEMORA = 'Está demorando um pouco. Aguarde só mais um instante.';
  var LEITURA = /^(__pagina|sessao|abrir$|tarefas|notificacoes|resumo|perfil$|listar|obter|buscar|consultar|entrarEAbrir$)/;
  var ESCRITA = /^(salvar|salva[A-Z]|gravar|excluir|registrar|criar|adicionar|alterar|finalizar|importar)/;
  var ULTIMO_BOTAO = null, ULTIMO_TOQUE = 0;
  function ouvirBotoes() {
    document.addEventListener('click', function (e) {
      var b = e.target && e.target.closest && e.target.closest('button, input[type=button], input[type=submit]');
      if (b) { ULTIMO_BOTAO = b; ULTIMO_TOQUE = Date.now(); }
    }, true);
  }
  ouvirBotoes();
  var CAIXA = "box-sizing:border-box;position:fixed;left:50%;transform:translateX(-50%);z-index:2147483646;width:min(360px,92vw);background:#fff;color:#1f3a5f;border-radius:12px;font:16px 'Arial Narrow',Arial,sans-serif;box-shadow:0 4px 16px rgba(0,0,0,.25);";
  /* Avisos (23/12): sempre sobre fundo escurecido, caixa branca sem borda colorida. */
  var MANTIDO = ' O que você digitou foi mantido.';
  var GRAVA_DIGITADO = /^(salvar|salva[A-Z]|gravar|registrar|criar|adicionar|alterar)/;
  function fundo(id, papel) {
    var f = document.createElement('div'); f.id = id; f.setAttribute('role', papel);
    f.style.cssText = 'position:fixed;left:0;top:0;right:0;bottom:0;z-index:2147483645;background:rgba(0,0,0,.45)';
    return f;
  }
  function temDigitado() {
    return [].some.call(document.querySelectorAll('textarea, input:not([type]), input[type=text], input[type=number], input[type=email], input[type=tel], input[type=date], input[type=time]'), function (c) {
      return c.value !== '' && !c.readOnly && !c.disabled && c.getClientRects().length && !/filtr|busca|pesquis/i.test((c.id || '') + ' ' + (c.placeholder || ''));
    });
  }
  function caixaErro(msg) {
    var v = document.getElementById('eng-erro');
    if (v) { if (v.getAttribute('data-msg').indexOf(msg) === 0) return; v.remove(); }
    var d = document.getElementById('eng-demora'); if (d) d.remove();
    v = fundo('eng-erro', 'alert'); v.setAttribute('data-msg', msg);
    var cx = document.createElement('div'); cx.style.cssText = CAIXA + 'top:20%;padding:16px';
    var t = document.createElement('div'); t.textContent = msg; t.style.marginBottom = '12px';
    var b = document.createElement('button'); b.type = 'button'; b.textContent = 'Fechar';
    b.style.cssText = 'width:100%;min-height:44px;border:0;border-radius:8px;background:#1f3a5f;color:#fff;font:700 16px \'Arial Narrow\',Arial,sans-serif';
    b.onclick = function () { v.remove(); };
    cx.appendChild(t); cx.appendChild(b); v.appendChild(cx); document.body.appendChild(v);
  }
  var LENTOS = 0;
  function avisoDemora() {
    /* só para o que a pessoa acabou de tocar: atualização em segundo plano não escurece a tela */
    if (Date.now() - ULTIMO_TOQUE > 3000) return function () {};
    var contou = false, t = setTimeout(function () {
      if (!document.body) return;
      contou = true; LENTOS++;
      if (document.getElementById('eng-folha') || document.getElementById('eng-erro') || document.getElementById('eng-demora')) return;
      var f = fundo('eng-demora', 'status'), cx = document.createElement('div');
      cx.textContent = DEMORA; cx.style.cssText = CAIXA + 'top:20%;padding:16px;text-align:center';
      f.appendChild(cx); document.body.appendChild(f);
    }, 10000);
    return function () {
      clearTimeout(t); if (!contou) return;
      contou = false;
      var el = --LENTOS <= 0 && document.getElementById('eng-demora'); if (el) el.remove();
    };
  }
  /* barra fina embaixo do botão tocado, sem mexer no desenho da tela */
  function salvando() {
    var b = ULTIMO_BOTAO;
    if (!b || Date.now() - ULTIMO_TOQUE > 1500 || !b.isConnected || b.disabled || !b.getClientRects().length) return function () {};
    ULTIMO_BOTAO = null;
    var r = b.getBoundingClientRect(), largura = Math.max(r.width, 150);
    var v = document.createElement('div'); v.className = 'eng-salvando'; v.setAttribute('role', 'status');
    v.style.cssText = "position:fixed;z-index:2147483646;pointer-events:none;box-sizing:border-box;padding:4px;background:#fff;border-radius:8px;box-shadow:0 2px 8px rgba(0,0,0,.2);font:12px 'Arial Narrow',Arial,sans-serif;color:#1f3a5f;text-align:center;" +
      'width:' + largura + 'px;left:' + Math.max(4, Math.min(r.left + (r.width - largura) / 2, window.innerWidth - largura - 4)) + 'px;top:' + Math.min(r.bottom + 4, window.innerHeight - 36) + 'px';
    v.innerHTML = '<div style="height:4px;background:#e3e8ef;border-radius:8px;overflow:hidden"><div style="height:4px;width:8%;background:#1f3a5f;transition:width .2s"></div></div><div>Aguarde, salvando…</div>';
    document.body.appendChild(v);
    var barra = v.firstChild.firstChild, w = 8, passo = setInterval(function () { w += (90 - w) * 0.08; barra.style.width = w + '%'; }, 200);
    b.disabled = true;
    return function () { clearInterval(passo); v.remove(); b.disabled = false; };
  }
  /* Leitura: 30 s e uma repetição automática. Gravação: nunca é cancelada por tempo nem repetida. */
  function ligar(url, corpo, nome) {
    var leitura = LEITURA.test(nome), escrita = ESCRITA.test(nome);
    function tentar() {
      var c = leitura && window.AbortController ? new AbortController() : null;
      var t = c && setTimeout(function () { c.abort(); }, 30000);
      var op = { method: 'POST', body: JSON.stringify(corpo) };
      if (c) op.signal = c.signal;
      function fim() { clearTimeout(t); }
      return fetch(url, op).then(function (r) {
        return r.json().then(function (x) { fim(); return x; }, function () { fim(); throw new Error(SERVIDOR); });
      }, function () { fim(); throw new Error(c && c.signal.aborted ? SERVIDOR : SEM_REDE); });
    }
    var tirarDemora = avisoDemora(), tirarBarra = escrita ? salvando() : function () {};
    function acabar() { tirarDemora(); tirarBarra(); }
    var p = tentar();
    if (leitura) p = p.catch(tentar);
    return p.then(function (x) { acabar(); return x; }, function (e) { acabar(); if (escrita) caixaErro(e.message + ((e.message === SEM_REDE || e.message === SERVIDOR) && GRAVA_DIGITADO.test(nome) && temDigitado() ? MANTIDO : '')); throw e; });
  }

  function chamar(fn, args) {
    return ligar(API, { fn: fn, args: args || [] }, fn).then(function (x) {
      if (!x || x.ok !== true) throw new Error((x && x.erro) || SERVIDOR);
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
          EM_CURSO++; clearTimeout(ESPERA);
          function depois() { EM_CURSO--; vigiar(); }
          chamar(nome, args).then(
            function (r) { try { if (ok) ok(r, usuario); } finally { depois(); } },
            function (e) { try { if (falha) falha(e, usuario); else if (window.console) console.error(e); } finally { depois(); } }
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
  /* Tela de carregamento com a folha (MOD-33, previa aprovada). Funcao independente: ela tambem e
     copiada para dentro da tela do app, porque document.write apaga o que estava na pagina.
     O app avisa que o primeiro conteudo real apareceu com: window.engelixPronto && engelixPronto(); */
  function folha(o) {
    var T = { 0: 'Conferindo a versão', 1: 'Buscando a tela', 2: 'Buscando os seus dados' };
    var d = document, el = d.createElement('eng-folha'), r, t0 = o.t0, fim = false, p = o.p || 0, etapa = o.etapa || 0;
    var svg = '<svg viewBox="-3 -0.3 147.3 101.7" width="252" height="174" style="position:absolute;left:0;bottom:0"><path fill="#fff" fill-rule="evenodd" d="' + o.d + '"/></svg>';
    el.id = 'eng-folha';
    el.setAttribute('role', 'status');
    el.style.cssText = "all:initial;position:fixed;left:0;top:0;right:0;bottom:0;z-index:2147483647;background:#1f3a5f;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:28px;font-family:'Arial Narrow',Arial,sans-serif;text-align:center";
    r = el.attachShadow({ mode: 'open' });
    r.innerHTML = '<div aria-hidden="true" style="position:relative;width:252px;height:174px"><div style="opacity:.22">' + svg + '</div>' +
      '<div data-f="nivel" style="position:absolute;left:0;right:0;bottom:0;height:0;overflow:hidden;transition:height .4s ease">' + svg + '</div></div>' +
      '<div data-f="texto" style="display:flex;flex-direction:column;gap:8px;padding:0 32px"><div style="font-size:20px;font-weight:700"></div><div data-f="leg" style="font-size:16px;color:#d3deec"></div></div>';
    r.querySelector('[data-f="texto"] div').textContent = 'Aguarde, abrindo ' + o.nome + '…';
    d.body.appendChild(el);
    function nivel(v) { p = v; r.querySelector('[data-f="nivel"]').style.height = v + '%'; }
    function legenda(x) { var l = r.querySelector('[data-f="leg"]'); if (l) l.textContent = x; }
    function falha(e) {
      if (fim) return; fim = true; clearInterval(tm);
      var semRede = navigator.onLine === false || /sem internet/i.test((e && e.message) || '');
      r.querySelector('[data-f="texto"]').outerHTML = '<div role="alert" style="box-sizing:border-box;width:min(360px,92vw);background:#fff;color:#1f3a5f;border:0;border-radius:12px;box-shadow:0 4px 16px rgba(0,0,0,.25);padding:16px;display:flex;flex-direction:column;gap:12px;font:16px \'Arial Narrow\',Arial,sans-serif">' +
        '<div style="font-size:20px;font-weight:700">Não foi possível carregar os seus dados</div><div>' +
        (semRede ? 'Você está sem internet. Confira a conexão e tente de novo.' : 'Não conseguimos concluir agora. Tente de novo em instantes. Se continuar, avise a gerência.') + '</div>' +
        '<button type="button" style="min-height:44px;border:0;border-radius:8px;background:#1f3a5f;color:#fff;font:700 16px \'Arial Narrow\',Arial,sans-serif">Tentar de novo</button></div>';
      r.querySelector('button').onclick = function () { location.reload(); };
    }
    var saiu = false;
    function pronto() {
      if (saiu) return; saiu = true; fim = true; clearInterval(tm); nivel(100); legenda('Tudo pronto');
      setTimeout(function () { el.remove(); }, 250);
    }
    var limites = [22, 70, 92];
    var tm = setInterval(function () {
      var dt = Date.now() - t0;
      if (dt > 30000) return falha();
      nivel(p + (limites[etapa] - p) * 0.08);
      legenda(dt > 10000 ? 'O servidor está lento. Continuo tentando.' : T[etapa]);
    }, 200);
    nivel(p); legenda(T[etapa]);
    var api = { pronto: pronto, falha: falha, parar: function () { fim = true; saiu = true; clearInterval(tm); }, etapa: function (n) { etapa = n; if (!fim) legenda(T[n]); }, nivel: function () { return p; } };
    window.engelixFolha = api;
    window.engelixPronto = pronto;
    return api;
  }

  var NOMES = { controle: 'o Controle de Projetos', memoriais: 'os Memoriais', elevadores: 'o Tráfego de Elevadores', diario: 'o Diário de Bordo', rastreio: 'o Rastreio e Abastecimento' };
  var DESENHO = 'M12.10 83.78C11.10 83.95 8.29 79.58 7.75 78.74C-1.57 64.28 -2.95 48.44 5.95 33.34C9.67 27.05 14.53 21.67 19.51 16.37C21.20 14.57 22.90 12.79 24.47 10.89C25.42 9.75 26.22 8.43 27.28 7.38C27.71 6.95 28.20 6.61 28.78 6.42C31.18 5.63 35.47 7.30 37.72 8.26C46.68 12.06 53.53 19.58 57.91 28.13C59.14 30.52 60.00 33.05 61.14 35.48C61.51 36.26 62.19 37.69 63.25 36.97C64.87 35.87 66.67 32.49 67.89 30.83C69.36 28.83 70.97 26.88 72.66 25.07C83.61 13.33 98.65 6.44 113.87 2.09C115.27 1.70 121.39 -0.24 122.33 0.98C123.99 3.15 115.76 9.86 114.02 10.81C111.80 12.02 109.35 12.70 106.95 13.45C95.83 16.93 77.56 24.32 72.54 35.54C70.33 40.48 70.04 46.00 69.49 51.31C68.78 58.29 67.58 63.59 62.38 68.73C58.64 72.42 55.48 73.66 56.14 66.89C56.51 63.13 56.65 59.29 57.29 55.57C57.86 52.28 60.30 47.55 59.81 44.41C59.50 42.44 58.08 40.71 57.06 39.06C51.81 30.63 45.20 23.04 36.68 17.78C35.57 17.09 33.61 15.59 32.20 16.10C31.82 16.24 31.56 16.56 31.38 16.92C30.89 17.87 30.71 19.00 30.40 20.02C29.93 21.58 29.32 23.08 28.55 24.51C23.70 33.49 15.34 40.08 10.65 49.19C8.42 53.52 7.00 58.19 6.91 63.07C6.82 67.95 7.71 72.73 9.69 77.21C10.50 79.04 11.68 80.86 12.23 82.79C12.29 83.02 12.49 83.71 12.10 83.78ZM99.50 86.65C98.36 86.89 97.04 87.22 95.88 86.92C92.85 86.12 100.84 82.50 101.41 82.19C103.30 81.17 105.24 80.19 107.03 78.98C117.62 71.76 123.96 60.85 124.45 47.99C124.53 45.92 124.24 43.88 124.08 41.83C123.92 39.74 123.87 37.63 123.64 35.55C122.83 28.23 121.47 20.75 122.82 13.41C123.51 9.60 125.21 5.62 128.39 3.23C129.12 2.68 130.09 2.18 131.02 2.53C133.06 3.32 134.12 8.47 134.76 10.41C140.31 27.09 144.20 50.30 134.28 66.04C126.18 78.87 113.68 83.60 99.50 86.65ZM71.50 78.63C67.75 79.38 69.81 77.42 71.34 76.39C74.60 74.19 77.86 72.01 80.84 69.44C91.24 60.44 98.77 48.37 104.79 36.12C107.34 30.93 109.40 25.43 112.22 20.39C112.47 19.94 113.34 18.33 114.08 18.90C115.14 19.72 113.74 26.27 113.50 27.64C110.02 48.33 103.84 63.38 84.26 73.48C80.29 75.53 75.92 77.75 71.50 78.63ZM34.79 80.76C34.60 80.71 34.45 80.57 34.35 80.40C33.97 79.79 34.00 78.93 34.02 78.24C34.09 75.16 34.61 72.08 34.76 69.00C35.28 58.89 35.75 48.78 36.19 38.66C36.22 37.81 36.06 32.04 37.46 32.36C38.70 32.64 39.61 36.94 39.88 38.05C42.92 50.68 44.64 66.79 37.38 78.37C36.94 79.07 35.86 81.01 34.79 80.76ZM63.47 100.43C59.45 101.31 55.14 101.22 51.51 99.11C50.32 98.42 46.34 95.59 47.47 93.83C48.39 92.41 55.72 92.60 57.60 92.36C59.58 92.11 61.54 91.74 63.50 91.35C66.37 90.77 83.11 86.71 84.51 89.19C85.04 90.12 82.62 91.56 82.04 91.92C76.33 95.53 70.11 98.98 63.47 100.43Z';
  var TELA = null, T0 = 0, EM_CURSO = 0, ESPERA = null;
  function opcoes(extra) { extra.d = DESENHO; extra.nome = NOMES[nomeApp()] || 'o app'; extra.t0 = T0; return extra; }
  function iniciarFolha() { T0 = Date.now(); if (document.body) { document.body.innerHTML = ''; TELA = folha(opcoes({})); } }

  /* Ate o dono do app por a linha "pronto": a folha sai quando as primeiras chamadas ao servidor terminam. */
  function vigiar() {
    clearTimeout(ESPERA);
    ESPERA = setTimeout(function () {
      if (EM_CURSO > 0) return;               // a resposta chama vigiar() de novo
      if (window.engelixPronto) window.engelixPronto(); else vigiar();
    }, 800);
  }

  function marcarDigitacao() {
    ouvirBotoes();
    var campos = [];
    document.addEventListener('input', function (e) {
      var c = e.target;
      if (!c || !/^(INPUT|TEXTAREA)$/.test(c.tagName) || /^(search|password|checkbox|radio|button|submit|file|range)$/.test(c.type)) return;
      if (/filtr|busca|pesquis/i.test((c.id || '') + ' ' + (c.placeholder || ''))) return;
      if (campos.indexOf(c) < 0) campos.push(c);
    }, true);
    window.engelixDigitou = function () {
      return campos.some(function (c) { return c.isConnected && c.value !== ''; });
    };
  }

  var LETRA = "@font-face{font-family:'Archivo Narrow';font-weight:400;font-style:normal;font-display:swap;src:url(../fonts/archivo-narrow-latin-400-normal.woff2) format('woff2')}@font-face{font-family:'Archivo Narrow';font-weight:700;font-style:normal;font-display:swap;src:url(../fonts/archivo-narrow-latin-700-normal.woff2) format('woff2')}@media screen{body,button,input,select,textarea,h1,h2,h3,h4,h5,h6{font-family:'Arial Narrow','Archivo Narrow',Arial,sans-serif!important}}";

  function mostrar(html) {
    var estado = opcoes({ p: TELA ? TELA.nivel() : 0, etapa: 2 });
    var tag = '<script>(' + String(folha).replace(/<\/(script)/gi, '<\\/$1') + ')(' + JSON.stringify(estado) + ');<\/script>';
    /* 108: a letra do Portal nas telas dos apps (só na tela, nunca em impressão) */
    tag = '<style>' + LETRA + '</style>' + tag;
    html = /<body[^>]*>/i.test(html) ? html.replace(/<body[^>]*>/i, function (m) { return m + tag; }) : tag + html;
    if (TELA) TELA.parar();
    window.engelixPronto = null;
    document.open(); document.write(html); document.close();
    marcarDigitacao();
    vigiar();
  }

  function carregar() {
    var o = lerCacheObj();
    iniciarFolha();
    var busca = chamar('__pagina', []);
    function falhou(e) { if (TELA) TELA.falha(e); }
    if (!o) {
      if (TELA) TELA.etapa(1);
      Promise.all([busca, lerVersao()]).then(function (r) {
        var html = preparar(r[0]);
        gravarCache(html, r[1]);
        mostrar(html);
      }, falhou);
      return;
    }
    lerVersao().then(function (v) {
      var mudou = !!(v && o.v && v !== o.v);
      if (!mudou) {
        mostrar(o.html);
        busca.then(function (html) { gravarCache(preparar(html), v || o.v); }, function () {});
        return;
      }
      if (TELA) TELA.etapa(1);
      busca.then(function (html) {
        html = preparar(html);
        gravarCache(html, v);
        mostrar(html);
      }, function () { mostrar(o.html); });
    });
  }

  window.GAS = { carregar: carregar, chamar: chamar, ligar: ligar, aviso: caixaErro,
    /* a mesma folha, usada pelo portal */
    folha: function (nome) { return folha({ p: 0, etapa: 2, d: DESENHO, nome: nome, t0: Date.now() }); } };
})();
