/* Diário de Bordo: PDF direto, sem a janela de impressão (pedido 161).
   Lê as folhas A4 já montadas na tela (#impressao .folha) e desenha o mesmo conteúdo, na mesma posição.
   Não calcula nem altera dado. Larguras, quebra de texto e montagem do arquivo vêm de pdfdoc.js. */
window.PdfRel = (function () {
'use strict';
var LARG = 595.28, ALT = 841.89;
var W = {
  F1: '278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584',
  F2: '278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584'
};
Object.keys(W).forEach(function (k) { W[k] = W[k].split(',').map(Number); });
var OUTRAS = { 'º': 365, 'ª': 370, '°': 400, '·': 278, '—': 1000, '–': 556, '…': 1000, '×': 584, '‹': 333, '›': 333, '−': 584 };
var CP1252 = { '–': 150, '—': 151, '…': 133, '•': 149, '‘': 145, '’': 146, '“': 147, '”': 148, '−': 150, '€': 128, '‹': 139, '›': 155 };
/* sinais que a Helvetica do PDF não tem */
var TROCA = { '⚠': '!', '\u202f': ' ', '\u2009': ' ', '→': '>', '≥': '>=', '≤': '<=' };

function largura(s, f, t) {
  var a = 0;
  for (var i = 0; i < s.length; i++) a += OUTRAS[s[i]] || W[f][s[i].normalize('NFD').charCodeAt(0) - 32] || 556;
  return a * t / 1000;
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
function cor(css) {
  var m = String(css).match(/[\d.]+/g);
  if (!m || (m.length > 3 && +m[3] === 0)) return null;
  return [0, 1, 2].map(function (i) { return f2(m[i] / 255); }).join(' ');
}

/* uma folha da tela vira a lista de comandos de uma página */
function desenhar(folha, logo) {
  var c = [], base = folha.getBoundingClientRect(), k = LARG / base.width;
  function X(v) { return f2((v - base.left) * k); }
  function Y(v) { return f2(ALT - (v - base.top) * k); }
  function caixa(r, hex) { c.push(hex + ' rg ' + X(r.left) + ' ' + Y(r.bottom) + ' ' + f2(r.width * k) + ' ' + f2(r.height * k) + ' re f'); }
  function traco(x1, y1, x2, y2, esp, hex) { c.push(hex + ' RG ' + f2(esp * k) + ' w ' + X(x1) + ' ' + Y(y1) + ' m ' + X(x2) + ' ' + Y(y2) + ' l S'); }

  function texto(no, e) {
    var st = getComputedStyle(e), t = parseFloat(st.fontSize), neg = (parseInt(st.fontWeight, 10) || 400) >= 600;
    var f = neg ? 'F2' : 'F1', hex = cor(st.color) || '0 0 0', trechos = [], atual = null, re = /\S+/g, m;
    var faixa = document.createRange(), s = no.nodeValue;
    function junta(p, r) {
      if (atual && Math.abs(atual.top - r.top) < 2 && r.left >= atual.right - 1 && r.left - atual.right < t) {
        atual.s += ' ' + p; atual.right = r.right;
      } else { atual = { s: p, left: r.left, right: r.right, top: r.top, h: r.height }; trechos.push(atual); }
    }
    while ((m = re.exec(s))) {
      faixa.setStart(no, m.index); faixa.setEnd(no, m.index + m[0].length);
      var rs = faixa.getClientRects();
      if (!rs.length) continue;
      if (rs.length === 1) { junta(m[0], rs[0]); continue; }
      /* palavra partida em duas linhas: vai letra por letra */
      for (var i = 0; i < m[0].length; i++) {
        faixa.setStart(no, m.index + i); faixa.setEnd(no, m.index + i + 1);
        var r = faixa.getClientRects()[0];
        if (!r) continue;
        if (atual && Math.abs(atual.top - r.top) < 2 && Math.abs(r.left - atual.right) < 1) { atual.s += m[0][i]; atual.right = r.right; }
        else { atual = { s: m[0][i], left: r.left, right: r.right, top: r.top, h: r.height }; trechos.push(atual); }
      }
    }
    trechos.forEach(function (x) {
      var v = x.s.replace(/./g, function (l) { return TROCA[l] || l; });
      if (st.textTransform === 'uppercase') v = v.toUpperCase();
      var w = largura(v, f, t);
      if (!w) return;
      /* ajusta a largura à medida na tela: a fonte do aparelho pode não ser a mesma do PDF */
      /* títulos: na tela usam a letra estreita do Portal; no papel sempre saíram em Arial */
      var esc = /^H[1-6]$/.test(e.tagName) ? 100 : f2(100 * (x.right - x.left) / w);
      c.push('BT /' + f + ' ' + f2(t * k) + ' Tf ' + esc + ' Tz ' + hex + ' rg ' + X(x.left) + ' ' + Y(x.top + x.h / 2 + t * 0.35) + ' Td (' + pdfStr(v) + ') Tj ET');
    });
  }

  (function andar(e) {
    var st = getComputedStyle(e);
    if (st.display === 'none') return;
    var r = e.getBoundingClientRect();
    if (e.tagName === 'IMG') {
      if (logo && r.width) c.push('q ' + f2(r.width * k) + ' 0 0 ' + f2(r.height * k) + ' ' + X(r.left) + ' ' + Y(r.bottom) + ' cm /Lg Do Q');
      return;
    }
    if (r.width && r.height) {
      var fundo = e !== folha && cor(st.backgroundColor);
      if (fundo && fundo !== '1 1 1') caixa(r, fundo);
      [['Top', r.left, r.top, r.right, r.top], ['Right', r.right, r.top, r.right, r.bottom],
        ['Bottom', r.left, r.bottom, r.right, r.bottom], ['Left', r.left, r.top, r.left, r.bottom]].forEach(function (b) {
        var esp = parseFloat(st['border' + b[0] + 'Width']), hex = cor(st['border' + b[0] + 'Color']);
        if (esp && hex && st['border' + b[0] + 'Style'] !== 'none') traco(b[1], b[2], b[3], b[4], esp, hex);
      });
    }
    [].slice.call(e.childNodes).forEach(function (n) {
      if (n.nodeType === 1) andar(n);
      else if (n.nodeType === 3 && /\S/.test(n.nodeValue)) texto(n, e);
    });
  })(folha);
  return c.join('\n');
}

function montar(paginas, logo) {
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
  if (logo) obj(5, '<< /Type /XObject /Subtype /Image /Width ' + logo.w + ' /Height ' + logo.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + logo.dados.length + ' >>', logo.dados);
  else obj(5, '<< >>');
  paginas.forEach(function (p, i) {
    obj(6 + i * 2, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + LARG + ' ' + ALT + '] /Resources << /Font << /F1 3 0 R /F2 4 0 R >>' + (logo ? ' /XObject << /Lg 5 0 R >>' : '') + ' >> /Contents ' + (7 + i * 2) + ' 0 R >>');
    var s = bytes(p); obj(7 + i * 2, '<< /Length ' + s.length + ' >>', s);
  });
  var x = pos;
  add('xref\n0 ' + (total + 1) + '\n0000000000 65535 f \n');
  for (var k = 1; k <= total; k++) add(('000000000' + ind[k]).slice(-10) + ' 00000 n \n');
  add('trailer\n<< /Size ' + (total + 1) + ' /Root 1 0 R >>\nstartxref\n' + x + '\n%%EOF');
  return partes;
}

/* o logo do timbre vem na própria tela (WebP); o PDF precisa dele em JPEG */
function logoJpeg(img) {
  if (!img) return null;
  var cv = document.createElement('canvas');
  cv.width = img.naturalWidth; cv.height = img.naturalHeight;
  var g = cv.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(img, 0, 0);
  var b = atob(cv.toDataURL('image/jpeg', 0.95).split(',')[1]), a = new Uint8Array(b.length);
  for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
  return { dados: a, w: cv.width, h: cv.height };
}

function gerar(raiz) {
  var folhas = [].slice.call(raiz.querySelectorAll('.folha'));
  if (!folhas.length) throw new Error('sem folhas');
  var logo = logoJpeg(raiz.querySelector('img.tb-logo'));
  return montar(folhas.map(function (f) { return desenhar(f, logo); }), logo);
}
function baixar(raiz, nome) {
  var a = document.createElement('a'), u = URL.createObjectURL(new Blob(gerar(raiz), { type: 'application/pdf' }));
  a.href = u; a.download = nome; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(function () { URL.revokeObjectURL(u); }, 60000);
}
return { baixar: baixar, gerar: gerar };
})();
