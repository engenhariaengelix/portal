/* Faturamento (pedido 117): relatórios mensais e conferência de pesagens. Só pleno (o servidor do Diário recusa os demais). */
window.Faturamento = function (H) {
'use strict';
var $ = H.$, esc = H.esc;
var MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
var SEMANA = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
var CIDADES = [{ id: 'FRAI', nome: 'Fraiburgo', rx: /fraiburgo/ }, { id: 'LR', nome: 'Lebon Régis', rx: /lebon/ }];
var COLETAS = [{ id: 'org', nome: 'Orgânica', rx: /organ/ }, { id: 'sel', nome: 'Seletiva', rx: /selet|recicl/ }];
var RODAPES = {
  FRAI: ['Rua Crispim Mira, 184 - sala 501', 'Edifício Golden Office - Centro', 'Florianópolis - SC - CEP 88020-540 - Fone |48| 3304 2700'],
  LR: ['Rua Crispim Mira, 184 -  Sala 501', 'Edifício Golden Office - Centro', 'Florianópolis - SC - CEP 88020-540', 'Fone |48| 3304 2700']
};
var hoje = new Date();
var ant = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1);
var S = { tela: '', ano: ant.getFullYear(), mes: ant.getMonth() + 1, cidade: '', tipo: '', d: null, pedido: 0, form: null, sujo: false };

function p2(n) { return (n < 10 ? '0' : '') + n; }
function semAcento(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
function br(s) { return s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4); }
function diaSemana(s) { return SEMANA[new Date(s + 'T12:00:00').getDay()]; }
function num(v) { if (v === '' || v === null || v === undefined) return null; var n = Number(String(v).replace(',', '.')); return isNaN(n) ? null : n; }
function dec(v, d) { return v === null ? '-' : v.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }); }
function tkLimpo(t) { var s = String(t === null || t === undefined ? '' : t).trim(); return /^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, '') : s; }
function tkTxt(t) { var s = tkLimpo(t); return !s ? '-' : /^\d+$/.test(s) ? s.replace(/\B(?=(\d{3})+(?!\d))/g, '.') : s; }
function tkNum(t) { var n = Number(tkLimpo(t).replace(/\D/g, '')); return n || Infinity; }
function ordemTk(a, b) { var x = tkNum(a.ticket), y = tkNum(b.ticket); return x === y ? String(a.hora).localeCompare(String(b.hora)) : x < y ? -1 : 1; }
function somaT(l) { return Math.round(l.reduce(function (a, p) { return a + (num(p.toneladas) || 0); }, 0) * 1000) / 1000; }
function cidadeDe(p) { var n = semAcento(p.cidadeNome); return CIDADES.filter(function (c) { return c.rx.test(n); })[0]; }
function coletaDe(p) { var n = semAcento(p.tipoNome); return COLETAS.filter(function (c) { return c.rx.test(n); })[0]; }
function doRelatorio(cid, col) { return S.d.pesagens.filter(function (p) { var c = cidadeDe(p), t = coletaDe(p); return c && t && c.id === cid && t.id === col; }); }
function mesTxt() { return MESES[S.mes - 1] + ' de ' + S.ano; }
function mesCap() { return MESES[S.mes - 1].charAt(0).toUpperCase() + MESES[S.mes - 1].slice(1) + ' de ' + S.ano; }

/* ---------- modelo dos relatórios (textos iguais aos PDFs aprovados de 11/2026) ---------- */
function modelo(cid, col) {
  var frai = cid === 'FRAI', org = col === 'org', mes = MESES[S.mes - 1], ano = S.ano, h = new Date();
  var l = doRelatorio(cid, col), dias = {};
  l.forEach(function (p) { (dias[p.data] = dias[p.data] || []).push(p); });
  var ds = Object.keys(dias).sort().map(function (d) { return { data: d, l: dias[d].sort(ordemTk) }; });
  var ref = frai
    ? (org ? [['REF. Relatório de prestação de serviços de coleta, transporte dos resíduos sólidos domiciliares e'], ['comerciais compactáveis, efetuados no mês de ' + mes + ' de ' + ano + '. - ', 'Contrato CT24SF05']]
           : [['REF. Relatório de prestação de serviços de coleta seletiva dos resíduos recicláveis'], ['efetuados no mês de ' + mes + ' de ' + ano + '. - ', 'Contrato CT24SF05']])
    : (org ? [['REF. Ao relatório de prestação de serviços de limpeza urbana - coleta e transporte de lixo domiciliar'], ['efetuada no mês de ' + mes + ' ' + ano + '.']]
           : [['REF. Ao relatório de prestação de serviços de limpeza urbana - coleta seletiva de resíduos recicláveis,'], ['efetuada no mês de ' + mes + ' de ' + ano + '.']]);
  return {
    frai: frai, cid: cid,
    data: (frai ? 'Fraiburgo' : 'Lebon Régis') + ', ' + h.getDate() + ' de ' + MESES[h.getMonth()] + ' de ' + h.getFullYear() + '.',
    nome: frai ? 'AUTARQUIA MUNICIPAL DE SANEAMENTO DE FRAIBURGO - SANEFRAI' : 'PREFEITURA MUNICIPAL DE LEBON RÉGIS',
    ref: ref, dias: ds, cols: ds.reduce(function (a, d) { return Math.max(a, d.l.length); }, 1),
    n: l.length, soma: somaT(l),
    rotSoma: (frai === org) ? 'Soma dos tickets' : 'Soma dos tiquetes',
    refFinal: frai ? '' : org ? 'Ref. Referente ao período do mês de ' + mes + ' ' + ano + '.' : 'Ref. Referente ao mês de ' + mes + ' de ' + ano + '.',
    rodape: RODAPES[cid],
    arquivo: 'ENGELIX_' + cid + '_' + (org ? 'Orgânica' : 'Seletiva') + '_' + p2(S.mes) + '_' + ano
  };
}
/* divide os dias em folhas; as medidas (pt, de cima para baixo) são as dos PDFs de referência */
function folhas(m) {
  var topo1 = m.frai ? 167 : 180, fim = m.frai ? 770 : 752, fimResumo = m.frai ? 797 : 790, extra = m.refFinal ? 66 : 44;
  var res = [], i = 0;
  while (true) {
    var y = res.length ? 120 : topo1, cabem = Math.floor((fim - y) / 30), resta = m.dias.length - i;
    if (resta <= cabem) {
      if (y + resta * 30 + extra <= fimResumo) { res.push({ topo: y, dias: m.dias.slice(i), ultima: true }); return res; }
      cabem = resta - 1; /* o resumo não cabe: leva o último dia junto para a folha seguinte */
    }
    res.push({ topo: y, dias: m.dias.slice(i, i + cabem), ultima: false }); i += cabem;
  }
}

/* ---------- PDF direto (A4, Helvetica), sem a janela de impressão ---------- */
var W = {
  F1: '278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584',
  F2: '278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584'
};
Object.keys(W).forEach(function (k) { W[k] = W[k].split(',').map(Number); });
function largura(s, f, t) {
  var a = 0;
  for (var i = 0; i < s.length; i++) {
    var c = semAcentoChar(s[i]).charCodeAt(0) - 32;
    a += s[i] === 'º' ? 365 : s[i] === '—' ? 1000 : s[i] === '–' ? 556 : (W[f][c] || 556);
  }
  return a * t / 1000;
}
function semAcentoChar(c) { return c.normalize('NFD').charAt(0); }
var CP1252 = { '–': 150, '—': 151, '…': 133, '•': 149, '‘': 145, '’': 146, '“': 147, '”': 148 };
function pdfStr(s) {
  var r = '';
  for (var i = 0; i < s.length; i++) {
    var c = CP1252[s[i]] || s.charCodeAt(i);
    if (c > 255) c = 63;
    r += (c === 40 || c === 41 || c === 92) ? '\\' + String.fromCharCode(c) : c < 32 || c > 126 ? '\\' + ('00' + c.toString(8)).slice(-3) : String.fromCharCode(c);
  }
  return r;
}
var ALT = 841.89;
function folhaPdf() {
  var c = [];
  function f2(n) { return Math.round(n * 100) / 100; }
  var o = {
    txt: function (s, x, y, t, neg, alin, cor) {
      var f = neg ? 'F2' : 'F1', w = largura(s, f, t);
      if (alin === 'c') x -= w / 2; else if (alin === 'd') x -= w;
      c.push('BT /' + f + ' ' + t + ' Tf ' + (cor || '0 0 0') + ' rg ' + f2(x) + ' ' + f2(ALT - y) + ' Td (' + pdfStr(s) + ') Tj ET');
      return w;
    },
    linha: function (x1, y1, x2, y2, esp, cor) { c.push((cor || '0 0 0') + ' RG ' + esp + ' w ' + f2(x1) + ' ' + f2(ALT - y1) + ' m ' + f2(x2) + ' ' + f2(ALT - y2) + ' l S'); },
    caixa: function (x, y, w, h, esp) { c.push('0 0 0 RG ' + esp + ' w ' + f2(x) + ' ' + f2(ALT - y - h) + ' ' + f2(w) + ' ' + f2(h) + ' re S'); },
    fundo: function (x, y, w, h, cor) { c.push(cor + ' rg ' + f2(x) + ' ' + f2(ALT - y - h) + ' ' + f2(w) + ' ' + f2(h) + ' re f'); },
    logo: function () { c.push('q 138 0 0 61 425 ' + f2(ALT - 83) + ' cm /Lg Do Q'); },
    rodape: function (l) { var y = 837.2 - 11 * (l.length - 1); l.forEach(function (s, i) { o.txt(s, 563, y + 11 * i, 9, false, 'd', '0.18 0.31 0.56'); }); },
    fim: function () { return c.join('\n'); }
  };
  return o;
}
function montarPdf(paginas, jpg) {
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
  obj(5, '<< /Type /XObject /Subtype /Image /Width 547 /Height 261 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpg.length + ' >>', jpg);
  paginas.forEach(function (p, i) {
    obj(6 + i * 2, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> /XObject << /Lg 5 0 R >> >> /Contents ' + (7 + i * 2) + ' 0 R >>');
    var s = bytes(p); obj(7 + i * 2, '<< /Length ' + s.length + ' >>', s);
  });
  var x = pos;
  add('xref\n0 ' + (total + 1) + '\n0000000000 65535 f \n');
  for (var k = 1; k <= total; k++) add(('000000000' + ind[k]).slice(-10) + ' 00000 n \n');
  add('trailer\n<< /Size ' + (total + 1) + ' /Root 1 0 R >>\nstartxref\n' + x + '\n%%EOF');
  return partes;
}
var ESQ = 57.8, DIR = 563, X1 = 129.8, X2 = 195.8, CINZA = '0.72 0.72 0.72';
function pdfRelatorio(m, jpg) {
  var parte = (DIR - X2) / (m.cols + 1), rot = X2 + parte - 4;
  var tRot = Math.min(10, 10 * (parte - 5) / largura('Peso (t):', 'F1', 10));
  var pags = folhas(m).map(function (f, i) {
    var p = folhaPdf(); p.logo();
    if (i === 0) {
      var t = m.frai ? 10 : 11, ys = m.frai ? [57, 82, 94, 119, 131] : [58.8, 85.8, 100.6, 128.8, 142.8];
      p.txt(m.data, ESQ, ys[0], t); p.txt('À', ESQ, ys[1], t); p.txt(m.nome, ESQ, ys[2], m.frai ? 10 : 12, true);
      m.ref.forEach(function (l, k) { var w = p.txt(l[0], ESQ, ys[3 + k], t); if (l[1]) p.txt(l[1], ESQ + w, ys[3 + k], t, true); });
    }
    var h = f.topo - 28;
    p.caixa(ESQ, h, DIR - ESQ, 28, 0.8); p.linha(X1, h, X1, h + 28, 0.8); p.linha(X2, h, X2, h + 28, 0.8);
    p.txt('DATA', (ESQ + X1) / 2, h + 18, 10, true, 'c'); p.txt('Nº DE', (X1 + X2) / 2, h + 12, 10, true, 'c');
    p.txt('PESAGENS', (X1 + X2) / 2, h + 24, 10, true, 'c'); p.txt('PESAGENS', (X2 + DIR) / 2, h + 18, 10, true, 'c');
    f.dias.forEach(function (d, k) {
      var y = f.topo + 30 * k;
      p.txt(br(d.data), ESQ + 3, y + 13, 10); p.txt(diaSemana(d.data), ESQ + 3, y + 23.5, 10);
      p.txt(String(d.l.length), (X1 + X2) / 2, y + 18, 10, false, 'c');
      p.txt('Ticket:', rot, y + 12.4, Math.min(8, tRot), false, 'd'); p.txt('Peso (t):', rot, y + 23.5, tRot, false, 'd');
      for (var j = 0; j < m.cols; j++) {
        var c = X2 + parte * (j + 1.5), x = d.l[j], peso = x ? num(x.toneladas) : null;
        p.txt(x ? tkTxt(x.ticket) : '-', c, y + 12.4, 8, false, 'c');
        p.txt(dec(peso, 3), c, y + 23.5, 10, peso !== null, 'c');
      }
      p.linha(ESQ, y + 30, DIR, y + 30, 0.6, CINZA);
    });
    var yb = f.topo + 30 * f.dias.length;
    if (f.ultima) {
      p.txt('Número de pesagens', ESQ, yb + 26, 10, true); p.txt(String(m.n), 256.8, yb + 26, 10, true, 'd');
      p.txt(m.rotSoma, ESQ, yb + 40, 10, true); p.txt(dec(m.soma, 2), 256.8, yb + 40, 10, true, 'd');
      if (m.refFinal) p.txt(m.refFinal, ESQ, yb + 62, 10, true);
    } else p.txt('Continua...', ESQ, yb + 11, 10);
    p.rodape(m.rodape);
    return p.fim();
  });
  return montarPdf(pags, jpg);
}

/* ---------- Excel (.xlsx) com timbre, mesclas e fórmulas ---------- */
var X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', NS = 'http://schemas.openxmlformats.org/', MAIN = NS + 'spreadsheetml/2006/main', REL = NS + 'officeDocument/2006/relationships';
function letra(i) { var s = ''; i++; while (i) { s = String.fromCharCode(65 + (i - 1) % 26) + s; i = Math.floor((i - 1) / 26); } return s; }
/* estilos: 0 normal · 1 centro · 2 direita · 3 ticket · 4 peso · 5 título da tabela · 6 negrito · 7 negrito direita (2 casas) · 8..11 = 0,1,2(8pt),4 com linha cinza embaixo · 12 nome 12pt · 13 peso sem negrito · 14 texto 11 · 15 '-' 8pt centro */
function estilos() {
  function fonte(t, neg) { return '<font>' + (neg ? '<b/>' : '') + '<sz val="' + t + '"/><name val="Arial"/></font>'; }
  function xf(font, borda, fmt, h, v, extra) { return '<xf numFmtId="' + fmt + '" fontId="' + font + '" fillId="0" borderId="' + borda + '" xfId="0" applyFont="1" applyBorder="1" applyNumberFormat="1" applyAlignment="1"><alignment' + (h ? ' horizontal="' + h + '"' : '') + ' vertical="' + (v || 'bottom') + '"' + (extra || '') + '/></xf>'; }
  return X + '<styleSheet xmlns="' + MAIN + '"><numFmts count="3"><numFmt numFmtId="164" formatCode="#,##0"/><numFmt numFmtId="165" formatCode="#,##0.000"/><numFmt numFmtId="166" formatCode="#,##0.00"/></numFmts>' +
    '<fonts count="5">' + fonte(10) + fonte(8) + fonte(10, true) + fonte(12, true) + fonte(11) + '</fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
    '<borders count="3"><border/><border><left style="thin"/><right style="thin"/><top style="thin"/><bottom style="thin"/><diagonal/></border><border><left/><right/><top/><bottom style="thin"><color rgb="FFB8B8B8"/></bottom><diagonal/></border></borders>' +
    '<cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="17">' +
    xf(0, 0, 0) + xf(0, 0, 0, 'center', 'center') + xf(0, 0, 0, 'right') + xf(1, 0, 164, 'center') + xf(2, 0, 165, 'center') + xf(2, 1, 0, 'center', 'center', ' wrapText="1"') + xf(2, 0, 0) + xf(2, 0, 166, 'right') +
    xf(0, 2, 0) + xf(0, 2, 0, 'center', 'center') + xf(0, 2, 0, 'right') + xf(2, 2, 165, 'center') + xf(3, 0, 0) + xf(0, 2, 165, 'center') + xf(4, 0, 0) + xf(1, 0, 0, 'center') + xf(1, 0, 0, 'right') +
    '</cellXfs></styleSheet>';
}
function montarXlsx(o, jpg) {
  var linhas = o.linhas.map(function (l, i) {
    var r = i + 1;
    return '<row r="' + r + '"' + (l.ht ? ' ht="' + l.ht + '" customHeight="1"' : '') + '>' + l.c.map(function (c, j) {
      if (c === null || c === undefined) return '';
      var ref = letra(j) + r, s = c.s ? ' s="' + c.s + '"' : '';
      if (c.f) return '<c r="' + ref + '"' + s + '><f>' + c.f + '</f><v>' + c.v + '</v></c>';
      if (typeof c.v === 'number') return '<c r="' + ref + '"' + s + '><v>' + c.v + '</v></c>';
      if (c.rico) return '<c r="' + ref + '"' + s + ' t="inlineStr"><is>' + c.rico.map(function (t, k) { return '<r><rPr>' + (k ? '<b/>' : '') + '<sz val="' + c.t + '"/><rFont val="Arial"/></rPr><t xml:space="preserve">' + esc(t) + '</t></r>'; }).join('') + '</is></c>';
      if (c.v === '' || c.v === undefined) return '<c r="' + ref + '"' + s + '/>';
      return '<c r="' + ref + '"' + s + ' t="inlineStr"><is><t xml:space="preserve">' + esc(String(c.v).replace(/[\x00-\x08\x0B-\x1F]/g, '')) + '</t></is></c>';
    }).join('') + '</row>';
  }).join('');
  var rod = '&amp;R&amp;9&amp;K2E4F8F' + esc(o.rodape.join('\n'));
  var folha = X + '<worksheet xmlns="' + MAIN + '" xmlns:r="' + REL + '"><sheetViews><sheetView workbookViewId="0" showGridLines="0"/></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>' +
    o.larguras.map(function (w, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + (Math.floor(w * 96 / 72 * 0.95) / 7).toFixed(3) + '" customWidth="1"/>'; }).join('') +
    '</cols><sheetData>' + linhas + '</sheetData>' + (o.mesclas.length ? '<mergeCells count="' + o.mesclas.length + '">' + o.mesclas.map(function (m) { return '<mergeCell ref="' + m + '"/>'; }).join('') + '</mergeCells>' : '') +
    '<pageMargins left="0.8" right="0.25" top="0.3" bottom="0.7" header="0.2" footer="0.2"/><pageSetup paperSize="9" orientation="portrait"/>' +
    '<headerFooter><oddFooter>' + rod + '</oddFooter></headerFooter>' +
    (o.quebras.length ? '<rowBreaks count="' + o.quebras.length + '" manualBreakCount="' + o.quebras.length + '">' + o.quebras.map(function (q) { return '<brk id="' + q + '" max="16383" man="1"/>'; }).join('') + '</rowBreaks>' : '') +
    '<drawing r:id="rId1"/></worksheet>';
  var A = NS + 'drawingml/2006/main';
  var des = X + '<xdr:wsDr xmlns:xdr="' + NS + 'drawingml/2006/spreadsheetDrawing" xmlns:a="' + A + '" xmlns:r="' + REL + '">' + o.logos.map(function (lg, i) {
    var x = lg.x * 12700, col = 0;
    while (col < o.larguras.length - 1 && x >= o.larguras[col] * 12700) { x -= o.larguras[col] * 12700; col++; }
    return '<xdr:oneCellAnchor><xdr:from><xdr:col>' + col + '</xdr:col><xdr:colOff>' + Math.round(x) + '</xdr:colOff><xdr:row>' + lg.linha + '</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:ext cx="' + 138 * 12700 + '" cy="' + 61 * 12700 + '"/>' +
      '<xdr:pic><xdr:nvPicPr><xdr:cNvPr id="' + (i + 2) + '" name="ENGELIX ' + (i + 1) + '"/><xdr:cNvPicPr/></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>';
  }).join('') + '</xdr:wsDr>';
  var P = NS + 'package/2006/', CT = 'application/vnd.openxmlformats-officedocument.';
  function rels(l) { return X + '<Relationships xmlns="' + P + 'relationships">' + l.map(function (r, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="' + REL + '/' + r[0] + '" Target="' + r[1] + '"/>'; }).join('') + '</Relationships>'; }
  return H.zip([
    ['[Content_Types].xml', X + '<Types xmlns="' + P + 'content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/xl/workbook.xml" ContentType="' + CT + 'spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="' + CT + 'spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="' + CT + 'spreadsheetml.styles+xml"/><Override PartName="/xl/drawings/drawing1.xml" ContentType="' + CT + 'drawing+xml"/></Types>'],
    ['_rels/.rels', rels([['officeDocument', 'xl/workbook.xml']])],
    ['xl/workbook.xml', X + '<workbook xmlns="' + MAIN + '" xmlns:r="' + REL + '"><sheets><sheet name="Relatorio" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm.Print_Area" localSheetId="0">Relatorio!$A$1:$' + letra(o.larguras.length - 1) + '$' + o.linhas.length + '</definedName></definedNames><calcPr fullCalcOnLoad="1"/></workbook>'],
    ['xl/_rels/workbook.xml.rels', rels([['worksheet', 'worksheets/sheet1.xml'], ['styles', 'styles.xml']])],
    ['xl/styles.xml', estilos()],
    ['xl/worksheets/sheet1.xml', folha],
    ['xl/worksheets/_rels/sheet1.xml.rels', rels([['drawing', '../drawings/drawing1.xml']])],
    ['xl/drawings/drawing1.xml', des],
    ['xl/drawings/_rels/drawing1.xml.rels', rels([['image', '../media/logo.jpg']])],
    ['xl/media/logo.jpg', jpg]
  ]);
}
function xlsxRelatorio(m, jpg) {
  var parte = (DIR - X2) / (m.cols + 1), ultima = letra(2 + m.cols);
  var o = { larguras: [72, 66], linhas: [], mesclas: [], quebras: [], logos: [], rodape: m.rodape };
  for (var k = 0; k <= m.cols; k++) o.larguras.push(parte);
  function lin(c, ht) { o.linhas.push({ c: c || [], ht: ht }); return o.linhas.length; }
  var contas = [], pesos = [];
  folhas(m).forEach(function (f, i) {
    o.logos.push({ linha: o.linhas.length, x: (DIR - ESQ) * 0.95 - 139 });
    if (i === 0) {
      var t = m.frai ? 10 : 11, st = m.frai ? 0 : 14;
      lin([{ v: m.data, s: st }], m.frai ? 38 : 40); lin([], m.frai ? 13 : 14);
      lin([{ v: 'À', s: st }], m.frai ? 12 : 14); lin([{ v: m.nome, s: m.frai ? 6 : 12 }], m.frai ? 12 : 15); lin([], m.frai ? 13 : 14);
      m.ref.forEach(function (l) { lin([l[1] ? { rico: l, t: t, s: st } : { v: l[0], s: st }], m.frai ? 12 : 14); });
      lin([], 5);
    } else lin([], 70);
    var c1 = [{ v: 'DATA', s: 5 }, { v: 'Nº DE\nPESAGENS', s: 5 }, { v: 'PESAGENS', s: 5 }], c2 = [{ v: '', s: 5 }, { v: '', s: 5 }, { v: '', s: 5 }];
    for (var j = 0; j < m.cols; j++) { c1.push({ v: '', s: 5 }); c2.push({ v: '', s: 5 }); }
    var h = lin(c1, 14); lin(c2, 14);
    o.mesclas.push('A' + h + ':A' + (h + 1), 'B' + h + ':B' + (h + 1), 'C' + h + ':' + ultima + (h + 1));
    f.dias.forEach(function (d) {
      var l1 = [{ v: br(d.data) }, { v: d.l.length, s: 9 }, { v: 'Ticket:', s: 16 }], l2 = [{ v: diaSemana(d.data), s: 8 }, { v: '', s: 9 }, { v: 'Peso (t):', s: 10 }];
      for (var j = 0; j < m.cols; j++) {
        var x = d.l[j], tk = x ? tkLimpo(x.ticket) : '', peso = x ? num(x.toneladas) : null;
        l1.push(/^\d+$/.test(tk) ? { v: Number(tk), s: 3 } : { v: tk || '-', s: 15 });
        l2.push(peso === null ? { v: '-', s: 9 } : { v: peso, s: 11 });
      }
      var r = lin(l1, 15); lin(l2, 15);
      o.mesclas.push('B' + r + ':B' + (r + 1));
      contas.push('B' + r); pesos.push('D' + (r + 1) + ':' + ultima + (r + 1));
    });
    if (f.ultima) {
      lin([], 15);
      lin([{ v: 'Número de pesagens', s: 6 }, null, { f: contas.length ? 'SUM(' + contas.join(',') + ')' : '0', v: m.n, s: 7 }], 14);
      o.linhas[o.linhas.length - 1].c[2].s = 2;
      lin([{ v: m.rotSoma, s: 6 }, null, { f: pesos.length ? 'SUM(' + pesos.join(',') + ')' : '0', v: m.soma, s: 7 }], 14);
      if (m.refFinal) { lin([], 8); lin([{ v: m.refFinal, s: 6 }], 14); }
    } else { lin([{ v: 'Continua...' }], 14); o.quebras.push(o.linhas.length); }
  });
  return montarXlsx(o, jpg);
}

/* ---------- arquivos ---------- */
var LOGO = null;
function logo() {
  if (LOGO) return Promise.resolve(LOGO);
  return fetch('logo-timbre.jpg').then(function (r) { if (!r.ok) throw new Error(); return r.arrayBuffer(); }).then(function (b) { LOGO = new Uint8Array(b); return LOGO; });
}
function baixar(partes, nome, tipo) {
  var a = document.createElement('a'), u = URL.createObjectURL(new Blob(partes, { type: tipo }));
  a.href = u; a.download = nome; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(function () { URL.revokeObjectURL(u); }, 60000);
}
var TXLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
function exportar(fn, nome, tipo) {
  logo().then(function (jpg) { baixar(fn(jpg), nome, tipo); }).catch(function () { avisar('Não conseguimos concluir agora. Tente de novo em instantes.', true); });
}

/* ---------- servidor ---------- */
function ler() {
  var meu = ++S.pedido; S.d = null; desenhar('Preparando tudo para você…');
  return H.pronto.then(function () { return H.diario('fatLerMes', [S.ano, S.mes]); })
    .then(function (d) { if (meu !== S.pedido) return; S.d = d; desenhar(); })
    .catch(function (e) { if (meu !== S.pedido) return; desenhar(e.message, true); });
}
/* relê sem apagar a tela (depois de gravar) */
function reler() {
  var meu = ++S.pedido;
  return H.diario('fatLerMes', [S.ano, S.mes]).then(function (d) { if (meu !== S.pedido) return; S.d = d; desenhar(); })
    .catch(function (e) { if (meu !== S.pedido) return; avisar('A lista não foi atualizada. ' + e.message, true); });
}
function avisar(msg, erro) {
  var v = $('fat-aviso');
  if (!v) { v = document.createElement('div'); v.id = 'fat-aviso'; v.setAttribute('role', 'status'); document.body.appendChild(v); }
  v.className = erro ? 'erro' : ''; v.innerHTML = '<span>' + esc(msg) + '</span>' + (erro ? '<button type="button" data-fx="aviso">Fechar</button>' : '');
  v.hidden = false; clearTimeout(v.t); if (!erro) v.t = setTimeout(function () { v.hidden = true; }, 2500);
}
function sujo(v) {
  if (S.sujo === v) return; S.sujo = v;
  if (window.parent !== window) window.parent.postMessage({ tipo: 'engelix-pendente', pendente: v }, location.origin);
}

/* ---------- telas ---------- */
function seletores() {
  var a = hoje.getFullYear(), anos = '';
  for (var y = a; y >= 2026; y--) anos += '<option' + (y === S.ano ? ' selected' : '') + '>' + y + '</option>';
  return '<label>Mês<select id="fat-mes">' + MESES.map(function (m, i) { return '<option value="' + (i + 1) + '"' + (i + 1 === S.mes ? ' selected' : '') + '>' + m.charAt(0).toUpperCase() + m.slice(1) + '</option>'; }).join('') + '</select></label>' +
    '<label>Ano<select id="fat-ano">' + anos + '</select></label>';
}
function desenhar(msg, erro) {
  if (!S.tela) return;
  var h = '<h1>' + (S.tela === 'rel' ? 'Relatórios' : 'Conferências de Pesagem') + '</h1>';
  if (msg) {
    h += '<div class="filtros">' + seletores() + '</div><p class="nota' + (erro ? ' erro' : ' eng-carga') + '">' + esc(msg) + '</p>' + (erro ? '<button type="button" class="b" data-fx="denovo">Tentar de novo</button>' : '');
    $('rel').innerHTML = h; return;
  }
  if (S.tela === 'rel') h += telaRel(); else h += telaConf();
  var y = window.scrollY;
  $('rel').innerHTML = h; window.scrollTo(0, y);
}
function telaRel() {
  var h = '<div class="filtros">' + seletores() + '</div>';
  var fora = S.d.pesagens.filter(function (p) { return cidadeDe(p) && !coletaDe(p); });
  if (fora.length) h += '<p class="fat-alerta">' + fora.length + ' pesagem(ns) de outra coleta (' + esc(H.unicos(fora, function (p) { return p.tipoNome; }).join(', ')) + ') não entram nestes relatórios.</p>';
  h += '<div class="fat-cards">';
  CIDADES.forEach(function (c) {
    h += '<section class="fat-card"><h2>' + c.nome + '</h2>';
    COLETAS.forEach(function (t) {
      var l = doRelatorio(c.id, t.id), pend = l.filter(function (p) { return !tkLimpo(p.ticket) || !num(p.toneladas); }).length;
      var rep = repetidos(S.d.pesagens.filter(function (p) { var x = cidadeDe(p); return x && x.id === c.id; }));
      var nr = l.filter(function (p) { return rep[tkLimpo(p.ticket)]; }).length;
      h += '<div class="fat-col"><h3>' + t.nome + '</h3><p><b>' + l.length + '</b> pesagens · <b>' + dec(somaT(l), 2) + '</b> t</p>' +
        (pend || nr ? '<p class="fat-alerta">' + [pend ? pend + ' sem ticket ou peso' : '', nr ? nr + ' com ticket repetido' : ''].filter(Boolean).join(' · ') + '</p>' : '') +
        '<div class="acoes"><button type="button" class="b cheio" data-fx="pdf" data-c="' + c.id + '" data-t="' + t.id + '"' + (l.length ? '' : ' disabled') + '>Exportar PDF</button>' +
        '<button type="button" class="b" data-fx="xls" data-c="' + c.id + '" data-t="' + t.id + '"' + (l.length ? '' : ' disabled') + '>Exportar Excel</button></div></div>';
    });
    h += '</section>';
  });
  return h + '</div>';
}
function repetidos(l) {
  var q = {}, r = {};
  l.forEach(function (p) { var t = tkLimpo(p.ticket); if (t) q[t] = (q[t] || 0) + 1; });
  Object.keys(q).forEach(function (t) { if (q[t] > 1) r[t] = 1; });
  return r;
}
function cidadesConf() {
  var l = (S.d.cidades || []).filter(function (c) { return CIDADES.some(function (x) { return x.rx.test(semAcento(c.nome)); }) || S.d.pesagens.some(function (p) { return p.cidade === c.id; }); });
  return l.sort(function (a, b) { return String(a.nome).localeCompare(String(b.nome), 'pt-BR'); });
}
function daCidade() { return S.d.pesagens.filter(function (p) { return p.cidade === S.cidade; }); }
function daTela() {
  return daCidade().filter(function (p) { return !S.tipo || p.tipo === S.tipo; })
    .sort(function (a, b) { return a.data === b.data ? ordemTk(a, b) : a.data.localeCompare(b.data); });
}
function nomeCidade() { var c = cidadesConf().filter(function (x) { return x.id === S.cidade; })[0]; return c ? c.nome : ''; }
function nomeTipo() { var t = (S.d.tipos || []).filter(function (x) { return x.id === S.tipo; })[0]; return t ? t.nome : 'Todas as coletas'; }
function telaConf() {
  var cids = cidadesConf();
  if (!cids.some(function (c) { return c.id === S.cidade; })) S.cidade = cids.length ? cids[0].id : '';
  var tids = (S.d.tipos || []).filter(function (t) { return daCidade().some(function (p) { return p.tipo === t.id; }); });
  if (!tids.some(function (t) { return t.id === S.tipo; })) S.tipo = '';
  var h = '<div class="filtros">' + seletores() +
    '<label>Cidade<select id="fat-cidade">' + cids.map(function (c) { return '<option value="' + esc(c.id) + '"' + (c.id === S.cidade ? ' selected' : '') + '>' + esc(c.nome) + '</option>'; }).join('') + '</select></label>' +
    '<label>Coleta<select id="fat-tipo"><option value="">Todas</option>' + tids.map(function (t) { return '<option value="' + esc(t.id) + '"' + (t.id === S.tipo ? ' selected' : '') + '>' + esc(t.nome) + '</option>'; }).join('') + '</select></label></div>';
  var l = daTela(), rep = repetidos(daCidade()), conf = l.filter(function (p) { return p.conferido; }).length;
  var nr = l.filter(function (p) { return rep[tkLimpo(p.ticket)]; });
  h += '<p class="fat-tot"><b>' + l.length + '</b> pesagens · <b>' + dec(somaT(l), 3) + '</b> t · <b>' + conf + ' de ' + l.length + '</b> conferidas</p>';
  var fe = (S.d.fechamentos || {})[S.cidade];
  if (fe) h += '<p class="nota">Mês fechado em ' + esc(fe.fechadoEm) + ' por ' + esc(fe.fechadoPor) + (fe.mudou ? '. <b class="fat-alerta">Algo mudou depois do fechamento.</b>' : '.') + '</p>';
  if (nr.length) h += '<p class="fat-alerta">Tickets repetidos: ' + esc(H.unicos(nr, function (p) { return tkTxt(p.ticket); }).join(', ')) + '. As linhas estão destacadas.</p>';
  h += '<div class="acoes"><button type="button" class="b cheio" data-fx="falta">Ticket que falta</button><button type="button" class="b" data-fx="fechar"' + (S.cidade ? '' : ' disabled') + '>Fechar o mês</button>' +
    '<button type="button" class="b" data-fx="lpdf"' + (l.length ? '' : ' disabled') + '>PDF</button><button type="button" class="b" data-fx="lxls"' + (l.length ? '' : ' disabled') + '>Excel</button></div>';
  if (!l.length) return h + '<p class="nota">Nada neste período.</p>';
  h += '<div class="fat-lista"><div class="fat-lin fat-cab"><span>Data</span><span>Hora</span><span>Ticket</span><span>Peso (t)</span><span>Placa</span><span></span><span></span></div>';
  l.forEach(function (p) {
    var t = tkLimpo(p.ticket), peso = num(p.toneladas);
    h += '<div class="fat-lin' + (rep[t] ? ' rep' : '') + '"><span class="d">' + br(p.data).slice(0, 5) + '</span><span class="h">' + esc(p.hora || '–') + '</span>' +
      '<span class="t' + (t ? '' : ' falta') + '">' + (t ? esc(tkTxt(t)) : 'sem ticket') + '</span><span class="p' + (peso ? '' : ' falta') + '">' + (peso ? dec(peso, 3) : 'sem peso') + '</span>' +
      '<span class="pl">' + esc(p.placa || '') + '</span><span class="a"><button type="button" class="b" data-fx="ajustar" data-id="' + esc(p.id) + '">Ajustar</button></span>' +
      '<label class="c"><input type="checkbox" data-fatc="' + esc(p.id) + '"' + (p.conferido ? ' checked' : '') + '> Conferido</label></div>';
  });
  return h + '</div>';
}

/* ---------- lista: PDF e Excel ---------- */
var CAB_LISTA = ['Data', 'Hora', 'Ticket', 'Peso (t)', 'Placa', 'Coleta', 'Conferido'], LARG_LISTA = [70, 45, 65, 60, 70, 115.2, 80];
function dadosLista() {
  var l = daTela();
  return { l: l, titulo: 'Conferência de pesagens', desc: nomeCidade() + ' · ' + nomeTipo() + ' · ' + mesCap(),
    linhas: l.map(function (p) { return [br(p.data), p.hora || '-', tkTxt(p.ticket), num(p.toneladas), p.placa || '', p.tipoNome || '', p.conferido ? 'Sim' : 'Não']; }),
    resumo: l.length + ' pesagens · ' + dec(somaT(l), 3) + ' t · ' + l.filter(function (p) { return p.conferido; }).length + ' de ' + l.length + ' conferidas',
    rodape: /lebon/.test(semAcento(nomeCidade())) ? RODAPES.LR : RODAPES.FRAI,
    arquivo: 'Conferencia de pesagens - ' + nomeCidade() + ' - ' + S.ano + '.' + p2(S.mes) };
}
function pdfLista(d, jpg) {
  var pags = [], POR = 40, tot = Math.max(1, Math.ceil(d.linhas.length / POR));
  for (var i = 0; i < tot; i++) {
    var p = folhaPdf(); p.logo();
    p.txt(d.titulo, ESQ, 57, 12, true); p.txt(d.desc, ESQ, 72, 10); p.txt(d.resumo, ESQ, 85, 10);
    var x = ESQ;
    CAB_LISTA.forEach(function (c, k) { p.txt(c, x + 3, 108, 10, true); x += LARG_LISTA[k]; });
    p.linha(ESQ, 113, DIR, 113, 0.8);
    d.linhas.slice(i * POR, (i + 1) * POR).forEach(function (l, n) {
      var y = 127 + 16 * n, x = ESQ;
      l.forEach(function (c, k) { p.txt(k === 3 ? dec(c, 3) : String(c), x + 3, y, 9); x += LARG_LISTA[k]; });
      p.linha(ESQ, y + 4.5, DIR, y + 4.5, 0.4, CINZA);
    });
    p.txt((i + 1) + ' / ' + tot, ESQ, 837.2, 9);
    p.rodape(d.rodape); pags.push(p.fim());
  }
  return montarPdf(pags, jpg);
}
function xlsxLista(d, jpg) {
  var o = { larguras: LARG_LISTA, linhas: [], mesclas: [], quebras: [], logos: [{ linha: 0, x: LARG_LISTA.reduce(function (a, w) { return a + w; }, 0) * 0.95 - 139 }], rodape: d.rodape };
  function lin(c, ht) { o.linhas.push({ c: c, ht: ht }); return o.linhas.length; }
  lin([{ v: d.titulo, s: 12 }], 38); lin([{ v: d.desc }], 14); lin([], 14);
  lin(CAB_LISTA.map(function (c) { return { v: c, s: 5 }; }), 18);
  var ini = o.linhas.length + 1;
  d.linhas.forEach(function (l) { lin(l.map(function (c, k) { return k === 3 ? (c === null ? { v: '-', s: 9 } : { v: c, s: 13 }) : { v: c, s: 8 }; }), 15); });
  lin([{ v: 'Número de pesagens', s: 6 }, null, null, { f: 'ROWS(A' + ini + ':A' + (ini + d.linhas.length - 1) + ')', v: d.linhas.length, s: 2 }], 15);
  lin([{ v: 'Soma dos tickets', s: 6 }, null, null, { f: 'SUM(D' + ini + ':D' + (ini + d.linhas.length - 1) + ')', v: somaT(d.l), s: 7 }], 15);
  return montarXlsx(o, jpg);
}

/* ---------- janelas: ajustar, ticket que falta, fechar o mês ---------- */
function janela(titulo, corpo, botoes) {
  fechar();
  var v = document.createElement('div'); v.id = 'fat-janela';
  v.innerHTML = '<form role="dialog" aria-modal="true" novalidate><h2>' + esc(titulo) + '</h2>' + corpo + '<p class="nota erro" id="fat-erro" hidden></p><div class="acoes">' + botoes + '</div></form>';
  document.body.appendChild(v);
  v.querySelector('form').addEventListener('submit', function (e) { e.preventDefault(); enviar(); });
  v.addEventListener('input', function () { if (S.form && S.form.tipo !== 'fechar') sujo(true); });
}
function fechar() { var v = $('fat-janela'); if (v) v.remove(); S.form = null; sujo(false); }
function erroJanela(msg) { var e = $('fat-erro'); if (!e) return; e.textContent = msg; e.hidden = !msg; if (msg) e.scrollIntoView({ block: 'nearest' }); }
function campo(rot, id, valor, extra) { return '<label>' + rot + '<input id="' + id + '" value="' + esc(valor) + '" autocomplete="off"' + (extra || '') + '></label>'; }
var BOTOES = '<button type="submit" class="b cheio" id="fat-ok">Salvar</button><button type="button" class="b" data-fx="cancelar">Cancelar</button>';
function ajustar(id) {
  var p = S.d.pesagens.filter(function (x) { return String(x.id) === id; })[0]; if (!p) return;
  janela('Ajustar pesagem', '<p class="nota">' + br(p.data) + ' · ' + esc(p.hora || '') + ' · ' + esc(p.placa || '') + ' · ficha ' + esc(p.numero || '') + '</p>' +
    campo('Ticket', 'fat-tk', tkLimpo(p.ticket), ' inputmode="numeric"') + campo('Peso (t)', 'fat-peso', num(p.toneladas) === null ? '' : dec(num(p.toneladas), 3), ' inputmode="decimal"') +
    '<label>Motivo<textarea id="fat-motivo" rows="3"></textarea></label>', BOTOES);
  S.form = { tipo: 'ajustar', id: p.id };
}
function falta() {
  var f = (S.d.fichas || []).filter(function (x) { return x.cidade === S.cidade && (!S.tipo || x.tipo === S.tipo); })
    .sort(function (a, b) { return a.data === b.data ? String(a.numero).localeCompare(String(b.numero), 'pt-BR', { numeric: true }) : a.data.localeCompare(b.data); });
  var dest = (S.d.destinos || []).filter(function (x) { return x.ativo; }).sort(function (a, b) { return String(a.nome).localeCompare(String(b.nome), 'pt-BR'); });
  janela('Ticket que falta', !f.length ? '<p class="nota">Nenhuma ficha neste mês.</p>' :
    '<label>Ficha<select id="fat-ficha"><option value="">Escolha a ficha</option>' + f.map(function (x) { return '<option value="' + esc(x.ficha) + '">' + br(x.data).slice(0, 5) + ' · ficha ' + esc(x.numero || '') + ' · ' + esc(x.placa || '') + ' · ' + esc(x.tipoNome || '') + '</option>'; }).join('') + '</select></label>' +
    campo('Hora', 'fat-hora', '', ' type="time"') + campo('Ticket', 'fat-tk', '', ' inputmode="numeric"') + campo('Peso (t)', 'fat-peso', '', ' inputmode="decimal"') +
    '<label>Destino<select id="fat-destino"><option value="">Escolha o destino</option>' + dest.map(function (x) { return '<option value="' + esc(x.id) + '">' + esc(x.nome) + '</option>'; }).join('') + '</select></label>' +
    '<label>Motivo<textarea id="fat-motivo" rows="3"></textarea></label>',
    f.length ? BOTOES : '<button type="button" class="b" data-fx="cancelar">Fechar</button>');
  S.form = { tipo: 'falta' };
}
function fecharMes() {
  var l = daCidade(), rep = repetidos(l);
  var semConf = l.filter(function (p) { return !p.conferido; }).length, nr = l.filter(function (p) { return rep[tkLimpo(p.ticket)]; }).length;
  var sem = l.filter(function (p) { return !tkLimpo(p.ticket) || !num(p.toneladas); }).length;
  var pend = [semConf ? semConf + ' pesagem(ns) não conferida(s)' : '', nr ? nr + ' com ticket repetido' : '', sem ? sem + ' sem ticket ou peso' : ''].filter(Boolean);
  janela('Fechar o mês', '<p><b>' + esc(nomeCidade()) + ' · ' + mesCap() + '</b><br>Todas as coletas: ' + l.length + ' pesagens, ' + dec(somaT(l), 3) + ' t.</p>' +
    (pend.length ? '<p class="fat-alerta">Pendências: ' + pend.join(' · ') + '.</p>' : '<p class="nota">Sem pendências.</p>'),
    '<button type="submit" class="b cheio" id="fat-ok">Fechar o mês</button><button type="button" class="b" data-fx="cancelar">Cancelar</button>');
  S.form = { tipo: 'fechar' };
}
function enviar() {
  var F = S.form; if (!F || F.indo) return;
  var v = function (id) { var e = $(id); return e ? e.value.trim() : ''; }, fn, args;
  erroJanela('');
  if (F.tipo === 'fechar') { fn = 'fatFecharMes'; args = [S.ano, S.mes, S.cidade]; }
  else {
    var tk = tkLimpo(v('fat-tk')), peso = num(v('fat-peso')), motivo = v('fat-motivo');
    if (!tk) return erroJanela('Informe o número do ticket.');
    if (peso === null || peso <= 0 || peso >= 100) return erroJanela('Confira o peso, em toneladas (exemplo: 9,230).');
    if (!motivo) return erroJanela('Informe o motivo.');
    if (F.tipo === 'ajustar') {
      var p = S.d.pesagens.filter(function (x) { return x.id === F.id; })[0];
      if (!p) return erroJanela('Esta pesagem não está mais na lista. Feche e confira.');
      fn = 'fatAjustarPesagem'; args = [{ pesagemId: p.id, ficha: p.ficha, versao: p.versao, ticket: tk, toneladas: peso, motivo: motivo }];
    } else {
      var f = (S.d.fichas || []).filter(function (x) { return String(x.ficha) === v('fat-ficha'); })[0];
      if (!f) return erroJanela('Escolha a ficha.');
      if (!v('fat-hora')) return erroJanela('Informe a hora.');
      if (!v('fat-destino')) return erroJanela('Escolha o destino.');
      var d = (S.d.destinos || []).filter(function (x) { return String(x.id) === v('fat-destino'); })[0];
      fn = 'fatIncluirPesagem'; args = [{ ficha: f.ficha, versao: f.versao, hora: v('fat-hora'), ticket: tk, toneladas: peso, destino: d.id, motivo: motivo }];
    }
  }
  var b = $('fat-ok'), rot = b.textContent; F.indo = true; b.disabled = true; b.textContent = 'Salvando…';
  H.diario(fn, args).then(function (r) {
    if (!r || r.salvo !== true) throw new Error('O registro não foi confirmado.');
    if (S.form === F) fechar();
    avisar('Salvo'); reler();
  }).catch(function (e) {
    F.indo = false;
    if (S.form !== F) return avisar(msgErro(e), true);
    b.disabled = false; b.textContent = rot;
    erroJanela(msgErro(e));
    reler(); /* traz a versão atual da ficha; o que foi digitado continua na janela */
  });
}
/* sem resposta do servidor não dá para saber se gravou: pede para conferir antes de repetir */
function msgErro(e) {
  return /sem internet|Não conseguimos concluir|Failed to fetch/.test(e.message) ? 'Não recebemos a confirmação. Confira a lista antes de tentar de novo.' : 'Tente novamente, seu registro não foi salvo. ' + e.message;
}
function conferir(cx) {
  var id = cx.dataset.fatc, p = S.d.pesagens.filter(function (x) { return String(x.id) === id; })[0]; if (!p) return;
  var quer = cx.checked; cx.disabled = true;
  H.diario('fatMarcarConferido', [{ pesagemId: p.id, ficha: p.ficha, ticket: p.ticket, toneladas: p.toneladas, conferido: quer }]).then(function (r) {
    if (!r || r.salvo !== true) throw new Error('O registro não foi confirmado.');
    p.conferido = !!r.conferido; avisar('Salvo');
    if (S.d && S.tela === 'conf') desenhar();
  }).catch(function (e) {
    cx.checked = !quer; cx.disabled = false;
    avisar(msgErro(e), true); reler();
  });
}

/* ---------- eventos ---------- */
document.addEventListener('click', function (e) {
  var b = e.target.closest && e.target.closest('button'); if (!b) return;
  if (b.dataset.fat) return abrir(b.dataset.fat);
  var a = b.dataset.fx; if (!a) return;
  if (a === 'aviso') $('fat-aviso').hidden = true;
  else if (a === 'cancelar') fechar();
  else if (a === 'denovo') ler();
  else if (a === 'pdf' || a === 'xls') {
    var m = modelo(b.dataset.c, b.dataset.t);
    if (a === 'pdf') exportar(function (j) { return pdfRelatorio(m, j); }, m.arquivo + '.pdf', 'application/pdf');
    else exportar(function (j) { return xlsxRelatorio(m, j); }, m.arquivo + '.xlsx', TXLSX);
  } else if (a === 'lpdf' || a === 'lxls') {
    var d = dadosLista();
    if (a === 'lpdf') exportar(function (j) { return pdfLista(d, j); }, d.arquivo + '.pdf', 'application/pdf');
    else exportar(function (j) { return xlsxLista(d, j); }, d.arquivo + '.xlsx', TXLSX);
  } else if (a === 'ajustar') ajustar(b.dataset.id);
  else if (a === 'falta') falta();
  else if (a === 'fechar') fecharMes();
});
document.addEventListener('change', function (e) {
  var t = e.target;
  if (t.id === 'fat-mes') { S.mes = +t.value; ler(); }
  else if (t.id === 'fat-ano') { S.ano = +t.value; ler(); }
  else if (t.id === 'fat-cidade') { S.cidade = t.value; S.tipo = ''; desenhar(); }
  else if (t.id === 'fat-tipo') { S.tipo = t.value; desenhar(); }
  else if (t.dataset && t.dataset.fatc) conferir(t);
});

function abrir(tela) { S.tela = tela; H.entrar(); ler(); window.scrollTo(0, 0); }
function sair() { S.tela = ''; S.pedido++; fechar(); var v = $('fat-aviso'); if (v) v.hidden = true; }
/* Voltar do Portal: fecha primeiro a janela aberta */
function voltarJanela() { if (!$('fat-janela')) return false; fechar(); return true; }
return {
  sair: sair, voltarJanela: voltarJanela, tela: function () { return S.tela; },
  menu: function () {
    return '<section class="grupo"><h2>Faturamento</h2>' + [['rel', 'Relatórios'], ['conf', 'Conferências de Pesagem']].map(function (x) {
      return '<button type="button" class="item' + (S.tela === x[0] ? ' on' : '') + '" data-fat="' + x[0] + '"><span>' + x[1] + '</span><span aria-hidden="true">&#8250;</span></button>';
    }).join('') + '</section>';
  },
  _teste: { S: S, modelo: modelo, folhas: folhas, pdfRelatorio: pdfRelatorio, xlsxRelatorio: xlsxRelatorio, pdfLista: pdfLista, xlsxLista: xlsxLista, dadosLista: dadosLista }
};
};
