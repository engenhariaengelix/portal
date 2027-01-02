/* PDF direto, sem a impressão do navegador (pedido 159): A4 paisagem, Helvetica, logo do timbre.
   Funções copiadas de conferencias/faturamento.js (que continua com as dele). Medidas em pt, de cima para baixo. */
window.PdfDoc = (function () {
'use strict';
var LARG = 841.89, ALT = 595.28, MM = 72 / 25.4;
var W = {
  F1: '278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584',
  F2: '278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584'
};
Object.keys(W).forEach(function (k) { W[k] = W[k].split(',').map(Number); });
var OUTRAS = { 'º': 365, 'ª': 370, '°': 400, '·': 278, '—': 1000, '–': 556, '…': 1000 };
var CP1252 = { '–': 150, '—': 151, '…': 133, '•': 149, '‘': 145, '’': 146, '“': 147, '”': 148, '−': 150, '€': 128 };

function largura(s, f, t) {
  var a = 0;
  for (var i = 0; i < s.length; i++) {
    var c = s[i].normalize('NFD').charCodeAt(0) - 32;
    a += OUTRAS[s[i]] || W[f][c] || 556;
  }
  return a * t / 1000;
}
/* quebra em linhas que caibam na largura; respeita as quebras digitadas e corta palavra maior que a coluna */
function quebrar(s, f, t, max) {
  var res = [];
  String(s == null ? '' : s).replace(/\r/g, '').split('\n').forEach(function (par) {
    var lin = '';
    par.split(/[ \t]+/).forEach(function (p) {
      var junto = lin ? lin + ' ' + p : p;
      if (largura(junto, f, t) <= max) { lin = junto; return; }
      if (lin) res.push(lin);
      lin = p;
      while (lin.length > 1 && largura(lin, f, t) > max) {
        var n = 1;
        while (n < lin.length && largura(lin.slice(0, n + 1), f, t) <= max) n++;
        res.push(lin.slice(0, n)); lin = lin.slice(n);
      }
    });
    res.push(lin);
  });
  return res;
}
function pdfStr(s) {
  var r = '';
  for (var i = 0; i < s.length; i++) {
    var c = CP1252[s[i]] || s.charCodeAt(i);
    if (c > 255) c = 63;
    r += (c === 40 || c === 41 || c === 92) ? '\\' + String.fromCharCode(c) : c < 32 || c > 126 ? '\\' + ('00' + c.toString(8)).slice(-3) : String.fromCharCode(c);
  }
  return r;
}
function f2(n) { return Math.round(n * 100) / 100; }
function cor(hex) { return [1, 3, 5].map(function (i) { return f2(parseInt(hex.slice(i, i + 2), 16) / 255); }).join(' '); }

function pagina() {
  var c = [];
  var o = {
    txt: function (s, x, y, t, neg, alin, hex) {
      var f = neg ? 'F2' : 'F1', w = largura(s, f, t);
      if (alin === 'c') x -= w / 2; else if (alin === 'd') x -= w;
      c.push('BT /' + f + ' ' + f2(t) + ' Tf ' + cor(hex || '#000000') + ' rg ' + f2(x) + ' ' + f2(ALT - y) + ' Td (' + pdfStr(s) + ') Tj ET');
      return w;
    },
    linha: function (x1, y1, x2, y2, esp, hex) { c.push(cor(hex) + ' RG ' + esp + ' w ' + f2(x1) + ' ' + f2(ALT - y1) + ' m ' + f2(x2) + ' ' + f2(ALT - y2) + ' l S'); },
    fundo: function (x, y, w, h, hex) { c.push(cor(hex) + ' rg ' + f2(x) + ' ' + f2(ALT - y - h) + ' ' + f2(w) + ' ' + f2(h) + ' re f'); },
    borda: function (x, y, w, h, esp, hex) { c.push(cor(hex) + ' RG ' + esp + ' w ' + f2(x) + ' ' + f2(ALT - y - h) + ' ' + f2(w) + ' ' + f2(h) + ' re S'); },
    logo: function () { c.push('q 138 0 0 61.1 ' + f2(LARG - 32.1 - 138) + ' ' + f2(ALT - 21.7 - 61.1) + ' cm /Lg Do Q'); },
    rodape: function (linhas, x, base) {
      var y = base - 2.5 - 11.2 * (linhas.length - 1);
      linhas.forEach(function (s, i) { o.txt(s, x, y + 11.2 * i, 9, false, 'd', '#1f497d'); });
    },
    img: function (x, y, w, h) { c.push('q ' + f2(w) + ' 0 0 ' + f2(h) + ' ' + f2(x) + ' ' + f2(ALT - y - h) + ' cm /Lg Do Q'); },
    fim: function () { return c.join('\n'); }
  };
  return o;
}
function montar(paginas, jpg, px) {
  px = px || [547, 261];
  var partes = [], pos = 0, ind = [];
  function bytes(s) { var a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i) & 255; return a; }
  function add(x) { var a = typeof x === 'string' ? bytes(x) : x; partes.push(a); pos += a.length; }
  function obj(n, corpo, fluxo) {
    ind[n] = pos; add(n + ' 0 obj\n' + corpo + '\n');
    if (fluxo !== undefined) { add('stream\n'); add(fluxo); add('\nendstream\n'); }
    add('endobj\n');
  }
  add('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  var n = paginas.length, total = 5 + n * 2;
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, '<< /Type /Pages /Count ' + n + ' /Kids [' + paginas.map(function (p, i) { return (6 + i * 2) + ' 0 R'; }).join(' ') + '] >>');
  obj(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  obj(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  obj(5, '<< /Type /XObject /Subtype /Image /Width ' + px[0] + ' /Height ' + px[1] + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpg.length + ' >>', jpg);
  paginas.forEach(function (p, i) {
    obj(6 + i * 2, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + LARG + ' ' + ALT + '] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> /XObject << /Lg 5 0 R >> >> /Contents ' + (7 + i * 2) + ' 0 R >>');
    var s = bytes(p.fim()); obj(7 + i * 2, '<< /Length ' + s.length + ' >>', s);
  });
  var x = pos;
  add('xref\n0 ' + (total + 1) + '\n0000000000 65535 f \n');
  for (var k = 1; k <= total; k++) add(('000000000' + ind[k]).slice(-10) + ' 00000 n \n');
  add('trailer\n<< /Size ' + (total + 1) + ' /Root 1 0 R >>\nstartxref\n' + x + '\n%%EOF');
  return partes;
}
var LOGO = null;
function logo() {
  if (LOGO) return Promise.resolve(LOGO);
  return fetch('logo-timbre.jpg').then(function (r) { if (!r.ok) throw new Error(); return r.arrayBuffer(); }).then(function (b) { LOGO = new Uint8Array(b); return LOGO; });
}
function baixar(partes, nome) {
  var a = document.createElement('a'), u = URL.createObjectURL(new Blob(partes, { type: 'application/pdf' }));
  a.href = u; a.download = nome; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(function () { URL.revokeObjectURL(u); }, 60000);
}
/* fn() devolve a lista de páginas; o arquivo é montado e baixado direto */
function exportar(fn, nome) {
  return logo().then(function (jpg) { baixar(montar(fn(), jpg), nome); });
}
function linhasRodape(html) { return html.split('<br>'); }

/* ---------- tabelas das Conferências ---------- */
/* d = { titulo, descricao, rodape, blocos: [{ sub, cab:[texto], linhas:[[{t,n,a}]], total:[{t,n}] }] } */
function relatorio(d) {
  var M = 10 * MM, AREA = LARG - 2 * M, TOPO = M + 61.1 + 4.5, FIM = ALT - M - 40;
  var AZUL = '#1f3a5f', BORDA = '#c4ccd6', PX = 3, PY = 2.25, rod = linhasRodape(d.rodape);
  var paginas = [], p, y;
  function nova() {
    p = pagina(); paginas.push(p);
    p.logo(); p.rodape(rod, LARG - M, ALT - M);
    y = TOPO;
  }
  function paragrafo(s, t, neg, hex, depois, junto) {
    var l = quebrar(s, neg ? 'F2' : 'F1', t, AREA), h = t * 1.2;
    if (y + l.length * h + (junto || 0) > FIM) nova();
    l.forEach(function (x) { p.txt(x, M, y + t, t, neg, '', hex); y += h; });
    y += depois;
  }
  /* larguras: cabe tudo na folha; se faltar espaço, as colunas quebram o texto e, em último caso, a letra diminui */
  function medir(b, t) {
    var nat = [], min = [];
    b.cab.forEach(function (c, i) {
      var todas = [{ t: c, neg: true }].concat(b.linhas.map(function (l) { return l[i]; }), b.total ? [{ t: b.total[i].t, neg: true }] : []);
      var a = 0, m = 0;
      todas.forEach(function (x) {
        var f = x.neg ? 'F2' : 'F1';
        String(x.t).split('\n').forEach(function (s) { a = Math.max(a, largura(s, f, t)); });
        String(x.t).split(/\s+/).forEach(function (s) { m = Math.max(m, largura(s, f, t)); });
      });
      nat.push(a + 2 * PX + 1); min.push(Math.min(m, AREA / 4) + 2 * PX + 1);
    });
    return { nat: nat, min: min };
  }
  function soma(l) { return l.reduce(function (a, x) { return a + x; }, 0); }
  function colunas(b) {
    var t = 7.5, m = medir(b, t);
    while (soma(m.min) > AREA && t > 4) { t -= .25; m = medir(b, t); }
    var sn = soma(m.nat), sm = soma(m.min), l;
    if (sn <= AREA) l = m.nat.map(function (w) { return w * AREA / sn; });
    else if (sm <= AREA) l = m.nat.map(function (w, i) { return m.min[i] + (w - m.min[i]) * (AREA - sm) / (sn - sm || 1); });
    else l = m.min.map(function (w) { return w * AREA / sm; });
    return { t: t, l: l };
  }
  function montarLinha(cels, c, neg) {
    var txts = cels.map(function (x, i) { return quebrar(x.t, neg ? 'F2' : 'F1', c.t, c.l[i] - 2 * PX); });
    return { cels: cels, txts: txts, n: Math.max.apply(null, txts.map(function (x) { return x.length; })) };
  }
  function altura(l, c) { return l.n * c.t * 1.2 + 2 * PY; }
  function desenharLinha(l, c, neg, cab) {
    var h = altura(l, c), x = M;
    l.cels.forEach(function (cel, i) {
      var w = c.l[i];
      if (cab) p.fundo(x, y, w, h, '#eef1f5'); else if (cel.a) p.fundo(x, y, w, h, '#fdebd3');
      p.borda(x, y, w, h, .6, BORDA);
      l.txts[i].forEach(function (s, k) {
        var dir = cel.n && !cab;
        p.txt(s, dir ? x + w - PX : x + PX, y + PY + c.t * (.92 + 1.2 * k), c.t, neg, dir ? 'd' : '', cab ? AZUL : '#17202b');
      });
      x += w;
    });
    y += h;
  }
  nova();
  paragrafo(d.titulo, 12, true, AZUL, 7.5);
  paragrafo(d.descricao, 10.5, false, '#55636f', 7.5);
  d.blocos.forEach(function (b) {
    if (!b.linhas.length) {
      if (b.sub) paragrafo(b.sub, 12, true, AZUL, 4, 22);
      paragrafo('Nada neste período.', 10.5, false, '#55636f', 7.5);
      return;
    }
    var c = colunas(b), cab = montarLinha(b.cab.map(function (s) { return { t: s }; }), c, true);
    var linhas = b.linhas.map(function (l) { return montarLinha(l, c, false); });
    var total = b.total ? montarLinha(b.total, c, true) : null;
    if (b.sub) paragrafo(b.sub, 12, true, AZUL, 4, altura(cab, c) + altura(linhas[0], c));
    else if (y + altura(cab, c) + altura(linhas[0], c) > FIM) nova();
    desenharLinha(cab, c, true, true);
    var noTopo = true;
    function por(l, neg) {
      while (y + altura(l, c) > FIM) {
        var cabem = Math.floor((FIM - y - 2 * PY) / (c.t * 1.2));
        if (noTopo && cabem > 0) { /* linha maior que a folha: continua na seguinte */
          var parte = { cels: l.cels, txts: l.txts.map(function (x) { return x.slice(0, cabem); }), n: cabem };
          desenharLinha(parte, c, neg);
          l = { cels: l.cels, txts: l.txts.map(function (x) { return x.slice(cabem); }), n: l.n - cabem };
        }
        nova(); desenharLinha(cab, c, true, true); noTopo = true;
      }
      desenharLinha(l, c, neg); noTopo = false;
    }
    linhas.forEach(function (l) { por(l, false); });
    if (total) por(total, true);
    y += 10;
  });
  return paginas;
}

/* ---------- Cartão ponto: relatório de ajuste ---------- */
/* d = { titulo, subtitulo, rodape, funcionarios: [{ nome, linhas: [{ c: [12 textos], f: [12 fundos], obs }], avisos: [texto] }] } */
function ajuste(d) {
  var X = 20 * MM, LG = 257 * MM, TOPO = 32 * MM, FIM = 184 * MM, T = 11, LH = 13.75;
  var PX = .5 * MM + .4, PY = .6 * MM + .4, BORDA = '#c9ced6', TINTA = '#222222', rod = linhasRodape(d.rodape);
  var COL = [21 * MM]; for (var i = 0; i < 11; i++) COL.push(16.4 * MM);
  COL.push(LG - COL.reduce(function (a, w) { return a + w; }, 0));
  var XS = [X]; COL.forEach(function (w) { XS.push(XS[XS.length - 1] + w); });
  var paginas = [], p, y;
  function nova() {
    p = pagina(); paginas.push(p);
    p.logo();
    if (paginas.length === 1) {
      p.txt(d.titulo, X, 12 * MM + T, T, true, '', TINTA);
      quebrar(d.subtitulo, 'F1', T, 200 * MM).forEach(function (s, k) { p.txt(s, X, 12 * MM + T + LH * (k + 1), T, false, '', TINTA); });
    }
    p.rodape(rod, LARG - 32, ALT - 32);
    y = TOPO;
  }
  /* célula de uma linha só: a letra diminui se o texto não couber */
  function cel(x, w, h, s, neg, fundo) {
    if (fundo) p.fundo(x, y, w, h, fundo);
    p.borda(x, y, w, h, .75, BORDA);
    if (!s) return;
    var t = T, larg = largura(s, neg ? 'F2' : 'F1', t);
    if (larg > w - 2) t = t * (w - 2) / larg;
    p.txt(s, x + w / 2, y + h / 2 + t * .36, t, neg, 'c', TINTA);
  }
  var H1 = LH + 2 * PY;
  function nomeBloco(nome) {
    p.txt(nome, X, y + T, T, true, '', TINTA); y += LH + 2 * MM;
  }
  function cabecalho() {
    cel(XS[0], COL[0], 2 * H1, 'Dia', true);
    cel(XS[12], COL[12], 2 * H1, 'Observação', true);
    cel(XS[1], XS[6] - XS[1], H1, 'Como está no Secullum', true);
    cel(XS[6], XS[12] - XS[6], H1, 'Como deve ficar', true);
    y += H1;
    ['Entrada', 'Almoço', 'Volta', 'Saída', 'Total', 'Entrada', 'Almoço', 'Volta', 'Saída', 'Total', 'Extras'].forEach(function (s, k) { cel(XS[k + 1], COL[k + 1], H1, s, true); });
    y += H1;
  }
  function desenhar(l, obs) {
    var h = Math.max(1, obs.length) * LH + 2 * PY;
    l.c.forEach(function (s, k) { cel(XS[k], COL[k], h, s, false, l.f[k]); });
    p.borda(XS[12], y, COL[12], h, .75, BORDA);
    obs.forEach(function (s, k) { p.txt(s, XS[12] + PX, y + PY + T * .92 + LH * k, T, false, '', TINTA); });
    y += h;
  }
  nova();
  d.funcionarios.forEach(function (g) {
    var aberto = false; /* já há linha deste funcionário nesta folha */
    function abrir(cont) { nomeBloco(g.nome + (cont ? ' (continuação)' : '')); cabecalho(); }
    var obsDe = g.linhas.map(function (l) { return l.obs ? quebrar(l.obs, 'F1', T, COL[12] - 2 * PX) : []; });
    var INICIO = LH + 2 * MM + 2 * H1;
    if (y + INICIO + Math.max(1, obsDe[0].length) * LH + 2 * PY > FIM && y > TOPO) nova();
    abrir(false);
    var jaTem = false;
    g.linhas.forEach(function (l, i) {
      var obs = obsDe[i];
      while (y + Math.max(1, obs.length) * LH + 2 * PY > FIM) {
        var cabem = Math.floor((FIM - y - 2 * PY) / LH);
        if (!aberto && cabem > 0) { desenhar(l, obs.slice(0, cabem)); obs = obs.slice(cabem); jaTem = true; } /* observação maior que a folha */
        nova(); abrir(jaTem); aberto = false;
      }
      desenhar(l, obs); aberto = true; jaTem = true;
    });
    var quadro = [];
    function fechar() {
      if (!quadro.length) return;
      var h = LH * (quadro.length + 1) + 4 * MM;
      p.fundo(X, y, LG, h, '#fdf0dc'); p.borda(X, y, LG, h, .75, '#d98e2b');
      p.txt('Avisos', X + 3 * MM, y + 2 * MM + T, T, true, '', TINTA);
      quadro.forEach(function (s, k) { p.txt(s, X + 3 * MM, y + 2 * MM + T + LH * (k + 1), T, false, '', TINTA); });
      y += h; quadro = [];
    }
    var linhasAviso = [];
    g.avisos.forEach(function (a) { linhasAviso = linhasAviso.concat(quebrar(a, 'F1', T, LG - 6 * MM)); });
    if (linhasAviso.length) y += 2 * MM;
    linhasAviso.forEach(function (s) {
      if (y + LH * (quadro.length + 2) + 4 * MM > FIM) { fechar(); nova(); nomeBloco(g.nome + ' (continuação)'); }
      quadro.push(s);
    });
    fechar();
    y += 5 * MM;
  });
  paginas.forEach(function (pg, n) { pg.txt('Página ' + (n + 1) + ' de ' + paginas.length, X, ALT - 32 - 2.5, 9, false, '', '#1f497d'); });
  return paginas;
}

/* ---------- Carga Térmica: tabela Resumo com o timbre da Engenharia (pedido 162) ---------- */
var RODAPE_ENG = ['Rua Crispim Mira, 184 – Sala 501', 'Golden Office Exclusive', 'Centro – CEP 88020-540 - Florianópolis – SC', 'Fone/Fax (048) 3304 2700'];
/* R = resposta de obterResumo; hoje = 'dd/MM/aaaa'. Devolve a lista de páginas. */
function carga(R, hoje) {
  var X = 28.8, LG = LARG - 2 * X, FIM = ALT - 76, T = 7.2, LH = T * 1.2, PX = 2.5, PY = 2.4, BORDA = '#c9ced6', TINTA = '#000000';
  var CAB = ['Pavimento', 'Ambiente', 'Área (m²)', 'AC Analisado', 'Carga Térmica Calculada (BTUs)', 'AC a ser Utilizado (BTUs)', 'Previsto em Projeto (REV 00)',
    'AC Adotado (BTUs)', 'Renomeado', 'Comprimento da tubulação frigorífera em planta (m)', 'Dim. Total (m)', 'Dim. 10% a mais (m)', 'Carga (W)', 'Alteração necessária'];
  var PESOS = [105, 210, 80, 85, 95, 90, 95, 95, 90, 120, 90, 95, 85, 95], soma = PESOS.reduce(function (a, b) { return a + b; }, 0);
  var COL = PESOS.map(function (w) { return w * LG / soma; });
  var CENTRO = { 3: 1, 8: 1, 13: 1 };
  function br(v, casas) {
    if (v === '' || v == null) return '';
    if (typeof v !== 'number') return String(v);
    return v.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
  }
  var CASAS = { 2: 2, 4: 0, 5: 0, 6: 0, 7: 0, 9: 2, 10: 2, 11: 2, 12: 0 };
  function ac(n) { return (n === '' || n == null) ? '' : 'AC-' + n; }

  var linhas = [], pav = null, acc = null, ger = { a: 0, d: 0, m: 0, w: 0 }, pend = 0, temAmar = false, temLil = false;
  function total(rotulo, s) { linhas.push({ c: [rotulo, '', s.a, '', '', '', '', '', '', '', s.d, s.m, s.w, ''], neg: true, fundo: '#e8edf4' }); }
  R.linhas.forEach(function (l) {
    if (l.pav !== pav) { if (acc) total('Total ' + pav, acc); pav = l.pav; acc = { a: 0, d: 0, m: 0, w: 0 }; }
    if (l.pend.length) pend++;
    var fundo = null;
    if (l.alerta) { fundo = '#fff2cc'; temAmar = true; } else if (l.reduzConf) { fundo = '#e6d5f5'; temLil = true; }
    linhas.push({ fundo: fundo, c: [l.pav, l.nome, l.area, ac(l.acAnalisado), Math.round(l.btu), l.sug || '', l.previsto, l.adotado === '' ? 'pendente' : l.adotado, ac(l.acRenomeado),
      l.tubPlanta === '' ? 'pendente' : l.tubPlanta, l.dimTotal == null ? 'pendente' : l.dimTotal, l.dimMais == null ? 'pendente' : l.dimMais, l.w == null ? '' : l.w,
      l.alerta ? 'Aumentar' : (l.reduzConf ? 'Reduzir' : '')] });
    [acc, ger].forEach(function (s) { s.a += l.area; s.d += l.dimTotal || 0; s.m += l.dimMais || 0; s.w += l.w || 0; });
  });
  if (acc) total('Total ' + pav, acc);
  total('TOTAL GERAL', ger);

  var obra = R.obra, topo = [];
  topo.push({ s: 'RESUMO DE CARGA TÉRMICA POR AC / AMBIENTE', t: 11, neg: true });
  topo.push({ s: obra.nome + ' - ' + obra.revisao + ' - ' + hoje, t: 8 });
  topo.push({ s: (obra.endereco || '') + (obra.cep ? ' - CEP ' + obra.cep : '') + (pend ? '   |   Ambientes com pendência: ' + pend : ''), t: 8 });
  var lg = [];
  if (temAmar) lg.push('Linhas em amarelo: AC a aumentar (previsto em projeto menor que o calculado).');
  if (temLil) lg.push('Linhas em lilás: redução do previsto (REV 00) para o aparelho sugerido confirmada.');
  if (lg.length) topo.push({ s: lg.join(' '), t: 8 });

  var paginas = [], p, y;
  /* textos do alto não passam por baixo do logo */
  var LIVRE = LARG - 42.5 - 141.2 - X - 8;
  function quebras(c, neg) { return c.map(function (s, i) { return quebrar(s, neg ? 'F2' : 'F1', T, COL[i] - 2 * PX); }); }
  function altura(q) { return Math.max.apply(null, q.map(function (x) { return x.length; })) * LH + 2 * PY; }
  function linha(q, h, neg, fundo, cab, numeros) {
    var x = X;
    q.forEach(function (txts, i) {
      var w = COL[i];
      if (fundo) p.fundo(x, y, w, h, fundo);
      p.borda(x, y, w, h, .5, BORDA);
      var centro = cab || CENTRO[i], dir = !centro && numeros[i];
      var y0 = y + (h - txts.length * LH) / 2;
      txts.forEach(function (s, k) { p.txt(s, centro ? x + w / 2 : dir ? x + w - PX : x + PX, y0 + T * .95 + LH * k, T, neg, centro ? 'c' : dir ? 'd' : '', cab ? '#ffffff' : TINTA); });
      x += w;
    });
    y += h;
  }
  function nova() {
    p = pagina(); paginas.push(p);
    p.img(LARG - 42.5 - 141.2, 17.9, 141.2, 73.1);
    RODAPE_ENG.forEach(function (s, i) { p.txt(s, LARG - 39.4, ALT - 32.4 - 2.36 - 9.2 * (RODAPE_ENG.length - 1 - i), 8, false, 'd', '#0000ff'); });
    y = 30;
    topo.forEach(function (o) {
      quebrar(o.s, o.neg ? 'F2' : 'F1', o.t, LIVRE).forEach(function (s) { p.txt(s, X, y + o.t, o.t, !!o.neg, '', TINTA); y += o.t * 1.35; });
    });
    y = Math.max(y + 6, 97);
    var q = quebras(CAB, true);
    linha(q, altura(q), true, '#1f3a5f', true, {});
  }
  nova();
  linhas.forEach(function (l) {
    var numeros = {};
    var txt = l.c.map(function (v, i) { if (typeof v === 'number') numeros[i] = 1; return CASAS[i] === undefined ? String(v == null ? '' : v) : br(v, CASAS[i]); });
    var q = quebras(txt, l.neg), h = altura(q);
    if (y + h > FIM) nova();
    linha(q, h, l.neg, l.fundo, false, numeros);
  });
  paginas.forEach(function (pg, n) { pg.txt(String(n + 1) + ' de ' + paginas.length, LARG / 2, ALT - 34, 8, false, 'c', TINTA); });
  return paginas;
}
var LOGO_ENG = null;
/* bytes do PDF da Carga Térmica, prontos para baixar ou pôr no ZIP */
function cargaBytes(R, hoje) {
  var pronto = LOGO_ENG ? Promise.resolve(LOGO_ENG) :
    fetch('logo-timbre-eng.jpg').then(function (r) { if (!r.ok) throw new Error('Não foi possível carregar o logo. Tente novamente.'); return r.arrayBuffer(); }).then(function (b) { LOGO_ENG = new Uint8Array(b); return LOGO_ENG; });
  return pronto.then(function (jpg) {
    var partes = montar(carga(R, hoje), jpg, [1022, 527]);
    var n = partes.reduce(function (a, x) { return a + x.length; }, 0), u8 = new Uint8Array(n), o = 0;
    partes.forEach(function (x) { u8.set(x, o); o += x.length; });
    return u8;
  });
}

return { exportar: exportar, relatorio: relatorio, ajuste: ajuste, montar: montar, carga: carga, cargaBytes: cargaBytes };
})();
