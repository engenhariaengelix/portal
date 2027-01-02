/* Relatório do Rastreio em PDF baixado direto, sem a janela de impressão (pedido 160): A4 retrato.
   Desenha as mesmas folhas que aparecem na tela (montarFolhas), lendo a posição de cada texto, fundo e borda.
   largura, pdfStr e montar partem de ../pdfdoc.js (que continua igual). */
window.PdfRel = (function () {
'use strict';
var LARG = 595.28, ALT = 841.89;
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
function pdfStr(s) {
  var r = '';
  s = s.normalize('NFC');
  for (var i = 0; i < s.length; i++) {
    var c = CP1252[s[i]] || s.charCodeAt(i);
    if (c > 255) c = 63;
    r += (c === 40 || c === 41 || c === 92) ? '\\' + String.fromCharCode(c) : c < 32 || c > 126 ? '\\' + ('00' + c.toString(8)).slice(-3) : String.fromCharCode(c);
  }
  return r;
}
function f2(n) { return Math.round(n * 100) / 100; }
/* cor do navegador "rgb(r, g, b)" ou "rgba(r, g, b, a)"; null se for transparente */
function cor(css) {
  var v = String(css).match(/[\d.]+/g);
  if (!v || (v.length > 3 && +v[3] === 0)) return null;
  return v.slice(0, 3).map(function (x) { return f2(x / 255); }).join(' ');
}

/* uma folha da tela vira a lista de comandos de uma página */
function pagina(folha, logos) {
  var c = [], base = folha.getBoundingClientRect(), k = LARG / base.width;
  function X(px) { return (px - base.left) * k; }
  function Y(px) { return (px - base.top) * k; }
  function ret(r) { return f2(X(r.left)) + ' ' + f2(ALT - Y(r.bottom)) + ' ' + f2(r.width * k) + ' ' + f2(r.height * k) + ' re'; }
  function linha(x1, y1, x2, y2, esp, rgb) { c.push(rgb + ' RG ' + f2(esp) + ' w ' + f2(X(x1)) + ' ' + f2(ALT - Y(y1)) + ' m ' + f2(X(x2)) + ' ' + f2(ALT - Y(y2)) + ' l S'); }
  function texto(no, st) {
    var rgb = cor(st.color) || '0 0 0';
    var f = (st.fontWeight === 'bold' || +st.fontWeight >= 600) ? 'F2' : 'F1';
    var t = parseFloat(st.fontSize) * k, re = /[^ \t\r\n]+/g, m, faixa = document.createRange();
    function por(s, r) {
      var w = largura(s, f, t);
      if (!w || !r.width) return;
      c.push('BT /' + f + ' ' + f2(t) + ' Tf ' + f2(r.width * k / w * 100) + ' Tz ' + rgb + ' rg ' + f2(X(r.left)) + ' ' + f2(ALT - Y(r.top + r.height * 0.81)) + ' Td (' + pdfStr(s) + ') Tj ET');
    }
    while ((m = re.exec(no.data))) {
      faixa.setStart(no, m.index); faixa.setEnd(no, m.index + m[0].length);
      var rs = faixa.getClientRects();
      if (rs.length === 1) { por(m[0], rs[0]); continue; }
      /* palavra maior que a linha: letra por letra */
      for (var i = 0; i < m[0].length; i++) {
        faixa.setStart(no, m.index + i); faixa.setEnd(no, m.index + i + 1);
        if (faixa.getClientRects().length) por(m[0][i], faixa.getClientRects()[0]);
      }
    }
  }
  function andar(e) {
    var st = getComputedStyle(e);
    if (st.display === 'none' || st.visibility === 'hidden') return;
    var r = e.getBoundingClientRect();
    if (e.tagName === 'IMG') {
      var n = logos.indice(e);
      if (n >= 0) c.push('q ' + f2(r.width * k) + ' 0 0 ' + f2(r.height * k) + ' ' + f2(X(r.left)) + ' ' + f2(ALT - Y(r.bottom)) + ' cm /Im' + n + ' Do Q');
      return;
    }
    var corta = e !== folha && st.overflow === 'hidden';
    if (e !== folha) {
      var fundo = cor(st.backgroundColor);
      if (fundo) c.push(fundo + ' rg ' + ret(r) + ' f');
      [['Top', r.left, r.top, r.right, r.top], ['Right', r.right, r.top, r.right, r.bottom],
       ['Bottom', r.left, r.bottom, r.right, r.bottom], ['Left', r.left, r.top, r.left, r.bottom]].forEach(function (l) {
        var esp = parseFloat(st['border' + l[0] + 'Width']), rgb = cor(st['border' + l[0] + 'Color']);
        if (esp && rgb && st['border' + l[0] + 'Style'] !== 'none') linha(l[1], l[2], l[3], l[4], esp * k, rgb);
      });
    }
    if (corta) c.push('q ' + ret(r) + ' W n');
    [].slice.call(e.childNodes).forEach(function (no) {
      if (no.nodeType === 1) andar(no); else if (no.nodeType === 3) texto(no, st);
    });
    if (corta) c.push('Q');
  }
  andar(folha);
  return c.join('\n');
}

function bytes(s) { var a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i) & 255; return a; }
/* logo do timbre: a mesma imagem da tela, em JPEG sobre branco */
function guardarLogos() {
  var srcs = [], itens = [];
  return {
    itens: itens,
    indice: function (img) {
      var i = srcs.indexOf(img.src);
      if (i >= 0) return i;
      if (!img.naturalWidth) return -1;
      var cv = document.createElement('canvas'); cv.width = img.naturalWidth; cv.height = img.naturalHeight;
      var g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(img, 0, 0);
      srcs.push(img.src);
      itens.push({ w: cv.width, h: cv.height, jpg: bytes(atob(cv.toDataURL('image/jpeg', 0.95).split(',')[1])) });
      return itens.length - 1;
    }
  };
}
function montar(paginas, imagens) {
  var partes = [], pos = 0, ind = [];
  function add(x) { var a = typeof x === 'string' ? bytes(x) : x; partes.push(a); pos += a.length; }
  function obj(n, corpo, fluxo) {
    ind[n] = pos; add(n + ' 0 obj\n' + corpo + '\n');
    if (fluxo !== undefined) { add('stream\n'); add(fluxo); add('\nendstream\n'); }
    add('endobj\n');
  }
  add('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  var n = paginas.length, p0 = 5 + imagens.length, total = p0 - 1 + n * 2;
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, '<< /Type /Pages /Count ' + n + ' /Kids [' + paginas.map(function (p, i) { return (p0 + i * 2) + ' 0 R'; }).join(' ') + '] >>');
  obj(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  obj(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  imagens.forEach(function (m, i) {
    obj(5 + i, '<< /Type /XObject /Subtype /Image /Width ' + m.w + ' /Height ' + m.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + m.jpg.length + ' >>', m.jpg);
  });
  var xo = imagens.map(function (m, i) { return '/Im' + i + ' ' + (5 + i) + ' 0 R'; }).join(' ');
  paginas.forEach(function (p, i) {
    obj(p0 + i * 2, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + LARG + ' ' + ALT + '] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> /XObject << ' + xo + ' >> >> /Contents ' + (p0 + 1 + i * 2) + ' 0 R >>');
    var s = bytes(p); obj(p0 + 1 + i * 2, '<< /Length ' + s.length + ' >>', s);
  });
  var x = pos;
  add('xref\n0 ' + (total + 1) + '\n0000000000 65535 f \n');
  for (var k = 1; k <= total; k++) add(('000000000' + ind[k]).slice(-10) + ' 00000 n \n');
  add('trailer\n<< /Size ' + (total + 1) + ' /Root 1 0 R >>\nstartxref\n' + x + '\n%%EOF');
  return partes;
}
function baixar(partes, nome) {
  var a = document.createElement('a'), u = URL.createObjectURL(new Blob(partes, { type: 'application/pdf' }));
  a.href = u; a.download = nome; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(function () { URL.revokeObjectURL(u); }, 60000);
}
/* folhas = elementos .folha de montarFolhas(); são postos fora da tela só para medir */
function exportar(folhas, nome) {
  var host = document.createElement('div');
  host.style.cssText = 'position:absolute;left:-10000px;top:0;width:210mm;-webkit-text-size-adjust:none;text-size-adjust:none';
  folhas.forEach(function (f) { host.appendChild(f); });
  document.body.appendChild(host);
  var espera = [].slice.call(host.querySelectorAll('img')).map(function (i) { return i.decode ? i.decode().catch(function () {}) : null; });
  return Promise.all(espera).then(function () {
    var logos = guardarLogos();
    var paginas = folhas.map(function (f) { return pagina(f, logos); });
    baixar(montar(paginas, logos.itens), nome);
    host.remove();
  }).catch(function (e) { host.remove(); throw e; });
}
return { exportar: exportar };
})();
