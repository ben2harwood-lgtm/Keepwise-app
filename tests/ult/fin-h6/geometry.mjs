// Read actual app geometry; never change sizing, hide content or suppress failure.
export async function geometry(page, mode) {
  const measured = await page.evaluate(() => {
    const feature = document.querySelector('nav[aria-label="On this page"]')?.parentElement;
    if (!feature) throw new Error("H6 feature boundary missing");
    const path = el => {
      const parts = [];
      for (let node = el; node && parts.length < 6; node = node.parentElement || node.getRootNode().host) {
        parts.unshift(node.tagName.toLowerCase() + (node.id ? `#${node.id}` : "") + [...node.classList].slice(0, 3).map(c => `.${c}`).join(""));
      }
      return parts.join(" > ");
    };
    const describe = el => {
      const r = el.getBoundingClientRect();
      const css = getComputedStyle(el);
      return { selector: path(el), inH6: feature.contains(el), left: r.left, right: r.right, width: r.width,
        clientWidth: el.clientWidth, scrollWidth: el.scrollWidth,
        css: { width: css.width, minWidth: css.minWidth, maxWidth: css.maxWidth, display: css.display,
          position: css.position, boxSizing: css.boxSizing, zoom: css.zoom, whiteSpace: css.whiteSpace,
          overflowX: css.overflowX, paddingLeft: css.paddingLeft, paddingRight: css.paddingRight } };
    };
    const all = [];
    const collect = root => {
      for (const el of root.querySelectorAll("*")) {
        if (el.getClientRects().length) all.push(el);
        if (el.shadowRoot) collect(el.shadowRoot);
      }
    };
    collect(document);
    const fr = feature.getBoundingClientRect();
    const outsideViewport = all.filter(el => {
      const r = el.getBoundingClientRect();
      return r.right > innerWidth || r.left < 0;
    });
    const outsideFeature = all.filter(el => feature.contains(el) && el !== feature && (() => {
      const r = el.getBoundingClientRect();
      return r.right > fr.right || r.left < fr.left;
    })());
    return { viewport: innerWidth, document: document.documentElement.scrollWidth, dpr: devicePixelRatio,
      feature: describe(feature),
      // Leaf candidates precede overflowing ancestors, for concrete attribution.
      outsideViewport: outsideViewport.sort((a, b) => a.children.length - b.children.length).map(describe),
      outsideFeature: outsideFeature.map(describe) };
  });
  console.log(JSON.stringify({ mode, geometry: measured }));
  return measured;
}
