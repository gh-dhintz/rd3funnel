# rd3funnel

PowerPoint-style cohort attrition funnels as D3 SVG, wrapped as an R
htmlwidget. Same shape as [`rd3survival`](https://github.com/gh-dhintz/rd3survival):
an R wrapper, a vendored D3 build, and a `d3.*` plugin doing the drawing.

Built to replace statically rendered funnel images — the kind produced offline
by a magick compositing script and committed as a PNG — with a chart that is
drawn in the browser, scales with its container, and carries its numbers in
code rather than in pixels.

## Install

```r
# from a local checkout
install.packages("/path/to/rd3funnel", repos = NULL, type = "source")
```

## Use

```r
library(rd3funnel)

tiers <- data.frame(
  label = c(
    "All screened participants",
    "Met eligibility criteria",
    "Completed baseline assessment\nand consented",
    "Received study intervention",
    "Completed follow-up"
  ),
  value = c(50000, 32000, 18500, 7400, 2100),
  stringsAsFactors = FALSE
)

rd3funnel(tiers)
```

`\n` in a `label` starts a new line. Value text is generated as
`"50,000\n(100%)"` from `value`; supply a `value_label` column to override it,
which you need when a tier's percentage is against something other than the top
of the funnel.

### In Shiny

```r
# ui
rd3funnelOutput("cohort_funnel", width = "100%", height = "auto")

# server
output$cohort_funnel <- renderRd3funnel({
  rd3funnel(tiers)
})
```

`height = "auto"` is deliberate: the SVG carries a `viewBox` and
`preserveAspectRatio`, so it behaves like `<img max-width:100%; height:auto>`
and does not need a pixel height.

## Geometry

Every tier is a slice of one straight-sided cone, so a tier's bottom width is
the next tier's top width and the slanted edges line up down the whole chart.
That is what makes it read as a single funnel rather than a stack of unrelated
trapezoids.

Layout is defined in a virtual 1000-unit-wide space and expressed as fractions,
so it holds at any rendered size. Defaults produce a flat five-tier slide-deck funnel: label panels running
under the cone to its midline, centred on `0.6124`, cone width `0.7264` at the
top narrowing to `0.2051` at the bottom, aspect `2.059`.

`width_mode = "taper"` (default) gives every tier the same slant — the
slide-deck look. `width_mode = "proportional"` scales band width by value, which
is more honest but collapses the small tiers; with a 30:1 top-to-bottom ratio
the last band is a sliver.

## What it adds over a static image

- Numbers live in R, so updating them is a data change, not a re-render plus a
  committed binary.
- Scales cleanly at any width instead of resampling a fixed-resolution raster.
- Hover tooltip per tier: count, share of the top tier, and share of the
  previous tier — the step-to-step attrition that a flat image cannot show.

## Options

See `?rd3funnel`. `opts` covers panel and cone geometry, gaps and padding,
corner radius, colours, and typography. Font-size defaults are the source
image's sizes converted into the virtual space (39px labels / 50px values on a
2306px canvas → 17 / 21.7).

## Licence

MIT.
