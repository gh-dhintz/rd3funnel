#' PowerPoint-style cohort attrition funnel in D3
#'
#' Renders a cohort funnel as interactive SVG using D3.js v5: pale rounded
#' label panels down the left, tapering trapezoid tiers on the right, values
#' reversed out in white. Panels are drawn in a background layer beneath every
#' band, so they can extend under the funnel without covering it. Built as a drop-in replacement for a statically
#' rendered funnel image, so the SVG carries a \code{viewBox} and scales with
#' its container rather than needing a fixed pixel size.
#'
#' All tiers are slices of a single straight-sided cone, so each tier's bottom
#' width is the next tier's top width and the slanted edges line up across the
#' whole chart. That is what makes it read as one funnel instead of a stack of
#' separate trapezoids.
#'
#' @import htmlwidgets
#'
#' @param data A data frame or list of records describing the funnel, ordered
#'   top to bottom (widest first). Recognised fields:
#'   \describe{
#'     \item{\code{label}}{Text for the left-hand panel. \code{"\\n"} starts a
#'       new line.}
#'     \item{\code{value}}{Numeric patient count. Used for the default value
#'       text, the tooltip percentages, and the band widths when
#'       \code{width_mode = "proportional"}.}
#'     \item{\code{value_label}}{Optional. Text drawn inside the band, replacing
#'       the generated \code{"50,000\\n(100\%)"}. Supply this when the wording
#'       is not a plain percentage of the top tier -- e.g. a rate computed
#'       against some other denominator.}
#'     \item{\code{color}}{Optional per-tier fill, overriding \code{colors}.}
#'   }
#' @param colors Character vector of tier fills, applied top to bottom and
#'   recycled if short. Defaults to a five-step charcoal-to-grey ramp.
#' @param width_mode \code{"taper"} (default) gives every tier the same slant,
#'   which is the slide-deck look. \code{"proportional"} scales each band's
#'   width by its value, which is more honest but collapses small tiers to
#'   slivers -- with a 30:1 top-to-bottom ratio the last band is a sliver.
#' @param tooltips Logical. Show a hover tooltip with the count, the share of
#'   the top tier, and the share of the previous tier. Default \code{TRUE}.
#'   This is the main thing a live chart offers over a flat image.
#' @param opts Named list of layout and typography overrides, all optional.
#'   Fractions are of the virtual canvas, so they hold at any rendered size.
#'   \describe{
#'     \item{\code{aspect}}{Width:height of the whole chart (default
#'       \code{2.059}, matching the image this replaces).}
#'     \item{\code{panel_width}, \code{panel_x}}{Right and left edge of the
#'       label panels as fractions of width. \code{panel_width} defaults to
#'       \code{center_x}, so each panel runs under its band as far as the
#'       funnel's midline and reappears from behind the cone as it narrows.
#'       Set it below the funnel's left edge to get separated panels instead.
#'       \code{panel_x} defaults to \code{0.014}.}
#'     \item{\code{center_x}}{Funnel centre line (default \code{0.6124}).}
#'     \item{\code{top_width}, \code{bottom_width}}{Cone width at the very top
#'       and very bottom (default \code{0.7264}, \code{0.2051}).}
#'     \item{\code{tier_gap}, \code{pad_top}, \code{pad_bottom}}{Vertical gap
#'       between tiers and outer padding, as fractions of height.}
#'     \item{\code{corner_radius}}{Label panel corner radius (default 14).}
#'     \item{\code{panel_fill}, \code{panel_text_color},
#'       \code{value_text_color}, \code{bg_color}}{Colours.}
#'     \item{\code{font_family}, \code{label_font_size}, \code{value_font_size},
#'       \code{label_font_weight}, \code{value_font_weight},
#'       \code{line_height}, \code{label_pad}}{Typography.}
#'   }
#' @param width,height Widget width and height as a CSS unit or pixel count.
#'   \code{NULL} (default) fills the container; because the SVG is
#'   \code{viewBox}-scaled, leaving \code{height = NULL} and letting the aspect
#'   ratio set the height is usually what you want in Shiny.
#' @param elementId Optional fixed HTML element id.
#'
#' @return An \code{htmlwidget}.
#'
#' @examples
#' funnel <- data.frame(
#'   label = c(
#'     "All screened participants",
#'     "Met eligibility criteria",
#'     "Completed baseline assessment\nand consented",
#'     "Received study intervention",
#'     "Completed follow-up"
#'   ),
#'   value = c(50000, 32000, 18500, 7400, 2100),
#'   stringsAsFactors = FALSE
#' )
#' rd3funnel(funnel)
#'
#' # Override a tier's wording when its percentage is against something other
#' # than the top of the funnel -- the generated text would otherwise be wrong.
#' funnel$value_label <- c(
#'   "50,000\n(100%)", "32,000\n(64%)", "18,500\n(37%)", "7,400\n(15%)",
#'   "2,100\n(28% of those\nwho received it)"
#' )
#' rd3funnel(funnel)
#'
#' @export
rd3funnel <- function(data,
                      colors     = NULL,
                      width_mode = c("taper", "proportional"),
                      tooltips   = TRUE,
                      opts       = list(),
                      width      = NULL,
                      height     = NULL,
                      elementId  = NULL) {

  width_mode <- match.arg(width_mode)

  records <- as_funnel_records(data)
  if (!length(records)) stop("`data` produced no funnel tiers.", call. = FALSE)

  if (!is.null(colors)) opts$colors <- as.list(colors)
  opts$width_mode <- width_mode
  opts$tooltips   <- isTRUE(tooltips)

  x <- list(
    data    = records,
    options = opts
  )

  htmlwidgets::createWidget(
    name      = "rd3funnel",
    x,
    width     = width,
    height    = height,
    package   = "rd3funnel",
    elementId = elementId,
    sizingPolicy = htmlwidgets::sizingPolicy(
      defaultWidth  = "100%",
      defaultHeight = "auto",
      padding       = 0,
      browser.fill  = FALSE,
      knitr.figure  = FALSE
    )
  )
}

# Normalise a data frame or list of records into the list-of-lists the JS
# renderer expects. Kept separate so the validation errors name the field the
# caller actually got wrong -- a silently dropped `value` column would show up
# as an all-zero funnel, which is much harder to diagnose than a stop().
as_funnel_records <- function(data) {

  if (is.data.frame(data)) {
    if (!"label" %in% names(data)) {
      stop("`data` needs a `label` column; got: ",
           paste(names(data), collapse = ", "), call. = FALSE)
    }
    if (!"value" %in% names(data) && !"value_label" %in% names(data)) {
      stop("`data` needs a `value` column (or `value_label` if you are ",
           "supplying the text yourself).", call. = FALSE)
    }
    keep <- intersect(c("label", "value", "value_label", "color", "value_color"),
                      names(data))
    data <- data[, keep, drop = FALSE]
    return(lapply(seq_len(nrow(data)), function(i) {
      rec <- lapply(data[i, , drop = FALSE], function(v) {
        v <- v[[1]]
        if (is.factor(v)) as.character(v) else v
      })
      rec[!vapply(rec, function(v) length(v) == 0 || is.na(v[1]), logical(1))]
    }))
  }

  if (is.list(data)) return(unname(data))

  stop("`data` must be a data frame or a list of tier records; got ",
       class(data)[1], ".", call. = FALSE)
}

#' Shiny bindings for rd3funnel
#'
#' Output and render functions for using \code{rd3funnel} in Shiny apps and
#' interactive R Markdown documents.
#'
#' @param outputId Output variable to read from.
#' @param width,height Must be a valid CSS unit (like \code{'100\%'},
#'   \code{'400px'}, \code{'auto'}) or a number, coerced to a string with
#'   \code{'px'} appended. \code{height = 'auto'} lets the widget's aspect
#'   ratio decide, which is what you want when replacing a fluid \code{<img>}.
#' @param expr An expression that generates an \code{rd3funnel} widget.
#' @param env The environment in which to evaluate \code{expr}.
#' @param quoted Is \code{expr} already quoted (with \code{quote()})?
#'
#' @name rd3funnel-shiny
#'
#' @export
rd3funnelOutput <- function(outputId, width = "100%", height = "auto") {
  htmlwidgets::shinyWidgetOutput(outputId, "rd3funnel", width, height,
                                 package = "rd3funnel")
}

#' @rdname rd3funnel-shiny
#' @export
renderRd3funnel <- function(expr, env = parent.frame(), quoted = FALSE) {
  if (!quoted) { expr <- substitute(expr) }
  htmlwidgets::shinyRenderWidget(expr, rd3funnelOutput, env, quoted = TRUE)
}
