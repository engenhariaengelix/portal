/* Leitura do cartão ponto do Secullum (PDF). Recebe as páginas já lidas pelo pdf.js:
   cada página = lista de {s, x, y}. Devolve só nomes, função, dia e horários (sem CPF). */
(function (raiz) {
  'use strict';
  var COL = [132, 168, 204, 240];          // ENT.1, SAÍ.1, ENT.2, SAÍ.2
  var MARCAS = { falta: 'falta', atestad: 'atestado', feriado: 'feriado', ferias: 'ferias', dispens: 'dispensa', susp: 'suspensao' };
  var VAL = { n: 276, dsr: 312, fa: 348, e: 384, no: 420 };   // NORMAIS, DSR, FALTAS, EXTRAS, NOT.TOT.
  var SEMANA = { DOM: 0, SEG: 1, TER: 2, QUA: 3, QUI: 4, SEX: 5, SAB: 6 };
  function duracao(t) { var m = /^(\d{1,3}):(\d\d)$/.exec(t || ''); return m ? (+m[1]) * 60 + (+m[2]) : 0; }
  // Valores das colunas do próprio Secullum numa linha do PDF (blocos de texto podem juntar colunas).
  function valores(linha) {
    var v = { n: 0, dsr: 0, fa: 0, e: 0, no: 0 };
    linha.forEach(function (j) {
      var t = j.s.trim().split(/\s+/), k0 = -1;
      [132, 168, 204, 240, 276, 312, 348, 384, 420].forEach(function (c, n) { if (Math.abs(j.x - c) <= 12) k0 = n; });
      if (k0 < 0) return;
      t.forEach(function (x, d) {
        var nome = ['', '', '', '', 'n', 'dsr', 'fa', 'e', 'no'][k0 + d];
        if (nome) v[nome] = duracao(x);
      });
    });
    return v;
  }
  function perto(x, alvo) { return Math.abs(x - alvo) <= 8; }
  function semAcento(s) { return s.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }

  function lerPagina(itens) {
    var cab = itens.filter(function (i) { return /^ENT\. 1$/.test(i.s.trim()); })[0];
    if (!cab) return null;
    var yCab = cab.y;
    var nomeLab = itens.filter(function (i) { return i.s.trim() === 'Nome'; })[0];
    var funLab = itens.filter(function (i) { return /^Fun..o$/.test(i.s.trim()); })[0];
    function ao(lab) { return lab ? itens.filter(function (i) { return Math.abs(i.y - lab.y) <= 2 && i.x > lab.x + 40 && i.x < 300 && i.s.trim(); }).map(function (i) { return i.s.trim(); }).join(' ') : ''; }
    var nome = ao(nomeLab), funcao = ao(funLab);
    var per = itens.map(function (i) { return i.s; }).join(' ').match(/DE (\d\d)\/(\d\d)\/(\d{4}) AT. (\d\d)\/(\d\d)\/(\d{4})/);
    var horario = {};   // dia da semana -> [entrada, saída, entrada, saída] do "Horário de Trabalho"
    itens.forEach(function (i) {
      var sem = SEMANA[semAcento(i.s.trim())];
      if (sem === undefined || i.x < 340 || i.y <= yCab) return;
      var hs = [];
      itens.filter(function (j) { return Math.abs(j.y - i.y) <= 2 && j.x > i.x + 8; }).sort(function (a, b) { return a.x - b.x; })
        .forEach(function (j) { j.s.trim().split(/\s+/).forEach(function (t) { if (/^\d\d:\d\d$/.test(t)) hs.push(t); }); });
      horario[sem] = hs;
    });
    var tot = itens.filter(function (i) { return i.s.trim() === 'TOTAIS'; })[0];
    var totais = tot ? valores(itens.filter(function (j) { return Math.abs(j.y - tot.y) <= 2 && j.x > 100; })) : null;
    var dias = {};
    itens.forEach(function (i) {
      var m = i.s.trim().match(/^(\d\d)\/(\d\d)\/(\d\d) - (dom|seg|ter|qua|qui|sex|s.b)$/);
      if (!m || i.y >= yCab) return;
      var data = '20' + m[3] + '-' + m[2] + '-' + m[1];
      var linha = itens.filter(function (j) { return Math.abs(j.y - i.y) <= 2 && j.x > 100 && j.x < 262; });
      var p = ['', '', '', ''], man = [false, false, false, false], marca = '';
      linha.forEach(function (j) {
        var k = -1; COL.forEach(function (c, n) { if (perto(j.x, c)) k = n; });
        if (k < 0) return;
        // um mesmo bloco de texto pode trazer várias colunas ("Feriado Feriado Feriado Feriado")
        j.s.trim().split(/\s+/).forEach(function (t, d) {
          var c = k + d; if (c > 3) return;
          var h = t.match(/^(\d\d:\d\d)(\*)?$/);
          if (h) { p[c] = h[1]; man[c] = !!h[2]; }
          else { var mk = MARCAS[semAcento(t).toLowerCase()]; if (mk) { p[c] = mk; if (!marca) marca = mk; } }
        });
      });
      dias[data] = { p: p, manual: man, marca: marca, sec: valores(itens.filter(function (j) { return Math.abs(j.y - i.y) <= 2 && j.x > 100; })) };
    });
    return { nome: nome, funcao: funcao, horario: horario, totais: totais, periodo: per ? { ini: per[3] + '-' + per[2] + '-' + per[1], fim: per[6] + '-' + per[5] + '-' + per[4] } : null, dias: dias };
  }

  function ler(paginas) {
    var funcs = [], periodo = null;
    paginas.forEach(function (it) {
      var r = lerPagina(it); if (!r || !r.nome) return;
      if (!periodo) periodo = r.periodo;
      funcs.push({ nome: r.nome.toLocaleUpperCase('pt-BR'), funcao: r.funcao, horario: r.horario, totais: r.totais, dias: r.dias });
    });
    return { periodo: periodo, funcionarios: funcs };
  }

  // minutos de "hh:mm"
  function min(h) { var m = /^(\d\d):(\d\d)$/.exec(h || ''); return m ? (+m[1]) * 60 + (+m[2]) : null; }
  function hhmm(n) { var s = n < 0 ? '-' : ''; n = Math.abs(n); return s + ('0' + Math.floor(n / 60)).slice(-2) + ':' + ('0' + (n % 60)).slice(-2); }
  // Dia AJUSTADO: a mesma conta do Secullum (pedido 154). Dia sem ajuste usa os valores do próprio PDF.
  // p = horários digitados; esc = horário de trabalho do dia da semana (vazio no domingo).
  function calcDia(p, esc) {
    p = p || []; esc = (esc || []).map(min);
    var b = [], k, total = 0, noturno = 0, jornada = 0;
    for (k = 0; k < p.length; k++) {
      var m = min(p[k]); if (m === null) continue;
      while (b.length && m < b[b.length - 1]) m += 1440;
      b.push(m);
    }
    for (k = 0; k + 1 < b.length; k += 2) {
      total += b[k + 1] - b[k];
      // adicional noturno: das 22h às 5h
      [[0, 300], [1320, 1740], [2760, 3180]].forEach(function (f) { noturno += Math.max(0, Math.min(b[k + 1], f[1]) - Math.max(b[k], f[0])); });
    }
    for (k = 0; k + 1 < esc.length; k += 2) jornada += esc[k + 1] - esc[k];
    var r = { n: 0, fa: 0, e: 0, no: noturno };
    if (b.length === 1) return r;                       // uma marcação só: não há hora a contar
    if (!jornada) { r.e = total; return r; }            // dia sem horário (domingo): tudo é extra
    var dif = total - jornada;
    if (Math.abs(dif) <= 10) dif = 0;                   // tolerância do dia
    else p.forEach(function (h, i) {                    // atraso de até 5 min numa marcação não é descontado
      var v = min(h); if (v === null || esc[i] === undefined) return;
      var d = i % 2 === 0 ? esc[i] - v : v - esc[i];
      if (d < 0 && d >= -5) dif -= d;
    });
    r.e = Math.max(0, dif); r.fa = Math.max(0, -dif); r.n = jornada - r.fa;
    return r;
  }

  function hora(x) { return min(x) !== null; }
  // Batida faltando: dia com 1 ou 3 batidas, ou com horários mas sem a entrada (pedido 151). Não entra no cálculo das horas.
  function faltaBatida(p) {
    p = p || [];
    var n = p.filter(hora).length;
    return n === 1 || n === 3 || (n > 0 && !hora(p[0]));
  }
  function chaveNome(s) { return semAcento(String(s || '')).toLowerCase().replace(/\s+/g, ' ').trim(); }
  function porNome(sec) {
    var o = {};
    ((sec && sec.funcionarios) || []).forEach(function (f) {
      var k = chaveNome(f.nome), x = o[k] = o[k] || { nome: f.nome, dias: {} };
      for (var d in f.dias) x.dias[d] = f.dias[d];
    });
    return o;
  }
  // Reenvio: o que mudou entre o PDF em uso e o novo, em todos os funcionários e dias, fora dos dias pedidos.
  // pedidos = { 'nome normalizado|aaaa-mm-dd': true }. d vazio = o funcionário inteiro sumiu ou apareceu.
  function mudancas(antes, depois, pedidos) {
    var a = porNome(antes), b = porNome(depois), l = [];
    Object.keys(a).forEach(function (k) {
      var x = a[k], y = b[k];
      if (!y) { l.push({ f: x.nome, d: '', tipo: 'sumiu', dias: Object.keys(x.dias).length }); return; }
      var datas = Object.keys(x.dias);
      Object.keys(y.dias).forEach(function (d) { if (!x.dias[d]) datas.push(d); });
      datas.sort().forEach(function (d) {
        var pa = x.dias[d] ? x.dias[d].p : null, pb = y.dias[d] ? y.dias[d].p : null;
        if (pa && pb && pa.join('|') === pb.join('|')) return;
        if (pb && (pedidos || {})[k + '|' + d]) return;
        l.push({ f: x.nome, d: d, tipo: 'dia', antes: pa, agora: pb });
      });
    });
    Object.keys(b).forEach(function (k) { if (!a[k]) l.push({ f: b[k].nome, d: '', tipo: 'novo', dias: Object.keys(b[k].dias).length }); });
    return l.sort(function (p, q) { return p.f.localeCompare(q.f, 'pt-BR') || p.d.localeCompare(q.d); });
  }

  var api = { faltaBatida: faltaBatida, mudancas: mudancas, chaveNome: chaveNome, ler: ler, lerPagina: lerPagina, min: min, hhmm: hhmm, valores: valores, calcDia: calcDia };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else raiz.Secullum = api;
})(typeof window !== 'undefined' ? window : this);
