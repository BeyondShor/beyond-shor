#!/usr/bin/env python3
"""Build the self-contained ShorSight inventory page that /cbom embeds.

Produces ONE static HTML file with the scan result baked in: no server, no fetch; only
its two fonts are separate files. It is ShorSight's own UI, reduced to the inventory.

    python shorsight/build_inventory.py frontend/public/cbom.json \
        -o frontend/public/shorsight/inventory.html

Run it with the interpreter ShorSight is installed into (pipx:
~/.local/share/pipx/venvs/shorsight/bin/python), and AFTER scripts/sign-cbom.mjs, so
the page shows exactly the bytes the ML-DSA-65 signature covers.

The page is read-only by construction: report mode activates as soon as a CBOM is
embedded, which hides the load/scan/export controls, and the governance editor is
gated on the local server being present (window.__SERVE__), which it never is here.
"""
from __future__ import annotations

import argparse
import base64
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

# the shipped UI, taken from the installed package so the page tracks the tool
try:
    from importlib import resources
    INDEX = resources.files("shorsight.inventory").joinpath("static/index.html")
    TEMPLATE = INDEX.read_text("utf-8")
except Exception as exc:                                  # noqa: BLE001
    sys.exit(f"cannot read ShorSight's UI template ({exc}); is shorsight installed?")

TABS = ("const TABS = [['inventory','Inventory']];\n"
        "// beyond-shor.eu: the governance tabs are dropped — this page is a showcase of a scan\n"
        "// result, not the working tool.\n")

# beyond-shor.eu only: the glue for living inside the /cbom iframe. Standalone (opened
# directly) the page behaves exactly like ShorSight's UI.
EMBED = """<style>
  /* framed: the iframe grows with the content, so the page has nothing to scroll and
     min-height:100vh would pin the frame at its tallest height forever */
  html.embedded{overflow:hidden;scrollbar-gutter:auto}
  html.embedded body{min-height:0}
  /* the site around the frame already has a header, a footer and a theme switch */
  html.embedded header,html.embedded footer{display:none}
  html.embedded main{padding:4px 0 0;max-width:none}
  /* a tab bar with a single tab says nothing */
  #tabs{display:none}
</style>
<script>
(function(){
  var frame=null; try{frame=window.frameElement}catch(e){}
  if(!frame) return;
  document.documentElement.classList.add('embedded');
  var host=window.parent, queued=false;

  // same light or dark mode as the site, also when the visitor switches it
  var here=document.documentElement, there=host.document.documentElement;
  function theme(){ here.dataset.theme=there.dataset.theme==='dark'?'dark':'light'; }
  theme(); new MutationObserver(theme).observe(there,{attributes:true,attributeFilter:['data-theme']});

  function fit(){ frame.style.height=document.body.scrollHeight+'px'; }

  // position:fixed is relative to the iframe, which is as tall as the whole report —
  // pin the detail drawer to the slice of the frame that is actually on screen,
  // below the site's sticky header
  function pin(){
    queued=false;
    var d=document.getElementById('detail'); if(!d) return;
    var r=frame.getBoundingClientRect(), hdr=host.document.querySelector('header');
    var inset=hdr?hdr.getBoundingClientRect().bottom:0;
    var top=Math.max(0,inset-r.top), bottom=Math.min(r.height,host.innerHeight-r.top);
    d.style.top=top+'px'; d.style.height=Math.max(0,bottom-top)+'px';
  }
  function queue(){ if(!queued){ queued=true; requestAnimationFrame(pin); } }

  document.addEventListener('DOMContentLoaded',function(){
    new ResizeObserver(function(){ fit(); queue(); }).observe(document.body);
    host.addEventListener('scroll',queue,{passive:true});
    host.addEventListener('resize',queue);
    fit(); pin();
  });
})();
</script>
"""


def embed(html: str, element_id: str, payload) -> str:
    """Replace the JSON payload of one <script type=application/json> island."""
    pattern = re.compile(rf'(<script id="{element_id}" type="application/json">).*?(</script>)',
                         re.S)
    # </script> inside a string literal would end the island early
    blob = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    html, n = pattern.subn(lambda m: m.group(1) + blob + m.group(2), html, count=1)
    if n != 1:
        sys.exit(f"could not find the '{element_id}' island in the template")
    return html


def fonts_to_files(html: str, folder: Path) -> str:
    """Write the fonts the template embeds as data: URLs to files next to the page.

    The site's Content-Security-Policy allows fonts from its own origin only, and
    loosening it for one page would be the wrong trade."""
    folder.mkdir(parents=True, exist_ok=True)

    def one(m: re.Match) -> str:
        name = m.group(1).lower().replace(" ", "-") + ".woff2"
        (folder / name).write_bytes(base64.b64decode(m.group(3)))
        return f"{m.group(0)[:m.start(2) - m.start(0)]}url(/shorsight/fonts/{name})"

    html, n = re.subn(r"@font-face\{font-family:'([^']+)'[^}]*?(url\(data:font/woff2;base64,([^)]+)\))",
                      one, html)
    if not n:
        sys.exit("could not find the embedded fonts in the template")
    return html


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("cbom", type=Path, nargs="?", default=ROOT / "frontend/public/cbom.json")
    ap.add_argument("-o", "--output", type=Path,
                    default=ROOT / "frontend/public/shorsight/inventory.html")
    ap.add_argument("--title", default="Crypto inventory, beyond-shor.eu")
    args = ap.parse_args()

    cbom = json.loads(args.cbom.read_text("utf-8"))
    html = TEMPLATE

    # 1) the inventory only
    html, n = re.subn(r"const TABS = \[.*?\];\n", TABS, html, count=1, flags=re.S)
    if n != 1:
        sys.exit("could not find the TABS declaration in the template")
    # 'howto' is in ALWAYS_TABS, which would re-add the tab that was just removed
    html, n = re.subn(r"const ALWAYS_TABS = new Set\(\[[^\]]*\]\);",
                      "const ALWAYS_TABS = new Set(['inventory']);", html, count=1)
    if n != 1:
        sys.exit("could not find ALWAYS_TABS in the template")

    # 2) the data. Without a governance result ShorSight shows no risk or compliance tab.
    html = embed(html, "cbom-data", cbom)

    html = re.sub(r"<title>.*?</title>", f"<title>{args.title}</title>", html, count=1, flags=re.S)
    html = html.replace("</head>", EMBED + "</head>", 1)

    args.output.parent.mkdir(parents=True, exist_ok=True)
    html = fonts_to_files(html, args.output.parent / "fonts")
    args.output.write_text(html, encoding="utf-8")
    kb = len(html.encode()) / 1024
    print(f"wrote {args.output} ({kb:.0f} KiB)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
