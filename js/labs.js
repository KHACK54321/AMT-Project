window.OnTin = window.OnTin || {};

(function () {
  var VOID_TAGS = {
    area: true, base: true, br: true, col: true, embed: true, hr: true,
    img: true, input: true, link: true, meta: true, param: true, source: true,
    track: true, wbr: true
  };

  function makeSvgDataUri(svg) {
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function makeHtmlDataUri(html) {
    return 'data:text/html;charset=utf-8,' + encodeURIComponent(html);
  }

  var OFFLINE_ASSETS = {
    'images/1.png': makeSvgDataUri(
      '<svg xmlns="http://www.w3.org/2000/svg" width="720" height="450" viewBox="0 0 720 450">' +
      '<rect width="720" height="450" fill="#eef6ee"/>' +
      '<path d="M180 340 C200 130, 460 70, 560 110 C530 270, 380 370, 180 340 Z" fill="#2f855a"/>' +
      '<path d="M180 340 C300 240, 420 175, 550 115" stroke="#d9f2e1" stroke-width="8" fill="none" stroke-linecap="round"/>' +
      '<text x="360" y="415" text-anchor="middle" font-family="Segoe UI, sans-serif" font-size="22" fill="#22543d">images/1.png (720 x 450)</text>' +
      '</svg>'
    ),
    'images/sun.png': makeSvgDataUri(
      '<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="0 0 180 180">' +
      '<rect width="180" height="180" rx="16" fill="#fffbeb"/>' +
      '<circle cx="90" cy="90" r="38" fill="#f59e0b"/>' +
      '<g stroke="#d97706" stroke-width="7" stroke-linecap="round">' +
      '<line x1="90" y1="22" x2="90" y2="38"/><line x1="90" y1="142" x2="90" y2="158"/>' +
      '<line x1="22" y1="90" x2="38" y2="90"/><line x1="142" y1="90" x2="158" y2="90"/>' +
      '<line x1="42" y1="42" x2="53" y2="53"/><line x1="127" y1="127" x2="138" y2="138"/>' +
      '<line x1="138" y1="42" x2="127" y2="53"/><line x1="53" y1="127" x2="42" y2="138"/>' +
      '</g></svg>'
    ),
    'images/bia.jpg': makeSvgDataUri(
      '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240" viewBox="0 0 320 240">' +
      '<rect width="320" height="240" fill="#1e293b"/>' +
      '<circle cx="160" cy="108" r="34" fill="#334155"/>' +
      '<polygon points="150,92 150,124 178,108" fill="#f8fafc"/>' +
      '<text x="160" y="182" text-anchor="middle" font-family="Segoe UI, sans-serif" font-size="14" fill="#cbd5e1">Ảnh bìa video (poster)</text>' +
      '</svg>'
    ),
    'bando.html': makeHtmlDataUri(
      '<!DOCTYPE html><html><head><meta charset="utf-8"><style>body{font-family:Segoe UI,sans-serif;margin:16px;background:#f8fafc;color:#1e293b}h3{margin:0 0 8px;color:#1d4ed8}.box{border:1px solid #cbd5e1;background:#fff;padding:12px;border-radius:6px}</style></head><body><div class="box"><h3>Trang bando.html</h3><p>Sơ đồ khu vực trường THPT — Cổng chính, Nhà A (Phòng Tin học), Sân thể thao.</p></div></body></html>'
    ),
    'the_thao.html': makeHtmlDataUri(
      '<!DOCTYPE html><html><head><meta charset="utf-8"><style>body{font-family:Segoe UI,sans-serif;margin:16px;background:#f0fdf4;color:#14532d}h3{margin:0 0 8px}.box{border:1px solid #bbf7d0;background:#fff;padding:12px;border-radius:6px}</style></head><body><div class="box"><h3>Câu lạc bộ Thể thao (the_thao.html)</h3><p>Lịch sinh hoạt: Thứ 5 và Thứ 7 hằng tuần tại sân vận động trường.</p></div></body></html>'
    ),
    'CLB.html': makeHtmlDataUri(
      '<!DOCTYPE html><html><head><meta charset="utf-8"><style>body{font-family:Segoe UI,sans-serif;margin:16px;background:#eff6ff;color:#1e3a8a}.box{border:1px solid #bfdbfe;background:#fff;padding:12px;border-radius:6px}</style></head><body><div class="box"><h3>Trang CLB.html</h3><p>Danh sách câu lạc bộ học sinh: Tin học, Thể thao, Văn nghệ.</p></div></body></html>'
    )
  };

  function hasBalancedNesting(rawHtml) {
    var cleaned = rawHtml.replace(/<!--[\s\S]*?-->/g, '').replace(/<!doctype[^>]*>/gi, '');
    var stack = [];
    var re = /<(\/)?([a-zA-Z][a-zA-Z0-9-]*)((?:"[^"]*"|'[^']*'|[^>"'])*?)(\/)?>/g;
    var m;
    while ((m = re.exec(cleaned))) {
      var isClose = Boolean(m[1]);
      var tag = m[2].toLowerCase();
      var selfClose = Boolean(m[4]);
      if (VOID_TAGS[tag]) continue;
      if (!isClose && selfClose) return false;
      if (!isClose) {
        stack.push(tag);
      } else {
        if (stack.length === 0 || stack[stack.length - 1] !== tag) {
          return false;
        }
        stack.pop();
      }
    }
    return stack.length === 0;
  }

  function isReddishColor(colorVal) {
    if (!colorVal) return false;
    var c = colorVal.trim().toLowerCase().replace(/\s+/g, '');
    if (c === 'red' || c === 'darkred' || c === 'crimson' || c === 'firebrick' || c === 'indianred') return true;
    var rgb = c.match(/^rgb\((\d+),(\d+),(\d+)\)$/);
    if (rgb) {
      var r = Number(rgb[1]);
      var g = Number(rgb[2]);
      var b = Number(rgb[3]);
      return r >= 140 && r > g * 1.5 && r > b * 1.5;
    }
    var hex6 = c.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/);
    if (hex6) {
      var hr = parseInt(hex6[1], 16);
      var hg = parseInt(hex6[2], 16);
      var hb = parseInt(hex6[3], 16);
      return hr >= 140 && hr > hg * 1.5 && hr > hb * 1.5;
    }
    var hex3 = c.match(/^#([0-9a-f])([0-9a-f])([0-9a-f])$/);
    if (hex3) {
      var r3 = parseInt(hex3[1] + hex3[1], 16);
      var g3 = parseInt(hex3[2] + hex3[2], 16);
      var b3 = parseInt(hex3[3] + hex3[3], 16);
      return r3 >= 140 && r3 > g3 * 1.5 && r3 > b3 * 1.5;
    }
    return false;
  }

  function findAncestorTag(el, tagName) {
    var target = tagName.toUpperCase();
    var cur = el ? el.parentElement : null;
    while (cur) {
      if (cur.tagName === target) return cur;
      cur = cur.parentElement;
    }
    return null;
  }

  function hasMatchingSource(mediaEl, expectedSrc) {
    if (hasAttrVal(mediaEl, 'src', expectedSrc)) return true;
    var sources = mediaEl.querySelectorAll('source');
    for (var i = 0; i < sources.length; i++) {
      if (hasAttrVal(sources[i], 'src', expectedSrc)) return true;
    }
    return false;
  }

  function parseInlineStyle(styleStr) {
    var map = {};
    if (!styleStr) return map;
    styleStr.split(';').forEach(function (pair) {
      var idx = pair.indexOf(':');
      if (idx === -1) return;
      var k = pair.slice(0, idx).trim().toLowerCase();
      var v = pair.slice(idx + 1).trim().toLowerCase().replace(/\s+/g, '');
      if (k) map[k] = v;
    });
    return map;
  }

  function hasAttrVal(el, attr, expected) {
    if (!el) return false;
    var val = el.getAttribute(attr);
    if (val === null) return false;
    return val.trim().toLowerCase() === expected.toLowerCase();
  }

  function normText(str) {
    return (str || '').replace(/\s+/g, ' ').trim().toLowerCase();
  }

  function buildPreviewHtml(rawHtml) {
    var out = rawHtml || '';
    Object.keys(OFFLINE_ASSETS).forEach(function (key) {
      var escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      var reQuoted = new RegExp('(src|poster|href)\\s*=\\s*(["\'])' + escaped + '\\2', 'gi');
      out = out.replace(reQuoted, function (_match, attr, quote) {
        return attr + '=' + quote + OFFLINE_ASSETS[key] + quote;
      });
      var reUnquoted = new RegExp('(src|poster|href)\\s*=\\s*' + escaped + '(?=[\\s>])', 'gi');
      out = out.replace(reUnquoted, function (_match, attr) {
        return attr + '="' + OFFLINE_ASSETS[key] + '"';
      });
    });
    var baseStyle = '<style>body{font-family:"Segoe UI",system-ui,sans-serif;line-height:1.5;color:#1f242b;padding:12px}table{border-collapse:collapse}td,th{padding:6px 10px}img{max-width:100%}</style>';
    var strippedComments = out.replace(/<!--[\s\S]*?-->/g, '');
    if (/<head(?:\s[^>]*)?>/i.test(strippedComments)) {
      return out.replace(/<head(?:\s[^>]*)?>/i, function (m) { return m + baseStyle; });
    }
    return '<!DOCTYPE html><html><head><meta charset="utf-8">' + baseStyle + '</head><body>' + out + '</body></html>';
  }

  function gradeLab(lab, rawHtml, parseHtml) {
    var doc;
    if (typeof parseHtml === 'function') {
      doc = parseHtml(rawHtml || '');
    } else {
      doc = new DOMParser().parseFromString(rawHtml || '', 'text/html');
    }
    var results = lab.criteria.map(function (c) {
      var ok = false;
      try {
        ok = Boolean(c.check(doc, rawHtml || ''));
      } catch (_err) {
        ok = false;
      }
      return { id: c.id, label: c.label, ok: ok };
    });
    var passedCount = results.filter(function (r) { return r.ok; }).length;
    return {
      passed: passedCount === results.length,
      passedCount: passedCount,
      totalCount: results.length,
      results: results
    };
  }

  window.OnTin.SANDBOX_DEFAULT = [
    '<!DOCTYPE html>',
    '<html>',
    '  <head>',
    '    <meta charset="utf-8">',
    '    <title>Thực hành HTML</title>',
    '  </head>',
    '  <body>',
    '    <h1>Xin chào HTML5</h1>',
    '    <p>Gõ mã ở khung bên trái để xem kết quả hiển thị ngay bên phải.</p>',
    '  </body>',
    '</html>'
  ].join('\n');

  window.OnTin.LABS = [
    {
      id: 'lab-7-1',
      lessonId: 'bai-7',
      code: '7.1',
      title: 'Khung tài liệu HTML chuẩn UTF-8',
      description: 'Viết hoàn chỉnh một trang HTML gồm dòng khai báo <!DOCTYPE html>, phần tử gốc <html>, phần <head> có <meta charset="utf-8"> và <title>Ôn thi Tin 12</title>, phần <body> có tiêu đề <h1>, ít nhất một đoạn <p> và một đường kẻ ngang <hr>.',
      starterCode: '<html>\n  <head>\n    <title></title>\n  </head>\n  <body>\n    \n  </body>\n</html>',
      solutionCode: '<!DOCTYPE html>\n<html>\n  <head>\n    <meta charset="utf-8">\n    <title>Ôn thi Tin 12</title>\n  </head>\n  <body>\n    <h1>Trang Web và HTML</h1>\n    <p>Đây là dòng đầu tiên</p>\n    <hr>\n    <p>Đây là dòng cuối cùng</p>\n  </body>\n</html>',
      hints: [
        'Dòng <!DOCTYPE html> đặt trên cùng, trước thẻ mở <html>.',
        'Đặt <meta charset="utf-8"> và <title>Ôn thi Tin 12</title> bên trong <head>.',
        'Trong <body> thêm thẻ <h1>, <p> và thẻ đơn <hr>.'
      ],
      criteria: [
        {
          id: 'doctype',
          label: 'Có dòng khai báo <!DOCTYPE html> ở đầu tệp',
          check: function (_doc, raw) { return /^\s*<!doctype\s+html\s*>/i.test(raw); }
        },
        {
          id: 'meta-utf8',
          label: 'Có thẻ <meta charset="utf-8"> đặt trong <head>',
          check: function (doc) {
            var metas = doc.querySelectorAll('head meta');
            for (var i = 0; i < metas.length; i++) {
              if (hasAttrVal(metas[i], 'charset', 'utf-8')) return true;
            }
            return false;
          }
        },
        {
          id: 'title',
          label: 'Có thẻ <title> trong <head> với nội dung không rỗng',
          check: function (doc) {
            var title = doc.querySelector('head title');
            return Boolean(title && normText(title.textContent).length > 0);
          }
        },
        {
          id: 'body-content',
          label: 'Trong <body> có đủ <h1>, <p> và đường kẻ ngang <hr>',
          check: function (doc) {
            return Boolean(doc.querySelector('body h1') && doc.querySelector('body p') && doc.querySelector('body hr'));
          }
        }
      ]
    },
    {
      id: 'lab-7-2',
      lessonId: 'bai-7',
      code: '7.2',
      title: 'Sửa lỗi lồng thẻ và xây cây phần tử',
      description: 'Đoạn mã ban đầu bị lồng sai thứ tự thẻ (<p>Học <em>HTML</p></em>). Hãy sửa lại cho đúng quy tắc lồng thẻ (mở sau đóng trước), đảm bảo <div> chứa phần tử con <p>, và bên trong <p> có cả thẻ <em> lẫn thẻ <b>.',
      starterCode: '<div>\n  <p>Học <em>HTML</p></em> rất thú vị\n</div>',
      solutionCode: '<div>\n  <p>Học <em>HTML</em> và <b>Tin học 12</b> rất thú vị</p>\n</div>',
      hints: [
        'Thẻ <em> mở sau <p> nên phải đóng </em> trước khi đóng </p>.',
        'Thêm một cặp thẻ <b>...</b> nằm gọn bên trong thẻ <p>.'
      ],
      criteria: [
        {
          id: 'balanced',
          label: 'Các thẻ đóng mở đúng quy tắc lồng nhau (mở sau đóng trước)',
          check: function (_doc, raw) { return hasBalancedNesting(raw); }
        },
        {
          id: 'div-p',
          label: 'Phần tử <p> là phần tử con của <div>',
          check: function (doc) { return Boolean(doc.querySelector('div p')); }
        },
        {
          id: 'p-em-b',
          label: 'Bên trong <p> có cả phần tử con <em> và <b> đều có nội dung',
          check: function (doc) {
            var ps = doc.querySelectorAll('div p');
            for (var i = 0; i < ps.length; i++) {
              var em = ps[i].querySelector('em');
              var b = ps[i].querySelector('b');
              if (em && b && normText(em.textContent) && normText(b.textContent)) return true;
            }
            return false;
          }
        }
      ]
    },
    {
      id: 'lab-8-1',
      lessonId: 'bai-8',
      code: '8.1',
      title: 'Viết công thức toán – hoá và tô màu cùng dòng',
      description: 'Tạo tiêu đề <h3> có cụm “Bài toán:” màu đỏ bằng thẻ <span> (nằm cùng dòng) và phương trình ax² + bx + c = 0 dùng chỉ số trên <sup>. Bên dưới tạo một đoạn <p> hiển thị công thức hoá học H₂O dùng chỉ số dưới <sub>.',
      starterCode: '<h3>Bài toán: Giải phương trình ax2 + bx + c = 0</h3>\n<p>Công thức nước: H2O</p>',
      solutionCode: '<h3><span style="color:red">Bài toán:</span> Giải phương trình ax<sup>2</sup> + bx + c = 0</h3>\n<p>Công thức nước: H<sub>2</sub>O</p>',
      hints: [
        'Bọc chữ “Bài toán:” bằng <span style="color:red">...</span> (hoặc rgb(255,0,0)).',
        'Số mũ 2 viết bằng <sup>2</sup>; chỉ số dưới 2 trong H₂O viết bằng <sub>2</sub>.'
      ],
      criteria: [
        {
          id: 'span-red',
          label: 'Trong <h3> có thẻ <span> khai báo màu đỏ (red hoặc rgb) trong thuộc tính style',
          check: function (doc) {
            var spans = doc.querySelectorAll('h3 span');
            for (var i = 0; i < spans.length; i++) {
              var st = parseInlineStyle(spans[i].getAttribute('style'));
              if (isReddishColor(st.color)) return true;
            }
            return false;
          }
        },
        {
          id: 'sup',
          label: 'Dùng thẻ <sup>2</sup> cho số mũ của ax²',
          check: function (doc) {
            var sups = doc.querySelectorAll('sup');
            for (var i = 0; i < sups.length; i++) {
              if (normText(sups[i].textContent) === '2') return true;
            }
            return false;
          }
        },
        {
          id: 'sub',
          label: 'Trong thẻ <p> dùng thẻ <sub>2</sub> để tạo công thức H₂O',
          check: function (doc) {
            var ps = doc.querySelectorAll('p');
            for (var i = 0; i < ps.length; i++) {
              var sub = ps[i].querySelector('sub');
              if (sub && normText(sub.textContent) === '2' && normText(ps[i].textContent).indexOf('h2o') !== -1) {
                return true;
              }
            }
            return false;
          }
        }
      ]
    },
    {
      id: 'lab-8-2',
      lessonId: 'bai-8',
      code: '8.2',
      title: 'Định dạng đoạn văn bằng thuộc tính style',
      description: 'Tạo một đoạn văn bản <p> chữ màu xanh dương (blue), phông Arial, cỡ chữ 20px. Sau đó tạo thêm một dòng <small> có nội dung “Ghi chú: nộp bài trước thứ Sáu”, trong đó riêng cụm “thứ Sáu” đặt trong thẻ <em>.',
      starterCode: '<p>Luyện tập thuộc tính style trong HTML</p>\n<p>Ghi chú: nộp bài trước thứ Sáu</p>',
      solutionCode: '<p style="color:blue;font-family:Arial;font-size:20px">Luyện tập thuộc tính style trong HTML</p>\n<p><small>Ghi chú: nộp bài trước <em>thứ Sáu</em></small></p>',
      hints: [
        'Các cặp định dạng trong style ngăn cách bởi dấu chấm phẩy: style="color:blue;font-family:Arial;font-size:20px".',
        'Dùng <small> bao quanh dòng ghi chú và lồng <em>thứ Sáu</em> bên trong.'
      ],
      criteria: [
        {
          id: 'p-style',
          label: 'Thẻ <p> có đủ color:blue, font-family:Arial và font-size:20px trong style',
          check: function (doc) {
            var ps = doc.querySelectorAll('p');
            for (var i = 0; i < ps.length; i++) {
              var st = parseInlineStyle(ps[i].getAttribute('style'));
              var fontFam = (st['font-family'] || '').replace(/['"]/g, '');
              var hasArial = fontFam.split(',').indexOf('arial') !== -1;
              if (st.color === 'blue' && hasArial && st['font-size'] === '20px') return true;
            }
            return false;
          }
        },
        {
          id: 'small-em',
          label: 'Có thẻ <small> chứa <em> bên trong để nhấn mạnh cụm “thứ Sáu”',
          check: function (doc) {
            var em = doc.querySelector('small em');
            return Boolean(em && normText(em.textContent).indexOf('thứ sáu') !== -1);
          }
        }
      ]
    },
    {
      id: 'lab-9-1',
      lessonId: 'bai-9',
      code: '9.1',
      title: 'Danh sách đánh số La Mã và danh sách lồng nhau',
      description: 'Tạo: (1) một danh sách có thứ tự <ol> đánh số La Mã in hoa bắt đầu từ III (type="I" start="3") có ít nhất 2 mục; (2) một danh sách lồng nhau: mức 1 dùng <ol>, bên trong <li> đầu tiên lồng một danh sách <ol type="a">; (3) một danh sách <ul> có kí tự đầu dòng hình vuông (square).',
      starterCode: '<ol>\n  <li>Mục đầu tiên</li>\n</ol>\n\n<ul>\n  <li>Toán học</li>\n  <li>Tin học</li>\n</ul>',
      solutionCode: '<ol type="I" start="3">\n  <li>Kiến thức HTML</li>\n  <li>Luyện đề thi thử</li>\n</ol>\n\n<ol>\n  <li>Thể thao\n    <ol type="a">\n      <li>Bóng đá</li>\n      <li>Bơi lội</li>\n    </ol>\n  </li>\n</ol>\n\n<ul style="list-style-type:square">\n  <li>Toán học</li>\n  <li>Tin học</li>\n</ul>',
      hints: [
        'Đánh số La Mã bắt đầu từ III: <ol type="I" start="3">.',
        'Danh sách con <ol type="a"> phải đặt NẰM TRONG cặp thẻ <li>...</li> của mục cha.',
        'Dấu đầu dòng hình vuông dùng <ul style="list-style-type:square">.'
      ],
      criteria: [
        {
          id: 'ol-roman',
          label: 'Có <ol type="I" start="3"> với ít nhất 2 mục <li>',
          check: function (doc) {
            var ols = doc.querySelectorAll('ol');
            for (var i = 0; i < ols.length; i++) {
              if (ols[i].getAttribute('type') === 'I' && hasAttrVal(ols[i], 'start', '3') && ols[i].querySelectorAll('li').length >= 2) {
                return true;
              }
            }
            return false;
          }
        },
        {
          id: 'ol-nested',
          label: 'Có danh sách lồng nhau <ol> -> <li> -> <ol type="a"> -> <li>',
          check: function (doc) {
            var nested = doc.querySelector('ol li ol');
            return Boolean(nested && nested.getAttribute('type') === 'a' && nested.querySelectorAll('li').length >= 1);
          }
        },
        {
          id: 'ul-square',
          label: 'Có <ul> dùng style="list-style-type:square"',
          check: function (doc) {
            var uls = doc.querySelectorAll('ul');
            for (var i = 0; i < uls.length; i++) {
              var st = parseInlineStyle(uls[i].getAttribute('style'));
              if (st['list-style-type'] === 'square' && uls[i].querySelectorAll('li').length >= 1) return true;
            }
            return false;
          }
        }
      ]
    },
    {
      id: 'lab-9-2',
      lessonId: 'bai-9',
      code: '9.2',
      title: 'Tạo bảng điểm có tiêu đề và gộp ô',
      description: 'Tạo một bảng <table> có khung viền (border="1" hoặc style="border:..."), thẻ tiêu đề <caption>Lịch trực nhật</caption> hoặc tên bảng bất kì đặt ngay trong <table>. Hàng 1 gồm ô tiêu đề “Họ và tên” gộp 2 hàng (rowspan="2") và ô “Điểm thi” gộp 3 cột (colspan="3"). Hàng 2 gồm đúng 3 ô: Toán, Vật lí, Hoá học.',
      starterCode: '<table border="1">\n  <tr>\n    <th>Họ và tên</th>\n    <th>Điểm thi</th>\n  </tr>\n  <tr>\n    <td>Toán</td>\n    <td>Vật lí</td>\n    <td>Hoá học</td>\n  </tr>\n</table>',
      solutionCode: '<table border="1" style="width:85%">\n  <caption>Bảng điểm giữa kì</caption>\n  <tr>\n    <th rowspan="2">Họ và tên</th>\n    <th colspan="3">Điểm thi</th>\n  </tr>\n  <tr>\n    <td>Toán</td>\n    <td>Vật lí</td>\n    <td>Hoá học</td>\n  </tr>\n</table>',
      hints: [
        'Đặt <caption>...</caption> ngay sau thẻ mở <table>.',
        'Thêm rowspan="2" vào ô <th>Họ và tên</th> và colspan="3" vào ô <th>Điểm thi</th>.',
        'Hàng <tr> thứ hai chỉ có đúng 3 ô <td> (vì cột 1 đã bị rowspan chiếm).'
      ],
      criteria: [
        {
          id: 'table-border',
          label: 'Có bảng <table> kèm thuộc tính border hoặc style border',
          check: function (doc) {
            var tbl = doc.querySelector('table');
            if (!tbl) return false;
            var borderAttr = (tbl.getAttribute('border') || '').trim();
            var hasBorderAttr = borderAttr !== '' && borderAttr !== '0';
            var st = parseInlineStyle(tbl.getAttribute('style'));
            var hasBorderStyle = Boolean(st.border && st.border !== 'none' && st.border !== '0' && st.border !== '0px');
            return hasBorderAttr || hasBorderStyle;
          }
        },
        {
          id: 'caption',
          label: 'Có thẻ <caption> đặt bên trong <table>',
          check: function (doc) {
            var cap = doc.querySelector('table caption');
            return Boolean(cap && normText(cap.textContent).length > 0);
          }
        },
        {
          id: 'rowspan-colspan',
          label: 'Có ô <th> gộp 2 hàng (rowspan="2") và ô <th> gộp 3 cột (colspan="3")',
          check: function (doc) {
            var trs = doc.querySelectorAll('table tr');
            if (trs.length === 0) return false;
            var ths = trs[0].querySelectorAll('th');
            var hasRs = false;
            var hasCs = false;
            for (var i = 0; i < ths.length; i++) {
              if (hasAttrVal(ths[i], 'rowspan', '2')) hasRs = true;
              if (hasAttrVal(ths[i], 'colspan', '3')) hasCs = true;
            }
            return hasRs && hasCs;
          }
        },
        {
          id: 'second-row',
          label: 'Hàng thứ hai của bảng có đúng 3 ô dữ liệu',
          check: function (doc) {
            var trs = doc.querySelectorAll('table tr');
            if (trs.length < 2) return false;
            var cells = trs[1].querySelectorAll('td, th');
            return cells.length === 3;
          }
        }
      ]
    },
    {
      id: 'lab-10-1',
      lessonId: 'bai-10',
      code: '10.1',
      title: 'Liên kết ngoài, đường dẫn tương đối và ảnh làm liên kết',
      description: 'Tạo đủ 4 liên kết sau bằng thẻ <a>: (1) liên kết ngoài từ chữ “Sách điện tử” tới https://hanhtrangso.nxbgd.vn; (2) đường dẫn tương đối từ bai_tap/bai_tap_1.html sang thong_tin.html (../thong_tin.html); (3) từ index.html vào bai_tap/on_tap/bai_tap_on_tap.html; (4) dùng ảnh images/sun.png làm liên kết sang thong_tin.html.',
      starterCode: '<p><a href="">Sách điện tử</a></p>\n<p><a href="">Xem thông tin</a></p>\n<p><a href="">Ôn tập</a></p>\n<p><img src="images/sun.png" alt="Mặt trời"></p>',
      solutionCode: '<p><a href="https://hanhtrangso.nxbgd.vn">Sách điện tử</a></p>\n<p><a href="../thong_tin.html">Xem thông tin</a></p>\n<p><a href="bai_tap/on_tap/bai_tap_on_tap.html">Ôn tập</a></p>\n<p><a href="thong_tin.html"><img src="images/sun.png" alt="Mặt trời" width="90"></a></p>',
      hints: [
        'Liên kết ngoài phải có đủ giao thức https://.',
        'Lùi lên một cấp thư mục cha dùng ../thong_tin.html.',
        'Đặt thẻ <img src="images/sun.png"> nằm bên trong cặp <a href="thong_tin.html">...</a>.'
      ],
      criteria: [
        {
          id: 'ext-link',
          label: 'Có liên kết tuyệt đối tới https://hanhtrangso.nxbgd.vn',
          check: function (doc) {
            var links = doc.querySelectorAll('a');
            for (var i = 0; i < links.length; i++) {
              var href = (links[i].getAttribute('href') || '').trim().toLowerCase();
              if (href === 'https://hanhtrangso.nxbgd.vn' || href === 'https://hanhtrangso.nxbgd.vn/') return true;
            }
            return false;
          }
        },
        {
          id: 'rel-up',
          label: 'Có đường dẫn tương đối quay lên một cấp ../thong_tin.html',
          check: function (doc) {
            var links = doc.querySelectorAll('a');
            for (var i = 0; i < links.length; i++) {
              if (hasAttrVal(links[i], 'href', '../thong_tin.html')) return true;
            }
            return false;
          }
        },
        {
          id: 'rel-down',
          label: 'Có đường dẫn tương đối vào thư mục con bai_tap/on_tap/bai_tap_on_tap.html',
          check: function (doc) {
            var links = doc.querySelectorAll('a');
            for (var i = 0; i < links.length; i++) {
              if (hasAttrVal(links[i], 'href', 'bai_tap/on_tap/bai_tap_on_tap.html')) return true;
            }
            return false;
          }
        },
        {
          id: 'img-link',
          label: 'Có thẻ <img> đặt trong <a href="thong_tin.html"> dùng ảnh images/sun.png',
          check: function (doc) {
            var imgs = doc.querySelectorAll('a img');
            for (var i = 0; i < imgs.length; i++) {
              var parentA = findAncestorTag(imgs[i], 'a');
              if (parentA && hasAttrVal(parentA, 'href', 'thong_tin.html') && hasAttrVal(imgs[i], 'src', 'images/sun.png')) {
                return true;
              }
            }
            return false;
          }
        }
      ]
    },
    {
      id: 'lab-10-2',
      lessonId: 'bai-10',
      code: '10.2',
      title: 'Liên kết tới vị trí trong cùng trang (#id)',
      description: 'Tạo một liên kết ở đầu trang chuyển nhanh tới bảng lịch Câu lạc bộ Thể thao bên dưới: gắn thuộc tính id="CLBTT" cho thẻ <table> và tạo liên kết <a href="#CLBTT">Xem lịch</a>.',
      starterCode: '<p><a href="">Xem lịch</a></p>\n<div style="height:220px">Nội dung giới thiệu...</div>\n<table border="1">\n  <tr><th>CLB</th><th>Lịch họp</th></tr>\n  <tr><td>Thể thao</td><td>Thứ 7</td></tr>\n</table>',
      solutionCode: '<p><a href="#CLBTT">Xem lịch</a></p>\n<div style="height:220px">Nội dung giới thiệu...</div>\n<table id="CLBTT" border="1">\n  <tr><th>CLB</th><th>Lịch họp</th></tr>\n  <tr><td>Thể thao</td><td>Thứ 7</td></tr>\n</table>',
      hints: [
        'Ở phần tử đích <table> chỉ ghi id="CLBTT" (không thêm dấu #).',
        'Ở thẻ liên kết <a> phải thêm dấu # trước tên mã định danh: href="#CLBTT".'
      ],
      criteria: [
        {
          id: 'target-id',
          label: 'Thẻ <table> có thuộc tính id="CLBTT"',
          check: function (doc) {
            var tbl = doc.querySelector('table');
            return Boolean(tbl && tbl.getAttribute('id') === 'CLBTT');
          }
        },
        {
          id: 'anchor-href',
          label: 'Có thẻ <a href="#CLBTT"> trỏ đúng mã định danh trên',
          check: function (doc) {
            var links = doc.querySelectorAll('a');
            for (var i = 0; i < links.length; i++) {
              if ((links[i].getAttribute('href') || '').trim() === '#CLBTT') return true;
            }
            return false;
          }
        }
      ]
    },
    {
      id: 'lab-11-1',
      lessonId: 'bai-11',
      code: '11.1',
      title: 'Chèn ảnh giữ tỉ lệ, video và âm thanh',
      description: 'Thực hiện đủ 3 yêu cầu: (1) chèn ảnh images/1.png có văn bản thay thế alt="Chiếc lá" và chỉ đặt width="600" (không đặt height để giữ tỉ lệ 600x375); (2) chèn video movie.mp4 kích thước 320x240 có thanh controls và poster="images/bia.jpg"; (3) chèn âm thanh quocca.mp3 có nút controls.',
      starterCode: '<img src="images/1.png">\n<br>\n<video src="movie.mp4"></video>\n<br>\n<audio src="quocca.mp3"></audio>',
      solutionCode: '<img src="images/1.png" alt="Chiếc lá" width="600">\n<br>\n<video src="movie.mp4" width="320" height="240" controls poster="images/bia.jpg"></video>\n<br>\n<audio src="quocca.mp3" controls></audio>',
      hints: [
        'Để ảnh tự tính chiều cao theo tỉ lệ gốc, chỉ khai báo width="600" và KHÔNG khai báo height.',
        'Thẻ <video> thêm width="320" height="240" controls poster="images/bia.jpg".',
        'Thẻ <audio> chỉ cần src="quocca.mp3" và controls (không có width/height).'
      ],
      criteria: [
        {
          id: 'img-ratio',
          label: 'Thẻ <img> có src="images/1.png", có alt, đặt width="600" và không đặt height',
          check: function (doc) {
            var imgs = doc.querySelectorAll('img');
            for (var i = 0; i < imgs.length; i++) {
              var img = imgs[i];
              var st = parseInlineStyle(img.getAttribute('style'));
              if (
                hasAttrVal(img, 'src', 'images/1.png') &&
                normText(img.getAttribute('alt')).length > 0 &&
                hasAttrVal(img, 'width', '600') &&
                !img.hasAttribute('height') &&
                !st.height
              ) return true;
            }
            return false;
          }
        },
        {
          id: 'video-tag',
          label: 'Thẻ <video> chèn movie.mp4 có width="320", height="240", controls và poster',
          check: function (doc) {
            var videos = doc.querySelectorAll('video');
            for (var i = 0; i < videos.length; i++) {
              var v = videos[i];
              if (
                hasMatchingSource(v, 'movie.mp4') &&
                hasAttrVal(v, 'width', '320') &&
                hasAttrVal(v, 'height', '240') &&
                v.hasAttribute('controls') &&
                normText(v.getAttribute('poster')).length > 0
              ) return true;
            }
            return false;
          }
        },
        {
          id: 'audio-tag',
          label: 'Thẻ <audio> chèn quocca.mp3 có controls và không dùng width/height',
          check: function (doc) {
            var audios = doc.querySelectorAll('audio');
            for (var i = 0; i < audios.length; i++) {
              var a = audios[i];
              if (hasMatchingSource(a, 'quocca.mp3') && a.hasAttribute('controls') && !a.hasAttribute('width') && !a.hasAttribute('height')) {
                return true;
              }
            }
            return false;
          }
        }
      ]
    },
    {
      id: 'lab-11-2',
      lessonId: 'bai-11',
      code: '11.2',
      title: 'Khung nội tuyến iframe kết hợp liên kết target',
      description: 'Tạo một khung nội tuyến <iframe> hiển thị ban đầu trang bando.html với width="80%", height="240" và name="khung_clb". Phía trên khung, tạo một liên kết <a href="the_thao.html" target="khung_clb">Câu lạc bộ Thể thao</a> để khi nháy vào sẽ mở trang the_thao.html ngay trong khung đó.',
      starterCode: '<p><a href="the_thao.html">Câu lạc bộ Thể thao</a></p>\n<iframe src="bando.html"></iframe>',
      solutionCode: '<p><a href="the_thao.html" target="khung_clb">Câu lạc bộ Thể thao</a></p>\n<iframe id="khung_clb" name="khung_clb" src="bando.html" width="80%" height="240"></iframe>',
      hints: [
        'Khung <iframe> dùng thuộc tính src="bando.html" (không dùng href), thêm width="80%" height="240" name="khung_clb".',
        'Ở thẻ <a> thêm thuộc tính target="khung_clb" trùng khớp với name của <iframe>.'
      ],
      criteria: [
        {
          id: 'iframe-src-size',
          label: 'Có <iframe src="bando.html" width="80%" height="240">',
          check: function (doc) {
            var frames = doc.querySelectorAll('iframe');
            for (var i = 0; i < frames.length; i++) {
              var f = frames[i];
              if (hasAttrVal(f, 'src', 'bando.html') && hasAttrVal(f, 'width', '80%') && hasAttrVal(f, 'height', '240')) {
                return true;
              }
            }
            return false;
          }
        },
        {
          id: 'iframe-target',
          label: '<iframe> có thuộc tính name và thẻ <a href="the_thao.html"> có target trùng khớp',
          check: function (doc) {
            var frames = doc.querySelectorAll('iframe');
            var links = doc.querySelectorAll('a');
            for (var fi = 0; fi < frames.length; fi++) {
              var name = (frames[fi].getAttribute('name') || '').trim();
              if (!name) continue;
              for (var i = 0; i < links.length; i++) {
                if (hasAttrVal(links[i], 'href', 'the_thao.html') && (links[i].getAttribute('target') || '').trim() === name) {
                  return true;
                }
              }
            }
            return false;
          }
        }
      ]
    },
    {
      id: 'lab-9-3',
      lessonId: 'bai-9',
      code: '9.3',
      title: 'Bảng tổng hợp cuối kì 1 có rowspan & colspan',
      description: 'Xây dựng bảng tổng hợp điểm cuối kì 1 có: thẻ <caption> nằm trong <table>, đường viền (border="1" hoặc style="border:..."), sử dụng <thead> và <tbody>, có ít nhất 1 ô tiêu đề <th> dùng rowspan="2" và 1 ô tiêu đề <th> dùng colspan="2" (hoặc lớn hơn), cùng ít nhất 1 hàng dữ liệu <td> trong <tbody>.',
      starterCode: '<table border="1" style="width:90%;border-collapse:collapse">\n  <tr>\n    <th>Tổ</th>\n    <th>Tin học</th>\n    <th>Toán</th>\n  </tr>\n  <tr>\n    <td>Tổ 1</td>\n    <td>9.0</td>\n    <td>8.5</td>\n  </tr>\n</table>',
      solutionCode: '<table border="1" style="width:90%;border-collapse:collapse">\n  <caption>Tổng hợp điểm cuối kì 1</caption>\n  <thead>\n    <tr>\n      <th rowspan="2">Tổ</th>\n      <th colspan="2">Điểm trung bình</th>\n    </tr>\n    <tr>\n      <th>Tin học</th>\n      <th>Toán</th>\n    </tr>\n  </thead>\n  <tbody>\n    <tr>\n      <td>Tổ 1</td>\n      <td>9.0</td>\n      <td>8.5</td>\n    </tr>\n  </tbody>\n</table>',
      hints: [
        'Thêm thẻ <caption>Tổng hợp điểm cuối kì 1</caption> ngay sau thẻ mở <table>.',
        'Bọc các hàng tiêu đề trong <thead>...</thead> và các hàng dữ liệu trong <tbody>...</tbody>.',
        'Hàng 1 dùng <th rowspan="2">Tổ</th> và <th colspan="2">Điểm trung bình</th>; hàng 2 chỉ còn 2 ô <th>Tin học</th> và <th>Toán</th>.'
      ],
      criteria: [
        {
          id: 'table-caption',
          label: 'Có <caption> có nội dung nằm bên trong <table>',
          check: function (doc) {
            var cap = doc.querySelector('table > caption');
            return Boolean(cap && normText(cap.textContent).length > 0);
          }
        },
        {
          id: 'table-sections',
          label: 'Bảng có đủ <thead>, <tbody> và ít nhất 1 ô dữ liệu <td>',
          check: function (doc) {
            return Boolean(doc.querySelector('table thead') && doc.querySelector('table tbody td'));
          }
        },
        {
          id: 'table-rowspan-colspan',
          label: 'Có ô <th> dùng rowspan="2" và ô <th> dùng colspan >= 2',
          check: function (doc) {
            var ths = doc.querySelectorAll('table th');
            var hasRow = false;
            var hasCol = false;
            for (var i = 0; i < ths.length; i++) {
              var rs = parseInt(ths[i].getAttribute('rowspan') || '0', 10);
              var cs = parseInt(ths[i].getAttribute('colspan') || '0', 10);
              if (rs >= 2) hasRow = true;
              if (cs >= 2) hasCol = true;
            }
            return hasRow && hasCol;
          }
        }
      ]
    },
    {
      id: 'lab-11-3',
      lessonId: 'bai-11',
      code: '11.3',
      title: 'Trang mini tổng hợp Cuối kì 1',
      description: 'Tạo một trang giới thiệu CLB hoàn chỉnh kết hợp kiến thức Bài 8–11: (1) tiêu đề <h1> có thuộc tính style chứa color hoặc text-align; (2) ảnh <img src="images/sun.png" width="100"> có alt (không đặt height để giữ tỉ lệ); (3) danh sách điều hướng gồm ít nhất 2 liên kết <a> mở vào cùng một khung <iframe> qua thuộc tính target trùng với name của iframe.',
      starterCode: '<h1>Câu lạc bộ Tin học</h1>\n<img src="images/sun.png">\n<p>\n  <a href="bando.html">Sơ đồ trường</a> |\n  <a href="CLB.html">Danh sách CLB</a>\n</p>\n<iframe src="bando.html"></iframe>',
      solutionCode: '<h1 style="color:#1d4ed8;text-align:center">Câu lạc bộ Tin học</h1>\n<p style="text-align:center"><img src="images/sun.png" alt="Logo CLB" width="100"></p>\n<p style="text-align:center">\n  <a href="bando.html" target="xem_trang">Sơ đồ trường</a> |\n  <a href="CLB.html" target="xem_trang">Danh sách CLB</a>\n</p>\n<iframe name="xem_trang" src="bando.html" width="100%" height="240"></iframe>',
      hints: [
        'Thêm style="color:#1d4ed8;text-align:center" vào thẻ <h1>.',
        'Ở thẻ <img> thêm alt="..." và width="100" (bỏ height để trình duyệt tự giữ tỉ lệ ảnh).',
        'Đặt name="xem_trang" cho <iframe> và target="xem_trang" cho cả 2 thẻ <a>.'
      ],
      criteria: [
        {
          id: 'mini-h1-style',
          label: 'Thẻ <h1> có thuộc tính style định dạng color hoặc text-align',
          check: function (doc) {
            var h1 = doc.querySelector('h1');
            if (!h1) return false;
            var st = parseInlineStyle(h1.getAttribute('style'));
            return Boolean(st.color || st['text-align']);
          }
        },
        {
          id: 'mini-img',
          label: 'Có <img src="images/sun.png"> có alt, đặt width và không đặt height',
          check: function (doc) {
            var imgs = doc.querySelectorAll('img');
            for (var i = 0; i < imgs.length; i++) {
              var im = imgs[i];
              var st = parseInlineStyle(im.getAttribute('style'));
              if (
                hasAttrVal(im, 'src', 'images/sun.png') &&
                normText(im.getAttribute('alt')).length > 0 &&
                im.hasAttribute('width') &&
                !im.hasAttribute('height') &&
                !st.height
              ) return true;
            }
            return false;
          }
        },
        {
          id: 'mini-iframe-nav',
          label: 'Ít nhất 2 thẻ <a> có target trùng khớp với name của <iframe>',
          check: function (doc) {
            var frames = doc.querySelectorAll('iframe');
            var links = doc.querySelectorAll('a');
            for (var fi = 0; fi < frames.length; fi++) {
              var fname = (frames[fi].getAttribute('name') || '').trim();
              if (!fname) continue;
              var matched = 0;
              for (var li = 0; li < links.length; li++) {
                if ((links[li].getAttribute('target') || '').trim() === fname && normText(links[li].getAttribute('href')).length > 0) {
                  matched++;
                }
              }
              if (matched >= 2) return true;
            }
            return false;
          }
        }
      ]
    }
  ];

  window.OnTin.buildPreviewHtml = buildPreviewHtml;
  window.OnTin.gradeLab = gradeLab;
})();
