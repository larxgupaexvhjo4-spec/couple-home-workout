#!/usr/bin/env python3
"""Build v1.9.6 muscle-50 data + engine from the .work50 batch outputs.

Inputs (not committed): .work50/{regions50,mapping50,menstrual,config-male,config-female}.json
                        .work50/男模型_升级版.html (engine source, lines 644-1365)
Outputs (committed):    www/data/muscle50.js          regions + 682-exercise shares + menstrual 293
                        www/data/muscle50-male.js     lazy-loaded male geometry
                        www/data/muscle50-female.js   lazy-loaded female geometry
                        www/js/muscle50-engine.js     WebGL engine, fatigue red/yellow/green palette

Reconciliation rules (batch A/B naming):
- 半腱肌/半膜肌 both map to region 35 (ham-semi), merged by max, never summed.
- 股薄肌/耻骨肌 is one mapping label for regions 46+47; each region gets share*0.8
  so one exercise does not double-count the same load in fatigue.
- Everything else is 1 label -> 1 region via regions50.mapping50Labels.
Fatigue is left/right merged: shares carry no side; the model is coloured side:0.
"""
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
WORK = ROOT / ".work50"


def load(name):
    return json.loads((WORK / name).read_text(encoding="utf-8"))


def main():
    regions_src = load("regions50.json")["regions"]
    mapping = load("mapping50.json")
    menstrual = load("menstrual.json")

    exercises_txt = (ROOT / "www/data/exercises.js").read_text(encoding="utf-8")
    exercises = json.loads(exercises_txt[len("window.EXERCISES="):].rstrip(";\n"))
    ex_ids = [e["id"] for e in exercises]
    assert len(ex_ids) == 682 and len(set(ex_ids)) == 682, len(ex_ids)
    assert set(mapping) == set(ex_ids), "mapping50 must cover exactly the 682 exercises"

    label_to_regions = {}
    for r in regions_src:
        for lab in r["mapping50Labels"]:
            label_to_regions.setdefault(lab, []).append(r)
    assert len(label_to_regions) == 50, len(label_to_regions)

    # shares: exId -> [[regionId, share], ...] sorted desc
    shares = {}
    for ex_id, entries in mapping.items():
        by_region = {}
        for e in entries:
            targets = label_to_regions[e["muscle"]]
            for r in targets:
                share = e["share"]
                if e["muscle"] == "股薄肌/耻骨肌":
                    share = round(share * 0.8, 3)
                by_region[r["id"]] = max(by_region.get(r["id"], 0), share)
        pairs = sorted(by_region.items(), key=lambda kv: -kv[1])
        assert pairs and pairs[0][1] >= 0.8, (ex_id, pairs[:1])
        assert all(0 < s <= 1 for _, s in pairs)
        shares[ex_id] = [[rid, s] for rid, s in pairs]

    regions = [{
        "id": r["id"], "key": r["appKey"], "name": r["name"], "group": r["group"],
        "color": r["color"], "fiberTint": r["fiberTint"],
        "baseH": r["fatigueBaseHoursSuggested"],
        "origin": r["origin"], "insertion": r["insertion"],
        "action": r["action"], "desc": r["desc"],
    } for r in regions_src]
    assert [r["id"] for r in regions] == list(range(1, 51))
    assert len({r["key"] for r in regions}) == 50

    men_ids = menstrual["ids"]
    assert len(men_ids) == 293 and len(set(men_ids)) == 293
    assert set(men_ids) <= set(ex_ids)
    men_cats = []
    for key in ["mobility_stretch", "gentle_core", "light_strength_lower_glute",
                "light_strength_upper", "low_impact_cardio"]:
        c = menstrual["categories"][key]
        assert c["count"] == len(c["ids"])
        men_cats.append({"key": key, "label": c["label"], "ids": c["ids"]})
    assert sum(len(c["ids"]) for c in men_cats) == 293
    men_items = {it["id"]: {"cat": it["category"], "reason": it["reason"],
                            "mod": it["modification"]} for it in menstrual["items"]}
    assert set(men_items) == set(men_ids)

    payload = {
        "version": "muscle50 v1 (2026-12-30, .work50 batches A/B/D)",
        "regions": regions,
        "shares": shares,
        "menstrual": {
            "criteria": menstrual["criteria"],
            "categories": men_cats,
            "items": men_items,
        },
    }
    out = ROOT / "www/data/muscle50.js"
    out.write_text(
        "/* 50肌群: 682动作发力份额(左右合并) + 柳生理期293动作库; 由 scripts/build-muscle50.py 生成, 勿手改 */\n"
        "window.MUSCLE50=" + json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + ";\n",
        encoding="utf-8")
    print(out, out.stat().st_size)

    for sex in ("male", "female"):
        cfg = load(f"config-{sex}.json")
        model = cfg["models"][sex]
        out = ROOT / f"www/data/muscle50-{sex}.js"
        out.write_text(
            "/* 升级版50肌群人体模型几何(" + sex + "); 由 scripts/build-muscle50.py 生成, 勿手改; 恢复/人体模型页懒加载 */\n"
            "window.MUSCLE50_MODELS=window.MUSCLE50_MODELS||{};"
            f"window.MUSCLE50_MODELS.{sex}=" +
            json.dumps(model, ensure_ascii=False, separators=(",", ":")) + ";\n",
            encoding="utf-8")
        print(out, out.stat().st_size)

    # ---- engine extraction + fatigue palette patches ----
    html = (WORK / "男模型_升级版.html").read_text(encoding="utf-8")
    lines = html.splitlines()
    engine = "\n".join(lines[643:1365])  # lines 644-1365 (1-based), engine IIFE
    assert "__MM_ENGINE__" in engine and "MuscleModel" not in engine

    def patch(old, new):
        nonlocal engine
        assert engine.count(old) == 1, (old, engine.count(old))
        engine = engine.replace(old, new)

    # Fatigue palette: level1=red(avoid) level2=amber(light) level3=green(recovered)
    patch('"  if(heatLv>0.18 && heatLv<0.50) heatCol=vec3(0.95,0.11,0.14);\\n"',
          '"  if(heatLv>0.18 && heatLv<0.50) heatCol=vec3(0.86,0.15,0.15);\\n"')
    patch('"  else if(heatLv>=0.50 && heatLv<0.82) heatCol=vec3(0.96,0.38,0.02);\\n"',
          '"  else if(heatLv>=0.50 && heatLv<0.82) heatCol=vec3(0.96,0.62,0.04);\\n"')
    patch('"  else if(heatLv>=0.82) heatCol=vec3(0.88,0.76,0.08);\\n"',
          '"  else if(heatLv>=0.82) heatCol=vec3(0.20,0.78,0.36);\\n"')
    # Heat mode selects all 50 regions: no whole-body pulse/glow/white seams.
    # The inspected region is passed via the hover channel and keeps the highlight.
    patch('"      float pulse=1.0+0.045*sin(uTime*3.8);\\n"',
          '"      float pulse=(uMode>2.5)?1.0:(1.0+0.045*sin(uTime*3.8));\\n"')
    patch('"  if(isMuscle && selAmt>0.05){\\n" +\n      "    vec3 glowC=',
          '"  if(isMuscle && selAmt>0.05 && (uMode<2.5 || hovAmt>0.05)){\\n" +\n      "    vec3 glowC=')
    patch('"    if(selAmt>0.05) lineStrength=0.70;\\n"',
          '"    if(selAmt>0.05 && (uMode<2.5 || hovAmt>0.05)) lineStrength=0.70;\\n"')
    patch('"    if(selAmt>0.05) lineCol=vec3(1.0,0.96,0.92);\\n"',
          '"    if(selAmt>0.05 && (uMode<2.5 || hovAmt>0.05)) lineCol=vec3(1.0,0.96,0.92);\\n"')
    # WebGL1: bind attribute locations explicitly (shader layout() is stripped there)
    patch("""    function mkProgram(vs, fs) {
      var p = gl.createProgram();
      gl.attachShader(p, compile(gl.VERTEX_SHADER, vs));
      gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
      gl.linkProgram(p);""",
          """    function mkProgram(vs, fs, attribs) {
      var p = gl.createProgram();
      gl.attachShader(p, compile(gl.VERTEX_SHADER, vs));
      gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
      if (attribs) attribs.forEach(function (name, loc) { gl.bindAttribLocation(p, loc, name); });
      gl.linkProgram(p);""")
    patch("var prog = mkProgram(vsMain, fsMain);",
          'var prog = mkProgram(vsMain, fsMain, ["aPos","aNrm","aCol","aFib","aMeta","aBary","aEdge","aFiberUV"]);')
    patch("var pedProg = mkProgram(vsPed, fsPed);",
          'var pedProg = mkProgram(vsPed, fsPed, ["aXZ"]);')
    # dispose must also delete per-model attribute buffers
    patch("""        gl.deleteBuffer(pedBuf);
      },""",
          """        gl.deleteBuffer(pedBuf);
        Object.keys(gpuModels).forEach(function (k) {
          var m = gpuModels[k];
          ["bPos","bNrm","bCol","bFib","bMeta","bBary","bEflg","bFuv"].forEach(function (b) {
            if (m[b]) gl.deleteBuffer(m[b]);
          });
        });
      },""")

    header = ("/* 升级版50肌群人体模型 WebGL 引擎(engine-only 抽取, 疲劳红黄绿调色);\n"
              "   由 scripts/build-muscle50.py 从 .work50 男模型_升级版.html 生成, 勿手改。\n"
              "   API: window.__MM_ENGINE__.createEngine(canvas, regions, {male|female: model}) */\n")
    out = ROOT / "www/js/muscle50-engine.js"
    out.write_text(header + engine + "\n", encoding="utf-8")
    print(out, out.stat().st_size)
    return 0


if __name__ == "__main__":
    sys.exit(main())
