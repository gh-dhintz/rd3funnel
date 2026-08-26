HTMLWidgets.widget({

  name: 'rd3funnel',

  type: 'output',

  factory: function(el, width, height) {

    var lastX = null;

    return {

      renderValue: function(x) {
        lastX = x;
        var funnel = d3.cohortFunnel(x);
        d3.select(el).call(funnel);
      },

      // The SVG carries a viewBox and preserveAspectRatio, so it rescales
      // itself with the container. Re-render only so the tooltip layer and any
      // wrapped text re-measure against the new box.
      resize: function(width, height) {
        if (lastX) {
          var funnel = d3.cohortFunnel(lastX);
          d3.select(el).call(funnel);
        }
      }

    };
  }
});
