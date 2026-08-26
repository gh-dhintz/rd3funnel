/* d3Funnel 0.1 -- PowerPoint-style cohort attrition funnel.
 *
 * Layout, left to right:
 *   [ pale rounded label panel ][ gap ][ tapering trapezoid tier ]
 *
 * The funnel is one straight-sided cone cut into horizontal slices, so every
 * tier's slanted edges lie on the same two lines. That is what makes it read
 * as a single funnel rather than a stack of unrelated trapezoids -- each
 * tier's bottom width is the next tier's top width, gap notwithstanding.
 *
 * Geometry is defined in an abstract 1000 x H coordinate space and shipped to
 * the browser inside an SVG viewBox, so the chart scales with its container
 * the way the <img> it replaces did (max-width:100%; height:auto).
 */
(function () {

  d3.cohortFunnel = function (x) {

    function chart(selection) {
      selection.each(function () {

        var root = d3.select(this);
        root.selectAll('*').remove();

        var tiers = x.data || [];
        var o     = x.options || {};
        if (!tiers.length) return;

        // ---- options -----------------------------------------------------
        var VW          = 1000;                                  // virtual width
        var aspect      = num(o.aspect, 2.059);                  // w:h of the whole chart
        var VH          = VW / aspect;
        var cx          = num(o.center_x, 0.6124) * VW;          // funnel centre line
        // Panels run under the funnel to its centre line by default, so each one
        // disappears behind its band and reappears as the cone narrows. Because
        // the cone is symmetric its horizontal midpoint IS cx, so this is
        // "extend to the middle of the band" expressed once.
        var panelW      = num(o.panel_width, cx / VW) * VW;
        var wTop        = num(o.top_width, 0.7264) * VW;         // funnel width at very top
        var wBottom     = num(o.bottom_width, 0.2051) * VW;      // ... and at very bottom
        var tierGap     = num(o.tier_gap, 0.011) * VH;           // vertical gap between tiers
        var padTop      = num(o.pad_top, 0.038) * VH;
        var padBottom   = num(o.pad_bottom, 0.033) * VH;
        var radius      = num(o.corner_radius, 14);
        var panelFill   = str(o.panel_fill, '#e8ebf0');
        var panelColor  = str(o.panel_text_color, '#111111');
        var valueColor  = str(o.value_text_color, '#ffffff');
        var bg          = str(o.bg_color, 'transparent');
        var font        = str(o.font_family,
                              'Raleway, "Segoe UI", "Helvetica Neue", Arial, sans-serif');
        // Defaults are the source image's sizes converted into this 1000-unit
        // space: the magick funnel used 39px labels / 50px values on a 2306px
        // canvas, i.e. 39/2306*1000 = 16.9 and 50/2306*1000 = 21.7. Setting
        // them by eye instead gave text ~47% too large, which crowded the
        // panels and overflowed the narrow bottom tier.
        var labelSize   = num(o.label_font_size, 17);
        var valueSize   = num(o.value_font_size, 22);
        var labelWeight = str(o.label_font_weight, '500');
        var valueWeight = str(o.value_font_weight, '600');
        var lineH       = num(o.line_height, 1.22);
        var tooltips    = o.tooltips !== false;
        var mode        = str(o.width_mode, 'taper');            // 'taper' | 'proportional'

        var palette = (o.colors && o.colors.length)
          ? o.colors
          : ['#232934', '#343e4e', '#475367', '#9ca2a8', '#c4c7cb'];

        // ---- vertical bands ----------------------------------------------
        var n        = tiers.length;
        var usableH  = VH - padTop - padBottom;
        var tierH    = (usableH - tierGap * (n - 1)) / n;

        // Width of the cone at an absolute y. In 'taper' mode this is a plain
        // linear interpolation, which is what gives the even slide-deck slant.
        // In 'proportional' mode the width encodes the value, which is honest
        // but usually collapses the small tiers to slivers -- hence not default.
        var maxVal = d3.max(tiers, function (d) { return +d.value || 0; }) || 1;
        function coneWidth(y) {
          var t = (y - padTop) / usableH;
          t = Math.max(0, Math.min(1, t));
          return wTop + (wBottom - wTop) * t;
        }
        function widthFor(y, val) {
          if (mode === 'proportional') {
            var frac = (+val || 0) / maxVal;
            return wTop * Math.max(frac, num(o.min_width_frac, 0.06));
          }
          return coneWidth(y);
        }

        // ---- svg ---------------------------------------------------------
        var svg = root.append('svg')
          .attr('class', 'd3-cohort-funnel')
          .attr('viewBox', '0 0 ' + VW + ' ' + VH)
          .attr('preserveAspectRatio', 'xMidYMid meet')
          .attr('width', '100%')
          .attr('height', '100%')
          .style('display', 'block')
          .style('overflow', 'visible');

        if (bg !== 'transparent') {
          svg.append('rect').attr('width', VW).attr('height', VH).attr('fill', bg);
        }

        var tip = tooltips ? makeTip(root) : null;

        // ---- layers ------------------------------------------------------
        // Painted in this order so z-order is structural rather than a
        // per-element concern: every panel sits behind every band, and all text
        // sits above both. Drawing panel-then-band inside one group per tier
        // would put tier i+1's panel above tier i's band, which only looks
        // right while the panels are too narrow to overlap anything.
        var gPanels = svg.append('g').attr('class', 'cf-panels');
        var gBands  = svg.append('g').attr('class', 'cf-bands');
        var gText   = svg.append('g').attr('class', 'cf-texts');

        // ---- tiers -------------------------------------------------------
        tiers.forEach(function (d, i) {

          var yTop = padTop + i * (tierH + tierGap);
          var yBot = yTop + tierH;
          var fill = d.color || palette[i % palette.length];
          var panelX = num(o.panel_x, 0.014) * VW;

          // -- label panel, background layer --
          gPanels.append('rect')
            .attr('class', 'cf-panel')
            .attr('data-tier', i)
            .attr('x', panelX)
            .attr('y', yTop)
            .attr('width', Math.max(0, panelW - panelX))
            .attr('height', tierH)
            .attr('rx', radius)
            .attr('ry', radius)
            .attr('fill', panelFill);

          // -- trapezoid band --
          // No clamp against the panel any more: the band is meant to cover it.
          var wT = widthFor(yTop, d.value);
          var wB = widthFor(yBot, d.value);
          var xL = cx - wT / 2, xR = cx + wT / 2;
          var xL2 = cx - wB / 2, xR2 = cx + wB / 2;

          var band = gBands.append('path')
            .attr('class', 'cf-band')
            .attr('data-tier', i)
            .attr('d', 'M' + xL + ',' + yTop +
                       'L' + xR + ',' + yTop +
                       'L' + xR2 + ',' + yBot +
                       'L' + xL2 + ',' + yBot + 'Z')
            .attr('fill', fill);

          // -- label text, vertically centred, honouring \n --
          drawLines(gText, splitLines(d.label), {
            x: panelX + num(o.label_pad, 22),
            yMid: yTop + tierH / 2,
            anchor: 'start',
            size: labelSize,
            weight: labelWeight,
            color: panelColor,
            font: font,
            lineH: lineH,
            cls: 'cf-label'
          });

          // -- value text, centred on the cone axis --
          drawLines(gText, splitLines(valueText(d, tiers)), {
            x: cx,
            yMid: yTop + tierH / 2,
            anchor: 'middle',
            size: valueSize,
            weight: valueWeight,
            color: d.value_color || valueColor,
            font: font,
            lineH: lineH,
            cls: 'cf-value'
          });

          if (tip) attachTip(band, tip, d, i, tiers, root);
        });

        // ---- helpers -----------------------------------------------------
        function valueText(d, all) {
          if (d.value_label !== undefined && d.value_label !== null) return String(d.value_label);
          var v = +d.value || 0;
          var pct = all.length ? (100 * v / (+all[0].value || 1)) : 100;
          return fmtInt(v) + '\n(' + Math.round(pct) + '%)';
        }
      });
    }

    // ---- small utilities in module scope --------------------------------
    function num(v, dflt) { return (v === undefined || v === null || isNaN(+v)) ? dflt : +v; }
    function str(v, dflt) { return (v === undefined || v === null || v === '') ? dflt : String(v); }
    function fmtInt(v) { return d3.format(',')(Math.round(v)); }
    function splitLines(s) {
      if (s === undefined || s === null) return [''];
      return String(s).split(/\\n|\n|<br\s*\/?>/i);
    }

    function drawLines(g, lines, cfg) {
      var total = lines.length;
      // shift the block up by half its height so it is optically centred
      var y0 = cfg.yMid - ((total - 1) * cfg.size * cfg.lineH) / 2;
      lines.forEach(function (line, k) {
        g.append('text')
          .attr('class', cfg.cls)
          .attr('x', cfg.x)
          .attr('y', y0 + k * cfg.size * cfg.lineH)
          .attr('text-anchor', cfg.anchor)
          .attr('dominant-baseline', 'central')
          .style('font-family', cfg.font)
          .style('font-size', cfg.size + 'px')
          .style('font-weight', cfg.weight)
          .style('fill', cfg.color)
          .style('pointer-events', 'none')
          .text(line);
      });
    }

    function makeTip(root) {
      // one tooltip div per widget, positioned relative to the widget element
      root.style('position', 'relative');
      return root.append('div').attr('class', 'cf-tooltip').style('opacity', 0);
    }

    function attachTip(band, tip, d, i, all, root) {
      var first = +all[0].value || 1;
      var prev  = i > 0 ? (+all[i - 1].value || 1) : null;
      var v     = +d.value || 0;
      var html  = '<div class="cf-tt-title">' +
                    String(d.label).replace(/\\n|\n/g, ' ') + '</div>' +
                  '<div class="cf-tt-row"><span>Patients</span><b>' + fmtInt(v) + '</b></div>' +
                  '<div class="cf-tt-row"><span>of cohort</span><b>' +
                    (100 * v / first).toFixed(1) + '%</b></div>' +
                  (prev !== null
                    ? '<div class="cf-tt-row"><span>of previous step</span><b>' +
                        (100 * v / prev).toFixed(1) + '%</b></div>'
                    : '');

      band.style('cursor', 'default')
        .on('mouseenter', function () {
          band.attr('opacity', 0.86);
          tip.html(html).transition().duration(90).style('opacity', 1);
        })
        .on('mousemove', function () {
          var m = d3.mouse(root.node());
          tip.style('left', (m[0] + 16) + 'px').style('top', (m[1] + 12) + 'px');
        })
        .on('mouseleave', function () {
          band.attr('opacity', 1);
          tip.transition().duration(120).style('opacity', 0);
        });
    }

    return chart;
  };

})();
