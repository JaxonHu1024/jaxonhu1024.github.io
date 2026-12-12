# Third-Party Notices

## Aceternity UI — Existing component adaptations

The site includes the following pre-existing component adaptations. Their upstream provenance is recorded here.

### Tracing Beam

- Official source: https://ui.aceternity.com/components/tracing-beam
- Local implementation: `app/components/SiteTracingBeam.tsx`
- Upstream version: not recorded in the pre-existing adaptation
- Local modifications: dependency-free SVG rendering, requestAnimationFrame-coalesced scrolling, idle shutdown, page-hidden pausing, and reduced-motion behavior.

- Licence reviewed: https://ui.aceternity.com/licence on 2026-08-11
- Status: the public-source redistribution permission for these pre-existing adaptations remains unresolved and requires confirmation from Aceternity UI.

## Flight atlas

`public/assets/atlas-surface.webp` combines the relief, light and water layers from
[three.js planet textures](https://github.com/mrdoob/three.js/tree/dev/examples/textures/planets)
(`earth_normal_2048.jpg`, `earth_lights_2048.png`, `earth_specular_2048.jpg`).
The navigation, plane and route controls use [Tabler Icons](https://github.com/tabler/tabler-icons).

### Terrain

`public/assets/atlas-relief.webp` is an offline, reprojected, smoothed and
shaded derivative of [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/).
The source tiles use the Terrarium format. See the [terrain source credits](https://github.com/tilezen/joerd/blob/master/docs/attribution.md).

- GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey.
- Global ETOPO1 terrain data courtesy of the U.S. National Oceanic and Atmospheric Administration.
- Australia terrain data © Commonwealth of Australia (Geoscience Australia) 2017.
- European terrain data produced using Copernicus data and information funded by the European Union, EU-DEM layers.
- Austria terrain data © offene Daten Österreichs, Digitales Geländemodell Österreich.
- Norway terrain data © Kartverket. United Kingdom terrain data © Environment Agency copyright and/or database right 2015.
- New Zealand terrain data Copyright 2011 Crown copyright (c) Land Information New Zealand and the New Zealand Government (All rights reserved).

### three.js and Tabler Icons

The MIT License

Copyright © 2010-2026 three.js authors

Copyright (c) 2020-2026 Paweł Kuna

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
